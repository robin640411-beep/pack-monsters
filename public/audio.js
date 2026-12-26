// One-shot Web Audio effects. The audio clock stays at real time even at 8x.
(function () {
  "use strict";
  let ctx, output, noise;
  let muted = false, playing = false, paused = false;
  let boss = false, district = 1;
  const voices = new Set();
  const next = new Map();
  const pitch = [1, .86, 1.1, .94, .79, 1.04];

  function ensureCtx() {
    if (muted || paused) return null;
    try {
      if (!ctx || ctx.state === "closed") {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        const c = new AC();
        output = c.createGain();
        output.gain.value = .82;
        if (c.createDynamicsCompressor) {
          const limiter = c.createDynamicsCompressor();
          limiter.threshold.value = -9;
          limiter.knee.value = 6;
          limiter.ratio.value = 10;
          limiter.attack.value = .003;
          limiter.release.value = .13;
          output.connect(limiter);
          limiter.connect(c.destination);
        } else output.connect(c.destination);
        noise = null;
        ctx = c;
      }
      if (ctx.state === "suspended" || ctx.state === "interrupted") ctx.resume()?.catch(() => {});
      return ctx;
    } catch (_) {
      // A browser without audio permission must still be able to run the shop.
      return null;
    }
  }

  function vibrate(ms) {
    if (muted || paused) return;
    try { window.navigator?.vibrate?.(ms); } catch (_) {}
  }

  // Fade active sources, including ones queued with a delay. The result sound
  // can then start immediately without an old effect returning after unmute.
  function silence() {
    next.clear();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const voice of voices) {
      const g = voice.envelope.gain;
      const level = g.value;
      g.cancelScheduledValues(t);
      g.setValueAtTime(level,t);
      g.linearRampToValueAtTime(0,t+.008);
      voice.source.stop(t+.009);
    }
    voices.clear();
  }

  function play(c, source, duration, level, delay, pan, filter, attack) {
    const t = c.currentTime + delay;
    const envelope = c.createGain();
    const voice = {source, envelope};
    const at = t + Math.min(attack, duration*.65);
    envelope.gain.value = 0;
    envelope.gain.setValueAtTime(0,t);
    envelope.gain.linearRampToValueAtTime(level,at);
    envelope.gain.exponentialRampToValueAtTime(.0001,t+duration);
    if (filter) { source.connect(filter); filter.connect(envelope); }
    else source.connect(envelope);
    const panner = pan && c.createStereoPanner ? c.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = pan;
      envelope.connect(panner);
      panner.connect(output);
    } else envelope.connect(output);
    voices.add(voice);
    source.onended = () => {
      voices.delete(voice);
      source.disconnect();
      filter?.disconnect();
      envelope.disconnect();
      panner?.disconnect();
    };
    source.start(t);
    source.stop(t + duration + .005);
  }

  function tone(freq, dur, type = "sine", level = .12, delay = 0, slideTo = null, pan = 0, attack = .008) {
    const c = ensureCtx();
    if (!c || voices.size >= 32) return;
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq,c.currentTime + delay);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo,c.currentTime + delay + dur);
    play(c,osc,dur,level,delay,pan,null,attack);
  }

  // All short bursts share a single mono noise buffer, with separate resonators.
  function noiseBurst(dur, level, bandFreq, delay = 0, pan = 0, attack = .005) {
    const c = ensureCtx();
    if (!c || voices.size >= 32) return;
    if (!noise) {
      noise = c.createBuffer(1,c.sampleRate,c.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
    }
    const source = c.createBufferSource();
    source.buffer = noise;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = bandFreq;
    filter.Q.value = 1.1;
    play(c,source,dur,level,delay,pan,filter,attack);
  }

  // An accented cue reserves a brief pocket of quiet from automatic card ticks.
  function admit(key, spacing, quiet = 0) {
    if (!playing) return false;
    const c = ensureCtx();
    if (!c || c.currentTime < (next.get(key) || 0)) return false;
    const now = c.currentTime;
    next.set(key,now+spacing);
    if (quiet) next.set("tick",Math.max(next.get("tick") || 0,now+quiet));
    return true;
  }

  function impact(hz, delay = 0) {
    tone(hz,.31,"sine",.17,delay,55);
    noiseBurst(.15,.12,860,delay);
  }

  function whistle(delay) {
    noiseBurst(.4,.115,1760,delay,0,.075);
    tone(480,.36,"triangle",.057,delay,362,-.15,.055);
    tone(615,.32,"sine",.05,delay,460,.15,.055);
  }

  function bossEntrance() {
    impact(155 * pitch[district-1]);
    switch (district) {
      case 1: // Old market: spinning brass token and metal latch.
        tone(790,.41,"triangle",.09,.065,735,-.2);
        tone(1710,.2,"sine",.043,.065,1540,.2);
        noiseBurst(.12,.16,2450,.29);
        tone(264,.17,"triangle",.12,.29,152);
        break;
      case 2: // Underground: two interlocking gears, then a motor spinning up.
        noiseBurst(.14,.24,890,.065,-.4);
        noiseBurst(.13,.21,1210,.16,.4);
        tone(96,.42,"triangle",.125,.15,446,0,.14);
        break;
      case 3: // Arcade: a scanning pulse and a laser return.
        tone(220,.19,"triangle",.11,.045,1130,-.28);
        tone(1070,.31,"sine",.1,.2,170,.28);
        tone(1105,.22,"sine",.045,.2,188);
        break;
      case 4: // Pier: submerged ping with a soft, spatial echo.
        noiseBurst(.56,.16,530,0,0,.21);
        tone(632,.45,"sine",.12,.06,566,-.38);
        tone(632,.46,"sine",.052,.27,566,.38);
        break;
      case 5: // Station: wheels meeting rails, followed by a steam whistle.
        tone(180,.1,"triangle",.15,.09,102,-.25);
        tone(210,.1,"triangle",.125,.19,94,.25);
        whistle(.21);
        break;
      case 6: // Dome: a rolling swell with twin floor impacts.
        noiseBurst(.67,.24,1160,0,0,.31);
        tone(130,.5,"triangle",.12,.065,535,0,.21);
        impact(218,.34);
        tone(1135,.32,"sine",.06,.345,1350);
        break;
    }
    vibrate([24,45,30]);
  }

  function startShift(ante, isBoss) {
    silence();
    playing = true;
    paused = false;
    district = Number.isInteger(ante) && ante>0 ? (ante-1)%6 + 1 : 1;
    boss = !!isBoss;
    if (!ensureCtx()) return;
    next.set("tick",ctx.currentTime + (boss ? .31 : .16));
    if (boss) return bossEntrance();
    noiseBurst(.24,.145,775);
    tone(184,.22,"triangle",.11,0,342);
    tone(450*pitch[district-1],.18,"sine",.09,.14,850);
    vibrate(20);
  }

  window.SFX = {
    setMuted(m) {
      muted = !!m;
      if (muted) {
        silence();
        try { window.navigator?.vibrate?.(0); } catch (_) {}
      }
    },
    isMuted() { return muted; },
    unlock() { ensureCtx(); },
    startShift,
    shutterOpen() { startShift(1,false); },
    pauseShift(value) {
      if (!playing) return;
      paused = !!value;
      if (paused) silence();
      else ensureCtx();
    },
    endShift() {
      silence();
      playing = paused = false;
      // Keep the venue until the result cue has played.
    },

    click() {
      tone(520, 0.045, "triangle", 0.07, 0, 680);
    },

    coin() {
      tone(1046, 0.07, "sine", 0.10, 0);
      tone(1568, 0.14, "sine", 0.11, 0.055);
      vibrate(10);
    },

    foilSwell() {
      noiseBurst(0.22, 0.11, 3200, 0);
      tone(220, 0.22, "sawtooth", 0.05, 0, 440);
      vibrate(15);
    },

    packPop(maxTier = 1, isGod = false) {
      noiseBurst(0.16, 0.22, 1400, 0);
      tone(150, 0.11, "triangle", 0.20, 0, 65);
      const notes = isGod
        ? [523, 659, 784, 1046, 1318, 1568]
        : [523, 659, 784, 1046, 1318].slice(0, Math.min(5, maxTier + 1));
      notes.forEach((n, idx) => tone(n, 0.18, "triangle", 0.10, 0.04 + idx * 0.055));
      vibrate(maxTier >= 4 || isGod ? [25, 30, 40] : 25);
    },

    stickerSlap() {
      noiseBurst(0.08, 0.12, 4200, 0);
      tone(340, 0.08, "triangle", 0.13, 0.05, 760);
      vibrate(15);
    },

    snackEat() {
      tone(420, 0.07, "sine", 0.12, 0, 620);
      tone(580, 0.09, "sine", 0.12, 0.08, 880);
      vibrate(12);
    },

    holoEvolve() {
      [392, 494, 587, 784, 988, 1175].forEach((f, i) => {
        tone(f, 0.26, "triangle", 0.11, i * 0.065);
      });
      vibrate([20, 40, 50]);
    },

    stamp() {
      tone(140, 0.16, "sawtooth", 0.18, 0, 52);
      noiseBurst(0.11, 0.16, 900, 0);
      tone(880, 0.22, "triangle", 0.11, 0.06, 1320);
      vibrate(35);
    },

    tick(zone, combo = 0) {
      if (!admit("tick",.098)) return;
      const scale = pitch[district-1] * (boss ? .84 : 1) * (1 + Math.min(6,Math.floor(combo/25))*.055);
      if (zone === "showcase") tone(475*scale,.094,"triangle",.057,0,683*scale);
      else if (zone === "stage") tone(694*scale,.112,"sine",.045,0,897*scale);
      else tone(258*scale,.083,"triangle",.055,0,120*scale);
    },

    cue(kind, col) {
      const pan = col === 0 ? -.44 : col === 2 ? .44 : 0;
      const f = (boss ? 285 : 336) * pitch[district-1];
      switch (kind) {
        case "relay":
          if (!admit(kind,.36,.11)) return;
          tone(f,.1,"triangle",.064,0,f*1.65,pan);
          tone(f*1.8,.145,"sine",.061,.055,f*2.4,pan);
          break;
        case "light":
          if (!admit(kind,.48,.085)) return;
          noiseBurst(.055,.075,1940,0,pan);
          tone(f*2.65,.24,"sine",.064,.013,f*3.18,pan);
          break;
        case "train":
          if (!admit(kind,.85,.22)) return;
          whistle(0);
          break;
        case "encore":
          if (!admit(kind,.12,.23)) return;
          tone(176,.25,"sine",.14,0,72,pan);
          tone(f,.18,"triangle",.102,0,f*2.5,pan);
          tone(f*1.45,.24,"triangle",.093,.105,f*3,pan);
          noiseBurst(.22,.098,2050,.05,pan,.06);
          vibrate(18);
          break;
        case "surge":
          if (!admit(kind,.65,.21)) return;
          noiseBurst(.32,.135,1950,0,pan,.12);
          tone(156,.26,"triangle",.103,0,865,pan,.085);
          tone(810,.17,"sine",.067,.16,285,pan);
          break;
        case "finale":
          if (!admit(kind,1.2,.35)) return;
          noiseBurst(.46,.18,1010,0,0,.2);
          tone(f*.7,.37,"triangle",.09,0,f*1.6,0,.17);
          impact(170,.22);
          tone(f*2,.33,"sine",.08,.23,f*1.75);
          break;
      }
    },

    milestone() {
      if (!admit("milestone",.32,.18)) return;
      const f = (boss ? 435 : 585)*pitch[district-1];
      tone(f,.165,"triangle",.08,0,f*1.35);
      tone(f*1.7,.22,"sine",.074,.075,f*1.85);
      vibrate(14);
    },

    emergency() {
      if (!admit("emergency",.38,.22)) return;
      tone(256,.25,"triangle",.14,0,1070);
      noiseBurst(.24,.15,1340,.035,0,.06);
      tone(970,.19,"sine",.09,.14,780);
      vibrate([25,25,40]);
    },

    clockOutWin() {
      const f = (boss ? 605 : 792)*pitch[district-1];
      if (boss) {
        impact(235);
        noiseBurst(.52,.18,1760,.048,0,.19);
        tone(f*.5,.45,"triangle",.105,.042,f*1.7,0,.115);
      }
      tone(f,.28,"triangle",.108,.055,f*1.25,-.2);
      tone(f*1.55,.42,"sine",.105,.17,f*1.62,.2);
      vibrate([30,40,45]);
    },

    fail() {
      const f = (boss ? 272 : 360)*pitch[district-1];
      tone(f,.42,"triangle",.122,0,76);
      tone(f*.97,.23,"sine",.065,.02,134);
      if (boss) {
        noiseBurst(.41,.18,570,.09,0,.14);
        impact(147,.23);
      }
      vibrate([32,36,48]);
    }
  };
})();
