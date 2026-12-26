// node --test tests/souvenirs.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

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

const stages = [0, 2, 4, 5, 7, 10, 13, 16];
function draft(i, seedStr = "Shop") {
  const run = Game.createRunDraft("standard", { seedStr });
  run.collectorId = "col_01";
  run.phase = "shift_summary";
  run.stageIndex = i;
  return run;
}

function simulate(run, ...ids) {
  run.phase = "shift";
  run.souvenirs = Object.fromEntries(ids.map((id, i) => [stages[i], id]));
  const before = JSON.stringify(run);
  const session = new Engine.ShiftSession(run, Game.getStageConfig(run.stageIndex), []);
  assert.equal(JSON.stringify(run), before, "souvenirs must not alter the saved board");
  return session;
}

test("8 independent drafts, one claim per receipt, preserved on reload", () => {
  const seen = new Set();
  for (let seed = 1; seed <= 128; seed++) {
    // Empty board also covers G4 shattering the only monster.
    let run = draft(0, "seed" + seed);
    if (seed % 2 === 0) run.board.showcase[0] = Game.makeMonsterInstance(run, "goo_02");
    const rng = run.rngState;
    const owned = [];
    for (let i = 0; i <= 21; i++) {
      run.stageIndex = i;
      const cards = Souvenirs.offers(run);
      assert.equal(cards.length, stages.includes(i) ? 3 : 0);
      if (!cards.length) continue;
      assert.deepEqual(cards, Souvenirs.offers(structuredClone(run)));
      assert.equal(new Set(cards.map(x => x.id)).size, 3);
      assert.ok(cards.some(x => x.active));
      const formation = ["prism", "spotlight", "twins", "rookies", "sleeve", "magnet", "duet"];
      if (formation.some(id => !owned.includes(id))) {
        assert.ok(cards.some(x => formation.includes(x.id)));
      }
      assert.ok(cards.filter(x => ["tokens", "roster"].includes(x.id)).length < 2);
      for (const item of cards) {
        assert.ok(!owned.includes(item.id));
        assert.ok(item.desc && item.hint && item.name);
        if (!seen.has(item.id)) {
          assert.ok(DB.cardsMap[item.art]);
          assert.ok(fs.existsSync(path.join(__dirname, "../public/art/", item.art + ".webp")));
          seen.add(item.id);
        }
      }
      assert.equal(Souvenirs.claim(run, "fake"), false);
      const chosen = cards[(i + seed) % 3].id;
      assert.equal(Souvenirs.claim(run, chosen), true);
      owned.push(chosen);
      run = Game.loadRun();
      assert.deepEqual(Souvenirs.offers(run), []);
      assert.equal(Souvenirs.claim(run, cards[0].id), false);
      assert.deepEqual(Souvenirs.owned(run).map(x => x.id), owned);
      assert.equal(run.rngState, rng);
    }
    assert.equal(owned.length, 8);
  }
  assert.equal(seen.size, 15);
});

test("legacy runs and non-receipt phases stay untouched", () => {
  const run = draft(2);
  for (const phase of ["prep", "shift", "victory", "game_over", "opening_pack"]) {
    run.phase = phase;
    assert.deepEqual(Souvenirs.offers(run), []);
    assert.equal(Souvenirs.claim(run, "clock"), false);
    assert.deepEqual(Souvenirs.owned(run), []);
    assert.equal(run.souvenirs, undefined);
  }
  const s = new Engine.ShiftSession(run, Game.getStageConfig(run.stageIndex), []);
  assert.equal(s.multPool, 0);
  assert.equal(s.globalDynamicXMult, 1);
  assert.equal(s.sideHustleGold, 0);
  assert.equal(s.freezeTimerSec, 0);
});

