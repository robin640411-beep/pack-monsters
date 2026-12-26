// node --test tests/compatibility.cjs
const test = require("node:test");
const assert = require("node:assert/strict");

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
Game.initDBLookups();
test.beforeEach(() => saves.clear());

function legacy(stageIndex, phase) {
  const run = Game.createRunDraft("standard", { seedStr: "compat" });
  for (const key of ["pairEvolution", "order", "copies", "stamps"]) delete run[key];
  return Object.assign(run, { version: "5.0.0", stageIndex, phase, collectorId: "col_01", gold: 29 });
}

test("v5.0 stacked and deployed pairs evolve once, even across repeated reloads", () => {
  const old = legacy(4, "shift");
  const stack = Game.makeMonsterInstance(old, "goo_01", { permBonusP: 27, stickers: ["stk_01"] });
  stack.count = 2;
  old.hand.push(stack);
  old.board.stage[1] = Game.makeMonsterInstance(old, "clk_01");
  old.board.backstage[0] = Game.makeMonsterInstance(old, "clk_01");
  Game.saveRun(old);
  const run = Game.loadRun();
  assert.equal(run.version, "5.1.0");
  assert.equal(run.phase, "holo_choice");
  assert.equal(run.pendingHoloQueue.length, 2);
  assert.deepEqual(Game.loadRun(), run);
  assert.ok(run.board.stage[1].isHolo && run.hand[0].isHolo);
  assert.equal(run.board.backstage[0], null);
  assert.equal(run.hand[0].permBonusP, 27);
  assert.deepEqual(run.hand[0].stickers, ["stk_01"]);
  for (let i = 0; i < 2; i++) {
    const saved = Game.loadRun();
    assert.ok(Game.chooseHoloTrait(saved, Game.loadMeta(), saved.pendingHoloQueue[0].choices[0]));
  }
  const ready = Game.loadRun();
  assert.equal(ready.phase, "prep");
  assert.equal(ready.gold, old.gold);
  assert.ok(ready.board.stage[1].holoTraitId && ready.hand[0].holoTraitId);
});

test("v5.0 victory can enter district four and endless progress stays beyond the new campaign", () => {
  const old = legacy(8, "victory");
  old.lastWageSummary = { stageId: "3-3", totalEarned: 12, isCampaignVictory: true };
  Game.saveRun(old);
  const run = Game.loadRun();
  assert.equal(run.phase, "shift_summary");
  for (let i = 1; i <= 3; i++) assert.deepEqual(run.anteBossBlinds[i], old.anteBossBlinds[i]);
  for (let i = 4; i <= 6; i++) assert.deepEqual(run.anteBossBlinds[i], ["boss_" + (i + 9)]);
  Game.advanceToNextStagePrep(run);
  assert.equal(Game.getStageConfig(run.stageIndex).stageId, "4-1");
  assert.equal(run.gold, old.gold);
  Game.saveRun(legacy(10, "prep"));
  assert.equal(Game.loadRun().stageIndex, 19);
  assert.equal(Game.getStageConfig(Game.loadRun().stageIndex).stageId, "7-2");
});

test("sandbox victory and timeout leave career scores, achievements and unlocks intact", () => {
  const meta = Object.assign(Game.loadMeta(), { totalRuns: 9, totalWins: 2, bestScore: 100, bestStars: [2] });
  Game.saveMeta(meta);
  const before = structuredClone(meta);
  for (const win of [true, false]) {
    const run = Game.createRunDraft("sandbox", { seedStr: "compat", startStage: 17 });
    run.collectorId = "col_01";
    run.phase = "shift";
    const stage = Game.getStageConfig(run.stageIndex);
    const s = new Engine.ShiftSession(run, stage, Game.getActiveBossBlindsForStage(run, stage));
    s.score = s.targetScore;
    if (win) {
      s.relays = 4;
      s.comboCount = 80;
      s.litColumns = new Set([0, 1, 2]);
      s.arrivals = new Set([0, 1]);
    }
    s.timeRemaining = .05;
    s.step();
    Game.settleShiftEnd(run, meta, s);
    assert.equal(run.phase, win ? "victory" : "game_over");
    assert.ok(run.peakSingleShopScore >= 1e12);
    assert.deepEqual(meta, before);
    assert.deepEqual(Game.loadMeta(), before);
  }
});

test("all 170 card definitions match the original data and the two-copy stat rules", () => {
  const source = require("../data/cards.json");
  const traits = require("../data/holo_traits.json");
  assert.deepEqual(DB.cards, source.cards);
  assert.deepEqual(DB.traits, traits.traits);
  assert.deepEqual(DB.collectors, require("../data/collectors.json").collectors);
  assert.equal(DB.cards.length, 170);
  assert.equal(new Set(DB.cards.map(c => c.id)).size, 170);
  for (const c of DB.cards) {
    const run = Game.createRunDraft("standard", { seedStr: c.id });
    run.hand = [Game.makeMonsterInstance(run, c.id), Game.makeMonsterInstance(run, c.id)];
    assert.equal(Game.checkAllPairs(run), 1, c.id);
    assert.equal(run.hand.length, 1);
    assert.ok(run.hand[0].isHolo);
    assert.equal(Game.getStickerSlotCap(run, run.hand[0]), 3);
    assert.equal(c.holoBasePower, c.basePower * 2, c.id);
    assert.equal(c.holoStageMult, c.stageMult * 2, c.id);
    // The source stores hundredths of a second, including half-centisecond ties.
    assert.ok(Math.abs(c.holoCooldownSec - c.cooldownSec * .9) <= .00500001, c.id);
    assert.equal(c.holoBackstageHastePct, Math.round(c.backstageHastePct * 1.35), c.id);
  }
  assert.equal(traits.holoUpgradeBonus.basePowerMultiplier, 2);
  assert.equal(traits.holoUpgradeBonus.cooldownReductionPct, 10);
  assert.equal(traits.holoUpgradeBonus.stickerSlots, 3);
});
