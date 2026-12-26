"use strict";

// Run the same standard campaign seeds under different ordering policies.
// No DOM, real save data, wall clock, or access to unopened pack contents.
const assert = require("node:assert/strict");
const policies = {
  normal:   { order: 0, encore: false },
  encore:   { order: 0, encore: true },
  flash:    { order: 1, encore: true },
  headline: { order: 2, encore: true }
};
const usage = `用法  node tests/simulate.cjs [每組局數] [normal|encore|flash|headline|all]
預設  12 normal。normal 不用安可，encore 用安可，flash 和 headline 分別全程選快閃、頭條並用安可。
範例  node tests/simulate.cjs 120 all  （相同 120 組種子，四種策略共 480 局）
每局選第一位收藏師，採固定購買與排陣策略，保留複印券不用。結果僅供比較遊戲版本。`;
const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log(usage);
  process.exit(0);
}
const count = Number(args[0] ?? 12);
const policy = args[1] ?? "normal";
if (args.length > 2 || !Number.isSafeInteger(count) || count < 1 ||
    (policy !== "all" && !Object.hasOwn(policies, policy))) {
  console.error(usage);
  process.exit(2);
}

// Mock before loading any browser modules, including on Node versions with native storage.
global.window = globalThis;
Object.defineProperty(globalThis, "localStorage", {
  value: { getItem: () => null, setItem() {}, removeItem() {} }
});
require("../public/db.js");
require("../public/tour.js");
require("../public/souvenirs.js");
require("../public/engine.js");
require("../public/game.js");
Game.initDBLookups();
assert.equal(DB.stages.length, 18);

const board = run => Object.values(run.board).flat().filter(Boolean);
const monsters = run => board(run).concat(run.hand.filter(item => item.kind === "monster"));
const preferred = new Set([
  "drg_04", "clk_04", "swt_06", "spi_03", "spi_04", "din_03", "dic_02", "neu_03",
  "neu_17", "drg_09", "arc_18", "spi_14", "din_18", "arc_13", "clk_16", "neu_08"
]);

function roleValue(run, u, zone) {
  const st = Engine.previewUnitStats(u, run);
  const rate = (Engine.hasKeyword(u, "SWIFT") ? 2 : 1) / st.cd;
  if (zone === "showcase") return rate * st.power * (u.id === "arc_01" ? 2.6 : u.id === "din_03" ? 1.4 : 1);
  if (zone === "stage") return rate * st.stageMult * (u.id === "dic_02" ? 2 : 1);
  return rate * st.haste * (u.id === "clk_04" ? 1.35 : 1);
}

function pickValue(run, u) {
  if (u.kind !== "monster") return (u.addP || 0) + (u.addM || 0) * 40 + (1 - (u.cdMult || 1)) * 60;
  const copies = monsters(run).filter(x => x.id === u.id && !x.isHolo)
    .reduce((sum, x) => sum + x.count, 0);
  return DB.cardsMap[u.id].tier * 10 + roleValue(run, u, "showcase") + roleValue(run, u, "stage") * 65
    + u.stickers.length * 3 + Math.min(30, copies ** 2 * 7) + (u.id === "arc_01" ? 6 : 0)
    + (preferred.has(u.id) ? 5 : 0);
}

function chooseTraits(run, meta) {
  while (run.pendingHoloQueue.length) {
    const { choices } = run.pendingHoloQueue[0];
    const trait = choices.find(id => ["ht_arc_1", "ht_spi_1", "ht_drg_1"].includes(id));
    assert(Game.chooseHoloTrait(run, meta, trait || choices[0]));
  }
}

function openPack(run, meta) {
  assert.equal(run.phase, "opening_pack");
  Game.popActivePack(run);
  const pack = run.activePackModal;
  pack.selectedIndices = pack.options.map((u, i) => ({ i, score: pickValue(run, u) }))
    .sort((a, b) => b.score - a.score).slice(0, pack.pickCount).map(x => x.i);
  assert(Game.confirmPackPicks(run, meta).ok);
  chooseTraits(run, meta);
  assert.equal(run.phase, "prep");
}

