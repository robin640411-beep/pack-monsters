"use strict";
// Living Toy Diorama & Split Playmat Engine for Pack Monsters
const Board = (() => {
  const TAU = Math.PI * 2;
  const clamp = (x, l = 0, h = 1) => Math.min(h, Math.max(l, x));

  const THEMES = {
    river: {
      id: 'river', name: '滴膠水車小鎮', sub: '水車小屋・樹脂河漂船・燈塔碼頭', badge: '🌊',
      bg: '#1c3b68', matA: '#172b4d', matB: '#12213d', seam: '#52f0ff', stitch: '#9be7ff66',
      swatch: '#1ea8c4', pattern: 'waves'
    },
    clockwork: {
      id: 'clockwork', name: '黃銅發條工坊', sub: '咬合齒輪・往復活塞・玩具白煙', badge: '⚙️', faction: 'clockwork',
      bg: '#4b2d1c', matA: '#2c2238', matB: '#1d1629', seam: '#ffae38', stitch: '#f7ca7466',
      swatch: '#f97316', pattern: 'blueprint'
    },
    train: {
      id: 'train', name: '午夜單軌卡店', sub: '扭蛋小火車・摩天輪・果凍噴泉池', badge: '🚂', faction: 'neutral',
      bg: '#3826a0', matA: '#351a5c', matB: '#1e103d', seam: '#ff69c4', stitch: '#d4b8ff55',
      swatch: '#a855f7', pattern: 'stripes'
    },
    goo: {
      id: 'goo', name: '果凍扭蛋水槽', sub: '透明果凍流・滾動扭蛋・上浮光泡', badge: '🟢', faction: 'goo',
      bg: '#164a38', matA: '#12382f', matB: '#0c2624', seam: '#6dff7d', stitch: '#9dffad55',
      swatch: '#22c55e', pattern: 'bubbles'
    },
    sweet: {
      id: 'sweet', name: '草莓糖漿運河', sub: '棒棒糖水車・餅乾小船・漂浮馬卡龍', badge: '🍬', faction: 'sweet',
      bg: '#66224e', matA: '#4a1b3f', matB: '#2d122d', seam: '#ff85c8', stitch: '#ffc4e55c',
      swatch: '#f472b6', pattern: 'candy'
    },
    spirit: {
      id: 'spirit', name: '怪談燈籠夜河', sub: '月光暗河・鬼火紙船・輕晃提燈', badge: '👻', faction: 'spirit',
      bg: '#2b1b59', matA: '#26174d', matB: '#160d33', seam: '#be7dff', stitch: '#d8b4fe55',
      swatch: '#8b5cf6', pattern: 'runes'
    },
    dino: {
      id: 'dino', name: '盒玩恐龍溪谷', sub: '軟膠火山煙圈・化石吊車・叢林木筏', badge: '🦖', faction: 'dino',
      bg: '#164536', matA: '#1a382c', matB: '#112620', seam: '#ff9436', stitch: '#6ee7b755',
      swatch: '#10b981', pattern: 'hazard'
    },
    arcade: {
      id: 'arcade', name: '像素街機光流', sub: '8-bit 像素船・等化器光柱・霓虹網格', badge: '👾', faction: 'arcade',
      bg: '#10345c', matA: '#10244a', matB: '#09152e', seam: '#3bfcff', stitch: '#67e8f955',
      swatch: '#06b6d4', pattern: 'grid'
    },
    dicefolk: {
      id: 'dicefolk', name: '幸運霓虹拉霸', sub: '迷你幸運轉盤・壓克力多面骰・跑馬燈', badge: '🎲', faction: 'dicefolk',
      bg: '#591c4a', matA: '#3e1842', matB: '#260f2e', seam: '#ffe047', stitch: '#fda4d455',
      swatch: '#ec4899', pattern: 'diamonds'
    },
    dragon: {
      id: 'dragon', name: '流金星象熔河', sub: '熾金熔岩河・燙金星象儀・彩虹金箔', badge: '🔥', faction: 'dragon',
      bg: '#571c1c', matA: '#3b1521', matB: '#220b15', seam: '#ffae2b', stitch: '#fcd34d5c',
      swatch: '#ef4444', pattern: 'scales'
    }
  };

  const ORDER = ['river', 'clockwork', 'train', 'goo', 'sweet', 'spirit', 'dino', 'arcade', 'dicefolk', 'dragon'];
  const FALLBACK_PAIRS = [['river', 'clockwork'], ['train', 'river'], ['clockwork', 'train']];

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
    return best && THEMES[best === 'neutral' ? 'train' : best] ? (best === 'neutral' ? 'train' : best) : null;
  }

  function normalizeMat(val) {
    if (!val || val === 'auto' || String(val).startsWith('#')) return 'auto';
    return THEMES[val] ? val : 'auto';
  }

  function resolvePair(playerUnits, enemyUnits, day = 1) {
    const pref = normalizeMat(typeof meta !== 'undefined' ? meta.mat : 'auto');
    const split = typeof meta !== 'undefined' ? meta.splitMat !== false : true;
    const playerDom = dominantFaction(playerUnits);
    const enemyDom = dominantFaction(enemyUnits);
    const pair = FALLBACK_PAIRS[Math.abs((day || 1) - 1) % FALLBACK_PAIRS.length];

    const bot = pref === 'auto' ? (playerDom || pair[0]) : pref;
    let top = bot;
    if (split) {
      top = enemyDom || (bot === pair[1] ? pair[0] : pair[1]);
      if (top === bot && pref === 'auto') {
        const idx = (ORDER.indexOf(bot) + 1 + ((day || 1) % 3)) % ORDER.length;
        top = ORDER[idx];
      }
    }
    return { top, bot, split: top !== bot };
  }

  function shopBgColor(val) {
    const k = normalizeMat(val);
    return k === 'auto' ? '#322296' : THEMES[k].bg;
  }

  // --- Shared primitive helpers ---
  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
  }

  function woodFrame(g, W, y0, h, isTop) {
    const bg = g.createLinearGradient(0, y0, 0, y0 + h);
    bg.addColorStop(0, isTop ? '#2a1714' : '#1b0f14');
    bg.addColorStop(0.5, '#3b211a');
    bg.addColorStop(1, isTop ? '#1b0f14' : '#2a1714');
    g.fillStyle = bg;
    g.fillRect(0, y0, W, h);
    // Subtle wood grain lines
    g.strokeStyle = 'rgba(255, 198, 145, 0.06)';
    g.lineWidth = 1;
    for (let y = y0 + 5; y < y0 + h; y += 7) {
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(W * 0.35, y + 1.5, W * 0.7, y - 1.5, W, y);
      g.stroke();
    }
  }

  function beginBay(g, W, y0, h, padX, padY, bgFill, rimColor = '#7d5034') {
    const x = padX, y = y0 + padY, w = W - padX * 2, bh = Math.max(20, h - padY * 2);
    // Recessed bevel shadow
    rrect(g, x - 1, y - 1, w + 2, bh + 2, 11);
    g.fillStyle = '#0e0712';
    g.fill();
    rrect(g, x, y, w, bh, 10);
    g.fillStyle = bgFill;
    g.fill();
    g.save();
    rrect(g, x, y, w, bh, 10);
    g.clip();
    return { x, y, w, h: bh, rimColor };
  }

  function endBay(g, bay) {
    // Inner top/bottom cast shadow from walnut tabletop lip
    const topSh = g.createLinearGradient(0, bay.y, 0, bay.y + 12);
    topSh.addColorStop(0, 'rgba(6, 3, 12, 0.62)');
    topSh.addColorStop(1, 'rgba(6, 3, 12, 0)');
    g.fillStyle = topSh;
    g.fillRect(bay.x, bay.y, bay.w, 12);

    const botSh = g.createLinearGradient(0, bay.y + bay.h - 10, 0, bay.y + bay.h);
    botSh.addColorStop(0, 'rgba(6, 3, 12, 0)');
    botSh.addColorStop(1, 'rgba(6, 3, 12, 0.5)');
    g.fillStyle = botSh;
    g.fillRect(bay.x, bay.y + bay.h - 10, bay.w, 10);
    g.restore();

    // Crisp rim outline
    rrect(g, bay.x, bay.y, bay.w, bay.h, 10);
    g.strokeStyle = bay.rimColor;
    g.lineWidth = 1.6;
    g.stroke();
    rrect(g, bay.x - 1, bay.y - 1, bay.w + 2, bay.h + 2, 11);
    g.strokeStyle = '#0a0714';
    g.lineWidth = 1.6;
    g.stroke();
  }

  function glowDot(g, x, y, r, inner, outer) {
    const grad = g.createRadialGradient(x, y, 0.5, x, y, r);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.45, outer);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }

  function drawGear(g, cx, cy, outerR, teeth, angle, fill, rim, holeR) {
    g.save();
    g.translate(cx, cy);
    g.rotate(angle);
    const innerR = outerR * 0.77;
    g.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i * Math.PI) / teeth;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 1.8;
    g.strokeStyle = '#120a1c';
    g.stroke();

    g.beginPath();
    g.arc(0, 0, innerR * 0.7, 0, TAU);
    g.strokeStyle = rim;
    g.lineWidth = 2.2;
    g.stroke();

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * holeR, Math.sin(a) * holeR);
      g.lineTo(Math.cos(a) * innerR * 0.68, Math.sin(a) * innerR * 0.68);
      g.strokeStyle = rim;
      g.lineWidth = 2.6;
      g.stroke();
    }

    g.beginPath();
    g.arc(0, 0, holeR, 0, TAU);
    g.fillStyle = '#1d152c';
    g.fill();
    g.lineWidth = 1.8;
    g.strokeStyle = '#120a1c';
    g.stroke();
    g.restore();
  }

  function drawWaterwheel(g, cx, cy, r, angle, wood = '#b76e38', blade = '#eb9f54') {
    g.save();
    g.translate(cx, cy);
    g.rotate(angle);
    for (let i = 0; i < 8; i++) {
      g.save();
      g.rotate((i * Math.PI) / 4);
      g.fillStyle = blade;
      g.strokeStyle = '#130b1d';
      g.lineWidth = 1.4;
      rrect(g, -2.5, -r, 5, r * 2, 2);
      g.fill(); g.stroke();
      g.fillStyle = wood;
      rrect(g, -4.5, -r - 1.5, 9, 4.5, 1.5);
      g.fill(); g.stroke();
      g.restore();
    }
    g.beginPath();
    g.arc(0, 0, r * 0.72, 0, TAU);
    g.strokeStyle = wood;
    g.lineWidth = 3.5;
    g.stroke();
    g.beginPath();
    g.arc(0, 0, r * 0.72, 0, TAU);
    g.strokeStyle = '#130b1d';
    g.lineWidth = 1.2;
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 4.2, 0, TAU);
    g.fillStyle = '#ffe066';
    g.fill();
    g.stroke();
    g.restore();
  }

  function drawBoat(g, x, y, sc, bob, sail, hull, dir = 1) {
    g.save();
    g.translate(x, y + bob);
    g.scale(sc * dir, sc);
    g.strokeStyle = 'rgba(255,255,255,0.42)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(-16, 2); g.quadraticCurveTo(-24, 5, -31, 2);
    g.moveTo(-15, -2); g.quadraticCurveTo(-22, -5, -28, -2.5);
    g.stroke();

    g.fillStyle = hull;
    g.strokeStyle = '#120b1f';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(15, 0);
    g.quadraticCurveTo(5, 8.5, -12, 6.5);
    g.lineTo(-15, 0);
    g.lineTo(-12, -6.5);
    g.quadraticCurveTo(5, -8.5, 15, 0);
    g.closePath();
    g.fill(); g.stroke();

    g.fillStyle = '#f5d096';
    g.beginPath();
    g.ellipse(-1, 0, 8.2, 4, 0, 0, TAU);
    g.fill();

    g.fillStyle = sail;
    g.beginPath();
    g.moveTo(4, -8.5);
    g.quadraticCurveTo(9.5, 0, 4, 8.5);
    g.quadraticCurveTo(-1, 0, 4, -8.5);
    g.closePath();
    g.fill(); g.stroke();

    g.beginPath();
    g.arc(2, 0, 2, 0, TAU);
    g.fillStyle = '#3b2012';
    g.fill();
    g.restore();
  }

  // --- 10 Living Diorama Bay Renderers (Top & Bottom Variants) ---
  function drawRiver(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, pulse = st.pulse;
    const sc = clamp(h / 78, 0.58, 1.25);

    if (isTop) {
      // Cozy mossy embankments along upper & lower shores
      g.fillStyle = '#1f4a36';
      g.fillRect(x, y, w, h * 0.34);
      g.fillRect(x, y + h * 0.72, w, h * 0.28);
      // Cute miniature round bushes along shores
      for (const [fx, fy, r, c] of [[0.42, 0.14, 7, '#2d7a4f'], [0.48, 0.17, 5, '#3b9b63'], [0.62, 0.14, 6, '#2d7a4f'], [0.35, 0.88, 6, '#2d7a4f'], [0.58, 0.9, 7, '#3b9b63'], [0.92, 0.86, 6, '#2d7a4f']]) {
        g.fillStyle = c; g.strokeStyle = '#120b1f'; g.lineWidth = 1.4;
        g.beginPath(); g.arc(x + w * fx, y + h * fy, r * sc, 0, TAU); g.fill(); g.stroke();
      }
      const ry = y + h * 0.25, rh = h * 0.56;
      const wg = g.createLinearGradient(0, ry, 0, ry + rh);
      wg.addColorStop(0, '#0f5c78');
      wg.addColorStop(0.48, '#1faac7');
      wg.addColorStop(1, '#106682');
      g.fillStyle = wg;
      g.beginPath();
      g.moveTo(x, ry);
      g.bezierCurveTo(x + w * 0.3, ry - 5, x + w * 0.68, ry + 6, x + w, ry - 1);
      g.lineTo(x + w, ry + rh);
      g.bezierCurveTo(x + w * 0.65, ry + rh + 5, x + w * 0.32, ry + rh - 5, x, ry + rh + 1);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(155, 246, 255, 0.38)';
      g.lineWidth = 1.6;
      g.stroke();

      // Current streaks
      for (let i = 0; i < 11; i++) {
        const sp = 20 + (i % 3) * 10;
        const wx = x + ((t * sp + i * 51) % (w + 60)) - 30;
        const wy = ry + 6 + ((i * 17) % Math.max(8, rh - 10));
        g.strokeStyle = i % 2 ? 'rgba(205,252,255,0.34)' : 'rgba(255,255,255,0.18)';
        g.lineWidth = 1.7;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(wx, wy);
        g.lineTo(wx + 16 + (i % 3) * 7, wy + Math.sin(t * 2 + i) * 1.2);
        g.stroke();
      }

      if (pulse > 0.03) {
        const r = (1 - pulse) * 70 + 8;
        g.strokeStyle = `rgba(175,255,255,${pulse * 0.72})`;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(x + w * 0.54, ry + rh * 0.5, r, r * 0.3, 0, 0, TAU);
        g.stroke();
      }

      // Drifting toy boats
      const b1 = x + ((t * 24) % (w + 76)) - 38;
      drawBoat(g, b1, ry + rh * 0.56, 0.82 * sc, Math.sin(t * 3) * 1.5, '#fff7d6', '#e06c4e', 1);
      const b2 = x + ((t * 17 + w * 0.52) % (w + 76)) - 38;
      drawBoat(g, b2, ry + rh * 0.35, 0.62 * sc, Math.cos(t * 2.6) * 1.2, '#ffa4cc', '#4eb882', 1);

      // Left mossy shore + Watermill House
      const mx = x + w * 0.16, my = y + h * 0.35;
      g.fillStyle = '#2d7a4f';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      g.beginPath();
      g.ellipse(mx, my + 7 * sc, 38 * sc, 21 * sc, 0, 0, TAU);
      g.fill(); g.stroke();

      // Spinning waterwheel + splash
      const wx = mx + 31 * sc, wy = ry + rh * 0.25;
      for (let k = 0; k < 4; k++) {
        const p = (t * 2.6 + k * 0.25) % 1;
        g.fillStyle = `rgba(225,255,255,${(1 - p) * 0.78})`;
        g.beginPath();
        g.arc(wx + p * 16 * sc, wy + 4 * sc - Math.sin(p * Math.PI) * 4 * sc, 2.3 * sc * (1 - p * 0.4), 0, TAU);
        g.fill();
      }
      drawWaterwheel(g, wx, wy, 15.5 * sc, t * (1.45 + pulse * 1.5));

      // Mill house roof
      g.save();
      g.translate(mx - 2 * sc, my);
      g.scale(sc, sc);
      g.fillStyle = '#c85a3a';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 2.2;
      rrect(g, -25, -16, 46, 30, 6);
      g.fill(); g.stroke();
      g.strokeStyle = '#f49564';
      g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(-21, -1); g.lineTo(17, -1); g.stroke();
      const gl = 0.78 + 0.22 * Math.sin(t * 3.1);
      g.fillStyle = `rgba(255,226,105,${gl})`;
      rrect(g, -14, 6, 12, 6, 2);
      g.fill();
      g.strokeStyle = '#120b1f'; g.lineWidth = 1.3; g.stroke();
      g.fillStyle = '#755c58';
      rrect(g, 7, -13, 8, 8, 2);
      g.fill(); g.stroke();
      g.restore();

      // Arched wooden bridge on right
      const bx = x + w * 0.77;
      g.fillStyle = '#9c6034';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      rrect(g, bx - 14 * sc, ry - 5, 28 * sc, rh + 10, 4);
      g.fill(); g.stroke();
      g.strokeStyle = '#d49557';
      g.lineWidth = 1.3;
      for (let p = 0; p < 5; p++) {
        const py = ry + (p + 0.5) * (rh / 5);
        g.beginPath(); g.moveTo(bx - 11 * sc, py); g.lineTo(bx + 11 * sc, py); g.stroke();
      }
      glowDot(g, bx + 12 * sc, ry - 3, 12 * sc, '#fff4a8', 'rgba(255,196,54,0.45)');
      glowDot(g, bx + 12 * sc, ry + rh + 3, 12 * sc, '#fff4a8', 'rgba(255,196,54,0.45)');
    } else {
      // Bottom: Downstream canal + mossy lower bank + lotus lantern + wooden dock & rotating lighthouse
      g.fillStyle = '#1f4a36';
      g.fillRect(x, y, w, h);
      for (const [fx, fy, r, c] of [[0.08, 0.86, 7, '#2d7a4f'], [0.15, 0.89, 5, '#3b9b63'], [0.42, 0.88, 6.5, '#2d7a4f'], [0.52, 0.9, 5, '#3b9b63']]) {
        g.fillStyle = c; g.strokeStyle = '#120b1f'; g.lineWidth = 1.4;
        g.beginPath(); g.arc(x + w * fx, y + h * fy, r * sc, 0, TAU); g.fill(); g.stroke();
      }
      const ry = y + h * 0.14, rh = h * 0.62;
      const wg = g.createLinearGradient(0, ry, 0, ry + rh);
      wg.addColorStop(0, '#125c7a');
      wg.addColorStop(1, '#1e96b3');
      g.fillStyle = wg;
      g.fillRect(x, ry, w, rh);

      for (let i = 0; i < 8; i++) {
        const wx = x + w - ((t * (17 + (i % 3) * 7) + i * 63) % (w + 50)) + 15;
        const wy = ry + 6 + (i * 11) % Math.max(8, rh - 10);
        g.strokeStyle = 'rgba(210,250,255,0.28)';
        g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + 16, wy); g.stroke();
      }

      if (pulse > 0.03) {
        const r = (1 - pulse) * 60 + 8;
        g.strokeStyle = `rgba(175,255,255,${pulse * 0.65})`;
        g.lineWidth = 1.8;
        g.beginPath();
        g.ellipse(x + w * 0.42, ry + rh * 0.5, r, r * 0.3, 0, 0, TAU);
        g.stroke();
      }

      // Floating toy boat sailing left
      const b3 = x + w - ((t * 16 + w * 0.25) % (w + 70)) + 30;
      drawBoat(g, b3, ry + rh * 0.46, 0.72 * sc, Math.sin(t * 2.8) * 1.3, '#c8f7ff', '#d97736', -1);

      // Lily pads
      for (const [fx, fy, r] of [[0.18, 0.35, 6.5], [0.24, 0.68, 5], [0.6, 0.36, 6]]) {
        const px = x + w * fx + Math.sin(t + fx * 12) * 1.2, py = ry + rh * fy;
        g.fillStyle = '#38a86b';
        g.strokeStyle = '#120b1f';
        g.lineWidth = 1.3;
        g.beginPath();
        g.arc(px, py, r * sc, 0.3, TAU - 0.2);
        g.lineTo(px, py);
        g.closePath();
        g.fill(); g.stroke();
      }

      // Floating glowing lotus water-lantern
      const lx = x + w - ((t * 12) % (w + 46)) + 18;
      const ly = ry + rh * 0.62 + Math.sin(t * 2.4) * 1.6;
      glowDot(g, lx, ly, 14 * sc, '#fff7bd', 'rgba(255,156,96,0.48)');
      g.fillStyle = '#ff98b9';
      g.beginPath(); g.arc(lx, ly, 4 * sc, 0, TAU); g.fill();
      g.fillStyle = '#fff9c4';
      g.beginPath(); g.arc(lx, ly, 1.8 * sc, 0, TAU); g.fill();

      // Right wooden pier + rotating lighthouse beam
      const dx = x + w * 0.85, dy = y + h * 0.54;
      g.fillStyle = '#8a532d';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      rrect(g, dx - 34 * sc, dy - 14 * sc, 60 * sc, 24 * sc, 4);
      g.fill(); g.stroke();

      g.save();
      g.translate(dx + 2 * sc, dy - 2 * sc);
      g.rotate(t * 1.15);
      const beam = g.createLinearGradient(0, 0, 56 * sc, 0);
      beam.addColorStop(0, `rgba(255,242,148,${0.44 + pulse * 0.35})`);
      beam.addColorStop(1, 'rgba(255,242,148,0)');
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(56 * sc, -14 * sc); g.lineTo(56 * sc, 14 * sc);
      g.closePath();
      g.fill();
      g.restore();

      g.fillStyle = '#ef4444';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      g.beginPath(); g.arc(dx + 2 * sc, dy - 2 * sc, 9 * sc, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#fff5b8';
      g.beginPath(); g.arc(dx + 2 * sc, dy - 2 * sc, 4 * sc, 0, TAU); g.fill();
    }
  }

  function drawClockwork(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, a = st.gear, pulse = st.pulse;
    const sc = clamp(h / 76, 0.58, 1.25);
    const cy = y + h * 0.52;

    // Subtle brass blueprint grid inside mechanical bay
    g.strokeStyle = 'rgba(245, 198, 105, 0.08)';
    g.lineWidth = 1;
    for (let gx = x + 16; gx < x + w; gx += 20) {
      g.beginPath(); g.moveTo(gx, y); g.lineTo(gx, y + h); g.stroke();
    }

    if (isTop) {
      drawGear(g, x + w * 0.16, cy + 4 * sc, 27 * sc, 12, a * 0.85, '#d48d36', '#ffe099', 7 * sc);
      drawGear(g, x + w * 0.31, cy - 6 * sc, 20 * sc, 9, -a * (12 / 9) * 0.85 + 0.32, '#eb6b34', '#ffb885', 5.5 * sc);
      drawGear(g, x + w * 0.49, cy + 7 * sc, 31 * sc, 14, a * (12 / 14) * 0.85 + 0.12, '#c89b3c', '#fff0b3', 8 * sc);
      drawGear(g, x + w * 0.67, cy - 5 * sc, 22 * sc, 10, -a * (12 / 10) * 0.85 + 0.2, '#2f9699', '#8bf2f0', 5.5 * sc);
      drawGear(g, x + w * 0.83, cy + 5 * sc, 25 * sc, 12, a * 0.85, '#d97a2b', '#ffd08a', 6.5 * sc);

      // Reciprocating brass piston bar
      const px = Math.sin(a * 1.65) * 12 * sc;
      g.fillStyle = '#f5c76b';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      rrect(g, x + w * 0.24 + px, cy - 16 * sc, w * 0.32, 6.5 * sc, 3);
      g.fill(); g.stroke();

      // Copper steam vent puffing round white toy smoke
      const vx = x + w * 0.91, vy = y + h * 0.26;
      for (let i = 0; i < 4; i++) {
        const p = (t * (0.65 + pulse * 0.4) + i * 0.25) % 1;
        g.fillStyle = `rgba(248, 244, 255, ${(1 - p) * (0.55 + pulse * 0.3)})`;
        g.beginPath();
        g.arc(vx - p * 20 * sc, vy - p * 9 * sc + Math.sin(p * 6) * 2, (3.5 + p * 7.5) * sc, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#c46a34';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      g.beginPath(); g.arc(vx, vy, 6 * sc, 0, TAU); g.fill(); g.stroke();
    } else {
      // Lower bay: conveyor belt + rolling brass capsules + flywheel + vacuum tubes
      const bw = w * 0.48, bx = x + 14;
      g.fillStyle = '#252038';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      rrect(g, bx, cy - 10 * sc, bw, 20 * sc, 6);
      g.fill(); g.stroke();
      for (let i = 0; i < 8; i++) {
        const rx = bx + 4 + ((t * 26 + i * 22) % Math.max(10, bw - 10));
        g.fillStyle = '#4e456e';
        g.fillRect(rx, cy - 7 * sc, 4, 14 * sc);
      }
      for (let k = 0; k < 2; k++) {
        const cx = bx + 8 + ((t * 26 + k * bw * 0.5) % Math.max(10, bw - 16));
        g.fillStyle = k ? '#5bf5ff' : '#ffbf3f';
        g.strokeStyle = '#120b1f';
        g.lineWidth = 1.6;
        g.beginPath(); g.arc(cx, cy, 5.8 * sc, 0, TAU); g.fill(); g.stroke();
      }

      drawGear(g, x + w * 0.69, cy, 23 * sc, 10, -a * 1.15, '#d48d36', '#ffe099', 6.5 * sc);
      drawGear(g, x + w * 0.85, cy + 2 * sc, 17 * sc, 8, a * (10 / 8) * 1.15, '#f97316', '#ffd29d', 4.5 * sc);

      for (let i = 0; i < 3; i++) {
        const tx = x + w * 0.54 + i * 11 * sc, ty = y + h * 0.24;
        const p = 0.55 + 0.45 * Math.sin(t * 4 + i * 1.4) + pulse * 0.5;
        glowDot(g, tx, ty, 8 * sc, `rgba(255,240,175,${clamp(p)})`, 'rgba(255,170,40,0.45)');
      }
    }

    // Glass cover diagonal sheen
    const sh = g.createLinearGradient(x, y, x + w, y + h);
    sh.addColorStop(0, 'rgba(255,255,255,0.08)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    sh.addColorStop(1, 'rgba(255,220,160,0.06)');
    g.fillStyle = sh;
    g.fillRect(x, y, w, h);
  }

  function drawTrain(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, pulse = st.pulse;
    const sc = clamp(h / 78, 0.58, 1.25);

    if (isTop) {
      // Rotating illuminated Ferris wheel on right
      const fx = x + w * 0.85, fy = y + h * 0.44;
      g.save();
      g.translate(fx, fy);
      g.rotate(t * 0.55);
      g.strokeStyle = '#ff6bc9';
      g.lineWidth = 2.2;
      g.beginPath(); g.arc(0, 0, 20 * sc, 0, TAU); g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.strokeStyle = 'rgba(255,228,138,0.48)';
        g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 20 * sc, Math.sin(a) * 20 * sc); g.stroke();
        g.fillStyle = ['#5bf5ff', '#ffe047', '#ff69b4', '#86ff8a'][i % 4];
        g.strokeStyle = '#120b1f';
        g.lineWidth = 1.4;
        g.beginPath(); g.arc(Math.cos(a) * 20 * sc, Math.sin(a) * 20 * sc, 4 * sc, 0, TAU); g.fill(); g.stroke();
      }
      g.restore();
      if (pulse > 0.1) glowDot(g, fx, fy, 26 * sc, 'rgba(255,230,140,0.45)', 'rgba(255,107,201,0.2)');

      // Cozy midnight card-shop roofs
      for (const [fxr, sw, col] of [[0.14, 44, '#e85d88'], [0.34, 42, '#38bdf8'], [0.54, 48, '#f59e0b']]) {
        const sx = x + w * fxr;
        g.fillStyle = col;
        g.strokeStyle = '#120b1f';
        g.lineWidth = 1.8;
        rrect(g, sx, y + 7 * sc, sw * sc, 20 * sc, 4);
        g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,245,175,0.85)';
        g.fillRect(sx + 5 * sc, y + 22 * sc, (sw - 10) * sc, 3.5 * sc);
      }

      // Monorail track
      const ty = y + h * 0.7;
      g.fillStyle = '#3b2c63';
      g.fillRect(x, ty - 6 * sc, w, 12 * sc);
      g.strokeStyle = '#9780d9';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(x, ty - 4.5 * sc); g.lineTo(x + w, ty - 4.5 * sc);
      g.moveTo(x, ty + 4.5 * sc); g.lineTo(x + w, ty + 4.5 * sc);
      g.stroke();
      for (let rx = x + 6; rx < x + w; rx += 13) {
        g.fillStyle = '#5e4c8c';
        g.fillRect(rx, ty - 5 * sc, 3.5, 10 * sc);
      }

      // Gliding pastel toy train with translucent gacha balls
      const tx = x + ((t * 46) % (w + 150)) - 115;
      const cars = [
        { dx: 0, cw: 27, col: '#ffdf35', cap: null },
        { dx: -31, cw: 25, col: '#63f5ff', cap: '#ff5ea8' },
        { dx: -60, cw: 25, col: '#c084fc', cap: '#6dff92' },
        { dx: -89, cw: 25, col: '#fb7185', cap: '#fde047' }
      ];
      const hl = g.createLinearGradient(tx + 26 * sc, ty, tx + 72 * sc, ty);
      hl.addColorStop(0, `rgba(255,248,168,${0.55 + pulse * 0.35})`);
      hl.addColorStop(1, 'rgba(255,248,168,0)');
      g.fillStyle = hl;
      g.beginPath();
      g.moveTo(tx + 25 * sc, ty - 3 * sc);
      g.lineTo(tx + 72 * sc, ty - 12 * sc);
      g.lineTo(tx + 72 * sc, ty + 12 * sc);
      g.lineTo(tx + 25 * sc, ty + 3 * sc);
      g.closePath();
      g.fill();

      for (const c of cars) {
        g.fillStyle = c.col;
        g.strokeStyle = '#120b1f';
        g.lineWidth = 1.8;
        rrect(g, tx + c.dx * sc, ty - 7 * sc, c.cw * sc, 14 * sc, 4);
        g.fill(); g.stroke();
        if (c.cap) {
          g.fillStyle = c.cap;
          g.beginPath(); g.arc(tx + (c.dx + c.cw * 0.5) * sc, ty, 4.6 * sc, 0, TAU); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.65)';
          g.beginPath(); g.arc(tx + (c.dx + c.cw * 0.5 - 1.3) * sc, ty - 1.3 * sc, 1.5 * sc, 0, TAU); g.fill();
        }
      }

      // Tunnel portals
      for (const sx of [x, x + w - 15 * sc]) {
        g.fillStyle = '#472c5e';
        g.strokeStyle = '#120b1f';
        g.lineWidth = 1.8;
        rrect(g, sx, ty - 11 * sc, 15 * sc, 22 * sc, 3);
        g.fill(); g.stroke();
      }
    } else {
      // Bottom: Cobblestone midnight canal + mini awning roofs + glowing neon-mint jelly canal
      g.fillStyle = '#251a3b';
      g.fillRect(x, y, w, h);
      // Subtle cobblestone paving
      g.strokeStyle = 'rgba(255,255,255,0.06)';
      g.lineWidth = 1;
      for (let gx = x + 12; gx < x + w; gx += 18) { g.beginPath(); g.moveTo(gx, y); g.lineTo(gx, y + h); g.stroke(); }
      const py = y + h * 0.22, ph = h * 0.56;
      const wg = g.createLinearGradient(x, py, x + w, py);
      wg.addColorStop(0, '#0f4c5c');
      wg.addColorStop(0.5, '#19ba92');
      wg.addColorStop(1, '#0f4c5c');
      g.fillStyle = wg;
      g.strokeStyle = '#120b1f';
      g.lineWidth = 2;
      rrect(g, x + 16, py, w - 32, ph, 12);
      g.fill(); g.stroke();

      // Cute miniature wooden canal bridges & cozy awning trims
      for (const fx of [0.22, 0.78]) {
        const bx = x + w * fx;
        g.fillStyle = '#8a532d'; g.strokeStyle = '#120b1f'; g.lineWidth = 1.5;
        rrect(g, bx - 9 * sc, py - 3, 18 * sc, ph + 6, 3);
        g.fill(); g.stroke();
      }
      for (const [fx, sw, col] of [[0.09, 26, '#e85d88'], [0.46, 32, '#38bdf8']]) {
        g.fillStyle = col; g.strokeStyle = '#120b1f'; g.lineWidth = 1.5;
        rrect(g, x + w * fx, y + h - 13 * sc, sw * sc, 11 * sc, 3);
        g.fill(); g.stroke();
      }

      for (let i = 0; i < 10; i++) {
        const phase = (t * (0.48 + (i % 3) * 0.18) + i * 0.37) % 1;
        const bx = x + 32 + (i * (w - 64)) / 9 + Math.sin(t * 2 + i) * 3;
        const by = py + ph * (0.5 + Math.sin(phase * TAU) * 0.22);
        const br = (2.6 + Math.sin(phase * Math.PI) * (4.4 + pulse * 2.8)) * sc;
        g.fillStyle = 'rgba(175,255,212,0.46)';
        g.strokeStyle = 'rgba(255,255,255,0.65)';
        g.lineWidth = 1.1;
        g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill(); g.stroke();
      }
      glowDot(g, x + 10, y + h * 0.5, 16 * sc, '#fff3a6', 'rgba(255,198,64,0.38)');
      glowDot(g, x + w - 10, y + h * 0.5, 16 * sc, '#fff3a6', 'rgba(255,198,64,0.38)');
    }
  }

  function drawGoo(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, pulse = st.pulse;
    const sc = clamp(h / 78, 0.58, 1.25);
    const gg = g.createLinearGradient(0, y, 0, y + h);
    gg.addColorStop(0, '#0d3d2c');
    gg.addColorStop(0.5, '#1b8a4b');
    gg.addColorStop(1, '#0e4733');
    g.fillStyle = gg;
    g.fillRect(x, y, w, h);

    // Translucent wavy jelly current
    g.fillStyle = 'rgba(134, 255, 128, 0.18)';
    g.beginPath();
    g.moveTo(x, y + h * 0.55);
    for (let px = 0; px <= w; px += 18) {
      g.lineTo(x + px, y + h * 0.52 + Math.sin(px * 0.04 + t * (isTop ? 2.4 : -2.1)) * 6 * sc);
    }
    g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath();
    g.fill();

    // Rolling translucent gacha capsules
    const caps = isTop ? ['#ff73b9', '#5bf5ff', '#ffe047'] : ['#c084fc', '#fb923c'];
    caps.forEach((col, i) => {
      const dir = isTop ? 1 : -1;
      const prog = ((t * (20 + i * 5) + i * w * 0.34) % (w + 48)) - 24;
      const cx = dir > 0 ? x + prog : x + w - prog;
      const cy = y + h * (0.38 + (i % 2) * 0.24) + Math.sin(t * 2.5 + i * 2) * 3;
      g.save();
      g.translate(cx, cy);
      g.rotate(t * (1.2 + i * 0.3) * dir);
      const r = 9.5 * sc;
      g.fillStyle = col;
      g.strokeStyle = '#0e1714';
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.52)';
      g.beginPath(); g.arc(0, 0, r, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(-2.5 * sc, -3.5 * sc, 2.2 * sc, 0, TAU); g.fill();
      g.restore();
    });

    // Glossy bubbles
    for (let i = 0; i < 12; i++) {
      const p = (t * (0.4 + (i % 4) * 0.14) + i * 0.29) % 1;
      const bx = x + 16 + ((i * 37) % Math.max(20, w - 32)) + Math.sin(t * 2 + i) * 4;
      const by = y + h - p * (h + 12);
      const br = (2.8 + (i % 3) * 2.1 + pulse * 2.5) * sc;
      g.fillStyle = 'rgba(182, 255, 168, 0.38)';
      g.strokeStyle = 'rgba(230, 255, 224, 0.7)';
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill(); g.stroke();
    }
  }

  function drawSweet(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, pulse = st.pulse;
    const sc = clamp(h / 78, 0.58, 1.25);
    // Biscuit-cream banks with colorful sprinkles
    g.fillStyle = '#5c2848';
    g.fillRect(x, y, w, h);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = ['#fde047', '#67e8f9', '#ff99cc', '#86efac'][i % 4];
      g.fillRect(x + 12 + (i * 27) % Math.max(20, w - 24), y + (i % 2 ? 7 : h - 10), 6 * sc, 2.5 * sc);
    }
    const ry = y + h * 0.2, rh = h * 0.6;
    const sg = g.createLinearGradient(0, ry, 0, ry + rh);
    sg.addColorStop(0, '#d9468f');
    sg.addColorStop(0.5, '#ff8cc8');
    sg.addColorStop(1, '#c4377c');
    g.fillStyle = sg;
    g.fillRect(x, ry, w, rh);

    for (let i = 0; i < 9; i++) {
      const dir = isTop ? 1 : -1;
      const raw = ((t * 26 + i * 54) % (w + 56)) - 28;
      const wx = dir > 0 ? x + raw : x + w - raw;
      const wy = ry + 7 + (i * 13) % Math.max(8, rh - 12);
      g.strokeStyle = 'rgba(255,242,250,0.48)';
      g.lineWidth = 2.2;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + 18, wy); g.stroke();
    }

    // Wafer boat
    const bx = x + ((t * 22 + (isTop ? 0 : w * 0.45)) % (w + 68)) - 34;
    drawBoat(g, isTop ? bx : x + w - (bx - x), ry + rh * 0.54, 0.8 * sc, Math.sin(t * 3.2) * 1.6, '#ffffff', '#f59e0b', isTop ? 1 : -1);

    // Spinning Lollipop Waterwheel
    const lx = x + w * (isTop ? 0.19 : 0.81), ly = ry + rh * 0.36;
    drawWaterwheel(g, lx, ly, 17 * sc, t * (1.5 + pulse * 1.8) * (isTop ? 1 : -1), '#ff4d94', '#fff0a6');
    g.save();
    g.translate(lx, ly);
    g.rotate(t * 1.6);
    g.fillStyle = '#ff5ea8';
    g.beginPath(); g.arc(0, 0, 8 * sc, 0, TAU); g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 4.4 * sc, 0, Math.PI * 1.5); g.stroke();
    g.restore();

    if (isTop) {
      // Frosting Candy House positioned clearly away from top-right badge
      const hx = x + w * 0.56;
      g.fillStyle = '#fb7185';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      rrect(g, hx, y + 8 * sc, 48 * sc, 26 * sc, 8);
      g.fill(); g.stroke();
      g.fillStyle = '#fff7fb';
      for (let k = 0; k < 4; k++) {
        g.beginPath(); g.arc(hx + (8.5 + k * 10) * sc, y + 32 * sc, 5 * sc, 0, Math.PI); g.fill();
      }
    } else {
      // Floating macarons on left
      for (const [fx, fy, col] of [[0.18, 0.42, '#86efac'], [0.31, 0.65, '#fde047'], [0.46, 0.36, '#c4b5fd']]) {
        const mx = x + w * fx, my = ry + rh * fy + Math.sin(t * 2.5 + fx * 10) * 2;
        g.fillStyle = col;
        g.strokeStyle = '#120b1f';
        g.lineWidth = 1.6;
        g.beginPath(); g.arc(mx, my, 7.5 * sc, 0, TAU); g.fill(); g.stroke();
        g.strokeStyle = '#ffffff'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(mx - 5 * sc, my); g.lineTo(mx + 5 * sc, my); g.stroke();
      }
    }
  }

  function drawSpirit(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, pulse = st.pulse;
    const sc = clamp(h / 78, 0.58, 1.25);
    const ry = y + h * 0.18, rh = h * 0.64;
    const rg = g.createLinearGradient(0, ry, 0, ry + rh);
    rg.addColorStop(0, '#190e38');
    rg.addColorStop(0.5, '#341e6b');
    rg.addColorStop(1, '#180d33');
    g.fillStyle = rg;
    g.fillRect(x, ry, w, rh);

    // Moonlit shimmer ripples
    for (let i = 0; i < 8; i++) {
      const wx = x + ((t * 14 + i * 62) % (w + 50)) - 25;
      const wy = ry + 7 + (i * 11) % Math.max(8, rh - 12);
      g.strokeStyle = 'rgba(216, 180, 254, 0.25)';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + 22, wy); g.stroke();
    }

    // Drifting glowing origami lantern boats
    for (let k = 0; k < 2; k++) {
      const dir = isTop ? 1 : -1;
      const raw = ((t * (15 + k * 5) + k * w * 0.5) % (w + 60)) - 30;
      const bx = dir > 0 ? x + raw : x + w - raw;
      const by = ry + rh * (0.38 + k * 0.26) + Math.sin(t * 2.3 + k * 2) * 1.8;
      glowDot(g, bx, by, (15 + pulse * 6) * sc, '#f5d0fe', 'rgba(168,85,247,0.45)');
      g.fillStyle = '#f5f0e1';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(bx + 11 * sc * dir, by);
      g.lineTo(bx - 8 * sc * dir, by - 5.5 * sc);
      g.lineTo(bx - 11 * sc * dir, by);
      g.lineTo(bx - 8 * sc * dir, by + 5.5 * sc);
      g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = '#c084fc';
      g.beginPath(); g.arc(bx, by, 3.2 * sc, 0, TAU); g.fill();
    }

    // Crimson miniature torii bridge or swaying lanterns
    if (isTop) {
      const bx = x + w * 0.72;
      g.fillStyle = '#991b3b';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      rrect(g, bx - 12 * sc, ry - 4, 24 * sc, rh + 8, 4);
      g.fill(); g.stroke();
    }
    for (const fx of [0.14, 0.88]) {
      const lx = x + w * fx + Math.sin(t * 2.2 + fx * 8) * 2.5;
      const ly = y + h * 0.5;
      glowDot(g, lx, ly, (16 + pulse * 8) * sc, '#faf5ff', 'rgba(139,92,246,0.55)');
      g.fillStyle = '#a855f7';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(lx, ly, 5.5 * sc, 0, TAU); g.fill(); g.stroke();
    }
  }

  function drawDino(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, pulse = st.pulse;
    const sc = clamp(h / 78, 0.58, 1.25);
    const ry = y + h * 0.24, rh = h * 0.56;
    const wg = g.createLinearGradient(0, ry, 0, ry + rh);
    wg.addColorStop(0, '#0f5e4d');
    wg.addColorStop(0.5, '#19a884');
    wg.addColorStop(1, '#0e5243');
    g.fillStyle = wg;
    g.fillRect(x, ry, w, rh);

    // Drifting wooden log raft
    const dir = isTop ? 1 : -1;
    const raw = ((t * 20) % (w + 68)) - 34;
    const rx = dir > 0 ? x + raw : x + w - raw;
    const ry2 = ry + rh * 0.5 + Math.sin(t * 2.8) * 1.5;
    g.save();
    g.translate(rx, ry2);
    g.fillStyle = '#92542b';
    g.strokeStyle = '#120b1f';
    g.lineWidth = 1.6;
    for (let k = -1; k <= 1; k++) {
      rrect(g, -13 * sc, (k * 5 - 2.2) * sc, 26 * sc, 4.4 * sc, 2);
      g.fill(); g.stroke();
    }
    g.fillStyle = '#facc15';
    g.fillRect(-2 * sc, -7 * sc, 4 * sc, 14 * sc);
    g.restore();

    if (isTop) {
      // Left Mini Sofubi Volcano puffing cartoon smoke rings!
      const vx = x + w * 0.16, vy = y + h * 0.5;
      g.fillStyle = '#473b35';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 2;
      g.beginPath(); g.arc(vx, vy, 21 * sc, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = pulse > 0.15 ? '#ffec59' : '#f97316';
      g.beginPath(); g.arc(vx, vy, 8.5 * sc, 0, TAU); g.fill();
      glowDot(g, vx, vy, (18 + pulse * 10) * sc, 'rgba(255,180,60,0.65)', 'rgba(249,115,22,0.28)');
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.55 + i * 0.33) % 1;
        g.strokeStyle = `rgba(255, ${Math.round(235 - pulse * 90)}, ${Math.round(235 - pulse * 160)}, ${(1 - p) * 0.72})`;
        g.lineWidth = 2.6 * (1 - p * 0.5);
        g.beginPath();
        g.arc(vx + p * 18 * sc, vy - p * 10 * sc, (5 + p * 11) * sc, 0, TAU);
        g.stroke();
      }
      // Right rotating fossil crane pulley
      drawWaterwheel(g, x + w * 0.84, y + h * 0.48, 16 * sc, -t * 1.1, '#a16207', '#facc15');
    } else {
      // Speckled toy dino egg nest on left + amber camp glow
      const nx = x + w * 0.19, ny = y + h * 0.5;
      g.fillStyle = '#784824';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.8;
      g.beginPath(); g.ellipse(nx, ny, 22 * sc, 15 * sc, 0, 0, TAU); g.fill(); g.stroke();
      for (const [dx, dy, c] of [[-7, -2, '#fef3c7'], [6, -3, '#d9f99d'], [0, 4, '#fde68a']]) {
        g.fillStyle = c;
        g.beginPath(); g.ellipse(nx + dx * sc, ny + dy * sc, 5.5 * sc, 7 * sc, 0.2, 0, TAU); g.fill(); g.stroke();
      }
      glowDot(g, x + w * 0.85, y + h * 0.5, 18 * sc, '#fde68a', 'rgba(249,115,22,0.42)');
    }
  }

  function drawArcade(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, pulse = st.pulse;
    const sc = clamp(h / 78, 0.58, 1.25);

    // Scrolling neon perspective grid
    g.strokeStyle = 'rgba(56, 232, 255, 0.22)';
    g.lineWidth = 1;
    const offset = (t * 24 * (isTop ? 1 : -1)) % 22;
    for (let gx = x - 22 + offset; gx < x + w + 22; gx += 22) {
      g.beginPath(); g.moveTo(gx, y); g.lineTo(gx, y + h); g.stroke();
    }
    for (let gy = y + 10; gy < y + h; gy += 13) {
      g.beginPath(); g.moveTo(x, gy); g.lineTo(x + w, gy); g.stroke();
    }

    // Corner audio equalizer towers
    for (const bx of [x + 10, x + w - 62 * sc]) {
      for (let b = 0; b < 5; b++) {
        const bh = (8 + Math.abs(Math.sin(t * 4.4 + b * 1.15 + (isTop ? 0 : 2))) * (h * 0.52) + pulse * 14);
        const ch = Math.min(h - 10, bh);
        g.fillStyle = b % 2 ? '#22d3ee' : '#e879f9';
        g.fillRect(bx + b * 10.5 * sc, y + h - 5 - ch, 7.5 * sc, ch);
      }
    }

    // Cruising 8-bit pixel starfighters
    for (let s = 0; s < 2; s++) {
      const dir = isTop ? 1 : -1;
      const raw = ((t * (44 + s * 16) + s * w * 0.54) % (w + 60)) - 30;
      const sx = dir > 0 ? x + raw : x + w - raw;
      const sy = y + h * (s ? 0.66 : 0.34) + Math.sin(t * 4 + s) * 2;
      g.fillStyle = 'rgba(34,211,238,0.48)';
      g.fillRect(sx - (dir > 0 ? 18 : -4) * sc, sy - 2 * sc, 14 * sc, 4 * sc);
      g.fillStyle = s ? '#ffe047' : '#5bf5ff';
      g.strokeStyle = '#090914';
      g.lineWidth = 1.4;
      g.fillRect(sx - 5.5 * sc, sy - 5.5 * sc, 11 * sc, 11 * sc);
      g.fillRect(sx + (dir > 0 ? 5.5 : -10.5) * sc, sy - 2.8 * sc, 5 * sc, 5.6 * sc);
      g.strokeRect(sx - 5.5 * sc, sy - 5.5 * sc, 11 * sc, 11 * sc);
    }
  }

  function drawDicefolk(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, a = st.gear, pulse = st.pulse;
    const sc = clamp(h / 78, 0.58, 1.25);

    // Velvet marquee chasing bulbs along top & bottom edge
    for (let i = 0; i < 14; i++) {
      const bx = x + 12 + (i * (w - 24)) / 13;
      const on = Math.floor(t * 5 + i) % 2 === 0 || pulse > 0.2;
      g.fillStyle = on ? '#ffe247' : '#6e497a';
      g.beginPath(); g.arc(bx, y + (isTop ? 6 : h - 6), 2.6 * sc, 0, TAU); g.fill();
    }

    // Mini spinning prize wheel!
    const wx = x + w * (isTop ? 0.2 : 0.8), wy = y + h * 0.52, wr = 22 * sc;
    const cols = ['#ff4778', '#ffe047', '#5bf5ff', '#a855f7', '#4ade80', '#fb923c'];
    g.save();
    g.translate(wx, wy);
    g.rotate(a * (isTop ? 1.1 : -1.1));
    for (let i = 0; i < 6; i++) {
      g.fillStyle = cols[i];
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, wr, (i * TAU) / 6, ((i + 1) * TAU) / 6);
      g.closePath();
      g.fill();
      g.strokeStyle = '#120b1f'; g.lineWidth = 1.4; g.stroke();
    }
    g.fillStyle = '#fffbeb';
    g.beginPath(); g.arc(0, 0, 5.5 * sc, 0, TAU); g.fill(); g.stroke();
    g.restore();

    // Rolling translucent acrylic dice gliding along velvet lane
    for (let k = 0; k < 3; k++) {
      const dir = isTop ? 1 : -1;
      const raw = ((t * (26 + k * 7) + k * w * 0.31) % (w + 50)) - 25;
      const dx = dir > 0 ? x + raw : x + w - raw;
      const dy = y + h * (0.36 + (k % 2) * 0.3);
      g.save();
      g.translate(dx, dy);
      g.rotate(t * (1.8 + k * 0.5) * dir);
      const s = 13 * sc;
      g.fillStyle = k === 1 ? 'rgba(255, 224, 71, 0.88)' : 'rgba(236, 72, 153, 0.85)';
      g.strokeStyle = '#120b1f';
      g.lineWidth = 1.6;
      rrect(g, -s / 2, -s / 2, s, s, 3);
      g.fill(); g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(0, 0, 2 * sc, 0, TAU); g.fill();
      g.restore();
    }
  }

  function drawDragon(g, bay, st, isTop) {
    const { x, y, w, h } = bay, t = st.t, a = st.gear, pulse = st.pulse;
    const sc = clamp(h / 78, 0.58, 1.25);

    // Obsidian temple banks + molten gold-crimson lava channel
    g.fillStyle = '#24111c';
    g.fillRect(x, y, w, h);
    const ry = y + h * 0.22, rh = h * 0.56;
    const lg = g.createLinearGradient(0, ry, 0, ry + rh);
    lg.addColorStop(0, '#7c1717');
    lg.addColorStop(0.5, '#f97316');
    lg.addColorStop(1, '#7c1717');
    g.fillStyle = lg;
    g.fillRect(x, ry, w, rh);
    g.strokeStyle = 'rgba(254, 215, 102, 0.45)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x, ry); g.lineTo(x + w, ry); g.moveTo(x, ry + rh); g.lineTo(x + w, ry + rh); g.stroke();

    // Twin glowing crimson temple braziers on left & right shores
    for (const fx of [0.14, 0.86]) {
      const bx = x + w * fx, by = y + h * 0.5;
      glowDot(g, bx, by, (16 + pulse * 6) * sc, '#fef08a', 'rgba(239,68,68,0.45)');
      g.fillStyle = '#572222'; g.strokeStyle = '#120b1f'; g.lineWidth = 1.8;
      g.beginPath(); g.arc(bx, by, 9 * sc, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#facc15';
      g.beginPath(); g.arc(bx, by, 4.2 * sc, 0, TAU); g.fill();
    }

    for (let i = 0; i < 10; i++) {
      const wx = x + ((t * (18 + (i % 3) * 8) + i * 57) % (w + 54)) - 27;
      const wy = ry + 6 + (i * 11) % Math.max(8, rh - 10);
      g.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + 20, wy); g.stroke();
    }

    // Rotating gilded double-ring astrolabe centerpiece
    const cx = x + w * 0.5, cy = y + h * 0.5;
    glowDot(g, cx, cy, (28 + pulse * 12) * sc, 'rgba(255,232,128,0.5)', 'rgba(239,68,68,0.22)');
    for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
      g.save();
      g.translate(cx, cy);
      g.rotate(a * (ringIdx ? -1.35 : 0.9));
      const r = (ringIdx ? 14 : 23) * sc;
      g.strokeStyle = ringIdx ? '#fef08a' : '#f59e0b';
      g.lineWidth = 2.6;
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2;
        g.fillStyle = '#fffbeb';
        g.beginPath(); g.arc(Math.cos(ang) * r, Math.sin(ang) * r, 2.5 * sc, 0, TAU); g.fill();
      }
      g.restore();
    }

    // Floating holo-gold embers
    for (let i = 0; i < 10; i++) {
      const p = (t * (0.45 + (i % 3) * 0.15) + i * 0.31) % 1;
      const ex = x + 20 + ((i * 41) % Math.max(20, w - 40)) + Math.sin(t * 3 + i) * 5;
      const ey = y + h - p * h;
      g.fillStyle = i % 2 ? `rgba(255, 232, 110, ${(1 - p) * 0.85})` : `rgba(255, 115, 185, ${(1 - p) * 0.7})`;
      g.fillRect(ex, ey, 3.2 * sc, 3.2 * sc);
    }
  }

  const RENDERERS = {
    river: drawRiver, clockwork: drawClockwork, train: drawTrain, goo: drawGoo,
    sweet: drawSweet, spirit: drawSpirit, dino: drawDino, arcade: drawArcade,
    dicefolk: drawDicefolk, dragon: drawDragon
  };

  // --- Subtle Playmat Surface Pattern & Scars ---
  function drawMatPattern(g, pattern, x, y, w, h, color) {
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.strokeStyle = color;
    g.fillStyle = color;
    g.globalAlpha = 0.085;
    g.lineWidth = 1.2;
    if (pattern === 'grid') {
      for (let px = x + 12; px < x + w; px += 18) { g.beginPath(); g.moveTo(px, y); g.lineTo(px, y + h); g.stroke(); }
      for (let py = y + 12; py < y + h; py += 18) { g.beginPath(); g.moveTo(x, py); g.lineTo(x + w, py); g.stroke(); }
    } else if (pattern === 'waves') {
      for (let py = y + 14; py < y + h; py += 22) {
        g.beginPath();
        for (let px = x; px <= x + w; px += 20) g.quadraticCurveTo(px + 10, py - 5, px + 20, py);
        g.stroke();
      }
    } else if (pattern === 'stripes' || pattern === 'candy' || pattern === 'hazard') {
      const step = pattern === 'hazard' ? 24 : 18;
      for (let px = x - h; px < x + w + h; px += step) {
        g.beginPath(); g.moveTo(px, y); g.lineTo(px + h, y + h); g.stroke();
      }
    } else if (pattern === 'bubbles') {
      for (let px = x + 16; px < x + w; px += 30) {
        for (let py = y + 14; py < y + h; py += 26) {
          g.beginPath(); g.arc(px + ((py / 26) % 2) * 12, py, 6, 0, TAU); g.stroke();
        }
      }
    } else if (pattern === 'diamonds' || pattern === 'runes' || pattern === 'scales') {
      for (let px = x + 16; px < x + w; px += 26) {
        for (let py = y + 14; py < y + h; py += 22) {
          g.beginPath();
          g.moveTo(px, py - 7); g.lineTo(px + 7, py); g.lineTo(px, py + 7); g.lineTo(px - 7, py);
          g.closePath(); g.stroke();
        }
      }
    } else {
      // blueprint subtle dots + crosshairs
      for (let px = x + 14; px < x + w; px += 22) {
        for (let py = y + 14; py < y + h; py += 22) g.fillRect(px, py, 2, 2);
      }
    }
    g.restore();
  }

  function paintPlaymat(g, W, pm, topT, botT, st) {
    const { x, y, w, h } = pm;
    const midY = y + h * 0.5;
    // Playmat drop shadow onto walnut desk
    g.fillStyle = 'rgba(0, 0, 0, 0.52)';
    rrect(g, x, y + 3, w, h, 14);
    g.fill();

    g.save();
    rrect(g, x, y, w, h, 14);
    g.clip();

    // Top Half surface
    const gTop = g.createLinearGradient(0, y, 0, midY);
    gTop.addColorStop(0, topT.matA);
    gTop.addColorStop(1, topT.matB);
    g.fillStyle = gTop;
    g.fillRect(x, y, w, h * 0.5 + 1);
    drawMatPattern(g, topT.pattern, x, y, w, h * 0.5, topT.seam);

    // Bottom Half surface
    const gBot = g.createLinearGradient(0, midY, 0, y + h);
    gBot.addColorStop(0, botT.matB);
    gBot.addColorStop(1, botT.matA);
    g.fillStyle = gBot;
    g.fillRect(x, midY, w, h * 0.5 + 1);
    drawMatPattern(g, botT.pattern, x, midY, w, h * 0.5, botT.seam);

    // Subtle fabric micro-grain
    g.fillStyle = 'rgba(255,255,255,0.03)';
    for (let px = x + 8; px < x + w; px += 12) {
      for (let py = y + 8; py < y + h; py += 12) g.fillRect(px, py, 1.4, 1.4);
    }

    // Temporary Battle Scars (scorch marks, slime pools, frost rings)
    for (const sc of st.scars) {
      const sx = x + sc.rx * w, sy = y + sc.ry * h;
      g.save();
      g.globalAlpha = sc.a;
      if (sc.kind === 'ice') {
        g.strokeStyle = '#7ddfff';
        g.lineWidth = 1.6;
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3 + sc.rot;
          g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(ang) * sc.r, sy + Math.sin(ang) * sc.r * 0.72); g.stroke();
        }
      } else {
        const sg = g.createRadialGradient(sx, sy, 2, sx, sy, sc.r);
        sg.addColorStop(0, sc.kind === 'venom' ? 'rgba(130,255,70,0.45)' : 'rgba(10,6,20,0.68)');
        sg.addColorStop(0.62, sc.color + '44');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sg;
        g.beginPath();
        g.ellipse(sx, sy, sc.r * 1.25, sc.r * 0.75, sc.rot, 0, TAU);
        g.fill();
      }
      g.restore();
    }

    // Center Split Neon Seam (blends top team seam color -> bottom team seam color)
    const seamGrad = g.createLinearGradient(x, midY, x + w, midY);
    seamGrad.addColorStop(0, topT.seam);
    seamGrad.addColorStop(0.5, '#ffffff');
    seamGrad.addColorStop(1, botT.seam);
    g.save();
    g.globalAlpha = 0.42 + st.pulse * 0.55;
    g.strokeStyle = seamGrad;
    g.lineWidth = 2.2 + st.pulse * 1.6;
    g.beginPath(); g.moveTo(x + 10, midY); g.lineTo(x + w - 10, midY); g.stroke();
    g.globalAlpha = 0.16 + st.pulse * 0.25;
    g.lineWidth = 8;
    g.beginPath(); g.moveTo(x + 10, midY); g.lineTo(x + w - 10, midY); g.stroke();
    g.restore();

    // Subtle corner L-brackets
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.lineWidth = 1.6;
    const cl = 10;
    for (const [cx, cy, dx, dy] of [[x + 10, y + 10, 1, 1], [x + w - 10, y + 10, -1, 1], [x + 10, y + h - 10, 1, -1], [x + w - 10, y + h - 10, -1, -1]]) {
      g.beginPath(); g.moveTo(cx + dx * cl, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * cl); g.stroke();
    }
    g.restore();

    // Outer ink border + authentic TCG stitched edge
    rrect(g, x, y, w, h, 14);
    g.strokeStyle = '#090712';
    g.lineWidth = 2.8;
    g.stroke();

    g.save();
    g.setLineDash([4, 4]);
    rrect(g, x + 4.5, y + 4.5, w - 9, h - 9, 10);
    g.strokeStyle = botT.stitch;
    g.lineWidth = 1.25;
    g.stroke();
    g.restore();
  }

  // --- Persistent session clock so frame re-renders stay 100% continuous ---
  let session = { t: 0, gear: 0, pulse: 0, scars: [] };
  function resetSession() {
    session = { t: 0, gear: 0, pulse: 0, scars: [] };
  }

  // --- Controller Instance attached to a Battle .mat ---
  function create(mat, topId, botId) {
    const canvas = mat.querySelector('canvas.dioramaLayer');
    const playmat = mat.querySelector('.playmat');
    if (!canvas || !playmat) return null;
    const g = canvas.getContext('2d');
    const topT = THEMES[topId] || THEMES.river;
    const botT = THEMES[botId] || THEMES.river;
    const st = {
      w: 0, h: 0, pm: { x: 8, y: 70, w: 300, h: 220 },
      get t() { return session.t; }, set t(v) { session.t = v; },
      get gear() { return session.gear; }, set gear(v) { session.gear = v; },
      get pulse() { return session.pulse; }, set pulse(v) { session.pulse = v; },
      get scars() { return session.scars; },
      last: 0, raf: 0, dead: false
    };
    const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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
      st.pm = {
        x: pr.left - r.left,
        y: pr.top - r.top,
        w: pr.width,
        h: pr.height
      };
      if (shouldDraw) draw();
    }

    function draw() {
      if (!st.w || !st.h) return;
      const { w: W, h: H, pm } = st;
      g.clearRect(0, 0, W, H);
      // Warm walnut tabletop base across entire .mat
      woodFrame(g, W, 0, H, true);

      // Top Recessed Diorama Bay
      const topH = Math.max(0, pm.y - 4);
      if (topH >= 28) {
        const bay = beginBay(g, W, 0, topH, 7, 4, '#130c22', topT.seam + '66');
        (RENDERERS[topT.id] || drawRiver)(g, bay, st, true);
        endBay(g, bay);
      }

      // Bottom Recessed Diorama Bay
      const botY = pm.y + pm.h + 4;
      const botH = Math.max(0, H - botY);
      if (botH >= 28) {
        const bay = beginBay(g, W, botY, botH, 7, 4, '#130c22', botT.seam + '66');
        (RENDERERS[botT.id] || drawRiver)(g, bay, st, false);
        endBay(g, bay);
      }

      // Central Stitched Split Playmat + Scars
      paintPlaymat(g, W, pm, topT, botT, st);
    }

    function loop(now) {
      if (st.dead) return;
      const dt = st.last ? Math.min(0.05, (now - st.last) / 1000) : 0.016;
      st.last = now;
      if (!reduce()) {
        st.t += dt;
        st.gear += dt * (1.1 + st.pulse * 3.8);
      }
      st.pulse *= Math.pow(0.08, dt);
      if (st.pulse < 0.005) st.pulse = 0;
      for (const sc of st.scars) sc.a = Math.max(0.16, sc.a - dt * 0.06);
      draw();
      if (!reduce()) st.raf = requestAnimationFrame(loop);
    }

    function impact(kind = 'hit', xPx = null, yPx = null, color = '#ffe344') {
      st.pulse = Math.max(st.pulse, kind === 'finisher' ? 1 : 0.78);
      const { pm } = st;
      if (pm.w > 0 && pm.h > 0) {
        const rx = xPx != null ? clamp((xPx - pm.x) / pm.w, 0.12, 0.88) : 0.25 + Math.random() * 0.5;
        const ry = yPx != null ? clamp((yPx - pm.y) / pm.h, 0.15, 0.85) : 0.35 + Math.random() * 0.3;
        st.scars.push({
          kind, rx, ry,
          r: (kind === 'finisher' ? 28 : 17) + Math.random() * 8,
          rot: Math.random() * TAU,
          a: 0.75,
          color
        });
        if (st.scars.length > 6) st.scars.shift();
      }
      if (reduce()) draw();
    }

    function destroy() {
      st.dead = true;
      cancelAnimationFrame(st.raf);
    }

    measure(true);
    if (!reduce()) st.raf = requestAnimationFrame(loop);
    return { measure, impact, destroy, top: topT, bot: botT };
  }

  return { THEMES, ORDER, normalizeMat, resolvePair, shopBgColor, create, resetSession };
})();
