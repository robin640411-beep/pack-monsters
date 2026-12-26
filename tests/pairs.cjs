// node --test tests/pairs.cjs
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

function prep(seedStr = "pairs") {
  const run = Game.createRunDraft("standard", { seedStr });
  return Object.assign(run, { collectorId: "col_01", phase: "prep", stageIndex: 8 });
}

function select(run, ...indices) {
  Game.popActivePack(run);
  run.activePackModal.selectedIndices = indices;
  assert.ok(Game.confirmPackPicks(run, Game.loadMeta()).ok);
}

// Use the same pre-rolled offer path as the collector's X-ray skill.
function pick(run, ...items) {
  Game.openPackOffer(run, {
    kind: "monster_pack", k: items.length,
    _preRolled: { items, pickCount: items.length, isGodPack: false }
  }, true);
  select(run, ...items.map((_, i) => i));
}

function choose(run, unit) {
  assert.equal(run.phase, "holo_choice");
  assert.equal(unit.isHolo, true);
  const choice = run.pendingHoloQueue[0];
  assert.equal(choice.unitUid, unit.uid);
  assert.equal(choice.choices.length, 3);
  const factions = choice.choices.map(id => DB.traitsMap[id].sourceFaction);
  assert.equal(new Set(factions).size, 3);
  assert.ok(!factions.includes(DB.cardsMap[unit.id].faction));
  assert.ok(Game.chooseHoloTrait(run, Game.loadMeta(), choice.choices[0]));
  assert.equal(unit.holoTraitId, choice.choices[0]);
  assert.ok(Game.loadMeta().binder[unit.id].traits.includes(unit.holoTraitId));
}

function fill(run) {
  let index = 0;
  const next = () => Game.makeMonsterInstance(run, "neu_" + String(++index).padStart(2, "0"));
  for (const z of Engine.ZONES) run.board[z] = Array.from({ length: 3 }, next);
  run.hand = Array.from({ length: Game.getHandCap(run) }, next);
}

test("the guaranteed starter pair evolves in the first showcase slot and its choice survives reload", () => {
  const run = Game.createRunDraft("standard", { seedStr: "pairs", collectorId: "col_06" });
  const [a, b] = run.activePackModal.options;
  assert.equal(a.id, b.id);
  select(run, 0, 1);
  const saved = Game.loadRun();
  assert.equal(saved.board.showcase[0].id, a.id);
  assert.equal(Object.values(saved.board).flat().filter(Boolean).length, 1);
  assert.equal(saved.hand.length, 0);
  choose(saved, saved.board.showcase[0]);
  assert.equal(Game.loadRun().phase, "prep");
});

test("a new copy merges in place, preserving growth, upgrades and sticker overflow", () => {
  const run = prep();
  const a = Game.makeMonsterInstance(run, "drg_16", { stickers: ["stk_01", "stk_02"], glitchId: "G6" });
  Object.assign(a, { permBonusP: 23, permBonusM: .75, permCdMult: .85, permXMultBonus: .15,
    snacksEaten: 2, bountyGold: 3, extraKeywords: ["SHIELD"], stagesAged: 2 });
  run.board.stage[2] = a;
  const b = Game.makeMonsterInstance(run, a.id, { permBonusP: 8, permBonusM: .5, stickers: ["stk_03", "stk_04"] });
  pick(run, b);
  const h = run.board.stage[2];
  choose(run, h);
  assert.equal(h.permBonusP, 31);
  assert.equal(h.permBonusM, 1.25);
  assert.equal(h.permCdMult, .85);
  assert.equal(h.permXMultBonus, .15);
  assert.equal(h.glitchId, "G6");
  assert.equal(h.stagesAged, 2);
  assert.equal(h.snacksEaten, 2);
  assert.equal(h.bountyGold, 3);
  assert.deepEqual(h.extraKeywords, ["SHIELD"]);
  assert.equal(h.stickers.length, 3);
  assert.deepEqual([...h.stickers, ...run.stickerTray].sort(), ["stk_01", "stk_02", "stk_03", "stk_04"]);
  assert.equal(run.hand.length, 0);
});