function shop(run, meta) {
  // Clear spare singles before opening the latest boss reward. Never sell a pack or a snack.
  if (run.stageIndex >= 3) {
    let spare = monsters(run).length - Game.getStageConfig(run.stageIndex).totalBoardSlots;
    for (let i = run.hand.length - 1; i >= 0 && spare > 0; i--) {
      const u = run.hand[i];
      if (u.kind === "monster" && u.count === 1 && !u.isHolo && u.id !== "neu_05") {
        assert(Game.sellItem(run, { area: "hand", index: i }).ok);
        spare--;
      }
    }
  }
  if (run.collectorId === "col_08" && run.stageIndex <= 4) Game.useCollectorPrepSkill(run, meta);
  if (run.collectorId === "col_11" && run.stageIndex === 2) {
    Game.useCollectorPrepSkill(run, meta, { unit: run.board.showcase[0] });
    chooseTraits(run, meta);
  }
  if (run.collectorId === "col_12" && run.stageIndex === 3) Game.useCollectorPrepSkill(run, meta);
  for (;;) {
    const index = run.hand.findIndex(u => u.kind === "pack");
    if (index < 0) break;
    const [pack] = run.hand.splice(index, 1);
    Game.openPackOffer(run, { ...pack.packOffer, _fromHand: true }, true);
    openPack(run, meta);
  }
  // Buy by picks per gold. Only reroll when free and no offer fits.
  for (;;) {
    let slot = -1, best = 0;
    run.shelf.forEach((offer, i) => {
      if (!offer) return;
      const price = Game.adjustOfferPrice(run, offer);
      const value = offer.kind === "monster_pack" ? offer.pickCount : offer.kind === "snack_pack" ? 1 : 0.45;
      if (price <= run.gold && value / price > best) {
        best = value / price;
        slot = i;
      }
    });
    if (slot >= 0) {
      assert(Game.buyShelfPack(run, slot).ok);
      openPack(run, meta);
    } else if (Game.getRefreshCost(run) === 0 && run.gold >= 2) {
      assert(Game.refreshShelf(run).ok);
    } else break;
  }
}

function arrange(run, meta, slots) {
  // Match the single-slot hand swap used by the prep screen.
  const fixed = new Set();
  const cells = [["showcase", 0], ["stage", 0], ["showcase", 1], ["stage", 1],
    ["backstage", 0], ["showcase", 2], ["stage", 2], ["backstage", 1], ["backstage", 2]];
  const pieces = () => monsters(run).reduce((sum, u) => sum + u.count, 0);
  const initial = pieces();
  for (const [zone, col] of cells) {
    if (col >= slots) continue;
    const dest = run.board[zone][col];
    const choices = monsters(run).filter(u => !fixed.has(u));
    const top = choices.sort((a, b) => roleValue(run, b, zone) - roleValue(run, a, zone))[0];
    if (!top) continue;
    const i = run.hand.indexOf(top);
    if (i < 0) {
      const row = Object.values(run.board).find(row => row.includes(top));
      row[row.indexOf(top)] = dest;
      run.board[zone][col] = top;
    } else {
      run.board[zone][col] = top;
      if (dest) run.hand[i] = dest;
      else run.hand.splice(i, 1);
    }
    fixed.add(run.board[zone][col]);
  }
  assert.equal(pieces(), initial);
  assert.equal(new Set(monsters(run).map(u => u.uid)).size, monsters(run).length);
  assert(run.hand.length <= Game.getHandCap(run));
  const normalIds = monsters(run).filter(u=>!u.isHolo).map(u=>u.id);
  assert.equal(normalIds.length, new Set(normalIds).size);
  const lead = run.board.showcase[0];
  assert(lead);
  for (let i = run.hand.length - 1; i >= 0; i--) {
    if (run.hand[i].kind === "ticket" && !lead.isHolo) {
      assert(Game.useHoloTicketOnUnit(run, meta, i, lead).ok);
      chooseTraits(run, meta);
    } else if (run.hand[i].kind === "snack") {
      assert(Game.feedSnackToUnit(run, i, lead).ok);
    }
  }
  for (const u of board(run)) {
    while (run.stickerTray.length && Game.applyStickerToUnit(run, 0, u).ok) {}
  }
}

