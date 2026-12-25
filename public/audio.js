// WebAudio Procedural ASMR & Arcade Sound Synthesizer + Haptics (Zero external audio assets)
(function () {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function vibrate(ms) {
    if (!muted && navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (_) {}
    }
  }

  function tone(freq, dur, type = "sine", gainVal = 0.12, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gainVal, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur = 0.12, gainVal = 0.14, bandFreq = 1800, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(bandFreq, t0);
    filter.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(t0);
  }

  let lastTickSoundAt = 0;

  window.SFX = {
    setMuted(m) { muted = !!m; },
    isMuted() { return muted; },
    unlock() { ensureCtx(); },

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

    shutterOpen() {
      noiseBurst(0.26, 0.14, 750, 0);
      tone(180, 0.25, "sawtooth", 0.07, 0, 360);
      tone(440, 0.16, "triangle", 0.10, 0.20, 880);
      vibrate(25);
    },

    tick(zone, combo = 0) {
      const now = performance.now();
      if (now - lastTickSoundAt < 48) return; // prevent audio overload at 4x speed
      lastTickSoundAt = now;
      const semitone = Math.min(24, Math.floor(combo / 4));
      const mult = Math.pow(2, semitone / 12);
      if (zone === "showcase") {
        tone(440 * mult, 0.065, "triangle", 0.085, 0, 520 * mult);
      } else if (zone === "stage") {
        tone(587 * mult, 0.06, "sine", 0.07, 0, 740 * mult);
      } else {
        tone(330 * mult, 0.05, "square", 0.035, 0);
      }
    },

    milestone() {
      [587, 740, 880, 1175].forEach((f, i) => tone(f, 0.14, "square", 0.07, i * 0.05));
      vibrate(20);
    },

    emergency() {
      [440, 554, 659, 880, 1108].forEach((f, i) => tone(f, 0.15, "sawtooth", 0.09, i * 0.04));
      vibrate([25, 25, 40]);
    },

    clockOutWin() {
      noiseBurst(0.10, 0.14, 2600, 0);
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.24, "triangle", 0.13, 0.04 + i * 0.07));
      vibrate([30, 40, 60]);
    },

    fail() {
      [330, 294, 247, 196].forEach((f, i) => tone(f, 0.24, "sawtooth", 0.09, i * 0.11));
      vibrate([50, 40, 80]);
    }
  };
})();