test("printed factions, empty slots, twins and adjacency respect actual positions", () => {
  const run = draft(5);
  const mon = (id, isHolo = false) => Game.makeMonsterInstance(run, id, { isHolo });
  run.board.showcase = [mon("goo_01"), mon("goo_02"), mon("clk_01")];
  run.board.stage = [mon("clk_01", true), mon("goo_02", true), null];
  run.board.backstage = [mon("neu_01"), null, mon("neu_01", true)];
  const s = simulate(run, "prism", "twins", "duet", "tokens");
  assert.deepEqual(s.grid.showcase.map(x => x.cdMult), [0.84, 0.75, 0.75]);
  assert.equal(s.grid.stage[0].cdMult, 0.84 * 0.75);
  assert.equal(s.grid.backstage[0].cdMult, 0.84);
  assert.equal(s.grid.backstage[2].cdMult, 1);
  assert.equal(s.globalDynamicXMult, Math.pow(1.12, 2));
  assert.equal(s.sideHustleGold, 2);
  Souvenirs.apply(s);
  assert.equal(s.sideHustleGold, 2);
  run.board.showcase = [mon("goo_01"), null, mon("goo_01", true)];
  run.board.stage = [null, null, null];
  const empty = simulate(run, "prism", "twins", "tokens");
  assert.equal(empty.sideHustleGold, 1);
  assert.equal(empty.grid.showcase[0].cdMult, 1);
});

test("pair evolution counts once, and cross-row twins include one or two holos", () => {
  const run = draft(8);
  const meta = Game.loadMeta();
  run.copies = 2;
  run.souvenirs = {0: "twins", 2: "foil", 4: "rookies"};
  const active = id => Souvenirs.owned(run).find(item => item.id === id).active;
  function pair(unit) {
    run.phase = "prep";
    assert.equal(Game.useCopy(run, meta, unit).ok, true);
    assert.equal(run.pendingHoloQueue.length, 1);
    const choices = run.pendingHoloQueue[0].choices;
    assert.equal(choices.length, 3);
    assert.equal(Game.chooseHoloTrait(run, meta, choices[0]), true);
  }
  run.board.showcase[0] = Game.makeMonsterInstance(run, "goo_01");
  run.board.stage[1] = Game.makeMonsterInstance(run, "clk_01");
  pair(run.board.showcase[0]);
  assert.ok(run.board.showcase[0].isHolo);
  assert.equal(active("twins"), false);
  assert.equal(active("rookies"), false);
  run.board.stage[0] = Game.makeMonsterInstance(run, "goo_01");
  assert.ok(active("twins") && active("rookies"));
  const mixed = simulate(run, "twins", "foil");
  assert.equal(mixed.grid.showcase[0].cdMult, 0.75 * 0.85);
  assert.equal(mixed.grid.stage[0].cdMult, 0.75);
  pair(run.board.stage[0]);
  assert.ok(run.board.stage[0].isHolo);
  const both = simulate(run, "twins", "foil");
  assert.equal(both.grid.showcase[0].cdMult, 0.75 * 0.85);
  assert.equal(both.grid.stage[0].cdMult, 0.75 * 0.85);
});

test("slot limits, sticker cap, rookie count and changing conditions", () => {
  const run = draft(1);
  const mon = id => Game.makeMonsterInstance(run, id);
  run.board.showcase[0] = mon("goo_01");
  run.board.stage[0] = mon("clk_01");
  run.board.stage[1] = mon("neu_01");
  run.board.stage[1].stickers = ["stk_01", "stk_02", "stk_03", "stk_04"];
  const s = simulate(run, "spotlight", "rookies", "sleeve", "magnet", "clock");
  assert.equal(s.grid.showcase[0].tempPMult, 1.75);
  assert.equal(s.grid.showcase[0].tempP, 8);
  assert.equal(s.grid.stage[0].cdMult, 0.85 * 0.92 * 0.76);
  assert.equal(s.grid.stage[0].prog, 0.5);
  assert.equal(s.grid.stage[1].cdMult, 0.85);
  assert.equal(s.freezeTimerSec, 5);
  run.board.showcase[1] = mon("neu_10");
  run.board.stage[1] = null;
  const s2 = simulate(run, "spotlight", "rookies", "magnet");
  assert.ok(Souvenirs.owned(run).every(x => !x.active));
  assert.equal(s2.grid.showcase[0].tempPMult, 1);
  assert.equal(s2.grid.showcase[0].tempP, 0);
  assert.equal(s2.grid.stage[0].cdMult, 1);
});

test("the clock respects the fast order freeze budget", () => {
  const run = draft(6);
  run.modifiers = ["mod_10"];
  run.order = 1;
  run.board.showcase[0] = Game.makeMonsterInstance(run, "neu_01");
  const shift = simulate(run, "clock");
  assert.equal(shift.freezeTimerSec, Math.min(6, shift.freezeBudget));
  for (let t = 0; t < 125; t++) shift.step(0.05);
  assert.equal(shift.freezeTimerSec, 0);
  assert.ok(shift.timeRemaining < shift.durationLimit);
});