function play(seedStr, strategy, stats) {
  const run = Game.createRunDraft("standard", { seedStr });
  const meta = Game.loadMeta();
  Game.selectCollectorAndStart(run, run.collectorOptions[0]);
  openPack(run, meta);
  for (let i = 0; i < stats.length; i++) {
    assert.equal(run.stageIndex, i);
    const stage = Game.getStageConfig(i);
    shop(run, meta);
    arrange(run, meta, stage.slotsPerZone);
    run.order = strategy.order;
    run.phase = "shift";
    const bosses = Game.getActiveBossBlindsForStage(run, stage);
    const s = new Engine.ShiftSession(run, stage, bosses);
    if (s.canUseEmergencyButton()) s.triggerEmergencyButton();
    while (!s.finished) {
      assert(s.elapsed < s.durationLimit * 2 + 120, "shift failed to terminate");
      s.step(0.05);
      if (strategy.encore && !s.finished && Tour.charge(s) > 0) {
        if (!s.route.train || !s.arrivals.size || s.elapsed % 12 >= 8) {
          Tour.encore(s, s.route.light ? Tour.lit(s) : 0);
        }
      }
      s.events.length = 0;
    }
    assert(Number.isFinite(s.score));
    assert(s.encoresUsed <= (strategy.encore ? 3 : 0));
    Game.settleShiftEnd(run, meta, s);
    const result = stats[i];
    result.plays++;
    if (!s.won) {
      assert.equal(run.phase, "game_over");
      const reasons = Tour.goals(stage, s).filter(g => g.value < g.max).map(g => g.name);
      if (s.score < s.targetScore) reasons.unshift("分數");
      assert(reasons.length);
      const reason = reasons.join("＋");
      result.losses[reason] = (result.losses[reason] || 0) + 1;
      return;
    }
    result.times.push(s.elapsed);
    if (i === stats.length - 1) {
      assert.equal(run.phase, "victory");
      return;
    }
    assert.equal(run.phase, "shift_summary");
    const options = Souvenirs.offers(run);
    if (options.length) assert(Souvenirs.claim(run, (options.find(u => u.active) || options[0]).id));
    Game.advanceToNextStagePrep(run);
    chooseTraits(run,meta);
  }
}

function benchmark(name) {
  const stats = DB.stages.map(() => ({ plays: 0, times: [], losses: {} }));
  for (let i = 1; i <= count; i++) {
    const seed = "PM-" + String(i).padStart(6, "0");
    try { play(seed, policies[name], stats); }
    catch (error) { throw new Error(name + " " + seed, { cause: error }); }
  }
  console.log(name + " 通關 " + stats.at(-1).times.length + "/" + count);
  console.table(stats.map(({ plays, times, losses }, i) => {
    assert.equal(plays, i ? stats[i - 1].times.length : count);
    times.sort((a, b) => a - b);
    const mid = Math.floor(times.length / 2);
    const median = times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2;
    return {
      關卡: DB.stages[i].stageId, 進場: plays, 通過: times.length,
      通過秒數中位數: times.length ? +median.toFixed(2) : "-",
      淘汰原因: Object.entries(losses).map(([key, n]) => key + " " + n).join("、")
    };
  }));
}

for (const name of policy === "all" ? Object.keys(policies) : [policy]) benchmark(name);
