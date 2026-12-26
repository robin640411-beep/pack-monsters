// The prep screen and the simulation use the same timing, scoring and objective rules.
(function () {
  "use strict";
  const orders = [
    {name:"一般", prize:"依原訂目標過關", stars:1},
    {name:"快閃", prize:"時限剩 45%，過關多拿 3 金", stars:2},
    {name:"頭條", prize:"時限剩 60%，目標 ×3，送複印券", stars:3}
  ];
  function plan(run, stage, bosses, order = run.order || 0) {
    const limit = (run.modifiers || []).includes("mod_10") ? 0.65 : 1;
    const time = Math.round(stage.durationSec * limit * [1, .45, .6][order]);
    let target = stage.targetScore * (run.stakeQuotaMult || 1) * (run.nextQuotaWagerMult || 1);
    if (bosses.some(b => b.id === "boss_09")) target *= 1.5;
    for (const row of Object.values(run.board)) {
      for (const u of row.slice(0, stage.slotsPerZone)) if (u?.glitchId === "G5") target *= 1.2;
    }
    return {time, target:Math.round(target * (order === 2 ? 3 : 1))};
  }

  // Only the six campaign districts have a stage puzzle. Endless can roll earlier shops again.
  function rules(stg) {
    const a = stg.ante, n = stg.shopSize === "small" ? 1 : stg.shopSize === "medium" ? 2 : 3;
    return {
      relay:a === 2 || (a === 6 && n !== 2),
      combo:a === 3 || (a === 6 && n !== 1),
      light:a === 4 || (a === 6 && n !== 2),
      train:a === 5 || (a === 6 && n !== 1),
      lightSec:[0,8,6,5][n]
    };
  }
  const laneNames = ["左", "中", "右"];
  const lit = s => Math.floor((s.elapsed + 1e-7) / s.route.lightSec) % 3;
  const cycle = s => Math.floor((s.elapsed + 1e-7) / 12);
  const arriving = s => s.elapsed + 1e-7 - cycle(s) * 12 >= 8;
  function goals(stg, session) {
    if (!stg.hasBossBlind && !["4-1","5-1"].includes(stg.stageId)) return [];
    const r = rules(stg), list = [];
    function requireGoal(name, value, max) {
      list.push({name, value:Math.min(value || 0, max), max});
    }
    if (r.relay) requireGoal("接力", session?.relays, 4);
    if (r.combo) requireGoal("連段", session?.comboCount, 80);
    if (r.light) requireGoal("追光列", session?.litColumns.size, stg.hasBossBlind ? 3 : 2);
    if (r.train) requireGoal("列車班次", session?.arrivals.size, stg.hasBossBlind ? 2 : 1);
    return list;
  }
  function explain(stg) {
    const r = rules(stg), lines = [];
    if (r.relay) lines.push("同列舞台和後台都發動後，下次櫥窗得分 ×2，算接力 1 次。");
    if (r.combo) lines.push("每 25 連段，櫥窗產能加 20%，最多加 200%。");
    if (r.light) lines.push("聚光燈每 " + r.lightSec + " 秒往右移一列。受照櫥窗得分 ×2，點亮該列。");
    if (r.train) lines.push("每 12 秒的最後 4 秒列車進站，櫥窗得分 ×3。要在不同班次得分。");
    if (!lines.length) lines.push(stg.stageId === "1-2" ? "開店前免費送 1 張貼紙，試著貼給主力。" : "櫥窗得分，舞台疊倍率，後台加速同一列。");
    return lines;
  }
  function init(s) {
    s.route = rules(s.stage);
    s.relays = 0;
    s.relayBits = [0,0,0];
    s.litColumns = new Set();
    s.arrivals = new Set();
    s.encoresUsed = 0;
    s.freezeBudget = Math.min(45, s.durationLimit * .3);
  }
  function showcase(s, u, pierce) {
    let k = 1;
    const r = s.route;
    const penalty = (id, scale) => !pierce && s.hasBoss(id) && !s.isBossImmune(u) ? s.bossFactor(scale) : 1;
    if (r.relay) {
      if (s.relayBits[u.col] === 3) {
        s.relays++;
        k *= 2;
        s.relayBits[u.col] = 0;
        s.pushEvent("crit",u,"接力 ×2",{relay:true});
      } else k *= penalty("boss_15", .4);
    }
    if (r.combo) k *= 1 + .2 * Math.min(10,Math.floor(s.comboCount / 25));
    if (r.light) {
      if (u.col === lit(s)) {
        k *= 2;
        s.litColumns.add(u.col);
      } else k *= penalty("boss_13", .35);
    }
    if (r.train) {
      if (arriving(s)) {
        k *= 3;
        s.arrivals.add(cycle(s));
      } else k *= penalty("boss_14", .5);
    }
    return k;
  }
  // Time also charges the meter, so an underpowered board can make a comeback.
  function charge(s) {
    const p = Math.max(s.score / s.targetScore, s.elapsed / s.durationLimit);
    return [0.15,0.45,0.75].filter(t => p + 1e-7 >= t).length - s.encoresUsed;
  }
  function performers(s,col) {
    return ["backstage","stage","showcase"].map(z => s.grid[z][col])
      .filter(u => u && u.banishWaitSec <= 0 && u.burnoutWaitSec <= 0 && u.overheatWaitSec <= 0);
  }
  function encore(s, col) {
    if (!s || s.finished || !Number.isInteger(col) || col < 0 || col >= s.stage.slotsPerZone || charge(s) < 1) return false;
    if (!performers(s,col).length) return false;
    s.encoresUsed++;
    for (let wave = 0; wave < 2 && !s.finished; wave++) {
      for (const u of performers(s,col)) s.executeUnitTick(u,1,true);
      s.checkMilestonesAndWin();
    }
    return true;
  }
  function status(s) {
    const parts = [];
    if (s.route.light) parts.push("追光 " + laneNames[lit(s)] + "列 · " + Math.ceil(s.route.lightSec - s.elapsed % s.route.lightSec) + "s");
    if (s.route.train) parts.push(arriving(s) ? "進站 ×3" : Math.ceil(8 - s.elapsed % 12) + "s 後進站");
    if (s.route.relay && !s.stage.hasBossBlind) parts.push("接力 " + s.relays + " 次");
    if (s.route.combo && !s.stage.hasBossBlind) parts.push("產能 +" + Math.min(10,Math.floor(s.comboCount / 25))*20 + "%");
    return parts.join("　");
  }
  window.Tour = {orders,plan,rules,goals,explain,init,showcase,charge,encore,lit,arriving,status,performers};
})();
