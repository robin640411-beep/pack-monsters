// Pack Monsters v5.1 — Run Lifecycle, 1+m*k Pack Store, Pair Holo Evolution, Binder & Persistence
(function () {
  const SAVE_KEY = "pm_v5_run_save";
  const META_KEY = "pm_v5_meta_save";

  const FACTION_META = {
    goo: { name: "扭蛋軟泥", icon: "🟢", color: "#16a34a", packId: "pack_faction_goo" },
    clockwork: { name: "發條玩具", icon: "⚙️", color: "#ea580c", packId: "pack_faction_clockwork" },
    dicefolk: { name: "桌遊骰靈", icon: "🎲", color: "#db2777", packId: "pack_faction_dicefolk" },
    spirit: { name: "舊卡怪談", icon: "👻", color: "#7c3aed", packId: "pack_faction_spirit" },
    dragon: { name: "幻彩龍裔", icon: "🔥", color: "#dc2626", packId: "pack_faction_dragon" },
    sweet: { name: "零食糖怪", icon: "🍬", color: "#ec4899", packId: "pack_faction_sweet" },
    dino: { name: "盒玩恐龍", icon: "🦖", color: "#059669", packId: "pack_faction_dino" },
    arcade: { name: "像素街機", icon: "👾", color: "#0891b2", packId: "pack_faction_arcade" },
    neutral: { name: "中立萬用", icon: "⭐", color: "#d97706", packId: "pack_series4_legend" }
  };

  const STAKES = [
    { level: 1, name: "實習白卡工牌", badge: "🪪", desc: "標準基準難度（6 章 18 關，終局 1 兆分）", quotaMult: 1.0 },
    { level: 2, name: "銅星熟手工牌", badge: "🥉", desc: "小型商店提前下班獎金上限縮為 +3 金", quotaMult: 1.0 },
    { level: 3, name: "銀框領班工牌", badge: "🥈", desc: "全關卡目標分數曲線 ×1.35", quotaMult: 1.35 },
    { level: 4, name: "金章副店工牌", badge: "🥇", desc: "目標 ×1.35；大卡包與貼紙包售價 +1 金", quotaMult: 1.35 },
    { level: 5, name: "霓虹店長工牌", badge: "🔮", desc: "目標 ×1.5；中型商店也附帶 1 條店規考驗", quotaMult: 1.5 },
    { level: 6, name: "黑曜督導工牌", badge: "🖤", desc: "目標 ×1.65；手牌替補席上限縮減 -2 格", quotaMult: 1.65 },
    { level: 7, name: "稜鏡區域長工牌", badge: "🌈", desc: "全關卡目標分數曲線提升為 ×2.5（終局 2.5 兆分）", quotaMult: 2.5 },
    { level: 8, name: "奇蹟總店長金證", badge: "👑", desc: "目標 ×2.5；第 3 章起的大店同時生效 2 條 Boss 店規！", quotaMult: 2.5 }
  ];

  const GLITCH_DEFS = {
    G1: { id: "G1", name: "錯印雙倍核", desc: "基礎產能 ×2.2，但無法黏貼任何貼紙。" },
    G2: { id: "G2", name: "超頻玻璃芯", desc: "冷卻速度 +50%，但每跳動 10 次需停機散熱 3 秒。" },
    G3: { id: "G3", name: "亂碼游牧者", desc: "每次跳動後隨機與場上另一友軍互換工位，雙方本場產能 +15%！" },
    G4: { id: "G4", name: "碎裂提款機", desc: "在場撐過 1 間店下班時自動碎裂消失，當場爆出 +6 金打工暴利！" },
    G5: { id: "G5", name: "高壓賭徒印", desc: "在場時全局獨立乘區 ×1.50 Mult，但本店目標分數 +20%。" },
    G6: { id: "G6", name: "透支未來卡", desc: "當關產能與倍率 ×3.0 帶飛，之後每過 1 間店衰減 -30%。" }
  };

  const SNACK_CATALOG = [
    { id: "snk_fruit", name: "水果硬糖", icon: "🍬", addP: 10, addM: 0, cdMult: 1, desc: "餵食任一怪獸：永久 +10 基礎產能" },
    { id: "snk_cream", name: "奶油夾心", icon: "🍪", addP: 15, addM: 0.15, cdMult: 1, desc: "餵食任一怪獸：永久 +15 產能、舞台 +0.15 Mult" },
    { id: "snk_mint", name: "極凍薄荷糖", icon: "❄️", addP: 6, addM: 0, cdMult: 0.92, desc: "餵食任一怪獸：永久 +6 產能、冷卻縮短 -8%" },
    { id: "snk_pop", name: "霓虹跳跳糖", icon: "⚡", addP: 8, addM: 0.40, cdMult: 1, desc: "餵食任一怪獸：永久 +8 產能、舞台 +0.40 Mult" },
    { id: "snk_rainbow", name: "彩虹軟糖", icon: "🌈", addP: 20, addM: 0.25, cdMult: 1, desc: "餵食任一怪獸：永久 +20 產能、舞台 +0.25 Mult" },
    { id: "snk_macaron", name: "法式馬卡龍", icon: "🧁", addP: 26, addM: 0.35, cdMult: 0.95, desc: "餵食任一怪獸：永久 +26 產能、冷卻 -5%" },
    { id: "snk_holo", name: "全息巨糖", icon: "✨", addP: 35, addM: 0.60, cdMult: 0.94, desc: "餵食任一怪獸：永久 +35 產能、舞台 +0.60 Mult、冷卻 -6%" }
  ];

  function initDBLookups() {
    const db = window.DB;
    db.cardsMap = Object.fromEntries(db.cards.map(x => [x.id, x]));
    db.packsMap = Object.fromEntries(db.packs.map(x => [x.id, x]));
    db.stickersMap = Object.fromEntries(db.stickers.map(x => [x.id, x]));
    db.traitsMap = Object.fromEntries(db.traits.map(x => [x.id, x]));
    db.collectorsMap = Object.fromEntries(db.collectors.map(x => [x.id, x]));
    db.bossMap = Object.fromEntries(db.bossBlinds.map(x => [x.id, x]));
    db.modsMap = Object.fromEntries(db.runModifiers.map(x => [x.id, x]));
  }

  function hashSeedString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 987654321;
  }

  function nextRng(run) {
    let a = (run.rngState = ((run.rngState || 123456789) + 0x6D2B79F5) >>> 0);
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function pickOne(run, arr) {
    if (!arr || !arr.length) return null;
    return arr[Math.floor(nextRng(run) * arr.length)];
  }

  function shuffleWithRun(run, arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(nextRng(run) * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function loadMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {
      binder: {}, // cardId -> { normal: bool, variant: bool, holo: bool, champ: bool, traits: [] }
      unlockedStake: 1,
      bestScore: 0,
      bestDailyTimeSec: null,
      totalRuns: 0,
      totalWins: 0,
      fastRip: false,
      muted: false,
      defaultSpeed: 2,
      achievements: {}
    };
  }

  function saveMeta(meta) {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (_) {}
  }

  function loadRun() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const run = JSON.parse(raw);
        if (run.version !== "5.1.0") {
          // Preserve paid inventory, previous boss rolls, and already completed campaigns.
          if (run.stageIndex >= 9) run.stageIndex += 9;
          if (run.stageIndex === 8 && run.phase === "victory") run.phase = "shift_summary";
          run.version = "5.1.0";
          setFinalBosses(run);
        }
        // v5.0 saves can have a stacked pair or separate copies on two rows.
        if (!run.pairEvolution) {
          run.pairEvolution = true;
          run.pendingHoloQueue ??= [];
          if (run.phase === "shift") run.phase = "prep";
          if (checkAllPairs(run) && run.phase !== "holo_choice") {
            run.afterHolo = run.phase;
            run.phase = "holo_choice";
          }
          saveRun(run);
        }
        return run;
      }
    } catch (_) {}
    return null;
  }

  function saveRun(run) {
    try {
      if (!run) localStorage.removeItem(SAVE_KEY);
      else localStorage.setItem(SAVE_KEY, JSON.stringify(run));
    } catch (_) {}
  }

  function recordBinder(meta, inst, isChampWin = false) {
    if (!inst || inst.kind !== "monster") return;
    const rec = meta.binder[inst.id] || { normal: false, variant: false, holo: false, champ: false, traits: [] };
    rec.normal = true;
    if (inst.glitchId || (inst.stickers && inst.stickers.length > 0)) rec.variant = true;
    if (inst.isHolo) {
      rec.holo = true;
      if (inst.holoTraitId && !rec.traits.includes(inst.holoTraitId)) rec.traits.push(inst.holoTraitId);
    }
    if (isChampWin) rec.champ = true;
    meta.binder[inst.id] = rec;
  }

  function setFinalBosses(run) {
    for (let a = 4; a <= 6; a++) {
      const extra = (run.stakeLevel || 1) >= 8 ? ["boss_06", "boss_10", "boss_08"][a-4] : null;
      run.anteBossBlinds[a] = ["boss_" + (a+9), extra].filter(Boolean);
    }
  }

  function getStageConfig(stageIndex) {
    if (stageIndex < window.DB.stages.length) {
      return window.DB.stages[stageIndex];
    }
    // Endless Shift (Ante 7+)
    const ante = Math.floor(stageIndex / 3) + 1;
    const sub = stageIndex % 3;
    const sizes = ["small", "medium", "large_boss"];
    const durs = [60, 180, 420];
    const names = [`午夜加班第 ${ante} 區・快閃櫃`, `午夜加班第 ${ante} 區・專賣館`, `午夜加班第 ${ante} 區・無限總店`];
    const multStep = Math.pow(12, Math.min(60, ante - 7));
    const baseTargets = [8e8, 8e10, 8e12];
    return {
      stageId: `${ante}-${sub + 1}`,
      ante,
      shopSize: sizes[sub],
      name: names[sub], district: "無盡加班", art: "drg_18",
      durationSec: durs[sub],
      targetScore: Math.round(baseTargets[sub] * multStep),
      baseWage: sub === 0 ? 5 : (sub === 1 ? 6 : 9),
      maxTimeBonus: 4,
      slotsPerZone: 3,
      totalBoardSlots: 9,
      hasBossBlind: sub === 2,
      packSizesUnlocked: ["small", "medium", "large", "sticker"],
      tierOdds: { "1": 0.10, "2": 0.12, "3": 0.22, "4": 0.30, "5": 0.26 },
      stickerTierOdds: { "1": 0.10, "2": 0.20, "3": 0.35, "4": 0.35 }
    };
  }

  function getHandCap(run) {
    let cap = 10;
    if (run.collectorId === "col_09") cap += 1;
    if ((run.stakeLevel || 1) >= 6) cap -= 2;
    return cap;
  }

  function getStickerSlotCap(run, inst) {
    let cap = inst.isHolo ? 3 : 2;
    if ((run.modifiers || []).includes("mod_02")) cap += 1;
    return cap;
  }

  function getMaxInterest(run) {
    let cap = run.collectorId === "col_09" ? 8 : 5;
    const allOwned = getAllOwnedMonsters(run);
    allOwned.forEach(u => {
      if (u.id === "neu_21") cap += 3;
    });
    return cap;
  }

  function getAllOwnedMonsters(run) {
    const list = [];
    ["showcase", "stage", "backstage"].forEach(z => {
      (run.board[z] || []).forEach(u => { if (u) list.push(u); });
    });
    (run.hand || []).forEach(h => { if (h && h.kind === "monster") list.push(h); });
    return list;
  }

  function getDailySeedInfo() {
    const now = new Date();
    const ymd = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(now.getUTCDate()).padStart(2, "0")}`;
    const seedStr = `DAILY-${ymd}`;
    const h = hashSeedString(seedStr);
    const col = window.DB.collectors[h % window.DB.collectors.length];
    const mod = window.DB.runModifiers[(h >>> 4) % window.DB.runModifiers.length];
    return { ymd, seedStr, collectorId: col.id, modifierId: mod.id };
  }

  // Create new run candidate (hero selection screen or direct start)
  function createRunDraft(mode, opts = {}) {
    let seedStr = opts.seedStr || `PM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    let modifiers = opts.modifiers ? [...opts.modifiers] : [];
    let stakeLevel = opts.stakeLevel || 1;
    let forcedCollector = opts.collectorId || null;

    if (mode === "daily") {
      const d = getDailySeedInfo();
      seedStr = d.seedStr;
      modifiers = [d.modifierId];
      forcedCollector = d.collectorId;
      stakeLevel = 1;
    }

    const seedInt = hashSeedString(seedStr);
    const stakeObj = STAKES.find(s => s.level === stakeLevel) || STAKES[0];
    const run = {
      version: "5.1.0",
      mode,
      seedStr,
      seedInt,
      rngState: seedInt,
      stakeLevel,
      stakeQuotaMult: stakeObj.quotaMult,
      modifiers,
      phase: "pick_hero", // pick_hero | prep | opening_pack | holo_choice | shift | shift_summary | game_over | victory
      collectorOptions: [],
      collectorId: null,
      stageIndex: mode === "sandbox" && Number.isInteger(opts.startStage) ? Math.max(0, Math.min(17, opts.startStage)) : 0,
      order: 0, copies: 0, stamps: [], pairEvolution: true,
      gold: opts.startGold != null ? Number(opts.startGold) : 4,
      refreshCount: 0,
      firstPackBoughtThisStage: false,
      prepSkillUsed: false,
      linnaCopyUsed: false,
      dahaoSweepUsed: false,
      minaAwakened: false,
      kaiTicketGranted: false,
      nextQuotaWagerMult: 1.0,
      packsRippedTotal: 0,
      packsRippedThisPrep: 0,
      packsAndRefreshesTotal: 0,
      snacksUsedTotal: 0,
      snacksUsedThisPrep: 0,
      stickersAppliedThisPrep: false,
      soldOrDiscardedThisPrep: 0,
      pityNoMaxTierPacks: 0,
      pityNoVariantCards: 0,
      stage12Guaranteed2StarPending: true,
      totalElapsedShiftSec: 0,
      peakSingleShopScore: 0,
      totalMilestonesInRun: 0,
      uidCounter: 1,
      board: {
        showcase: [null, null, null],
        stage: [null, null, null],
        backstage: [null, null, null]
      },
      hand: [],
      stickerTray: [],
      shelf: [null, null, null],
      anteBossBlinds: {}, // ante -> [bossId, ...]
      activePackModal: null,
      pendingHoloQueue: [],
      lastWageSummary: null
    };

    // Draw distinct bosses while keeping the seeded shuffle stream stable for packs.
    const seenBosses = new Set();
    for (let ante = 1; ante <= 6; ante++) {
      const pool = window.DB.bossBlinds.filter(b => b.minAnte <= Math.min(3, ante));
      const picks = shuffleWithRun(run, pool);
      if (ante > 3) continue;
      const count = ante === 3 && stakeLevel >= 8 ? 2 : 1;
      const ids = picks.filter(b => !seenBosses.has(b.id)).slice(0, count).map(b => b.id);
      run.anteBossBlinds[ante] = ids;
      for (const id of ids) seenBosses.add(id);
    }

    setFinalBosses(run);
    if (forcedCollector) {
      run.collectorOptions = [forcedCollector];
      selectCollectorAndStart(run, forcedCollector);
    } else {
      const shuffled = shuffleWithRun(run, window.DB.collectors.map(c => c.id));
      run.collectorOptions = shuffled.slice(0, 3);
    }

    return run;
  }

  function makeMonsterInstance(run, cardId, opts = {}) {
    const inst = {
      uid: `u_${run.uidCounter++}`,
      kind: "monster",
      id: cardId,
      count: 1,
      isHolo: !!opts.isHolo,
      holoTraitId: opts.holoTraitId || null,
      glitchId: opts.glitchId || null,
      stickers: opts.stickers ? [...opts.stickers] : [],
      extraKeywords: [],
      permBonusP: opts.permBonusP || 0,
      permBonusM: opts.permBonusM || 0,
      permCdMult: 1.0,
      snacksEaten: 0,
      eggProgress: 0,
      bountyGold: 0,
      stagesAged: 0
    };
    return inst;
  }

  function makeSnackItem(run, snackDef, extraP = 0) {
    return {
      uid: `i_${run.uidCounter++}`,
      kind: "snack",
      snackId: snackDef.id,
      name: snackDef.name,
      icon: snackDef.icon,
      addP: snackDef.addP + extraP,
      addM: snackDef.addM || 0,
      cdMult: snackDef.cdMult || 1,
      desc: extraP > 0 ? `餵食任一怪獸：永久 +${snackDef.addP + extraP} 產能` : snackDef.desc
    };
  }

  function makeSealedPackItem(run, offer) {
    return {
      uid: `p_${run.uidCounter++}`,
      kind: "pack",
      packOffer: { ...offer, price: 0 }
    };
  }

  function makeHoloTicketItem(run) {
    return {
      uid: `t_${run.uidCounter++}`,
      kind: "ticket",
      name: "奇蹟全息進化券",
      icon: "🎫",
      desc: "拖曳或指定場上／手牌 1 隻非閃卡怪，直接進化為 ✨ 跨族閃卡並三選一特技！"
    };
  }

  function selectCollectorAndStart(run, collectorId) {
    run.collectorId = collectorId;
    if ((run.modifiers || []).includes("mod_06")) {
      run.hand.push(makeHoloTicketItem(run));
    }

    if (run.mode === "sandbox" && run.stageIndex > 0) {
      // A playable loan team for visiting later districts directly.
      const stg = getStageConfig(run.stageIndex);
      const roster = [
        ["arc_03","din_03","arc_01","arc_14","arc_16","arc_18"],
        ["dic_02","spi_02","goo_03","spi_14","arc_13","drg_17"],
        ["clk_04","clk_02","swt_06","clk_12","swt_16","din_18"]
      ];
      ["showcase","stage","backstage"].forEach((z,i) => {
        for (let j = 0; j < stg.slotsPerZone; j++) {
          const pool = roster[i].slice(0,Math.min(6,stg.ante+2));
          const u = makeMonsterInstance(run,pool[j + Math.max(0,pool.length-3)]);
          u.permBonusP = [0,5,35,70,115,160][stg.ante-1];
          if (stg.ante === 2 && z === "stage") u.permBonusM = 1.25;
          run.board[z][j] = u;
        }
      });
    }

    // Collector bonus starting gold / items
    if (collectorId === "col_04") {
      run.hand.push(makeSnackItem(run, SNACK_CATALOG[0], 0)); // 水果糖
      // Also col_04 gets surprise candy on X-1 stages:
      run.hand.push(makeSnackItem(run, { id: "snk_surp", name: "驚喜軟糖", icon: "🍬", addP: 8, addM: 0.15, cdMult: 1, desc: "永久 +8 產能、+0.15 Mult" }));
    }
    if (collectorId === "col_05") {
      const s1 = pickOne(run, window.DB.stickers.filter(s => s.tier === 1));
      if (s1) run.stickerTray.push(s1.id);
    }
    if (collectorId === "col_07") run.gold += 2;
    if (collectorId === "col_08") run.gold += 3;
    if (collectorId === "col_09") {
      run.gold += 3;
      run.hand.push(makeSealedPackItem(run, buildGeneralOffer(1, "1-1")));
    }

    // Open Collector's free starter pack immediately!
    const starterOffer = buildCollectorStarterOffer(run, collectorId);
    generateShelf(run);
    if ((run.modifiers || []).includes("mod_08")) {
      run.hand.push(makeSealedPackItem(run, buildMiniPackOffer(run)));
    }
    openPackOffer(run, starterOffer, true);
  }

  function buildCollectorStarterOffer(run, cid) {
    const base = {
      uid: `starter_${cid}`,
      kind: "monster_pack",
      title: "專屬迎新起始包",
      art: "packs/pack_series1_starter.webp",
      cardCount: 3,
      pickCount: 2,
      price: 0,
      starterMode: cid
    };
    if (cid === "col_02" || cid === "col_07" || cid === "col_08") base.pickCount = 1;
    if (cid === "col_04" || cid === "col_05") { base.cardCount = 2; base.pickCount = 2; }
    return base;
  }

  function buildGeneralOffer(k, stageId) {
    const arts = {
      1: "packs/pack_series1_starter.webp",
      2: "packs/pack_series2_booster.webp",
      3: "packs/pack_series3_master.webp"
    };
    const sizeNames = { 1: "小包", 2: "中包", 3: "大包" };
    return {
      kind: "monster_pack",
      subType: "general",
      k,
      m: 2,
      title: `一般補充・${sizeNames[k]}`,
      subtitle: `${2 * k + 1} 選 ${k} · 全種族隨機`,
      art: arts[k],
      cardCount: 2 * k + 1,
      pickCount: k,
      price: 1 + 2 * k
    };
  }

  function buildMiniPackOffer(run) {
    return {
      kind: "monster_pack",
      subType: "mini",
      k: 1,
      m: 0,
      title: "🎁 迷你體驗包",
      subtitle: "2 選 1 · 免費贈禮（或留手牌囤包）",
      art: "packs/pack_special_mini.webp",
      cardCount: 2,
      pickCount: 1,
      price: 0
    };
  }

  function buildBossLootPackOffer() {
    return {
      kind: "monster_pack",
      subType: "boss_loot",
      k: 1,
      m: 0,
      title: "🏆 業績大賞戰利品包",
      subtitle: "3 選 1 · 保底高星核心＋預裝貼紙",
      art: "packs/pack_special_loot.webp",
      cardCount: 3,
      pickCount: 1,
      price: 0
    };
  }

  function adjustOfferPrice(run, offer) {
    if (offer.price <= 0) return 0;
    let p = offer.price;
    if ((run.modifiers || []).includes("mod_01")) p = Math.max(2, p - 1);
    if ((run.modifiers || []).includes("mod_07")) p += 1;
    if ((run.stakeLevel || 1) >= 4 && (offer.k === 3 || offer.kind === "sticker_pack")) p += 1;
    if (run.collectorId === "col_06" && !run.firstPackBoughtThisStage) p = Math.max(2, p - 1);
    return p;
  }

  function generateShelf(run) {
    const stg = getStageConfig(run.stageIndex);
    const allowedK = [1];
    if (stg.packSizesUnlocked.includes("medium")) allowedK.push(2);
    if (stg.packSizesUnlocked.includes("large")) allowedK.push(3);

    const facs = ["goo", "clockwork", "dicefolk", "spirit", "dragon", "sweet", "dino", "arcade"];
    const candidates = [];

    // 1. General Packs
    allowedK.forEach(k => candidates.push({ key: `gen_${k}`, weight: 22, build: () => buildGeneralOffer(k, stg.stageId) }));

    // 2. Single Faction Packs
    facs.forEach(fac => {
      const k = pickOne(run, allowedK);
      const fm = FACTION_META[fac];
      const sz = { 1: "小包", 2: "中包", 3: "大包" }[k];
      candidates.push({
        key: `fac_${fac}`,
        weight: 8,
        build: () => ({
          kind: "monster_pack",
          subType: "faction",
          faction: fac,
          k,
          m: 4,
          title: `${fm.icon} ${fm.name}・${sz}`,
          subtitle: `${2 * k + 1} 選 ${k} · 80% ${fm.name}`,
          art: `packs/${fm.packId}.webp`,
          cardCount: 2 * k + 1,
          pickCount: k,
          price: 1 + 4 * k
        })
      });
    });

    // 3. Dual-Faction Packs
    for (let i = 0; i < 3; i++) {
      const pair = shuffleWithRun(run, facs).slice(0, 2);
      const k = pickOne(run, allowedK);
      const fA = FACTION_META[pair[0]], fB = FACTION_META[pair[1]];
      const sz = { 1: "小包", 2: "中包", 3: "大包" }[k];
      candidates.push({
        key: `dual_${pair[0]}_${pair[1]}`,
        weight: 12,
        build: () => ({
          kind: "monster_pack",
          subType: "dual",
          factions: pair,
          k,
          m: 3,
          title: `${fA.icon}${fB.icon} 雙族聯名・${sz}`,
          subtitle: `${2 * k + 1} 選 ${k} · ${fA.name.slice(2)}/${fB.name.slice(2)}`,
          art: `packs/${fA.packId}.webp`,
          cardCount: 2 * k + 1,
          pickCount: k,
          price: 1 + 3 * k
        })
      });
    }

    // 4. Pure Neutral Pack
    if (run.stageIndex >= 1) {
      const k = pickOne(run, allowedK);
      const sz = { 1: "小包", 2: "中包", 3: "大包" }[k];
      candidates.push({
        key: "pure_neutral",
        weight: 8,
        build: () => ({
          kind: "monster_pack",
          subType: "neutral",
          k,
          m: 4,
          title: `⚪ 純中立萬用・${sz}`,
          subtitle: `${2 * k + 1} 選 ${k} · 100% 中立卡`,
          art: "packs/pack_series4_legend.webp",
          cardCount: 2 * k + 1,
          pickCount: k,
          price: 1 + 4 * k
        })
      });
    }

    // 5. Sticker Pack
    candidates.push({
      key: "sticker_pack",
      weight: 22,
      build: () => ({
        kind: "sticker_pack",
        subType: "sticker",
        k: 1,
        title: "🏷️ 貼紙扭蛋包",
        subtitle: "2 選 1 · 獨家電路與乘區貼紙",
        art: "packs/pack_special_sticker.webp",
        cardCount: 2,
        pickCount: 1,
        price: 5
      })
    });

    // 6. Rare Special Packs (Candy Bag 4G, Glitch Box 8G, High-Roller 9G)
    candidates.push({
      key: "candy_bag",
      weight: 7,
      build: () => ({
        kind: "snack_pack",
        subType: "candy",
        k: 2,
        title: "🍬 糖果福袋包",
        subtitle: "3 選 2 · 永久強化零食（不佔貼紙格）",
        art: "packs/pack_faction_sweet.webp",
        cardCount: 3,
        pickCount: 2,
        price: 4
      })
    });

    if (run.stageIndex >= 2) {
      candidates.push({
        key: "glitch_box",
        weight: 6,
        build: () => ({
          kind: "monster_pack",
          subType: "glitch_box",
          k: 1,
          title: "🌈 異變改裝盲盒包",
          subtitle: "3 選 1 · 100% 預裝貼紙或⚡異變卡",
          art: "packs/pack_special_glitch.webp",
          cardCount: 3,
          pickCount: 1,
          price: 8
        })
      });
    }

    if (run.stageIndex >= 4) {
      candidates.push({
        key: "blackmarket",
        weight: 5,
        build: () => ({
          kind: "monster_pack",
          subType: "blackmarket",
          k: 1,
          title: "🎰 跳級豪賭盲包",
          subtitle: "3 選 1 · 保底最高星＋25% 跳級偷高星",
          art: "packs/pack_special_blackmarket.webp",
          cardCount: 3,
          pickCount: 1,
          price: 9
        })
      });
    }

    // Pick 3 distinct shelf offers by weight
    const chosen = [];
    let pool = [...candidates];
    for (let slot = 0; slot < 3; slot++) {
      const totalW = pool.reduce((s, x) => s + x.weight, 0);
      let r = nextRng(run) * totalW;
      let idx = 0;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].weight;
        if (r <= 0) { idx = i; break; }
      }
      const picked = pool.splice(idx, 1)[0];
      const offer = picked.build();
      offer.shelfSlot = slot;
      offer.peekedCard = null;
      chosen.push(offer);
    }
    if (run.stageIndex === 0 && !run.firstPackBoughtThisStage &&
        !chosen.some(o => o.kind === "monster_pack" && adjustOfferPrice(run,o) <= run.gold) &&
        !chosen.some(o => o.subType === "general")) {
      chosen[0] = { ...buildGeneralOffer(1, "1-1"), shelfSlot:0 };
    }
    run.shelf = chosen;
  }

  function rollTierFromOdds(run, oddsObj) {
    const r = nextRng(run);
    let acc = 0;
    let maxUnlocked = 1;
    for (let t = 1; t <= 5; t++) {
      const w = oddsObj[String(t)] || 0;
      if (w > 0) maxUnlocked = t;
      acc += w;
      if (r <= acc && w > 0) return t;
    }
    return maxUnlocked;
  }

  function getMaxUnlockedTier(oddsObj) {
    let m = 1;
    for (let t = 1; t <= 5; t++) if ((oddsObj[String(t)] || 0) > 0) m = t;
    return m;
  }

  function rollMonsterCardsForOffer(run, offer) {
    const stg = getStageConfig(run.stageIndex);
    const maxTier = getMaxUnlockedTier(stg.tierOdds);
    let count = offer.cardCount;
    let picks = offer.pickCount;

    // Collector col_01 Xiaofeng: every 3rd pack ripped gives +1 card & +1 pick!
    const isStarter = !!offer.starterMode;
    if (!isStarter && run.collectorId === "col_01" && ((run.packsRippedTotal + 1) % 3 === 0)) {
      count += 1;
      picks += 1;
    }

    const isGodPack = !isStarter && nextRng(run) < 0.01;
    const results = [];
    let sawMaxTier = false;

    for (let i = 0; i < count; i++) {
      let tier = 1;
      if (isStarter) {
        tier = (offer.starterMode === "col_02" && i === 0 && nextRng(run) < 0.5) ? 2 : 1;
      } else if (isGodPack) {
        tier = Math.max(maxTier, Math.min(5, maxTier + (nextRng(run) < 0.4 ? 1 : 0)));
      } else if (offer.subType === "blackmarket" || offer.subType === "boss_loot") {
        tier = maxTier;
        if (offer.subType === "blackmarket" && nextRng(run) < 0.25) tier = Math.min(5, tier + 1);
      } else {
        tier = rollTierFromOdds(run, stg.tierOdds);
      }

      // Stage 1-2 first pack 2* guarantee
      if (!isStarter && run.stageIndex === 1 && run.stage12Guaranteed2StarPending && i === count - 1 && !results.some(x => cardDef(x.id).tier >= 2)) {
        tier = 2;
      }
      // Pity: 3 consecutive packs without maxTier
      if (!isStarter && run.pityNoMaxTierPacks >= 3 && i === count - 1 && !sawMaxTier) {
        tier = maxTier;
      }
      if (tier >= maxTier) sawMaxTier = true;

      // Determine faction filter
      let facFilter = null;
      if (isStarter) {
        if (offer.starterMode === "col_10" && i === 0) facFilter = c => c.faction === "arcade";
        else if (offer.starterMode === "col_03" && i === 0) facFilter = c => c.keywords.includes("DEATHRATTLE") || c.keywords.includes("SPLIT");
      } else if (offer.subType === "faction") {
        const wantFac = nextRng(run) < 0.80 ? offer.faction : "neutral";
        facFilter = c => c.faction === wantFac;
      } else if (offer.subType === "dual") {
        const r = nextRng(run);
        const wantFac = r < 0.40 ? offer.factions[0] : (r < 0.80 ? offer.factions[1] : "neutral");
        facFilter = c => c.faction === wantFac;
      } else if (offer.subType === "neutral") {
        facFilter = c => c.faction === "neutral";
      }

      let pool = window.DB.cards.filter(c => c.tier === tier && (!facFilter || facFilter(c)));
      if (!pool.length) pool = window.DB.cards.filter(c => c.tier === tier);

      // Starter col_06 guaranteed pair
      let chosenDef = pickOne(run, pool);
      if (isStarter && offer.starterMode === "col_06" && i === 1 && results[0]) {
        chosenDef = window.DB.cardsMap[results[0].id];
      }

      const inst = makeMonsterInstance(run, chosenDef.id);

      // Roll Pre-attached Sticker or Glitch variant
      if (!isStarter) {
        const hasAppraiser = getAllOwnedMonsters(run).some(u => u.id === "neu_21");
        const modDouble = (run.modifiers || []).includes("mod_03") ? 2.0 : 1.0;
        const appMult = hasAppraiser ? 1.5 : 1.0;
        let stickerRate = (run.stageIndex < 3 ? 0.10 : 0.15) * modDouble * appMult;
        let glitchRate = ((run.modifiers || []).includes("mod_05") ? 0.20 : (run.stageIndex < 3 ? 0.03 : 0.05)) * modDouble * appMult;

        const forceVariant = isGodPack || offer.subType === "glitch_box" || offer.subType === "boss_loot" ||
          (run.pityNoVariantCards >= 11) ||
          (run.collectorId === "col_02" && i === 0 && nextRng(run) < 0.25);

        if (forceVariant || nextRng(run) < (stickerRate + glitchRate)) {
          run.pityNoVariantCards = 0;
          const doGlitch = !isGodPack && offer.subType !== "boss_loot" && (nextRng(run) < (glitchRate / (stickerRate + glitchRate + 0.001)));
          if (doGlitch) {
            const gKey = pickOne(run, Object.keys(GLITCH_DEFS));
            inst.glitchId = gKey;
          } else {
            const stPool = window.DB.stickers.filter(s => s.tier <= (isGodPack ? 3 : 2));
            const stPick = pickOne(run, stPool);
            if (stPick) inst.stickers.push(stPick.id);
          }
        } else {
          run.pityNoVariantCards++;
        }
      }

      results.push(inst);
    }

    if (!isStarter) {
      if (run.stageIndex === 1) run.stage12Guaranteed2StarPending = false;
      run.pityNoMaxTierPacks = sawMaxTier ? 0 : (run.pityNoMaxTierPacks + 1);
    }

    return { items: results, pickCount: Math.min(count, picks), isGodPack };
  }

  function cardDef(id) {
    return window.DB.cardsMap[id];
  }

  function openPackOffer(run, offer, isFreeOrFromHand = false) {
    let modalData = null;
    if (offer.kind === "sticker_pack") {
      const stg = getStageConfig(run.stageIndex);
      const t1 = rollTierFromOdds(run, stg.stickerTierOdds);
      const t2 = rollTierFromOdds(run, stg.stickerTierOdds);
      const p1 = pickOne(run, window.DB.stickers.filter(s => s.tier === t1)) || window.DB.stickers[0];
      let pool2 = window.DB.stickers.filter(s => s.tier === t2 && s.id !== p1.id);
      if (!pool2.length) pool2 = window.DB.stickers.filter(s => s.id !== p1.id);
      const p2 = pickOne(run, pool2);
      modalData = {
        offer,
        packKind: "sticker_pack",
        swollen: false,
        popped: false,
        maxTier: Math.max(p1.tier, p2.tier),
        isGodPack: false,
        pickCount: 1,
        selectedIndices: [],
        canStoreSealed: false,
        options: [p1, p2].map(s => ({ kind: "sticker", stickerId: s.id }))
      };
    } else if (offer.kind === "snack_pack") {
      const pool = shuffleWithRun(run, SNACK_CATALOG.slice(0, 6)).slice(0, 3);
      modalData = {
        offer,
        packKind: "snack_pack",
        swollen: false,
        popped: false,
        maxTier: 3,
        isGodPack: false,
        pickCount: 2,
        selectedIndices: [],
        canStoreSealed: false,
        options: pool.map(sn => makeSnackItem(run, sn, 0))
      };
    } else {
      const rolled = offer._preRolled || rollMonsterCardsForOffer(run, offer);
      const maxT = Math.max(...rolled.items.map(it => cardDef(it.id).tier));
      modalData = {
        offer,
        packKind: "monster_pack",
        swollen: false,
        popped: false,
        maxTier: maxT,
        isGodPack: rolled.isGodPack,
        pickCount: rolled.pickCount,
        selectedIndices: [],
        canStoreSealed: !offer.starterMode && !offer._fromHand,
        options: rolled.items
      };
    }

    run.activePackModal = modalData;
    run.phase = "opening_pack";
    saveRun(run);
  }

  // Triggered when player taps the foil pack to pop it!
  function popActivePack(run) {
    const m = run.activePackModal;
    if (!m || m.popped) return;
    m.popped = true;

    if (!m.offer.starterMode) {
      run.packsRippedTotal++;
      run.packsRippedThisPrep++;
      run.packsAndRefreshesTotal++;

      // Dragon permanent pack-rip triggers across board & hand!
      const isMedOrLarge = (m.offer.k || 1) >= 2;
      const isLarge = (m.offer.k || 1) >= 3;
      const allOwned = getAllOwnedMonsters(run);
      const hasDrg16 = allOwned.filter(u => u.id === "drg_16");

      allOwned.forEach(u => {
        const mult = u.count || 1;
        if (u.id === "drg_01") u.permBonusP = (u.permBonusP || 0) + 5 * mult;
        if (u.id === "drg_10") u.permBonusP = (u.permBonusP || 0) + (isLarge ? 16 : 8) * mult;
        if (u.id === "drg_15" && isMedOrLarge) u.permBonusP = (u.permBonusP || 0) + 18 * mult;
        if (u.isHolo && u.holoTraitId === "ht_drg_1") u.permBonusP = (u.permBonusP || 0) + 12;
        if (u.id === "drg_06") {
          u.eggProgress = (u.eggProgress || 0) + 1;
          checkDragonEggHatch(u);
        }
        if (isLarge && hasDrg16.length > 0 && (cardDef(u.id).faction === "dragon" || u.id === "neu_07" || u.id === "neu_26")) {
          u.permBonusP = (u.permBonusP || 0) + 25 * hasDrg16.length;
        }
      });
      if (isLarge) {
        hasDrg16.forEach(d => { d.permXMultBonus = (d.permXMultBonus || 0) + 0.15; });
      }
    }
    saveRun(run);
  }

  function storeActivePackSealed(run) {
    const m = run.activePackModal;
    if (!m || !m.canStoreSealed) return { ok: false, msg: "此卡包無法原封收納" };
    if (run.hand.length >= getHandCap(run)) return { ok: false, msg: "手牌替補席已滿！" };
    run.hand.push(makeSealedPackItem(run, m.offer));
    run.activePackModal = null;
    run.phase = "prep";
    saveRun(run);
    return { ok: true };
  }

  function confirmPackPicks(run, meta) {
    const m = run.activePackModal;
    if (!m || !m.popped) return { ok: false, msg: "請先捏爆卡包" };
    if (m.selectedIndices.length !== m.pickCount || new Set(m.selectedIndices).size !== m.pickCount ||
        m.selectedIndices.some(i => !Number.isInteger(i) || !m.options[i])) {
      return { ok: false, msg: `請揀選 ${m.pickCount} 項` };
    }

    const unpickedCount = m.options.length - m.selectedIndices.length;
    if (unpickedCount > 0) addSpiritSoulAbsorb(run, unpickedCount);

    for (const idx of m.selectedIndices) {
      const opt = m.options[idx];
      if (opt.kind === "sticker") {
        if (run.stickerTray.length < 3) {
          run.stickerTray.push(opt.stickerId);
        } else {
          run.gold += 1; // tray full fallback
        }
      } else if (opt.kind === "snack") {
        if (run.hand.length < getHandCap(run)) run.hand.push(opt);
      } else if (opt.kind === "monster") {
        recordBinder(meta, opt, false);
        deliverMonsterToPlayer(run, opt, meta);
        // goo_13 Twin Slime 50% free copy!
        if (opt.id === "goo_13") {
          const L = (run.collectorId === "col_02" ? 1 : 0) + ((run.modifiers || []).includes("mod_03") ? 2 : 0);
          if (nextRng(run) < Math.min(0.95, 0.50 + 0.10 * L)) {
            deliverMonsterToPlayer(run, makeMonsterInstance(run, "goo_13"), meta);
          }
        }
      }
    }

    saveMeta(meta);
    run.activePackModal = null;
    if (run.pendingHoloQueue.length > 0) {
      run.phase = "holo_choice";
    } else {
      run.phase = "prep";
    }
    saveRun(run);
    return { ok: true };
  }

  function deliverMonsterToPlayer(run, inst, meta) {
    // Resolve a matching card before applying the hand cap, including free copies.
    if (!inst.isHolo && countNonHoloCopies(run, inst.id)) {
      run.hand.push(inst);
      checkAllPairs(run, meta);
      return;
    }

    const stg = getStageConfig(run.stageIndex);
    const slots = stg.slotsPerZone || 2;
    // Give a fresh team a scorer even if all starter choices prefer the support rows.
    const starter = run.activePackModal?.offer.starterMode && run.stageIndex === 0;
    const preferred = cardDef(inst.id).preferredZone || "showcase";
    const first = starter && !run.board.showcase.some(Boolean) ? "showcase"
      : starter && preferred === "backstage" && !run.board.stage.some(Boolean) ? "stage" : preferred;
    const prefOrder = [first, "showcase", "stage", "backstage"];
    if (run.stageIndex === 0 && getAllBoardUnits(run).length < 3) {
      for (const z of prefOrder) {
        for (let c = 0; c < slots; c++) {
          if (!run.board[z][c]) {
            run.board[z][c] = inst;
            return;
          }
        }
      }
    }

    // Put unmatched cards in the hand, then on the board, then redeem for gold.
    if (run.hand.length < getHandCap(run)) {
      run.hand.push(inst);
      return;
    }
    for (const z of prefOrder) {
      for (let c = 0; c < slots; c++) {
        if (!run.board[z][c]) {
          run.board[z][c] = inst;
          return;
        }
      }
    }
    run.gold += getSellValue(inst);
  }

  function getAllBoardUnits(run) {
    const arr = [];
    ["showcase", "stage", "backstage"].forEach(z => {
      run.board[z].forEach((u, col) => { if (u) arr.push({ u, z, col }); });
    });
    return arr;
  }

  function countNonHoloCopies(run, cardId) {
    return getAllOwnedMonsters(run).reduce((count,u) =>
      count + (!u.isHolo && u.id === cardId ? u.count || 1 : 0), 0);
  }

  function checkAllPairs(run, meta) {
    const singles = new Map();
    let merged = 0;
    // Board slots come first. The anchor stays in place, including when the hand is full.
    for (const u of getAllOwnedMonsters(run)) {
      if (u.isHolo) continue;
      const anchor = singles.get(u.id);
      if (!anchor && (u.count || 1) < 2) {
        singles.set(u.id,u);
        continue;
      }
      // A v5.0 hand stack already holds the combined bonuses of two cards.
      const pair = anchor ? [anchor,u] : [u];
      const holo = makeMonsterInstance(run, u.id, {isHolo:true});
      for (const key of ["permBonusP","permBonusM","permXMultBonus","snacksEaten","bountyGold"]) {
        holo[key] = pair.reduce((n, card) => n + (card[key] || 0),0);
      }
      holo.extraKeywords = [...new Set(pair.flatMap(card => card.extraKeywords || []))];
      holo.permCdMult = Math.min(...pair.map(card => card.permCdMult || 1));
      holo.eggProgress = Math.max(...pair.map(card => card.eggProgress || 0));
      holo._spi08StageGain = Math.max(...pair.map(card => card._spi08StageGain || 0));
      checkDragonEggHatch(holo);
      const glitch = pair.find(card => card.glitchId);
      if (glitch) {
        holo.glitchId = glitch.glitchId;
        holo.stagesAged = glitch.stagesAged || 0;
      }
      for (const sid of pair.flatMap(card => card.stickers || [])) {
        const compatible = DB.stickersMap[sid].stackable || !holo.stickers.includes(sid);
        if (holo.glitchId !== "G1" && compatible && holo.stickers.length < getStickerSlotCap(run,holo)) {
          holo.stickers.push(sid);
        } else if (run.stickerTray.length < 3) run.stickerTray.push(sid);
        else run.gold++;
      }
      for (const row of Object.values(run.board)) {
        for (let i=0; i<row.length; i++) {
          if (row[i] === pair[0]) row[i] = holo;
          else if (row[i] === u) row[i] = null;
        }
      }
      const handSlot = run.hand.indexOf(pair[0]);
      if (handSlot >= 0) run.hand[handSlot] = holo;
      const consumed = run.hand.indexOf(u);
      if (consumed >= 0) run.hand.splice(consumed,1);
      singles.delete(u.id);
      queueHoloTraitSelection(run,holo);
      if (meta) recordBinder(meta,holo,false);
      merged++;
    }
    if (merged && meta) saveMeta(meta);
    return merged;
  }

  function queueHoloTraitSelection(run, holoInst) {
    const def = cardDef(holoInst.id);
    const otherFactions = ["goo", "clockwork", "dicefolk", "spirit", "dragon", "sweet", "dino", "arcade"]
      .filter(f => f !== def.faction);
    const pickedFacs = shuffleWithRun(run, otherFactions).slice(0, 3);
    const traitChoices = pickedFacs.map(fac => {
      const facTraits = window.DB.traits.filter(t => t.sourceFaction === fac);
      return pickOne(run, facTraits).id;
    });
    run.pendingHoloQueue.push({
      unitUid: holoInst.uid,
      cardId: holoInst.id,
      choices: traitChoices
    });
  }

  function chooseHoloTrait(run, meta, traitId) {
    const cur = run.pendingHoloQueue[0];
    if (!cur || !cur.choices.includes(traitId)) return false;
    const target = getAllOwnedMonsters(run).find(u => u.uid === cur.unitUid);
    if (target) {
      target.holoTraitId = traitId;
      if (meta) {
        recordBinder(meta, target, false);
        saveMeta(meta);
      }
    }
    run.pendingHoloQueue.shift();
    if (run.pendingHoloQueue.length === 0) {
      run.phase = run.afterHolo || "prep";
      delete run.afterHolo;
    }
    saveRun(run);
    return true;
  }

  function checkDragonEggHatch(u) {
    if (u.id === "drg_06" && (u.eggProgress || 0) >= 3) {
      // Transform permBonusP so its total Power becomes >= 85 and gains SHIELD!
      const def = cardDef("drg_06");
      const curBase = u.isHolo ? def.holoBasePower : def.basePower;
      u.permBonusP = Math.max(u.permBonusP || 0, 85 - curBase);
      if (!u.extraKeywords.includes("SHIELD")) u.extraKeywords.push("SHIELD");
      u._hatched = true;
    }
  }

  function addSpiritSoulAbsorb(run, count) {
    // spi_08 absorbs up to +12 P per stage prep from sold/unpicked cards
    getAllOwnedMonsters(run).forEach(u => {
      if (u.id === "spi_08") {
        const curCap = u._spi08StageGain || 0;
        const add = Math.min(12 - curCap, count * 3);
        if (add > 0) {
          u._spi08StageGain = curCap + add;
          u.permBonusP = (u.permBonusP || 0) + add;
        }
      }
    });
  }

  function getSellValue(item) {
    if (!item) return 0;
    if (item.kind === "sticker") return 1;
    if (item.kind === "snack" || item.kind === "pack" || item.kind === "ticket") return 0;
    const cnt = item.count || 1;
    let base = item.isHolo ? 2 : (1 * cnt);
    if (item.id === "neu_01") base += 1 * cnt;
    base += (item.stickers || []).length;
    base += (item.bountyGold || 0);
    return base;
  }

  function buyShelfPack(run, slotIdx) {
    const offer = run.shelf[slotIdx];
    if (!offer) return { ok: false, msg: "此貨架已售罄" };
    const price = adjustOfferPrice(run, offer);
    if (run.gold < price) return { ok: false, msg: "打工錢不足！" };

    run.gold -= price;
    run.firstPackBoughtThisStage = true;
    run.shelf[slotIdx] = null;

    // neu_26 Ultimate Shapeshifter gains +16 P & +1.2 M whenever buying any pack!
    getAllOwnedMonsters(run).forEach(u => {
      if (u.id === "neu_26") {
        u.permBonusP = (u.permBonusP || 0) + 16;
        u.permBonusM = (u.permBonusM || 0) + 1.2;
      }
    });

    if (run.collectorId === "col_09" && !run.minaAwakened && run.gold >= 30) {
      awakenMina(run);
    }

    openPackOffer(run, offer, false);
    return { ok: true };
  }

  function awakenMina(run) {
    if (run.minaAwakened) return;
    run.minaAwakened = true;
    const facs = ["goo", "clockwork", "dicefolk", "spirit", "dragon", "sweet", "dino", "arcade"];
    const fac = pickOne(run, facs);
    const fm = FACTION_META[fac];
    if (run.hand.length < getHandCap(run)) {
      run.hand.push(makeSealedPackItem(run, {
        kind: "monster_pack",
        subType: "faction",
        faction: fac,
        k: 3,
        m: 0,
        title: `👑 千金覺醒・${fm.name}大包`,
        subtitle: "7 選 3 · 30 金任務免費獎勵！",
        art: `packs/${fm.packId}.webp`,
        cardCount: 7,
        pickCount: 3,
        price: 0
      }));
    }
  }

  function getRefreshCost(run) {
    const freeCount = getAllOwnedMonsters(run).some(u => u.id === "neu_16") ? 2 : 1;
    return Math.max(0, run.refreshCount - (freeCount - 1));
  }

  function refreshShelf(run) {
    const cost = getRefreshCost(run);
    if (run.gold < cost) return { ok: false, msg: "打工錢不足以刷新貨架" };
    run.gold -= cost;
    run.refreshCount++;
    run.packsAndRefreshesTotal++;
    generateShelf(run);
    saveRun(run);
    return { ok: true };
  }

  // Apply sticker from stickerTray[trayIdx] onto target monster instance
  function applyStickerToUnit(run, trayIdx, targetUnit) {
    const sid = run.stickerTray[trayIdx];
    if (!sid || !targetUnit || targetUnit.kind !== "monster") return { ok: false, msg: "目標無效" };
    if (targetUnit.glitchId === "G1") return { ok: false, msg: "錯印雙倍核無法黏貼貼紙！" };

    const sDef = window.DB.stickersMap[sid];
    const maxCap = getStickerSlotCap(run, targetUnit);
    if (!sDef.stackable && targetUnit.stickers.includes(sid)) {
      return { ok: false, msg: "此貼紙效果不可重複疊貼同一隻怪！" };
    }
    if (targetUnit.stickers.length >= maxCap) {
      return { ok: false, msg: `貼紙槽已滿（上限 ${maxCap} 格）！` };
    }

    run.stickerTray.splice(trayIdx, 1);
    targetUnit.stickers.push(sid);
    run.stickersAppliedThisPrep = true;

    // Clockwork permanent sticker triggers (clk_07, clk_09)
    if (targetUnit.id === "clk_07") {
      targetUnit.permBonusP = (targetUnit.permBonusP || 0) + 14;
      targetUnit.permCdMult = (targetUnit.permCdMult || 1) * 0.92;
    }
    ["showcase", "stage", "backstage"].forEach(z => {
      run.board[z].forEach(u => {
        if (u && (cardDef(u.id).faction === "clockwork" || u.id === "neu_07" || u.id === "neu_26")) {
          const has09 = getAllBoardUnits(run).filter(x => x.u.id === "clk_09").length;
          if (has09 > 0) {
            u.permBonusP = (u.permBonusP || 0) + 10 * has09;
            u.permBonusM = (u.permBonusM || 0) + 0.25 * has09;
          }
        }
      });
    });

    saveRun(run);
    return { ok: true };
  }

  // Feed permanent snack in hand[handIdx] to target monster
  function feedSnackToUnit(run, handIdx, targetUnit) {
    const sn = run.hand[handIdx];
    if (!sn || sn.kind !== "snack" || !targetUnit || targetUnit.kind !== "monster") {
      return { ok: false, msg: "無效的餵食目標" };
    }

    let mult = 1.0;
    if (getAllOwnedMonsters(run).some(u => u.id === "swt_15")) mult *= 2.0;
    if (targetUnit.id === "swt_02") mult *= 1.5;
    if (targetUnit.isHolo && targetUnit.holoTraitId === "ht_swt_1") mult *= 2.0;
    if (run.collectorId === "col_04") {
      const L = (run.modifiers || []).includes("mod_03") ? 2 : 0;
      if (nextRng(run) < Math.min(0.95, 0.50 + 0.10 * L)) mult *= 2.0;
    }

    const gainP = Math.round(sn.addP * mult);
    const gainM = (sn.addM || 0) * mult;

    targetUnit.permBonusP = (targetUnit.permBonusP || 0) + gainP;
    targetUnit.permBonusM = (targetUnit.permBonusM || 0) + gainM;
    if (sn.cdMult && sn.cdMult < 1) targetUnit.permCdMult = (targetUnit.permCdMult || 1) * sn.cdMult;
    targetUnit.snacksEaten = (targetUnit.snacksEaten || 0) + 1;

    run.hand.splice(handIdx, 1);
    run.snacksUsedTotal++;
    run.snacksUsedThisPrep++;

    // swt_07 share 50% to left neighbor if on board
    ["showcase", "stage", "backstage"].forEach(z => {
      for (let c = 1; c < 3; c++) {
        if (run.board[z][c] === targetUnit && targetUnit.id === "swt_07" && run.board[z][c - 1]) {
          run.board[z][c - 1].permBonusP = (run.board[z][c - 1].permBonusP || 0) + Math.round(gainP * 0.5);
        }
      }
    });

    // swt_10 & ht_swt_2 permanent snack synergy
    getAllBoardUnits(run).forEach(({ u }) => {
      if (u.id === "swt_10") {
        getAllBoardUnits(run).forEach(({ u: su }) => {
          if (cardDef(su.id).faction === "sweet" || su.id === "neu_07" || su.id === "neu_26") {
            su.permBonusP = (su.permBonusP || 0) + 6;
          }
        });
      }
      if (u.isHolo && u.holoTraitId === "ht_swt_2") {
        getAllBoardUnits(run).forEach(({ u: tu }) => { tu.permBonusP = (tu.permBonusP || 0) + 4; });
      }
    });

    saveRun(run);
    return { ok: true, gainP };
  }

  // Use Holo Evolution Ticket on a non-holo monster
  function useHoloTicketOnUnit(run, meta, handTicketIdx, targetUnit) {
    const tk = run.hand[handTicketIdx];
    if (!tk || tk.kind !== "ticket" || !targetUnit || targetUnit.kind !== "monster") {
      return { ok: false, msg: "請選擇一隻非閃卡怪獸" };
    }
    if (targetUnit.isHolo) return { ok: false, msg: "該怪獸已經是 ✨ 閃卡！" };

    run.hand.splice(handTicketIdx, 1);
    targetUnit.isHolo = true;
    targetUnit.count = 1;
    queueHoloTraitSelection(run, targetUnit);
    if (meta) {
      recordBinder(meta, targetUnit, false);
      saveMeta(meta);
    }
    run.phase = "holo_choice";
    saveRun(run);
    return { ok: true };
  }

  function sellItem(run, loc) {
    let removed = null;
    if (loc.area === "board") {
      removed = run.board[loc.zone][loc.col];
      if (!removed) return { ok: false };
      run.board[loc.zone][loc.col] = null;
    } else if (loc.area === "hand") {
      const it = run.hand[loc.index];
      if (!it || (it.kind !== "monster")) return { ok: false, msg: "消耗品與未拆卡包不可販售" };
      removed = it;
      run.hand.splice(loc.index, 1);
    } else if (loc.area === "sticker") {
      const sid = run.stickerTray[loc.index];
      if (!sid) return { ok: false };
      run.stickerTray.splice(loc.index, 1);
      run.gold += 1;
      saveRun(run);
      return { ok: true, goldGained: 1 };
    }

    if (!removed) return { ok: false };
    const val = getSellValue(removed);
    run.gold += val;
    addSpiritSoulAbsorb(run, removed.count || 1);

    // On-sell triggers: clk_01 -> free 1* sticker, swt_01 -> free fruit candy
    const cnt = removed.count || 1;
    if (removed.id === "clk_01") {
      for (let i = 0; i < cnt; i++) {
        if (run.stickerTray.length < 3) {
          const s1 = pickOne(run, window.DB.stickers.filter(s => s.tier === 1));
          if (s1) run.stickerTray.push(s1.id);
        }
      }
    }
    if (removed.id === "swt_01") {
      for (let i = 0; i < cnt; i++) {
        if (run.hand.length < getHandCap(run)) run.hand.push(makeSnackItem(run, SNACK_CATALOG[0], 0));
      }
    }

    if (run.collectorId === "col_09" && !run.minaAwakened && run.gold >= 30) awakenMina(run);
    saveRun(run);
    return { ok: true, goldGained: val };
  }

  // Collector Prep Active Skills (col_05, col_06, col_07, col_08, col_11, col_12)
  function useCollectorPrepSkill(run, meta, targetArg) {
    const cid = run.collectorId;
    if (cid === "col_05") {
      if (run.prepSkillUsed) return { ok: false, msg: "本關整備已使用過貼紙剝離" };
      if (run.gold < 1) return { ok: false, msg: "需要 1 金" };
      if (run.stickerTray.length >= 3) return { ok: false, msg: "貼紙暫存欄已滿（3/3）！" };
      const u = targetArg && targetArg.unit;
      if (!u || !u.stickers || !u.stickers.length) return { ok: false, msg: "請先點選一隻貼有貼紙的怪獸！" };
      run.gold -= 1;
      run.prepSkillUsed = true;
      const popped = u.stickers.pop();
      run.stickerTray.push(popped);
      saveRun(run);
      return { ok: true, msg: "🏷️ 已無損撕下貼紙退回暫存欄！" };
    }
    if (cid === "col_06") {
      if (run.prepSkillUsed) return { ok: false, msg: "本關已使用過 X 光透視眼" };
      const slot = targetArg?.slot ?? run.shelf.findIndex(x => x && x.kind === "monster_pack");
      const offer = run.shelf[slot];
      if (!offer || offer.kind !== "monster_pack") return { ok: false, msg: "貨架上沒有可透視的怪物卡包" };
      offer._preRolled = rollMonsterCardsForOffer(run, offer);
      const best = [...offer._preRolled.items].sort((a, b) => cardDef(b.id).tier - cardDef(a.id).tier)[0];
      offer.peekedCard = `${"★".repeat(cardDef(best.id).tier)} ${cardDef(best.id).name}`;
      run.prepSkillUsed = true;
      saveRun(run);
      return { ok: true, msg: `🕵️ 透視結果：包內最高星為【${offer.peekedCard}】！` };
    }
    if (cid === "col_07") {
      if (run.prepSkillUsed) return { ok: false, msg: "本關已使用過免費升規" };
      if (run.gold < 2) return { ok: false, msg: "需要 2 金發動升規" };
      const slot = targetArg?.slot ?? run.shelf.findIndex(x => x && x.kind === "monster_pack" && (x.k || 1) < 3);
      const offer = run.shelf[slot];
      if (!offer || offer.kind !== "monster_pack" || (offer.k || 1) >= 3) {
        return { ok: false, msg: "請選擇貨架上一包小包或中包怪物卡包" };
      }
      run.gold -= 2;
      run.prepSkillUsed = true;
      offer.k = (offer.k || 1) + 1;
      offer.cardCount = 2 * offer.k + 1;
      offer.pickCount = offer.k;
      const sz = { 2: "中包", 3: "大包" }[offer.k];
      offer.title = offer.title.replace(/小包|中包/, sz) + "⬆️";
      offer.subtitle = `${offer.cardCount} 選 ${offer.pickCount} · 升規原價！`;
      saveRun(run);
      return { ok: true, msg: `📦 卡包已原地升級為 ${offer.cardCount} 選 ${offer.pickCount}（維持原價）！` };
    }
    if (cid === "col_08") {
      if (run.prepSkillUsed) return { ok: false, msg: "本關已簽署過對賭協議" };
      run.prepSkillUsed = true;
      run.nextQuotaWagerMult = 1.35;
      run.gold += 4;
      saveRun(run);
      return { ok: true, msg: "🩸 對賭生效！立刻預支 +4 金，下一間店目標分數 +35%！" };
    }
    if (cid === "col_11") {
      if (run.linnaCopyUsed) return { ok: false, msg: "完美複印整局限用 1 次（已使用）" };
      const u = targetArg && targetArg.unit;
      if (!u || u.kind !== "monster" || u.isHolo || !getAllOwnedMonsters(run).includes(u) || cardDef(u.id).tier >= 5) {
        return { ok: false, msg: "請先點選場上或手牌 1 隻 1★～4★ 非閃卡怪獸！" };
      }
      run.linnaCopyUsed = true;
      const copy = makeMonsterInstance(run, u.id);
      deliverMonsterToPlayer(run, copy, meta);
      if (run.pendingHoloQueue.length > 0) run.phase = "holo_choice";
      saveRun(run);
      return { ok: true, msg: `🧬 複印成功，二連進化【${cardDef(u.id).name}】！` };
    }
    if (cid === "col_12") {
      if (run.dahaoSweepUsed) return { ok: false, msg: "貨架全包整局限用 1 次（已使用）" };
      if (run.stageIndex < 3) return { ok: false, msg: "第 2 章（Stage 2-1）起才可發動貨架全包！" };
      const avail = run.shelf.filter(Boolean);
      if (!avail.length) return { ok: false, msg: "目前貨架空無一物，請先刷新！" };
      run.dahaoSweepUsed = true;
      let swept = 0;
      for (let i = 0; i < 3; i++) {
        const off = run.shelf[i];
        if (!off) continue;
        run.shelf[i] = null;
        const onePick = { ...off, pickCount: 1, price: 0 };
        if (run.hand.length < getHandCap(run)) {
          run.hand.push(makeSealedPackItem(run, onePick));
          swept++;
        }
      }
      saveRun(run);
      return { ok: true, msg: `🛒 土豪包場！免費掃入 ${swept} 包卡包進手牌（隨時可點開揀選）！` };
    }
    return { ok: false, msg: "此收藏師無店外主動技能" };
  }

  function useCopy(run, meta, unit) {
    if (run.phase !== "prep" || !(run.copies > 0) || !unit || unit.isHolo ||
        !getAllOwnedMonsters(run).includes(unit) || cardDef(unit.id).tier > 4) {
      return {ok:false, msg:"請選擇 1～4 星的非閃卡怪物"};
    }
    run.copies--;
    deliverMonsterToPlayer(run, makeMonsterInstance(run,unit.id),meta);
    if (run.pendingHoloQueue.length) run.phase = "holo_choice";
    saveRun(run);
    return {ok:true,msg:"二連進化 · " + cardDef(unit.id).name};
  }

  function getActiveBossBlindsForStage(run, stg) {
    const list = [];
    if (stg.hasBossBlind) {
      const ids = run.anteBossBlinds[stg.ante] || [window.DB.bossBlinds[(run.seedInt + stg.ante) % 12].id];
      ids.forEach(id => { if (window.DB.bossMap[id]) list.push(window.DB.bossMap[id]); });
    } else if (stg.shopSize === "medium" && (run.stakeLevel || 1) >= 5) {
      // Stake 5+: Medium shops get 1 Ante-1 boss rule
      const pool = window.DB.bossBlinds.filter(b => b.minAnte === 1);
      const id = pool[(run.seedInt + (stg.ante-1)*3 + 1) % pool.length].id;
      list.push(window.DB.bossMap[id]);
    }
    return list;
  }

  // Conclude shift when ShiftSession finishes!
  function settleShiftEnd(run, meta, session) {
    if (session.settled || !session.finished) return;
    session.settled = true;
    run.lastResult = {score:Math.floor(session.score), target:session.targetScore,
      goals:window.Tour.goals(session.stage,session), encores:session.encoresUsed, combo:session.comboCount};
    run.totalElapsedShiftSec = (run.totalElapsedShiftSec || 0) + session.elapsed;
    if (session.score > (run.peakSingleShopScore || 0)) {
      run.peakSingleShopScore = Math.round(session.score);
    }

    const ranked = run.mode !== "sandbox";
    if (ranked) meta.bestScore = Math.max(meta.bestScore || 0, run.peakSingleShopScore || 0);
    if (!session.won) {
      run.phase = "game_over";
      run.lastWageSummary = null;
      if (ranked && run.stageIndex < window.DB.stages.length) meta.totalRuns = (meta.totalRuns || 0) + 1;
      saveMeta(meta);
      saveRun(null);
      return;
    }

    const stg = session.stage;
    // 1. Wage calculation
    let baseWage = stg.baseWage;
    if ((run.modifiers || []).includes("mod_07")) baseWage += 3;

    const remainRatio = Math.max(0, session.timeRemaining) / Math.max(1, session.durationLimit);
    let maxTB = stg.maxTimeBonus || 4;
    if ((run.stakeLevel || 1) >= 2 && stg.shopSize === "small") maxTB = Math.min(maxTB, 3);
    const timeBonus = Math.min(maxTB, Math.floor((remainRatio + 0.0001) / 0.20));

    const interestCap = getMaxInterest(run);
    const interest = Math.min(interestCap, Math.floor((run.gold || 0) / 10));

    let sideGold = session.sideHustleGold || 0;
    // Hand passive gold: neu_05 (max 2 copies)
    let neu05Used = 0;
    run.hand.forEach(h => {
      if (h && h.kind === "monster" && h.id === "neu_05" && neu05Used < 2) {
        const cnt = Math.min(2 - neu05Used, h.count || 1);
        neu05Used += cnt;
        sideGold += h.isHolo ? 2 : (1 * cnt);
      }
    });

    // 2. SHIFT_END permanent board abilities (x2 if neu_20 on board!)
    const boardUnits = getAllBoardUnits(run);
    const hasDoubleMirror = boardUnits.some(x => x.u.id === "neu_20" && !window.Engine.hasSticker(x.u, "SILENCE"));
    const endRepeats = hasDoubleMirror ? 2 : 1;
    const shiftLogs = [];
    const gifts = [];

    for (let rep = 0; rep < endRepeats; rep++) {
      boardUnits.forEach(({ u, z, col }) => {
        if (window.Engine.hasSticker(u, "SILENCE")) return;

        // Holo SHIFT_END traits
        if (u.isHolo && u.holoTraitId === "ht_goo_2") {
          const idx = findRightmostHandMonsterIndex(run);
          if (idx >= 0) {
            const victim = run.hand.splice(idx, 1)[0];
            const vp = window.Engine.previewUnitStats(victim, run).power;
            u.permBonusP = (u.permBonusP || 0) + vp;
            shiftLogs.push(`✨ ${cardDef(u.id).name} 吞噬替補怪永久 +${vp} 產能！`);
          }
        }
        if (u.isHolo && u.holoTraitId === "ht_drg_2" && session.rollProb(0.50)) {
          if (run.hand.length < getHandCap(run)) run.hand.push(makeSealedPackItem(run, buildMiniPackOffer(run)));
        }
        if (u.isHolo && u.holoTraitId === "ht_swt_1") {
          if (run.hand.length < getHandCap(run)) run.hand.push(makeSnackItem(run, SNACK_CATALOG[6], 0));
        }

        switch (u.id) {
          case "goo_02": {
            const minP = Math.min(...boardUnits.map(b => window.Engine.previewUnitStats(b.u, run).power));
            if (window.Engine.previewUnitStats(u, run).power <= minP) u.permBonusP = (u.permBonusP || 0) + 6;
            break;
          }
          case "goo_05": {
            const idx = findRightmostHandMonsterIndex(run);
            if (idx >= 0) {
              const victim = run.hand.splice(idx, 1)[0];
              const vp = Math.max(4, Math.round(window.Engine.previewUnitStats(victim, run).power * 0.5));
              u.permBonusP = (u.permBonusP || 0) + vp;
              if (victim.stickers && victim.stickers[0] && nextRng(run) < 0.5 && u.stickers.length < getStickerSlotCap(run, u)) {
                if (!u.stickers.includes(victim.stickers[0])) u.stickers.push(victim.stickers[0]);
              }
              shiftLogs.push(`🟢 貪吃軟泥吞噬替補怪永久 +${vp} 產能！`);
            }
            break;
          }
          case "goo_18": {
            const cands = boardUnits.map(b => b.u).filter(x => !window.Engine.hasKeyword(x, "SPLIT"));
            const pick = pickOne(run, cands);
            if (pick) {
              pick.extraKeywords.push("SPLIT");
              shiftLogs.push(`🌌 宇宙果凍母艦賦予【${cardDef(pick.id).name}】永久分身連跳！`);
            }
            break;
          }
          case "clk_06": {
            const cands = shuffleWithRun(run, boardUnits.map(b => b.u).filter(x => x.stickers.length > 0)).slice(0, 2);
            cands.forEach(x => { x.permBonusP = (x.permBonusP || 0) + 7; });
            break;
          }
          case "clk_15":
            if (run.stickersAppliedThisPrep && run.stickerTray.length < 3) {
              const s2 = pickOne(run, window.DB.stickers.filter(s => s.tier === 2));
              if (s2) run.stickerTray.push(s2.id);
            }
            break;
          case "clk_17":
            if (run.stickerTray.length < 3) {
              const s = pickOne(run, window.DB.stickers.filter(st => st.tier >= 2));
              if (s) run.stickerTray.push(s.id);
            }
            u.permBonusP = (u.permBonusP || 0) + 18 * u.stickers.length;
            break;
          case "dic_07": {
            const pick = nextRng(run) < 0.5 ? u : (run.board[z][col + 1] || run.board[z][col - 1] || u);
            pick.permBonusP = (pick.permBonusP || 0) + 12;
            if (session.rollProb(0.35)) sideGold += 1;
            break;
          }
          case "dic_10":
            if (session.rollProb(0.35) && run.hand.length < getHandCap(run)) {
              run.hand.push(makeSealedPackItem(run, buildMiniPackOffer(run)));
            }
            break;
          case "spi_07":
            if ((run.burnoutsThisShop || 0) >= 6) {
              const ghost = pickOne(run, window.DB.cards.filter(c => c.tier === 1));
              if (ghost) gifts.push(ghost);
            }
            break;
          case "drg_05": {
            const packsCnt = Math.min(3, run.hand.filter(h => h && h.kind === "pack").length);
            if (packsCnt > 0) {
              shuffleWithRun(run, boardUnits.map(b => b.u)).slice(0, 2).forEach(x => {
                x.permBonusP = (x.permBonusP || 0) + 8 * packsCnt;
              });
            }
            break;
          }
          case "drg_06":
            u.eggProgress = (u.eggProgress || 0) + 2;
            checkDragonEggHatch(u);
            if (u._hatched) shiftLogs.push("🔥 燙金龍蛋破殼孵化為 85 產能穩壓幻彩飛龍！");
            break;
          case "drg_08":
            boardUnits.forEach(({ u: x }) => {
              if (x.isHolo || x.glitchId || x.stickers.length > 0) x.permBonusP = (x.permBonusP || 0) + 9;
            });
            break;
          case "drg_13":
            if (run.hand.length < getHandCap(run)) run.hand.push(makeSealedPackItem(run, buildMiniPackOffer(run)));
            break;
          case "swt_04":
            if (run.snacksUsedThisPrep > 0) u.permBonusP = (u.permBonusP || 0) + 8;
            break;
          case "swt_05":
            if (run.hand.length < getHandCap(run)) run.hand.push(makeSnackItem(run, SNACK_CATALOG[1], 0));
            break;
          case "swt_09":
            if (run.hand.length < getHandCap(run)) {
              const extra = Math.floor((run.snacksUsedTotal || 0) / 4) * 5;
              run.hand.push(makeSnackItem(run, SNACK_CATALOG[4], extra));
            }
            break;
          case "swt_13":
            if (run.hand.length < getHandCap(run)) run.hand.push(makeSnackItem(run, SNACK_CATALOG[5], 0));
            break;
          case "swt_16":
            boardUnits.forEach(({ u: x }) => { x.permBonusP = (x.permBonusP || 0) + 12; });
            shiftLogs.push("🍬 糖果大王請客：全場怪獸永久 +12 產能！");
            break;
          case "swt_18":
            if (rep === 0 && run.hand.length < getHandCap(run)) run.hand.push(makeSnackItem(run, SNACK_CATALOG[6], 0));
            break;
          case "din_07":
            boardUnits.forEach(({ u: x }) => {
              if (cardDef(x.id).cooldownSec >= 2.5) x.permBonusP = (x.permBonusP || 0) + 12;
            });
            break;
          case "arc_18":
            if (session.rollProb(0.30) && run.hand.length < getHandCap(run)) {
              run.hand.push(makeSealedPackItem(run, buildMiniPackOffer(run)));
            }
            break;
          case "neu_02":
            if (run.board[z][col + 1]) run.board[z][col + 1].permBonusP = (run.board[z][col + 1].permBonusP || 0) + 6;
            break;
          case "neu_03":
            if (session.rollProb(0.35)) sideGold += 1;
            break;
          case "neu_09": {
            const l = run.board[z][col - 1], r = run.board[z][col + 1];
            if (l && r && cardDef(l.id).faction !== cardDef(r.id).faction) {
              l.permBonusP = (l.permBonusP || 0) + 9;
              r.permBonusP = (r.permBonusP || 0) + 9;
            }
            break;
          }
          case "neu_14":
            if (session.milestoneCount >= 4 && session.rollProb(0.50) && run.stickerTray.length < 3) {
              const st = pickOne(run, window.DB.stickers.filter(s => s.tier <= 3));
              if (st) run.stickerTray.push(st.id);
            }
            break;
          case "neu_17": {
            const facs = new Set(boardUnits.map(b => cardDef(b.u.id).faction).filter(f => f !== "neutral"));
            u.permBonusP = (u.permBonusP || 0) + facs.size * 4;
            break;
          }
          case "neu_23": {
            boardUnits.forEach(({ u: x }) => { x.permBonusP = (x.permBonusP || 0) + 8; });
            break;
          }
          case "neu_24":
            if (run.hand.length < getHandCap(run)) run.hand.push(makeSealedPackItem(run, buildGeneralOffer(2, stg.stageId)));
            if (run.stickerTray.length < 3) {
              const st = pickOne(run, window.DB.stickers.filter(s => s.tier >= 2 && s.tier <= 3));
              if (st) run.stickerTray.push(st.id);
            }
            break;
        }
      });
    }

    // Glitch G4 shatter ATM (+6G) & G6 aging
    ["showcase", "stage", "backstage"].forEach(z => {
      for (let c = 0; c < 3; c++) {
        const u = run.board[z][c];
        if (!u) continue;
        if (u.glitchId === "G4") {
          sideGold += 6;
          run.board[z][c] = null;
          shiftLogs.push(`⚡ ${cardDef(u.id).name}（碎裂提款機）爆出 +6 金！`);
        } else if (u.glitchId === "G6") {
          u.stagesAged = (u.stagesAged || 0) + 1;
        }
      }
    });

    // Resolve gifts after permanent growth so a newly evolved card inherits this shift's bonuses.
    for (const def of gifts) {
      if (run.hand.length >= getHandCap(run) && !countNonHoloCopies(run,def.id)) continue;
      const gift = makeMonsterInstance(run,def.id);
      recordBinder(meta,gift);
      run.hand.push(gift);
      const paired = checkAllPairs(run,meta);
      shiftLogs.push("謝幕贈卡 · " + def.name + (paired ? " 二連進化！" : ""));
    }

    // Kai 15-milestone quest ticket
    if (run.collectorId === "col_10" && !run.kaiTicketGranted && (run.totalMilestonesInRun || 0) >= 15) {
      run.kaiTicketGranted = true;
      if (run.hand.length < getHandCap(run)) {
        run.hand.push(makeHoloTicketItem(run));
        shiftLogs.push("🕹️ 阿凱達成 15 次里程碑擊破：獲得【奇蹟全息進化券】！");
      }
    }

    // Boss shop clear bonus loot pack!
    if (stg.hasBossBlind && run.hand.length < getHandCap(run)) {
      run.hand.push(makeSealedPackItem(run, buildBossLootPackOffer()));
      shiftLogs.push("🏆 攻克大型旗艦店：獲贈免費【業績大賞戰利品包】！");
    }

    const orderBonus = run.order === 1 ? 3 : 0;
    if (run.order === 2) run.copies = (run.copies || 0) + 1;
    const stars = (run.order || 0) + 1;
    (run.stamps ??= [])[run.stageIndex] = stars;
    if (ranked && run.stageIndex < window.DB.stages.length) {
      meta.bestStars ??= [];
      meta.bestStars[run.stageIndex] = Math.max(stars, meta.bestStars[run.stageIndex] || 0);
    }
    const totalEarned = baseWage + timeBonus + interest + sideGold + orderBonus;
    run.gold += totalEarned;
    if (run.collectorId === "col_09" && !run.minaAwakened && run.gold >= 30) awakenMina(run);

    // Achievements & Campaign Victory Check
    if (ranked && stg.shopSize === "small" && session.elapsed <= 12.0) meta.achievements.speed_clockout = true;
    if (ranked && session.score >= 1e12) meta.achievements.trillion_shift = true;

    const justClearedMainCampaign = (run.stageIndex === window.DB.stages.length - 1);
    if (ranked && justClearedMainCampaign) {
      meta.totalRuns = (meta.totalRuns || 0) + 1;
      meta.totalWins = (meta.totalWins || 0) + 1;
      if ((run.stakeLevel || 1) >= (meta.unlockedStake || 1) && run.stakeLevel < 8) {
        meta.unlockedStake = run.stakeLevel + 1;
      }
      if (run.mode === "daily") {
        if (!meta.bestDailyTimeSec || run.totalElapsedShiftSec < meta.bestDailyTimeSec) {
          meta.bestDailyTimeSec = Math.round(run.totalElapsedShiftSec);
        }
      }
      getAllBoardUnits(run).forEach(({ u }) => recordBinder(meta, u, true));
    }
    saveMeta(meta);

    run.lastWageSummary = {
      stageId: stg.stageId,
      stageName: stg.name,
      elapsedSec: Math.round(session.elapsed * 10) / 10,
      limitSec: session.durationLimit,
      score: Math.round(session.score),
      targetScore: session.targetScore,
      finalMult: Math.round(session.computeGlobalMult() * 10) / 10,
      baseWage,
      timeBonus,
      interest,
      sideGold, orderBonus, stars,
      totalEarned,
      logs: shiftLogs,
      isCampaignVictory: justClearedMainCampaign
    };

    run.phase = justClearedMainCampaign ? "victory" : "shift_summary";
    saveRun(run);
  }

  function advanceToNextStagePrep(run) {
    run.stageIndex++;
    run.order = 0;
    if (run.stageIndex === 1 && run.stickerTray.length < 3) {
      run.stickerTray.push("stk_01");
    }
    run.refreshCount = 0;
    run.firstPackBoughtThisStage = false;
    run.prepSkillUsed = false;
    run.nextQuotaWagerMult = 1.0;
    run.packsRippedThisPrep = 0;
    run.snacksUsedThisPrep = 0;
    run.stickersAppliedThisPrep = false;
    run.burnoutsThisShop = 0;
    getAllOwnedMonsters(run).forEach(u => { u._spi08StageGain = 0; });

    const nextStg = getStageConfig(run.stageIndex);
    // Collector col_04 Xiaobu gets free surprise candy on X-1 and X-3 stages
    if (run.collectorId === "col_04" && (nextStg.shopSize === "small" || nextStg.shopSize === "large_boss")) {
      if (run.hand.length < getHandCap(run)) {
        run.hand.push(makeSnackItem(run, { id: "snk_surp", name: "驚喜軟糖", icon: "🍬", addP: 8, addM: 0.15, cdMult: 1, desc: "永久 +8 產能、+0.15 Mult" }));
      }
    }
    if ((run.modifiers || []).includes("mod_08") && run.hand.length < getHandCap(run)) {
      run.hand.push(makeSealedPackItem(run, buildMiniPackOffer(run)));
    }

    generateShelf(run);
    run.phase = run.pendingHoloQueue.length ? "holo_choice" : "prep";
    saveRun(run);
  }

  function findRightmostHandMonsterIndex(run) {
    for (let i = run.hand.length - 1; i >= 0; i--) {
      if (run.hand[i] && run.hand[i].kind === "monster") return i;
    }
    return -1;
  }

  window.Game = {
    FACTION_META,
    STAKES,
    GLITCH_DEFS,
    SNACK_CATALOG,
    initDBLookups,
    loadMeta,
    saveMeta,
    loadRun,
    saveRun,
    getStageConfig,
    getHandCap,
    getStickerSlotCap,
    getMaxInterest,
    getDailySeedInfo,
    createRunDraft,
    selectCollectorAndStart,
    adjustOfferPrice,
    getRefreshCost,
    refreshShelf,
    buyShelfPack,
    openPackOffer,
    popActivePack,
    storeActivePackSealed,
    confirmPackPicks,
    applyStickerToUnit,
    feedSnackToUnit,
    useHoloTicketOnUnit,
    sellItem,
    getSellValue,
    useCollectorPrepSkill, useCopy,
    getActiveBossBlindsForStage,
    settleShiftEnd,
    advanceToNextStagePrep,
    checkAllPairs, countNonHoloCopies,
    chooseHoloTrait,
    makeMonsterInstance
  };
})();
