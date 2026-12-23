"use strict";
// 3D Miniature Diorama & Stitched Split Playmat Engine for Pack Monsters
const Board = (() => {
  const TAU = Math.PI * 2;
  const clamp = (x, l = 0, h = 1) => Math.min(h, Math.max(l, x));

  // Preload authentic 3D miniature diorama textures sliced from the 3D concept artwork
  const imgs = { top: null, bot: null, wood: null };
  function loadImg(src) {
    if (typeof Image === 'undefined') return null;
    const im = new Image();
    im.decoding = 'async';
    im.src = src;
    return im;
  }
  imgs.top = loadImg('art/board_top_midnight.webp');
  imgs.bot = loadImg('art/board_bot_midnight.webp');
  imgs.wood = loadImg('art/board_wood_strip.webp');

  const THEMES = {
    midnight: {
      id: 'midnight', name: '午夜奇蹟卡屋', sub: '3D 微縮小火車・摩天輪・發光運河水車', badge: '🚂',
      bg: '#2c1c6e', matA: '#2f1e42', matB: '#1d1633', seamA: '#ff52a8', seamB: '#48f0ff',
      stitch: '#c9b4ff42', swatch: '#8b5cf6', tint: null, waterTint: '#63ffe0'
    },
    river: {
      id: 'river', name: '翡翠水岸夜景', sub: '青藍月夜微縮水車運河・深海鎖邊墊', badge: '🌊',
      bg: '#163d5c', matA: '#162b4a', matB: '#101f38', seamA: '#38e8ff', seamB: '#6effc8',
      stitch: '#8be9ff44', swatch: '#0ea5e9', tint: 'rgba(12, 78, 128, 0.22)', waterTint: '#5ef5ff'
    },
    clockwork: {
      id: 'clockwork', name: '琥珀暖燈工坊', sub: '復古黃銅暖燈微縮街景・工業藍圖墊', badge: '⚙️', faction: 'clockwork',
      bg: '#472a1c', matA: '#2e2230', matB: '#1c1524', seamA: '#ffae38', seamB: '#ffe270',
      stitch: '#f7c87348', swatch: '#f97316', tint: 'rgba(135, 68, 14, 0.22)', waterTint: '#ffd36b'
    },
    goo: {
      id: 'goo', name: '果凍光泡水岸', sub: '薄荷綠發光果凍運河・氣泡鎖邊墊', badge: '🟢', faction: 'goo',
      bg: '#154234', matA: '#14332d', matB: '#0c2122', seamA: '#4ade80', seamB: '#5ef5d8',
      stitch: '#86efac42', swatch: '#22c55e', tint: 'rgba(16, 110, 62, 0.2)', waterTint: '#7dff9e'
    },
    sweet: {
      id: 'sweet', name: '草莓霓虹甜夜', sub: '粉彩微縮街燈・草莓紫鎖邊對戰墊', badge: '🍬', faction: 'sweet',
      bg: '#59204a', matA: '#421c3c', matB: '#28122b', seamA: '#ff6eb8', seamB: '#ffd166',
      stitch: '#fbb6ce48', swatch: '#f472b6', tint: 'rgba(150, 32, 102, 0.22)', waterTint: '#ff99d6'
    },
    spirit: {
      id: 'spirit', name: '怪談紫月夜河', sub: '幽冥靛紫燈籠河岸・靈紋鎖邊墊', badge: '👻', faction: 'spirit',
      bg: '#281854', matA: '#261745', matB: '#160d2e', seamA: '#c084fc', seamB: '#67e8f9',
      stitch: '#d8b4fe42', swatch: '#a855f7', tint: 'rgba(72, 24, 148, 0.24)', waterTint: '#d896ff'
    },
    dino: {
      id: 'dino', name: '翡翠叢林夜谷', sub: '暖橘營火微縮溪谷・軍綠鎖邊墊', badge: '🦖', faction: 'dino',
      bg: '#173d30', matA: '#1c3329', matB: '#11211d', seamA: '#34d399', seamB: '#fb923c',
      stitch: '#6ee7b742', swatch: '#10b981', tint: 'rgba(16, 86, 56, 0.22)', waterTint: '#6fffb0'
    },
    arcade: {
      id: 'arcade', name: '賽博街機霓虹', sub: '電競青紫微縮夜景・網格鎖邊墊', badge: '👾', faction: 'arcade',
      bg: '#122f59', matA: '#122245', matB: '#0a142c', seamA: '#22d3ee', seamB: '#e879f9',
      stitch: '#67e8f944', swatch: '#06b6d4', tint: 'rgba(10, 62, 138, 0.24)', waterTint: '#46f0ff'
    },
    dicefolk: {
      id: 'dicefolk', name: '幸運霓虹夜市', sub: '桃紅金光微縮樂園・絲絨鎖邊墊', badge: '🎲', faction: 'dicefolk',
      bg: '#521a47', matA: '#3b193d', matB: '#230f2b', seamA: '#f472b6', seamB: '#fde047',
      stitch: '#f9a8d446', swatch: '#ec4899', tint: 'rgba(135, 22, 92, 0.2)', waterTint: '#ffe066'
    },
    dragon: {
      id: 'dragon', name: '流金龍焰錦標賽', sub: '熾紅流金暖光微縮桌・黑金鎖邊墊', badge: '🔥', faction: 'dragon',
      bg: '#4d191e', matA: '#361620', matB: '#1f0b14', seamA: '#f97316', seamB: '#fde047',
      stitch: '#fcd34d4a', swatch: '#ef4444', tint: 'rgba(148, 32, 20, 0.24)', waterTint: '#ffb84d'
    }
  };

  const ORDER = ['midnight', 'river', 'clockwork', 'goo', 'sweet', 'spirit', 'dino', 'arcade', 'dicefolk', 'dragon'];

  function dominantFaction(units) {
    if (!Array.isArray(units) || typeof C === 'undefined') return null;
    const tally = {};
    for (const u of units) {
      if (!u?.id || !C[u.id]) continue;
      const f = C[u.id].faction;
      const w = (u.holo ? 2 : 1) + (C[u.id].tier >= 4 ? 0.5 : 0);
      tally[f] = (tally[f] || 0) + (f === 'neutral' ? w * 0.45 : w);
    }
    let best = null, score = 0;
    for (const [f, v] of Object.entries(tally)) {
      if (v > score) { best = f; score = v; }
    }
    if (!best) return null;
    return best === 'neutral' ? 'midnight' : (THEMES[best] ? best : 'midnight');
  }

  function normalizeMat(val) {
    if (!val || val === 'auto' || String(val).startsWith('#')) return 'auto';
    if (val === 'train') return 'midnight';
    return THEMES[val] ? val : 'auto';
  }

  function resolvePair(playerUnits, enemyUnits, day = 1) {
    const pref = normalizeMat(typeof meta !== 'undefined' ? meta.mat : 'auto');
    const split = typeof meta !== 'undefined' ? meta.splitMat !== false : true;
    const playerDom = dominantFaction(playerUnits);
    const enemyDom = dominantFaction(enemyUnits);

    const bot = pref === 'auto' ? (playerDom || 'midnight') : pref;
    let top = bot;
    if (split) {
      top = enemyDom || (bot === 'midnight' ? 'river' : 'midnight');
    }
    return { top, bot, split: top !== bot };
  }

  function shopBgColor(val) {
    const k = normalizeMat(val);
    return k === 'auto' ? '#2c1c6e' : THEMES[k].bg;
  }

  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
  }

  function drawCover(g, img, x, y, w, h, alignY = 0.5) {
    if (!img || !img.complete || !img.naturalWidth) return false;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale, dh = ih * scale;
    const dx = x + (w - dw) * 0.5;
    const dy = y + (h - dh) * alignY;
    g.drawImage(img, dx, dy, dw, dh);
    return { dx, dy, dw, dh };
  }

  function glow(g, x, y, r, inner, outer) {
    const grad = g.createRadialGradient(x, y, 0.5, x, y, r);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.45, outer);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }

  // Subtle realistic ambient lighting & water overlays anchored precisely to the 3D artwork
  function paintTopAmbient(g, fit, theme, st) {
    if (!fit) return;
    const { dx, dy, dw, dh } = fit, t = st.t, pulse = st.pulse;
    const px = u => dx + u * dw, py = v => dy + v * dh;

    g.save();
    g.globalCompositeOperation = 'lighter';

    // 1) Subtle rotating golden fairy-light glints along the 3D Ferris Wheel rim
    const fcx = px(0.84), fcy = py(0.44), fr = dw * 0.082;
    for (let i = 0; i < 6; i++) {
      const a = t * 0.48 + (i * TAU) / 6;
      const lx = fcx + Math.cos(a) * fr, ly = fcy + Math.sin(a) * fr;
      const alpha = 0.28 + 0.2 * Math.sin(t * 2.4 + i) + pulse * 0.25;
      glow(g, lx, ly, dw * 0.022, `rgba(255,244,195,${clamp(alpha)})`, `rgba(255,186,92,${clamp(alpha * 0.45)})`);
    }

    // 2) Warm breathing miniature streetlamps & card-shop window lights
    const lamps = [[0.435, 0.355], [0.58, 0.42], [0.728, 0.47], [0.132, 0.725], [0.882, 0.72]];
    for (let i = 0; i < lamps.length; i++) {
      const b = 0.22 + 0.1 * Math.sin(t * 2.2 + i * 1.3) + pulse * 0.18;
      glow(g, px(lamps[i][0]), py(lamps[i][1]), dw * 0.042, `rgba(255,238,175,${clamp(b)})`, 'rgba(255,172,72,0.08)');
    }

    // 3) Subtle locomotive headlight cone & gentle drifting steam puffs on the 3D toy train
    const tx = px(0.39), ty = py(0.65);
    glow(g, tx, ty, dw * 0.048, `rgba(255,245,195,${0.25 + pulse * 0.28})`, 'rgba(255,198,90,0.06)');
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.42 + i * 0.33) % 1;
      const sx = px(0.355) - p * dw * 0.055;
      const sy = py(0.56) - p * dh * 0.16 + Math.sin(p * 5 + i) * 2;
      g.fillStyle = `rgba(255, 246, 232, ${(1 - p) * 0.26})`;
      g.beginPath(); g.arc(sx, sy, (2.2 + p * 5.5) * (dw / 390), 0, TAU); g.fill();
    }
    g.restore();

    if (theme.tint) {
      g.fillStyle = theme.tint;
      g.fillRect(dx, dy, dw, dh);
    }
  }

  function paintBotAmbient(g, fit, theme, st) {
    if (!fit) return;
    const { dx, dy, dw, dh } = fit, t = st.t, pulse = st.pulse;
    const px = u => dx + u * dw, py = v => dy + v * dh;

    g.save();
    // 1) Gentle shimmering water current highlights drifting across the 3D turquoise canal
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const u = ((t * (0.045 + (i % 3) * 0.015) + i * 0.17) % 0.92) + 0.04;
      const v = 0.25 + (i % 4) * 0.075;
      const x = px(u), y = py(v), len = dw * (0.045 + (i % 3) * 0.02);
      const grad = g.createLinearGradient(x - len, y, x + len, y);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(185,255,248,0.22)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = grad;
      g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(x - len, y); g.lineTo(x + len, y); g.stroke();
    }

    // 2) Subtle glowing iridescent resin bubbles drifting slowly along the 3D canal
    for (let i = 0; i < 6; i++) {
      const u = ((t * (0.022 + (i % 3) * 0.008) + i * 0.19) % 0.86) + 0.07;
      const v = 0.28 + Math.sin(t * 1.1 + i * 1.7) * 0.06 + (i % 2) * 0.08;
      const br = (2.6 + (i % 3) * 1.8) * (dw / 390);
      g.fillStyle = 'rgba(180,255,240,0.16)';
      g.strokeStyle = 'rgba(225,255,252,0.42)';
      g.lineWidth = 1;
      g.beginPath(); g.arc(px(u), py(v), br, 0, TAU); g.fill(); g.stroke();
    }

    // 3) Sparkling splash droplets & ripple right at the 3D wooden waterwheel (u=0.555, v=0.62)
    const wx = px(0.555), wy = py(0.58);
    for (let k = 0; k < 4; k++) {
      const p = (t * 1.9 + k * 0.25) % 1;
      g.fillStyle = `rgba(210, 255, 252, ${(1 - p) * 0.55})`;
      g.beginPath();
      g.arc(wx + (k % 2 ? 1 : -1) * p * 10, wy - Math.sin(p * Math.PI) * 5, 2.2 * (1 - p * 0.4), 0, TAU);
      g.fill();
    }

    // 4) Canal impact resonance ripple on heavy hits
    if (pulse > 0.04) {
      const rr = (1 - pulse) * dw * 0.22 + 8;
      g.strokeStyle = `rgba(170, 255, 245, ${pulse * 0.55})`;
      g.lineWidth = 1.8;
      g.beginPath();
      g.ellipse(px(0.5), py(0.36), rr, rr * 0.28, 0, 0, TAU);
      g.stroke();
    }

    // 5) Warm breathing canal streetlamps
    const lamps = [[0.295, 0.23], [0.455, 0.23], [0.735, 0.23], [0.39, 0.58], [0.62, 0.58]];
    for (let i = 0; i < lamps.length; i++) {
      const b = 0.2 + 0.09 * Math.sin(t * 2.1 + i * 1.4) + pulse * 0.16;
      glow(g, px(lamps[i][0]), py(lamps[i][1]), dw * 0.036, `rgba(255,235,170,${clamp(b)})`, 'rgba(255,175,70,0.06)');
    }
    g.restore();

    if (theme.tint) {
      g.fillStyle = theme.tint;
      g.fillRect(dx, dy, dw, dh);
    }
  }

  function paintPlaymat(g, W, pm, topT, botT, st) {
    const { x, y, w, h } = pm;
    const midY = y + h * 0.5;

    // Soft elevated 3D drop shadow onto walnut desk
    g.fillStyle = 'rgba(0, 0, 0, 0.56)';
    rrect(g, x, y + 3.5, w, h, 14);
    g.fill();

    g.save();
    rrect(g, x, y, w, h, 14);
    g.clip();

    // Matte rubber TCG playmat gradient (matches board_03 smooth plum-to-indigo fabric)
    const gTop = g.createLinearGradient(0, y, 0, midY);
    gTop.addColorStop(0, topT.matA);
    gTop.addColorStop(1, topT.matB);
    g.fillStyle = gTop;
    g.fillRect(x, y, w, h * 0.5 + 1);

    const gBot = g.createLinearGradient(0, midY, 0, y + h);
    gBot.addColorStop(0, botT.matB);
    gBot.addColorStop(1, botT.matA);
    g.fillStyle = gBot;
    g.fillRect(x, midY, w, h * 0.5 + 1);

    // Subtle neoprene fabric micro-weave + edge vignette
    const vig = g.createRadialGradient(x + w * 0.5, midY, w * 0.15, x + w * 0.5, midY, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(255,255,255,0.04)');
    vig.addColorStop(1, 'rgba(6,4,14,0.34)');
    g.fillStyle = vig;
    g.fillRect(x, y, w, h);

    // Temporary Battle Scars on the playmat
    for (const sc of st.scars) {
      const sx = x + sc.rx * w, sy = y + sc.ry * h;
      g.save();
      g.globalAlpha = sc.a;
      if (sc.kind === 'ice') {
        g.strokeStyle = '#7ddfff'; g.lineWidth = 1.5;
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3 + sc.rot;
          g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(ang) * sc.r, sy + Math.sin(ang) * sc.r * 0.7); g.stroke();
        }
      } else {
        const sg = g.createRadialGradient(sx, sy, 2, sx, sy, sc.r);
        sg.addColorStop(0, sc.kind === 'venom' ? 'rgba(130,255,70,0.35)' : 'rgba(8,4,18,0.55)');
        sg.addColorStop(0.6, sc.color + '38');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sg;
        g.beginPath(); g.ellipse(sx, sy, sc.r * 1.25, sc.r * 0.72, sc.rot, 0, TAU); g.fill();
      }
      g.restore();
    }

    // Signature luminous horizontal neon center battle seam (exact board_03 pink -> cyan glow!)
    const seamGrad = g.createLinearGradient(x, midY, x + w, midY);
    seamGrad.addColorStop(0, topT.seamA);
    seamGrad.addColorStop(0.5, '#c7b8ff');
    seamGrad.addColorStop(1, botT.seamB);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.24 + st.pulse * 0.35;
    g.strokeStyle = seamGrad;
    g.lineWidth = 10 + st.pulse * 6;
    g.beginPath(); g.moveTo(x + 2, midY); g.lineTo(x + w - 2, midY); g.stroke();
    g.globalAlpha = 0.85 + st.pulse * 0.15;
    g.lineWidth = 2.2 + st.pulse * 1.4;
    g.beginPath(); g.moveTo(x + 2, midY); g.lineTo(x + w - 2, midY); g.stroke();
    g.restore();
    g.restore();

    // Crisp outer playmat edge + fine realistic stitched seam
    rrect(g, x, y, w, h, 14);
    g.strokeStyle = '#0b0816';
    g.lineWidth = 2.2;
    g.stroke();

    g.save();
    g.setLineDash([3.5, 3.5]);
    rrect(g, x + 4.5, y + 4.5, w - 9, h - 9, 10);
    g.strokeStyle = botT.stitch;
    g.lineWidth = 1.15;
    g.stroke();
    g.restore();
  }

  let session = { t: 0, pulse: 0, scars: [] };
  function resetSession() {
    session = { t: 0, pulse: 0, scars: [] };
  }

  function create(mat, topId, botId) {
    const canvas = mat.querySelector('canvas.dioramaLayer');
    const playmat = mat.querySelector('.playmat');
    if (!canvas || !playmat) return null;
    const g = canvas.getContext('2d');
    const topT = THEMES[topId] || THEMES.midnight;
    const botT = THEMES[botId] || THEMES.midnight;
    const st = {
      w: 0, h: 0, pm: { x: 8, y: 70, w: 300, h: 220 },
      get t() { return session.t; }, set t(v) { session.t = v; },
      get pulse() { return session.pulse; }, set pulse(v) { session.pulse = v; },
      get scars() { return session.scars; },
      last: 0, raf: 0, dead: false
    };
    const isReduced = () => !!(typeof meta !== 'undefined' && meta.reduced);

    function draw() {
      if (!st.w || !st.h) return;
      const { w: W, h: H, pm } = st;
      g.clearRect(0, 0, W, H);

      // Authentic walnut tabletop base (tiled from 3D concept art wood texture)
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#3a241c');
      bg.addColorStop(0.5, '#4b2f24');
      bg.addColorStop(1, '#311e18');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      if (imgs.wood && imgs.wood.complete && imgs.wood.naturalWidth) {
        const pat = g.createPattern(imgs.wood, 'repeat');
        if (pat) { g.save(); g.globalAlpha = 0.62; g.fillStyle = pat; g.fillRect(0, 0, W, H); g.restore(); }
      }

      // Top 3D Recessed Diorama Bay (Train, Card Shop, Ferris Wheel)
      const topH = Math.max(0, pm.y - 4);
      if (topH >= 24) {
        g.save();
        g.beginPath(); g.rect(0, 0, W, topH); g.clip();
        const fitTop = drawCover(g, imgs.top, 0, 0, W, topH, 0.55);
        paintTopAmbient(g, fitTop, topT, st);
        // Bottom walnut rim lip shadow
        const lip = g.createLinearGradient(0, topH - 8, 0, topH);
        lip.addColorStop(0, 'rgba(0,0,0,0)'); lip.addColorStop(1, 'rgba(12,6,8,0.65)');
        g.fillStyle = lip; g.fillRect(0, topH - 8, W, 8);
        g.restore();
      }

      // Bottom 3D Recessed Diorama Bay (Glowing Canal, Bridges, Shops, Waterwheel)
      const botY = pm.y + pm.h + 4;
      const botH = Math.max(0, H - botY);
      if (botH >= 24) {
        g.save();
        g.beginPath(); g.rect(0, botY, W, botH); g.clip();
        const fitBot = drawCover(g, imgs.bot, 0, botY, W, botH, 0.45);
        paintBotAmbient(g, fitBot, botT, st);
        // Top walnut rim lip shadow
        const lip = g.createLinearGradient(0, botY, 0, botY + 8);
        lip.addColorStop(0, 'rgba(12,6,8,0.65)'); lip.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = lip; g.fillRect(0, botY, W, 8);
        g.restore();
      }

      // Central 3D Stitched Playmat
      paintPlaymat(g, W, pm, topT, botT, st);
    }

    function measure(shouldDraw = true) {
      const r = mat.getBoundingClientRect();
      const pr = playmat.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      const cw = Math.round(r.width * dpr);
      const ch = Math.round(r.height * dpr);
      st.w = r.width; st.h = r.height;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      st.pm = { x: pr.left - r.left, y: pr.top - r.top, w: pr.width, h: pr.height };
      if (shouldDraw) draw();
    }

    function loop(now) {
      if (st.dead) return;
      const dt = st.last ? Math.min(0.05, (now - st.last) / 1000) : 0.016;
      st.last = now;
      if (!isReduced()) st.t += dt;
      st.pulse *= Math.pow(0.08, dt);
      if (st.pulse < 0.005) st.pulse = 0;
      for (const sc of st.scars) sc.a = Math.max(0.14, sc.a - dt * 0.06);
      draw();
      st.raf = requestAnimationFrame(loop);
    }

    function impact(kind = 'hit', xPx = null, yPx = null, color = '#ffe344') {
      st.pulse = Math.max(st.pulse, kind === 'finisher' ? 1 : 0.8);
      const { pm } = st;
      if (pm.w > 0 && pm.h > 0) {
        const rx = xPx != null ? clamp((xPx - pm.x) / pm.w, 0.12, 0.88) : 0.25 + Math.random() * 0.5;
        const ry = yPx != null ? clamp((yPx - pm.y) / pm.h, 0.15, 0.85) : 0.35 + Math.random() * 0.3;
        st.scars.push({
          kind, rx, ry,
          r: (kind === 'finisher' ? 28 : 18) + Math.random() * 8,
          rot: Math.random() * TAU, a: 0.72, color
        });
        if (st.scars.length > 6) st.scars.shift();
      }
    }

    function destroy() {
      st.dead = true;
      cancelAnimationFrame(st.raf);
    }

    measure(true);
    st.raf = requestAnimationFrame(loop);
    return { measure, impact, destroy, top: topT, bot: botT };
  }

  return { THEMES, ORDER, normalizeMat, resolvePair, shopBgColor, create, resetSession };
})();
