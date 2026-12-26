// Pack Monsters v5.1 — shop souvenirs. Only the chosen IDs survive between shifts.
(function () {
  "use strict";
  const rewardStages = [0, 2, 4, 5, 7, 10, 13, 16];
  const zones = ["showcase", "stage", "backstage"];
  const formation = new Set(["prism", "spotlight", "twins", "rookies", "sleeve", "magnet", "duet"]);
  const income = new Set(["roster", "tokens"]);
  const faction = u => window.DB.cardsMap[u.id].faction;
  const tier = u => window.DB.cardsMap[u.id].tier;

  function layout(run, grid, slots) {
    const rows = zones.map(z => grid[z].slice(0, slots));
    const cols = rows[0].map((_, i) => rows.map(row => row[i]).filter(Boolean));
    const units = rows.flat().filter(Boolean);
    return { rows, cols, units, spaces: slots * 3 - units.length, run };
  }

  // The same rules inspect prep cards and the fresh shift grid. Only the latter
  // receives bonuses, once, before individual monsters use their opening skills.
  const catalog = [
    {
      id: "prism", name: "三色稜鏡", art: "goo_16",
      desc: "同一直列集齊 3 種卡面族別，整列冷卻 −16%。",
      check({ cols }) {
        const targets = cols.filter(col => new Set(col.map(faction)).size === 3);
        return {
          active: targets.length > 0, hint: targets.length ? `${targets.length} 列生效` : "同列放 3 族",
          apply() { targets.flat().forEach(u => { u.cdMult *= 0.84; }); }
        };
      }
    },
    {
      id: "spotlight", name: "獨秀聚光燈", art: "arc_13",
      desc: "櫥窗只放 1 隻怪時，牠的產能 ×1.75。",
      check({ rows }) {
        const front = rows[0].filter(Boolean);
        return {
          active: front.length === 1, hint: front.length === 1 ? "產能 ×1.75" : "櫥窗只留 1 隻",
          apply() { front[0].tempPMult *= 1.75; }
        };
      }
    },
    {
      id: "twins", name: "雙子吊飾", art: "goo_13",
      desc: "同名怪（含閃卡）分在不同橫排時，牠們的冷卻 −25%。",
      check({ rows }) {
        const targets = rows.flatMap((row, i) => row.filter(u => u &&
          rows.some((other, j) => i !== j && other.some(v => v?.id === u.id))));
        return {
          active: targets.length > 0, hint: targets.length ? `${targets.length} 隻生效` : "同名怪分排",
          apply() { targets.forEach(u => { u.cdMult *= 0.75; }); }
        };
      }
    },
    {
      id: "rookies", name: "新星徽章", art: "arc_01",
      desc: "場上有 3 隻以上 1★ 怪時，所有 1★ 怪產能 +8、冷卻 −15%。",
      check({ units }) {
        const targets = units.filter(u => tier(u) === 1);
        return {
          active: targets.length >= 3, hint: `1★ 怪 ${targets.length} 隻`,
          apply() { targets.forEach(u => { u.tempP += 8; u.cdMult *= 0.85; }); }
        };
      }
    },
    {
      id: "sleeve", name: "透明卡套", art: "neu_04",
      desc: "沒貼紙的怪冷卻 −8%，開場時冷卻進度 +50%。",
      check({ units }) {
        const targets = units.filter(u => !u.stickers?.length);
        return {
          active: targets.length > 0, hint: targets.length ? `${targets.length} 隻生效` : "需要無貼紙怪",
          apply() { targets.forEach(u => { u.cdMult *= 0.92; u.prog += 0.50; }); }
        };
      }
    },
    {
      id: "magnet", name: "磁力書籤", art: "clk_13",
      desc: "怪物每貼 1 張貼紙，正左方鄰居冷卻 −8%，最多 −24%。",
      check({ rows }) {
        const targets = [];
        rows.forEach(row => row.forEach((u, i) => {
          if (u?.stickers?.length && row[i - 1]) targets.push([row[i - 1], Math.min(3, u.stickers.length)]);
        }));
        return {
          active: targets.length > 0, hint: targets.length ? `${targets.length} 隻生效` : "貼紙怪靠右放",
          apply() { targets.forEach(([u, n]) => { u.cdMult *= 1 - 0.08 * n; }); }
        };
      }
    },
    {
      id: "duet", name: "雙人入場券", art: "arc_11",
      desc: "直列剛好有 2 隻怪時，全局倍率 ×1.12。各列可疊加。",
      check({ cols }) {
        const n = cols.filter(col => col.length === 2).length;
        return {
          active: n > 0, hint: n ? `${n} 列生效` : "直列留 1 空位",
          apply(s) { s.globalDynamicXMult *= Math.pow(1.12, n); }
        };
      }
    },
    // Eight always-useful items ensure a live pick even if seven have been taken
    // or the final G4 monster shattered when the previous shop closed.
    {
      id: "roster", name: "全勤印章", art: "neu_24",
      desc: "工位全滿時櫥窗產能 ×1.25。有空位則改為過關多領 1 金。",
      check({ spaces, rows }) {
        return {
          active: true, hint: spaces ? "過關 +1 金" : "櫥窗 ×1.25",
          apply(s) {
            if (spaces) s.sideHustleGold += 1;
            else rows[0].forEach(u => { u.tempPMult *= 1.25; });
          }
        };
      }
    },
    {
      id: "foil", name: "燙金邀請函", art: "drg_08",
      desc: "場上閃卡冷卻 −15%。沒有閃卡時改為全局倍率 ×1.12。",
      check({ units }) {
        const targets = units.filter(u => u.isHolo);
        return {
          active: true, hint: targets.length ? `${targets.length} 張閃卡` : "倍率 ×1.12",
          apply(s) {
            if (targets.length) targets.forEach(u => { u.cdMult *= 0.85; });
            else s.globalDynamicXMult *= 1.12;
          }
        };
      }
    },
    {
      id: "parity", name: "單雙彩券", art: "dic_03",
      desc: "存款是奇數時開場倍率 +6，偶數時全局倍率 ×1.12。",
      check({ run }) {
        const odd = run.gold % 2 === 1;
        return {
          active: true, hint: odd ? "開場倍率 +6" : "倍率 ×1.12",
          apply(s) {
            if (odd) s.multPool += 6;
            else s.globalDynamicXMult *= 1.12;
          }
        };
      }
    },
    {
      id: "tokens", name: "雙人代幣", art: "arc_02",
      desc: "過關多領 1 金。左右相鄰有卡面同族的怪，再多領 1 金。",
      check({ rows }) {
        const pair = rows.some(row => row.some((u, i) => u && row[i - 1] && faction(u) === faction(row[i - 1])));
        const coins = pair ? 2 : 1;
        return {
          active: true, hint: `過關 +${coins} 金`,
          apply(s) { s.sideHustleGold += coins; }
        };
      }
    },
    {
      id: "bell", name: "開店鈴", art: "spi_04",
      desc: "開場倍率 +1，每排最左邊的怪冷卻進度 +100%。",
      check({ rows }) {
        const targets = rows.map(row => row.find(Boolean)).filter(Boolean);
        return {
          active: true, hint: `開場 ${targets.length} 隻就緒`,
          apply(s) {
            s.multPool += 1;
            targets.forEach(u => { u.prog += 1; });
          }
        };
      }
    },
    {
      id: "clock", name: "偷懶鬧鐘", art: "neu_06",
      desc: "開場凍錶 2 秒，每空 1 格再加 1 秒，最多共 6 秒。",
      check({ spaces }) {
        const seconds = Math.min(6, spaces + 2);
        return {
          active: true, hint: `空位 ${spaces} 格`,
          apply(s) { s.freezeTimerSec = Math.min(s.freezeBudget, s.freezeTimerSec + seconds); }
        };
      }
    },
    {
      id: "piggy", name: "零錢撲滿", art: "neu_01",
      desc: "開場倍率 +2，手上每滿 5 金再 +1，最多共 +8。",
      check({ run }) {
        const bonus = Math.min(8, 2 + Math.floor(run.gold / 5));
        return {
          active: true, hint: `開場倍率 +${bonus}`,
          apply(s) { s.multPool += bonus; }
        };
      }
    },
    {
      id: "flag", name: "替補應援旗", art: "neu_13",
      desc: "全局倍率提高 5%，手牌每種怪再提高 3%，最多 20%。",
      check({ run }) {
        const species = new Set(run.hand.filter(h => h.kind === "monster").map(h => h.id));
        const pct = Math.min(20, 5 + species.size * 3);
        return {
          active: true, hint: `倍率 +${pct}%`,
          apply(s) { s.globalDynamicXMult *= 1 + pct / 100; }
        };
      }
    }
  ];

  function describe(items, run) {
    // The boss reward at 1-3 previews the expanded layout at 2-1.
    const nextIndex = run.stageIndex + Number(run.phase === "shift_summary");
    const view = layout(run, run.board, window.Game.getStageConfig(nextIndex).slotsPerZone);
    return items.map(({ id, name, art, desc, check }) => {
      const { active, hint } = check(view);
      return { id, name, desc, art, active, hint };
    });
  }

  function offers(run) {
    if (run?.phase !== "shift_summary" || !rewardStages.includes(run.stageIndex) ||
        run.souvenirs?.[run.stageIndex]) return [];
    const picked = Object.values(run.souvenirs || {});
    const pool = describe(catalog.filter(item => !picked.includes(item.id)), run);

    // Local shuffle: opening the receipt never advances store or shift randomness.
    let seed = run.seedInt ^ Math.imul(run.stageIndex + 1, 0x9e3779b9);
    for (let i = pool.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 4294967296 * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    // Keep at least one layout puzzle while available, plus one live effect.
    // The two wage items can pay the same amount, so don't offer both at once.
    const first = pool.find(item => formation.has(item.id)) || pool[0];
    const draft = [first];
    if (!first.active) draft.push(pool.find(item => item.active));
    for (const item of pool) {
      if (draft.includes(item)) continue;
      if (income.has(item.id) && draft.some(other => income.has(other.id))) continue;
      draft.push(item);
      if (draft.length === 3) break;
    }
    return pool.filter(item => draft.includes(item));
  }

  function claim(run, id) {
    if (!offers(run).some(item => item.id === id)) return false;
    run.souvenirs = { ...run.souvenirs, [run.stageIndex]: id };
    window.Game.saveRun(run);
    return true;
  }

  function inventory(run) {
    return Object.values(run.souvenirs || {}).map(id => catalog.find(item => item.id === id)).filter(Boolean);
  }

  function owned(run) {
    if (!run?.souvenirs) return [];
    return describe(inventory(run), run);
  }

  const applied = new WeakSet();
  function apply(session) {
    if (!session.run.souvenirs || applied.has(session)) return;
    applied.add(session);
    const view = layout(session.run, session.grid, session.stage.slotsPerZone);
    for (const item of inventory(session.run)) {
      const effect = item.check(view);
      if (effect.active) effect.apply(session);
    }
  }

  window.Souvenirs = { offers, claim, owned, apply };
})();
