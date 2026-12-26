// node --test tests/tour.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const source = require("../data/events_and_modifiers.json");

global.window = globalThis;
const saves = new Map();
Object.defineProperty(globalThis, "localStorage", { value: {
  getItem: key => saves.get(key) || null,
  setItem: (key, value) => saves.set(key, value),
  removeItem: key => saves.delete(key)
}, configurable: true });

require("../public/db.js");
require("../public/tour.js");
require("../public/engine.js");
require("../public/game.js");
require("../public/souvenirs.js");
require("../public/parade.js");
Game.initDBLookups();

function draft(stageIndex = 0, stakeLevel = 1) {
  saves.clear();
  const run = Game.createRunDraft("standard", { seedStr: "tour", stakeLevel });
  return Object.assign(run, { stageIndex, collectorId: "col_01", phase: "prep" });
}

function open(run) {
  const stage = Game.getStageConfig(run.stageIndex);
  run.phase = "shift";
  return new Engine.ShiftSession(run, stage, Game.getActiveBossBlindsForStage(run, stage));
}

function finish(s) {
  for (let i = 0; !s.finished && i < 10000; i++) s.step();
  assert.ok(s.finished, s.stage.stageId);
}

test("18 shops and 15 boss rules agree with the source, map previews and active shifts", () => {
  assert.deepEqual(DB.stages, source.stages);
  assert.deepEqual(DB.bossBlinds, source.bossShopBlinds);
  assert.equal(DB.stages.length, 18);
  assert.equal(new Set(DB.bossBlinds.map(b => b.id)).size, 15);
  for (const b of DB.bossBlinds) assert.ok(b.effect && b.tip && DB.cardsMap[b.art]);
  for (const stake of [1, 8]) {
    const run = draft(0, stake);
    const previews = DB.stages.map(stage => Game.getActiveBossBlindsForStage(run, stage));
    for (const [i, stage] of DB.stages.entries()) {
      const ante = Math.floor(i / 3) + 1;
      assert.equal(stage.stageId, ante + "-" + (i % 3 + 1));
      assert.equal(stage.hasBossBlind, i % 3 === 2);
      run.stageIndex = i;
      const banner = Parade.banner(run);
      const s = open(run);
      assert.deepEqual(s.bosses, previews[i], stage.stageId);
      assert.deepEqual(Tour.plan(run, stage, previews[i]), { time: s.durationLimit, target: s.targetScore });
      const count = stage.hasBossBlind ? (stake === 8 && ante >= 3 ? 2 : 1) : Number(stake >= 5 && i % 3 === 1);
      assert.equal(s.bosses.length, count);
      if (stage.hasBossBlind && ante >= 4) assert.equal(s.bosses[0].id, "boss_" + (9 + ante));
      for (const b of s.bosses) assert.ok(b.minAnte <= ante && banner.includes(b.name) && banner.includes(b.effect));
    }
  }
});

test("boss 08 slows the entire affected row, but a pair of neutrals does not trigger it", () => {
  const run = draft(17, 8);
  const monster = id => Game.makeMonsterInstance(run, id);
  run.board.showcase = ["goo_01", "goo_02", "neu_01"].map(monster);
  run.board.stage = ["neu_02", "neu_05", "clk_01"].map(monster);
  const s = open(run);
  assert.ok(s.hasBoss("boss_08"));
  for (const u of s.grid.showcase) assert.equal(s.getEffectiveCooldown(u), u.baseCd * 1.35);
  for (const u of s.grid.stage) assert.equal(s.getEffectiveCooldown(u), u.baseCd);
});

test("order times, targets, unique rewards and stars match the actual receipt", () => {
  for (const [order, seconds, target, bonus, copies] of [
    [0, 60, 300, 0, 0], [1, 27, 300, 3, 0], [2, 36, 900, 0, 1]
  ]) {
    const run = draft(), meta = Game.loadMeta();
    run.order = order;
    run.board.showcase[0] = Game.makeMonsterInstance(run, "neu_01", { permBonusP: 1000 });
    const s = open(run);
    assert.equal(s.durationLimit, seconds);
    assert.equal(s.targetScore, target);
    finish(s);
    assert.ok(s.won);
    Game.settleShiftEnd(run, meta, s);
    Game.settleShiftEnd(run, meta, s); // A repeated animation callback cannot pay twice.
    assert.equal(run.lastWageSummary.orderBonus, bonus);
    assert.equal(run.gold, 4 + 4 + 4 + bonus); // Starting cash, wage and maximum time bonus.
    assert.equal(run.stamps[0], order + 1);
    assert.equal(meta.bestStars[0], order + 1);
    Game.advanceToNextStagePrep(run);
    assert.equal(run.order, 0);
    assert.equal(Game.loadRun().copies, copies);
  }
});

