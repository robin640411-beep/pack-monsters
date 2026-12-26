// Optional UI check. Use Playwright with a local Chrome and a single-file build as the argument.
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = pathToFileURL(process.argv[2] || "卡包怪物_v5.2_午夜巡遊.html").href;
const sizes = [[390,844],[360,667],[320,568],[430,932],[1366,860]];
async function check(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<800,hasTouch:true,serviceWorkers:"block",offline:true});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("requestfailed",r=>errors.push(r.url().slice(0,80)));
  page.setDefaultTimeout(10000);
  const tap=selector=>page.locator(selector).first().tap();
  try {
    await page.goto(url);
    await page.waitForSelector("#btn-start-new");
    await tap("[data-mode=sandbox]");
    await page.selectOption("#sb-stage","17");
    await page.fill("#sb-seed","PM-000042");
    await tap("#btn-start-new");
    await tap("#btn-tap-foil");
    await tap('[data-pick-idx="0"]');
    await tap('[data-pick-idx="1"]');
    await tap("#btn-confirm-picks");
    await page.waitForSelector("#btn-start-shift");
    assert.equal(await page.locator(".zones-board .unit-name-strip").count(),9);
    await tap("#btn-start-shift");
    await tap("#pause-shift");
    const snap = async name => {
      if(process.env.SNAP_DIR) await page.screenshot({path:path.join(process.env.SNAP_DIR,"pm52-"+width+"-"+name+".png")});
    };
    await page.waitForTimeout(250);
    await snap("arena");
    const report=await page.evaluate(()=>{
      const $=sel=>document.querySelector(sel);
      const cards=[...document.querySelectorAll(".zones-board .unit-card")];
      const failures=[];
      const rect=el=>el.getBoundingClientRect();
      for (const [index,card] of cards.entries()) {
        const stats=[...card.querySelectorAll(".shift-stats span")];
        if (card.querySelector(".mini-star,.sticker-stack,.unit-name-strip") || stats.length!==2 || !card.querySelector("img").naturalWidth) failures.push("card "+index);
        if (stats.some(b=>!b.innerText || b.scrollWidth>b.clientWidth+1)) failures.push("missing value "+index);
        if (rect(stats[0]).right>rect(stats[1]).left) failures.push("badges intersect "+index);
        const another=cards[index+1];
        if(another && index%3!==2 && rect(stats[1]).right>rect(another.querySelector(".badge-power")).left) failures.push("neighbors overlap "+index);
      }
      const board=rect($(".zones-board")),actions=rect($(".shift-controls")), frame=rect($(".arena"));
      if(Math.abs(board.x + board.width/2 - innerWidth/2)>1 || Math.abs(board.y+board.height/2 - frame.y-frame.height/2)>1) failures.push("grid off center");
      return {count:cards.length,board:Math.round(board.height),portrait:Math.round(rect(cards[0]).width),
        bottom:Math.round(actions.bottom),overflow:document.body.scrollWidth>innerWidth,
        boss:rect($(".boss-rule")).top,failures};
    });
    console.log(width,report);
    assert.equal(report.count,9);
    assert.equal(report.overflow,false);
    assert.ok(report.bottom<=height && report.boss>0);
    assert.deepEqual(report.failures,[]);
    await tap("#shift-slot-stage-1");
    assert.ok((await page.locator("#shift-inspector-slot").innerText()).includes(await page.locator("#shift-slot-stage-1 img").getAttribute("alt")));
    await tap("#shift-inspector-slot button");
    await tap('[data-speed="8"]');
    await tap("#pause-shift");
    await page.waitForFunction(()=>!!document.querySelector("[data-encore]:enabled"));
    await snap("inplay");
    await tap("[data-encore]:enabled");
    assert.equal(await page.locator(".arena .unit-name-strip,.arena .float-pop").count(),0);
    assert.deepEqual(errors,[]);
  } finally {await page.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
  const results=await Promise.allSettled(sizes.map(s=>check(browser,...s)));
  for (const r of results) if(r.status==="rejected"){console.error(r.reason);process.exitCode=1}
 } finally {await browser.close()}
})();