test("one owned plus two same-name picks leave a holo and a normal, the fourth creates a separate holo", () => {
  const run = prep();
  const copy = () => Game.makeMonsterInstance(run, "goo_01");
  run.board.backstage[1] = copy();
  pick(run, copy(), copy());
  choose(run, run.board.backstage[1]);
  assert.equal(run.hand.length, 1);
  assert.equal(run.hand[0].isHolo, false);
  const first = structuredClone(run.board.backstage[1]);
  pick(run, copy());
  assert.equal(run.hand.length, 1);
  choose(run, run.hand[0]);
  assert.equal(run.phase, "prep");
  assert.notEqual(run.hand[0].uid, first.uid);
  assert.deepEqual(run.board.backstage[1], first);
});

test("two independent pairs in one pack get exactly one trait prompt each", () => {
  const run = prep();
  run.hand.push(Game.makeMonsterInstance(run, "clk_01"));
  pick(run, ...["goo_01", "clk_01", "goo_01"].map(id => Game.makeMonsterInstance(run, id)));
  assert.equal(run.pendingHoloQueue.length, 2);
  assert.equal(run.hand.length, 2);
  for (let i = 0; i < 2; i++) {
    const uid = run.pendingHoloQueue[0].unitUid;
    choose(run, run.hand.find(u => u.uid === uid));
  }
  assert.equal(run.phase, "prep");
  assert.ok(run.hand.every(u => u.isHolo && u.holoTraitId));
});

test("a full hand and full board still accept a matching pick without selling it", () => {
  const run = prep();
  fill(run);
  const id = run.hand[3].id, gold = run.gold;
  const board = structuredClone(run.board);
  pick(run, Game.makeMonsterInstance(run, id));
  assert.equal(run.hand.length, Game.getHandCap(run));
  assert.deepEqual(run.board, board);
  assert.equal(run.gold, gold);
  assert.equal(run.hand[3].id, id);
  choose(run, run.hand[3]);
});

test("both copy abilities work at capacity without duplicating buffs or consuming a second ticket", () => {
  for (const collector of ["col_01", "col_11"]) {
    const run = prep(), meta = Game.loadMeta();
    run.collectorId = collector;
    run.copies = 2;
    fill(run);
    const unit = run.board.showcase[1];
    unit.permBonusP = 17;
    unit.stickers = ["stk_01"];
    const before = structuredClone(run.hand);
    const ticket = collector === "col_01";
    const result = ticket ? Game.useCopy(run, meta, unit) : Game.useCollectorPrepSkill(run, meta, { unit });
    assert.ok(result.ok, result.msg);
    const h = run.board.showcase[1];
    choose(run, h);
    assert.equal(h.permBonusP, 17);
    assert.deepEqual(h.stickers, ["stk_01"]);
    assert.deepEqual(run.hand, before);
    assert.equal(Game.useCopy(run, meta, h).ok, false);
    assert.equal(run.copies, ticket ? 1 : 2);
  }
});

test("the Twin Slime free copy evolves immediately, a failed roll leaves one normal card", () => {
  for (const [seed, bonus] of [["pairs0", true], ["pairs3", false]]) {
    const run = prep(seed);
    pick(run, Game.makeMonsterInstance(run, "goo_13"));
    assert.equal(run.hand.length, 1);
    assert.equal(run.hand[0].isHolo, bonus);
    if (bonus) choose(run, run.hand[0]);
    assert.equal(run.phase, "prep");
  }
});

test("a shift-end ghost reward completes a pair and lets the player claim the receipt", () => {
  const run = prep("pairs1");
  run.stageIndex = 1;
  run.board.showcase[0] = Game.makeMonsterInstance(run, "spi_07", { permBonusP: 10000 });
  run.hand.push(Game.makeMonsterInstance(run, "clk_04")); // pairs1 awards this card at shift end.
  run.burnoutsThisShop = 6;
  run.phase = "shift";
  const s = new Engine.ShiftSession(run, Game.getStageConfig(1), []);
  for (let i = 0; i < 200 && !s.finished; i++) s.step();
  assert.ok(s.won);
  Game.settleShiftEnd(run, Game.loadMeta(), s);
  // The prompt can appear before the receipt or when advancing to the next prep.
  if (run.phase === "holo_choice") choose(run, run.hand[0]);
  assert.equal(run.phase, "shift_summary");
  Game.advanceToNextStagePrep(run);
  if (run.phase === "holo_choice") choose(run, run.hand[0]);
  assert.equal(run.phase, "prep");
  assert.equal(run.hand.length, 1);
  assert.ok(run.hand[0].isHolo && run.hand[0].holoTraitId);
});