test("encore uses two full relay waves, charges by score or time and survives a rewind", () => {
  const run = draft(3);
  run.board.showcase[0] = Game.makeMonsterInstance(run, "neu_01", { stickers: ["stk_20"] });
  run.board.stage[0] = Game.makeMonsterInstance(run, "neu_02");
  run.board.backstage[0] = Game.makeMonsterInstance(run, "neu_05");
  const s = open(run);
  assert.equal(Tour.encore(s, 0), false);
  s.score = s.targetScore * .15;
  assert.equal(Tour.encore(s, 1), false);
  assert.equal(Tour.encore(s, 0), true);
  assert.equal(s.comboCount, 6);
  assert.equal(s.relays, 2);
  assert.equal(Tour.charge(s), 0);
  for (let tick = 1; tick <= 65 * 15; tick++) {
    s.step();
    if (tick === 65 * 9) assert.equal(Tour.encore(s, 0), true); // 45%
    if (tick < 65 * 15) assert.equal(Tour.charge(s), 0);
  }
  assert.ok(Math.abs(s.timeRemaining - (65 * .25 + 10)) < 1e-7);
  assert.equal(Tour.encore(s, 0), true); // 75%
  assert.equal(s.encoresUsed, 3);
  assert.equal(Tour.encore(s, 0), false);
});

test("reaching the score without completing the final boss missions still times out", () => {
  const run = draft(17);
  run.order = 2;
  run.board.showcase[0] = Game.makeMonsterInstance(run, "neu_01", { permBonusP: 1e14 });
  const s = open(run);
  finish(s);
  assert.ok(s.score >= s.targetScore);
  assert.equal(s.timeRemaining, 0);
  assert.equal(s.won, false);
  Game.settleShiftEnd(run, Game.loadMeta(), s);
  assert.equal(run.phase, "game_over");
  assert.equal(run.copies, 0);
  assert.deepEqual(run.lastResult.goals.map(g => g.max), [4, 80, 3, 2]);
  assert.equal(run.lastResult.goals.find(g => g.name === "追光列").value, 1);
});

test("all 18 shifts resolve their missions, victory only at 6-3, then endless 7-1", () => {
  const run = draft(), meta = Game.loadMeta();
  const ids = ["neu_01", "neu_02", "neu_05", "neu_10", "neu_14", "neu_16", "neu_17", "neu_21", "neu_22"];
  const goals = { "2-3": [4], "3-3": [80], "4-1": [2], "4-3": [3], "5-1": [1], "5-3": [2], "6-3": [4, 80, 3, 2] };
  // Inflate production only. Relay, combo, light and train requirements must resolve through real ticks.
  for (let i = 0; i < 18; i++) {
    const n = Game.getStageConfig(i).slotsPerZone;
    for (const [j, zone] of Engine.ZONES.entries()) {
      for (let c = 0; c < n; c++) {
        const id = ids[3 * j + c];
        run.board[zone][c] ??= Game.makeMonsterInstance(run, id, { permBonusP: 1e14 });
      }
    }
    const s = open(run);
    finish(s);
    assert.ok(s.won, s.stage.stageId);
    Game.settleShiftEnd(run, meta, s);
    assert.deepEqual(run.lastResult.goals.map(g => g.value), goals[s.stage.stageId] || []);
    assert.equal(run.phase, i === 17 ? "victory" : "shift_summary");
    assert.equal(meta.totalWins, Number(i === 17));
    assert.equal(run.lastWageSummary.isCampaignVictory, i === 17);
    Game.advanceToNextStagePrep(run);
  }
  const endless = open(Game.loadRun());
  assert.equal(endless.stage.stageId, "7-1");
  assert.deepEqual(Tour.goals(endless.stage, endless), []);
  finish(endless);
  Game.settleShiftEnd(endless.run, meta, endless);
  assert.equal(endless.run.phase, "shift_summary");
  assert.equal(meta.totalWins, 1);
});