test("opening skills see bonuses, hand types and funds use their caps", () => {
  const run = draft(5);
  run.gold = 51;
  const mon = id => Game.makeMonsterInstance(run, id);
  run.board.showcase[1] = mon("drg_02");
  run.board.showcase[2] = mon("clk_01");
  run.hand = [mon("goo_01"), Game.makeMonsterInstance(run, "goo_01", { isHolo: true }), { kind: "pack" }];
  const s = simulate(run, "piggy", "parity", "bell", "flag", "foil", "roster");
  assert.equal(s.multPool, 8 + 6 + 1);
  assert.equal(s.globalDynamicXMult, 1.08 * 1.12);
  assert.equal(s.score, 25 * s.computeGlobalMult());
  assert.equal(s.grid.showcase[1].prog, 1.25);
  assert.equal(s.grid.showcase[2].prog, 0.25);
  assert.equal(s.sideHustleGold, 1);
  run.gold = 4;
  run.hand = DB.cards.slice(4, 11).map(c => mon(c.id));
  run.board.showcase = ["clk_01", "neu_01", "goo_02"].map(mon);
  run.board.stage = ["din_01", "arc_03", "goo_03"].map(mon);
  run.board.backstage = ["swt_08", "swt_04", "clk_02"].map(mon);
  run.board.stage[1].isHolo = true;
  const full = simulate(run, "piggy", "parity", "flag", "foil", "roster");
  assert.equal(full.multPool, 2);
  assert.equal(full.globalDynamicXMult, 1.12 * 1.20);
  assert.equal(full.grid.stage[1].cdMult, 0.85);
  assert.equal(full.grid.showcase[1].cdMult, 1);
  assert.equal(full.grid.showcase[1].tempPMult, 1.25);
  assert.equal(full.sideHustleGold, 0);
});

test("PM-000042: an inactive rookie badge switches on after the next purchase", () => {
  const meta = Game.loadMeta();
  const run = Game.createRunDraft("standard", { seedStr: "PM-000042" });
  function select(r, ids) {
    Game.popActivePack(r);
    r.activePackModal.selectedIndices = ids.map(id => r.activePackModal.options.findIndex(opt => opt.id === id));
    assert.ok(r.activePackModal.selectedIndices.every(i => i >= 0));
    assert.equal(Game.confirmPackPicks(r, meta).ok, true);
  }
  function play(r) {
    const stage = Game.getStageConfig(r.stageIndex);
    const shift = new Engine.ShiftSession(r, stage, Game.getActiveBossBlindsForStage(r, stage));
    for (let tick = 0; tick < 5000 && !shift.finished; tick++) shift.step(0.05);
    assert.ok(shift.won);
    Game.settleShiftEnd(r, meta, shift);
    return shift;
  }

  assert.ok(run.collectorOptions.includes("col_01"));
  Game.selectCollectorAndStart(run, "col_01");
  select(run, ["goo_03", "spi_04"]);
  const cards = Object.values(run.board).flat().filter(Boolean);
  run.board = {
    showcase: [cards.find(u => u.id === "goo_03"), null, null],
    stage: [cards.find(u => u.id === "spi_04"), null, null],
    backstage: [null, null, null]
  };
  play(run);
  assert.equal(Souvenirs.offers(run).find(x => x.id === "rookies").active, false);

  function next(id) {
    const r = structuredClone(run);
    assert.equal(Souvenirs.claim(r, id), true);
    Game.advanceToNextStagePrep(r);
    const index = r.shelf.findIndex(o => o?.subType === "general" && o.k === 2);
    assert.equal(Game.buyShelfPack(r, index).ok, true);
    select(r, ["swt_04", "neu_01"]);
    r.board.showcase[1] = r.hand.shift();
    r.board.stage[1] = r.hand.shift();
    assert.equal(Souvenirs.owned(r)[0].active, true);
    return play(r);
  }
  const badge = next("rookies");
  const coins = next("tokens");
  assert.ok(badge.elapsed < coins.elapsed);
  assert.equal(coins.sideHustleGold - badge.sideHustleGold, 1);
});
