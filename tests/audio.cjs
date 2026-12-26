// node --test tests/audio.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const source = require("node:fs").readFileSync(require.resolve("../public/audio.js"), "utf8");

function install(AudioContext, webkitAudioContext) {
  const window = { AudioContext, webkitAudioContext };
  vm.runInNewContext(source, { window });
  return window.SFX;
}

// The fake audio clock advances only when the test advances it. Record the
// schedules, including late cancellation of delayed voices, without a speaker.
function studio() {
  const plan = [];
  const param = () => ({
    setValueAtTime(v) {this.value=v;},
    exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}
  });
  const out = {connect() {},disconnect() {}};
  const voice = () => {
    const item = {...out, frequency:param(),
      start(at) {this.at=at; plan.push(this);},
      stop(at) {this.until=at;}
    };
    return item;
  };
  const clock = {
    currentTime:0, sampleRate:8000, state:"running",
    createGain:()=>({...out,gain:param()}),
    createBuffer:()=>({getChannelData:()=>new Float32Array(8000)}),
    createBiquadFilter:()=>({...out,frequency:param(),Q:param()}),
    createBufferSource:voice,createOscillator:voice
  };
  const fx = install(null, function () {return clock;});
  return {fx,plan,clock};
}

test("without Web Audio or with a blocked constructor, actions stay usable", () => {
  for (const AudioContext of [undefined, class {constructor() {throw Error("unavailable");}}]) {
    const fx = install(AudioContext);
    fx.unlock();
    fx.startShift(6,true);
    fx.tick("showcase",500);
    fx.cue("train");
    fx.endShift();
    fx.clockOutWin();
    fx.fail();
    fx.setMuted(true);
    assert.equal(fx.isMuted(),true);
  }
});

test("entrances distinguish six boss districts, wrapping through endless, and preserve the result sound", () => {
  const entrance = (district,boss) => {
    const {fx,plan} = studio();
    fx.startShift(district,boss);
    const event = JSON.stringify(plan.map(o=>[o.frequency.value,o.at,o.until]));
    fx.endShift();
    const first = plan.length;
    fx.clockOutWin();
    assert.ok(plan.length>first && plan.slice(first).some(o=>o.until>.2));
    return event;
  };
  const openings=Array.from({length:6},(_,i)=>entrance(i+1,true));
  assert.equal(new Set([...openings,entrance(1,false)]).size,7);
  assert.equal(openings[0],entrance(7,true));
});

test("rapid shift events have bounded polyphony and real-time cooldowns", () => {
  const {fx,clock,plan}=studio();
  fx.startShift(3,true);
  clock.currentTime=1;
  const before = plan.length;
  for (let i=0;i<100;i++) fx.tick("backstage",i);
  assert.equal(plan.length,before+1);
  clock.currentTime+=.11;
  fx.tick("showcase",500);
  assert.equal(plan.length,before+2);
  for (const kind of ["relay","light","train","encore","surge","finale"]) {
    const start=plan.length;
    fx.cue(kind,0);
    const after=plan.length;
    assert.ok(after>start,kind);
    for(let i=0;i<60;i++) fx.cue(kind,2);
    assert.equal(plan.length,after);
  }
  for(let i=0;i<100;i++) {fx.emergency();fx.milestone();fx.tick("stage");}
  assert.ok(plan.length<=32);
});

test("pause, mute and ending a shop cut pending sounds without replaying them", () => {
  const {fx,clock,plan}=studio();
  fx.startShift(6,true);
  clock.currentTime=.03;
  assert.ok(plan.some(v=>v.at>clock.currentTime));
  fx.pauseShift(true);
  assert.ok(plan.every(v=>v.until<=clock.currentTime+.01));
  const pausedCount=plan.length;
  fx.cue("encore",1);
  fx.milestone();
  assert.equal(plan.length,pausedCount);
  fx.pauseShift(false);
  assert.equal(plan.length,pausedCount);
  fx.cue("encore",1);
  assert.ok(plan.length>pausedCount);
  fx.setMuted(true);
  assert.ok(plan.every(v=>v.until<=clock.currentTime+.01));
  const mutedCount=plan.length;
  fx.cue("encore",1);
  fx.setMuted(false);
  fx.endShift();
  fx.cue("relay",1);
  assert.equal(plan.length,mutedCount);
  fx.fail();
  assert.ok(plan.length>mutedCount);
});
