// Run with a single-file build or public/index.html. SNAP_DIR saves all 18 live scenes.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const url = pathToFileURL(process.argv[2] || "卡包怪物_v5.2_午夜巡遊.html").href;

async function prepare(page, index) {
  await page.evaluate(startStage => {
    const meta = Game.loadMeta();
    const run = Game.createRunDraft("sandbox", {collectorId:"col_01", seedStr:"PM-000042", startStage});
    Game.popActivePack(run);
    run.activePackModal.selectedIndices = [0,1];
    if (!Game.confirmPackPicks(run, meta).ok) throw Error("Starter pack failed");
    while (run.pendingHoloQueue.length) {
      if (!Game.chooseHoloTrait(run, meta, run.pendingHoloQueue[0].choices[0])) throw Error("Holo failed");
    }
  }, index);
  await page.reload();
  await page.waitForSelector("#btn-start-shift");
}

async function check(page, district, shop) {
  const id = district + "-" + shop;
  const boss = shop === 3;
  await prepare(page, (district-1)*3 + shop-1);
  await page.evaluate(() => {
    window.calls = [];
    for (const name of ["startShift", "cue", "pauseShift"]) {
      const fn = SFX[name];
      SFX[name] = (...args) => { calls.push([name, ...args]); return fn.apply(SFX, args); };
    }
  });
  await page.tap("#btn-start-shift");
  const arena = page.locator(".arena");
  const floor = arena.locator("canvas.shift-floor");
  await floor.waitFor();
  assert.equal(await arena.getAttribute("data-district"), String(district), id);
  assert.equal(await arena.getAttribute("data-pattern"), String((district-1)*3+shop-1), id);
  assert.equal(await arena.evaluate(el=>el.classList.contains("is-boss")), boss, id);
  assert.deepEqual(await page.evaluate(()=>calls[0]), ["startShift", district, boss], id);
  assert.equal(await floor.evaluate(el=>getComputedStyle(el).pointerEvents), "none", id);
  // Hide portraits just for the pixel comparison so their timers cannot fake floor movement.
  const frame = () => floor.screenshot({style:".arena .zones-board { visibility:hidden !important }"});
  const first = await frame();
  await page.waitForTimeout(200);
  assert.ok(!first.equals(await frame()), "Static floor " + id);
  if (process.env.SNAP_DIR) await page.screenshot({path:path.join(process.env.SNAP_DIR, "floor-"+id+".png")});
  await page.tap("#pause-shift");
  const frozen = await frame();
  await page.waitForTimeout(200);
  assert.ok(frozen.equals(await frame()), "Floor still moving during pause " + id);
  assert.equal(await page.locator(".boss-ticket.now").count(), Number(boss), id);
  for (const selector of [".boss-rule","#shift-score-now","#pause-shift","[data-speed='8']"]) {
    assert.ok(await page.locator(selector).evaluate(el => {
      const b = el.getBoundingClientRect();
      return b.top >= 0 && b.bottom <= innerHeight && el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    }), "Covered " + selector + " in " + id);
  }
  await page.locator(".arena .work-slot:has(.unit-card)").first().tap();
  await page.tap("#shift-inspector-slot button");
  if (id === "1-2") {
    await page.tap("#pause-shift");
    await page.tap(".boss-panel");
    await page.waitForSelector("#app.paused .arena");
    const pausedMap = await floor.evaluate(c=>c.toDataURL());
    await page.waitForTimeout(250);
    assert.ok(await floor.evaluate((c,pixels)=>c.toDataURL()===pixels,pausedMap));
    await page.tap(".route-dialog header button");
    await page.waitForSelector("#app:not(.paused) .arena");
    await page.waitForTimeout(120);
    assert.ok(await floor.evaluate((c,pixels)=>c.toDataURL()!==pixels,pausedMap));
  }
  if (id === "6-3") {
    for (const muted of [true, false]) {
      await page.tap("#shift-mute");
      assert.equal(await page.evaluate(()=>SFX.isMuted()), muted);
      assert.equal(await page.getAttribute("#shift-mute","aria-pressed"), String(muted));
    }
    await page.tap('[data-speed="8"]');
    await page.tap("#pause-shift");
    const btn = page.locator("[data-encore]:enabled").first();
    await btn.waitFor();
    const lane = Number(await btn.getAttribute("data-encore"));
    await btn.tap();
    const calls = await page.evaluate(()=>window.calls);
    for (const kind of ["light","train","relay","encore"]) {
      assert.ok(calls.some(([name,k,col])=>name==="cue" && k===kind && (k!=="encore" || col===lane)), "Missing cue "+kind);
    }
    assert.deepEqual(calls.filter(([n])=>n==="pauseShift").map(c=>c[1]), [true,false]);
  }
  console.log(id, "✓");
}

(async () => {
  const browser = await chromium.launch({channel:"chrome", headless:true});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true,
      hasTouch:true, offline:true, serviceWorkers:"block", reducedMotion:"no-preference"});
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", e=>errors.push(e.message));
    page.on("requestfailed", r=>errors.push(r.url().slice(0,80)));
    await page.goto(url);
    await page.waitForSelector("#btn-start-new");
    for (let district=1; district<=6; district++) {
      for (const shop of [1,2,3]) await check(page, district, shop);
    }
    await prepare(page, 17);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.tap("#btn-start-shift");
    await page.waitForSelector(".arena.reduced-fx.is-boss");
    const snapshot = () => page.locator("canvas.shift-floor").evaluate(canvas=>canvas.toDataURL());
    const still = await snapshot();
    await page.waitForTimeout(250);
    assert.equal(still === await snapshot(), true, "Background drifted with motion reduction");
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.reload();
    await page.tap("#btn-prep-menu");
    await page.tap("#btn-tog-fx");
    await page.reload();
    await page.tap("#btn-start-shift");
    await page.waitForSelector(".arena.reduced-fx.is-boss");
    await page.tap("#pause-shift");
    assert.deepEqual(errors, []);
    console.log("Reduced effects persist after reload ✓");
  } finally { await browser.close(); }
})().catch(err=>{ console.error(err); process.exitCode=1; });
