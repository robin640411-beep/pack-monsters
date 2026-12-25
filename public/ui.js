// Pack Monsters v5.0 — 9:16 Dual-State UI Controller, Shift Animation Loop & Shareable Poster
(function () {
  const appEl = document.getElementById("app");
  const modalRoot = document.getElementById("modal-root");
  const toastEl = document.getElementById("toast");

  let meta = null;
  let run = null;

  // Home selection state
  let homeMode = "standard"; // standard | stakes | daily | sandbox
  let selectedStake = 1;
  let sandboxCollector = "col_01";
  let sandboxMods = [];
  let sandboxGold = 12;
  let sandboxSeed = "";

  // Prep interactive selection state
  // { area: 'board'|'hand'|'sticker', zone?, col?, index?, uid? }
  let selectedSource = null;

  // Active Shift runtime state
  let activeSession = null;
  let shiftSpeed = 2;
  let rafId = null;
  let lastFrameTime = 0;
  let simAccumulator = 0;
  let inspectedDuringShift = null;

  // Modal state (binder / guide / settings / poster)
  let overlayModal = null;
  let binderFilter = "all";
  let binderInspectedId = null;

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2100);
  }

  const STICKER_ICONS = {
    ARMOR: "🛡️", THORNS: "🌵", LIFESTEAL: "🩸", DODGE: "💨", MARK: "🎯", POSITION_SWAP: "🔄",
    FREEZE: "❄️", SNIPER: "🔭", PIERCE: "🗡️", SHRINK: "🔬", REGEN: "💚", SOUL_LINK: "🔗",
    CLEAVE: "⚔️", SILENCE: "🤐", REFLECT: "🪞", UNDYING: "🦴", STUN: "⚡", GRAVITY: "🪐",
    VENOM: "☠️", TIME_REWIND: "⏳", STAT_SWAP: "🔀", BANISH: "🌌", EXECUTE: "🌙", TITAN_ARMOR: "👑"
  };

  function stickerEmoji(sid) {
    const s = window.DB.stickersMap[sid];
    return s ? (STICKER_ICONS[s.exclusiveAbility] || "🏷️") : "🏷️";
  }

  // In-RAM Blob URL bank so every card/pack renders in <1ms with zero network delay
  window.ASSET_URLS = window.ASSET_URLS || {};
  let isPreloading = false;

  function assetUrl(relPath) {
    return (window.ASSET_URLS && window.ASSET_URLS[relPath]) || relPath;
  }

  function registerAssetServiceWorker() {
    try {
      if (
        typeof location !== "undefined" &&
        (location.protocol === "https:" || location.protocol === "http:") &&
        navigator &&
        "serviceWorker" in navigator
      ) {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      }
    } catch (_) {}
  }

  async function preloadSingleGraphic(relPath) {
    if (window.ASSET_URLS[relPath]) return;
    const isHttp = typeof location !== "undefined" && (location.protocol === "https:" || location.protocol === "http:");

    if (isHttp && typeof fetch === "function" && typeof URL !== "undefined" && URL.createObjectURL) {
      for (let attempt = 0; attempt < 2; attempt++) {
        let timer = null;
        try {
          const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
          if (ctrl) timer = setTimeout(() => ctrl.abort(), 8000);
          const resp = await fetch(relPath, {
            cache: "force-cache",
            signal: ctrl ? ctrl.signal : undefined
          });
          if (timer) clearTimeout(timer);
          if (!resp.ok) throw new Error("HTTP " + resp.status);
          const blob = await resp.blob();
          const blobUrl = URL.createObjectURL(blob);
          window.ASSET_URLS[relPath] = blobUrl;
          // Warm decode once without pinning raw RGBA bitmap permanently
          if (typeof Image !== "undefined") {
            const im = new Image();
            im.decoding = "sync";
            im.src = blobUrl;
            if (im.decode) await im.decode().catch(() => {});
          }
          return;
        } catch (_) {
          if (timer) clearTimeout(timer);
        }
      }
    }

    // Fallback for file:// protocol or fallback image load
    if (typeof Image !== "undefined") {
      await new Promise((resolve) => {
        const im = new Image();
        const done = () => resolve();
        im.onload = done;
        im.onerror = done;
        im.src = relPath;
      });
      window.ASSET_URLS[relPath] = relPath;
    }
  }

  function renderPreloadScreen(doneCount, totalCount) {
    const pct = totalCount > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : 100;
    appEl.innerHTML = `
      <div class="preload-screen">
        <div class="preload-card-box">
          <div class="preload-pack-icon">📦</div>
          <div class="edition-pill">✨ 奇蹟卡屋圖庫預載中</div>
          <h2 style="font-size:21px;font-weight:950;color:#fff;">正在載入全套卡圖與鋁箔包</h2>
          <p style="font-size:12.5px;color:#94a3b8;line-height:1.45;">
            預先將 170 張潮玩怪獸與 17 款卡包載入記憶體，<br/>開包翻牌零延遲、絕不破圖或白框！
          </p>
          <div class="preload-bar-outer">
            <div id="preload-bar-fill" class="preload-bar-inner" style="width:${pct}%;"></div>
          </div>
          <div id="preload-count-label" class="preload-count">已載入 ${doneCount} / ${totalCount} 張圖形 (${pct}%)</div>
          <button id="btn-skip-preload" class="nb-btn dark" style="display:none;margin-top:4px;font-size:12px;padding:6px 12px;">
            ⚡ 先進入遊戲（背景繼續預載）
          </button>
        </div>
      </div>
    `;
  }

  async function preloadAllGraphics() {
    const allPaths = [
      ...window.DB.packs.map(p => `packs/${p.id}.webp`),
      ...window.DB.cards.map(c => `art/${c.id}.webp`)
    ];

    // Headless VM environment check: skip async UI wait if neither fetch nor Image exists
    if (typeof Image === "undefined" && typeof fetch === "undefined") {
      allPaths.forEach(p => { window.ASSET_URLS[p] = p; });
      render();
      return;
    }

    isPreloading = true;
    const total = allPaths.length;
    let done = 0;
    renderPreloadScreen(0, total);

    const skipTimer = setTimeout(() => {
      const skipBtn = document.getElementById("btn-skip-preload");
      if (skipBtn && isPreloading) {
        skipBtn.style.display = "inline-flex";
        skipBtn.onclick = () => {
          isPreloading = false;
          render();
        };
      }
    }, 4000);

    let cursor = 0;
    const concurrency = 24;
    const workers = Array.from({ length: concurrency }, async () => {
      while (cursor < total) {
        const myIdx = cursor++;
        const p = allPaths[myIdx];
        await preloadSingleGraphic(p);
        done++;
        if (isPreloading) {
          const pct = Math.min(100, Math.round((done / total) * 100));
          const bar = document.getElementById("preload-bar-fill");
          const lbl = document.getElementById("preload-count-label");
          if (bar) bar.style.width = `${pct}%`;
          if (lbl) lbl.textContent = `已載入 ${done} / ${total} 張圖形 (${pct}%)`;
        }
      }
    });

    await Promise.all(workers);
    clearTimeout(skipTimer);
    if (isPreloading) {
      isPreloading = false;
      render();
    }
  }

  function init() {
    registerAssetServiceWorker();
    window.Game.initDBLookups();
    meta = window.Game.loadMeta();
    window.SFX.setMuted(!!meta.muted);
    shiftSpeed = meta.defaultSpeed || 2;
    selectedStake = meta.unlockedStake || 1;
    run = window.Game.loadRun();
    if (run && run.phase === "shift") {
      // Recover gracefully back to prep before shift started
      run.phase = "prep";
      window.Game.saveRun(run);
    }
    preloadAllGraphics();
  }

  function render() {
    if (!run) {
      renderHome();
    } else if (run.phase === "pick_hero") {
      renderHeroSelect();
    } else if (run.phase === "prep" || run.phase === "opening_pack" || run.phase === "holo_choice" || run.phase === "shift_summary") {
      renderPrepScreen();
    } else if (run.phase === "shift") {
      renderShiftScreenShell();
    } else if (run.phase === "victory" || run.phase === "game_over") {
      renderEndScreen();
    }
    renderModals();
  }

  // =========================================================
  // 1. HOME SCREEN
  // =========================================================
  function renderHome() {
    const savedRun = window.Game.loadRun();
    const binderCount = Object.keys(meta.binder || {}).filter(k => meta.binder[k].normal).length;
    const daily = window.Game.getDailySeedInfo();
    const dailyCol = window.DB.collectorsMap[daily.collectorId];
    const dailyMod = window.DB.modsMap[daily.modifierId];

    let subPanelHTML = "";
    if (homeMode === "stakes") {
      const stObj = window.Game.STAKES.find(s => s.level === selectedStake) || window.Game.STAKES[0];
      subPanelHTML = `
        <div class="stake-bar">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="color:#fde047;">${stObj.badge} 階級 ${stObj.level}：${stObj.name}</strong>
            <small style="color:#94a3b8;">已解鎖 ${meta.unlockedStake || 1} / 8 階</small>
          </div>
          <div style="color:#cbd5e1;margin-bottom:8px;">${stObj.desc}</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${window.Game.STAKES.map(s => {
              const locked = s.level > (meta.unlockedStake || 1);
              return `<button class="nb-btn ${s.level === selectedStake ? "gold" : "dark"}" style="padding:4px 9px;font-size:12px;" ${locked ? "disabled" : ""} data-stake="${s.level}">${locked ? "🔒" : s.badge}${s.level}</button>`;
            }).join("")}
          </div>
        </div>
      `;
    } else if (homeMode === "daily") {
      subPanelHTML = `
        <div class="stake-bar">
          <div style="color:#fde047;font-weight:900;margin-bottom:3px;">📅 今日全球種子：${daily.seedStr}</div>
          <div style="color:#e2e8f0;">指定收藏師：<b>${dailyCol.name}（${dailyCol.title}）</b></div>
          <div style="color:#67e8f9;margin-top:2px;">今日店鋪法則：<b>${dailyMod.name}</b> — ${dailyMod.effect}</div>
          ${meta.bestDailyTimeSec ? `<div style="color:#86efac;margin-top:4px;">⚡ 個人最佳總營業耗時：${meta.bestDailyTimeSec} 秒</div>` : ""}
        </div>
      `;
    } else if (homeMode === "sandbox") {
      subPanelHTML = `
        <div class="sandbox-panel">
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:7px;">
            <label style="font-weight:800;color:#fde047;">收藏師：</label>
            <select id="sb-col" style="flex:1;background:#090d1a;border:1.5px solid #475569;border-radius:8px;padding:4px 6px;">
              ${window.DB.collectors.map(c => `<option value="${c.id}" ${c.id === sandboxCollector ? "selected" : ""}>${c.name}（${c.title}）</option>`).join("")}
            </select>
            <label style="font-weight:800;color:#fde047;">起始金：</label>
            <input id="sb-gold" type="number" min="0" max="99" value="${sandboxGold}" style="width:54px;background:#090d1a;border:1.5px solid #475569;border-radius:8px;padding:4px 6px;" />
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;max-height:84px;overflow-y:auto;">
            ${window.DB.runModifiers.map(m => {
              const on = sandboxMods.includes(m.id);
              return `<button class="nb-btn ${on ? "cyan" : "dark"}" style="padding:3px 8px;font-size:11px;" data-sbmod="${m.id}">${on ? "✓ " : ""}${m.name}</button>`;
            }).join("")}
          </div>
        </div>
      `;
    }

    appEl.innerHTML = `
      <div class="home-screen">
        <div class="home-hero">
          <div class="edition-pill">✨ v5.0 午夜打工王 · 限時商店 × 三區自動增量</div>
          <h1 class="home-logo">卡包<span>怪物</span></h1>
          <p class="home-sub">盲排「櫥窗 × 舞台 × 後台」三大乘區，在 1m / 3m / 7m 限時店衝破億級業績！</p>
        </div>

        <div class="home-fan">
          <div class="fan-item"><img src="${assetUrl("art/swt_09.webp")}" alt="彩虹糖販賣機" decoding="sync" /></div>
          <div class="fan-item"><img src="${assetUrl("art/drg_17.webp")}" alt="初版全息神龍" decoding="sync" /></div>
          <div class="fan-item"><img src="${assetUrl("art/dic_05.webp")}" alt="骰子射手" decoding="sync" /></div>
        </div>

        <div class="mode-grid">
          <button class="mode-card ${homeMode === "standard" ? "active" : ""}" data-mode="standard">
            <strong>🏪 標準巡迴打工</strong>
            <small>3 章 9 關（1m→3m→7m），攻克 1 億分可進無盡加班！</small>
          </button>
          <button class="mode-card ${homeMode === "stakes" ? "active" : ""}" data-mode="stakes">
            <strong>🪪 進階工牌挑戰</strong>
            <small>小丑牌式 8 階駐店工牌難度（已解鎖 ${meta.unlockedStake || 1}/8）</small>
          </button>
          <button class="mode-card ${homeMode === "daily" ? "active" : ""}" data-mode="daily">
            <strong>📅 每日種子競速</strong>
            <small>同牌運比拚 9 關最快提前下班總秒數！</small>
          </button>
          <button class="mode-card ${homeMode === "sandbox" ? "active" : ""}" data-mode="sandbox">
            <strong>🧪 自訂沙盒房</strong>
            <small>自選收藏師、10 種異變法則與起始打工錢</small>
          </button>
        </div>

        ${subPanelHTML}

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${savedRun ? `<button id="btn-resume" class="nb-btn cyan cta-big">▶️ 繼續駐店巡迴（Stage ${window.Game.getStageConfig(savedRun.stageIndex).stageId} · 🪙${savedRun.gold}）</button>` : ""}
          <button id="btn-start-new" class="nb-btn gold cta-big">🔓 ${savedRun ? "放棄舊局・新開巡迴打工" : "開始午夜巡迴打工！"}</button>
        </div>

        <div class="home-nav">
          <button id="btn-open-guide" class="nb-btn dark">📖 30秒圖解</button>
          <button id="btn-open-binder" class="nb-btn dark">📒 卡冊(${binderCount}/170)</button>
          <button id="btn-open-settings" class="nb-btn dark">⚙️ 設定</button>
        </div>
      </div>
    `;

    appEl.querySelectorAll("[data-mode]").forEach(btn => {
      btn.onclick = () => { window.SFX.click(); homeMode = btn.dataset.mode; render(); };
    });
    appEl.querySelectorAll("[data-stake]").forEach(btn => {
      btn.onclick = () => { window.SFX.click(); selectedStake = Number(btn.dataset.stake); render(); };
    });
    appEl.querySelectorAll("[data-sbmod]").forEach(btn => {
      btn.onclick = () => {
        window.SFX.click();
        const mid = btn.dataset.sbmod;
        sandboxMods = sandboxMods.includes(mid) ? sandboxMods.filter(x => x !== mid) : [...sandboxMods, mid];
        render();
      };
    });
    const sbColEl = document.getElementById("sb-col");
    if (sbColEl) sbColEl.onchange = e => { sandboxCollector = e.target.value; };
    const sbGoldEl = document.getElementById("sb-gold");
    if (sbGoldEl) sbGoldEl.onchange = e => { sandboxGold = Math.max(0, Math.min(99, Number(e.target.value) || 0)); };

    const resumeBtn = document.getElementById("btn-resume");
    if (resumeBtn) {
      resumeBtn.onclick = () => {
        window.SFX.unlock();
        window.SFX.click();
        run = savedRun;
        render();
      };
    }

    document.getElementById("btn-start-new").onclick = () => {
      window.SFX.unlock();
      window.SFX.coin();
      const opts = {};
      if (homeMode === "stakes") opts.stakeLevel = selectedStake;
      if (homeMode === "sandbox") {
        opts.collectorId = sandboxCollector;
        opts.modifiers = sandboxMods;
        opts.startGold = sandboxGold;
      }
      run = window.Game.createRunDraft(homeMode, opts);
      selectedSource = null;
      if (meta.fastRip && run.phase === "opening_pack") {
        window.Game.popActivePack(run);
      }
      window.Game.saveRun(run);
      render();
    };

    document.getElementById("btn-open-guide").onclick = () => { window.SFX.click(); overlayModal = "guide"; renderModals(); };
    document.getElementById("btn-open-binder").onclick = () => { window.SFX.click(); overlayModal = "binder"; renderModals(); };
    document.getElementById("btn-open-settings").onclick = () => { window.SFX.click(); overlayModal = "settings"; renderModals(); };
  }

  // =========================================================
  // 2. HERO / COLLECTOR 3-PICK SCREEN
  // =========================================================
  function renderHeroSelect() {
    const bossIds = run.anteBossBlinds[1] || ["boss_01"];
    const bossNames = bossIds.map(id => {
      const b = window.DB.bossMap[id];
      return `【${b.name}】${b.effect}`;
    }).join(" ");

    const typeLabels = {
      passive: "🟢 常駐被動",
      prep_active: "🛠️ 店外整備主動",
      quest_and_shift_button: "👑 任務＆營業緊急鈕",
      shift_emergency_button: "⚡ 營業緊急超頻鈕",
      shift_and_run_once: "⚡ 營業緊急鈕＋整局特權"
    };

    appEl.innerHTML = `
      <div class="top-hud">
        <span class="stage-pill">Step 1 · 選擇駐店收藏師</span>
        <button id="btn-cancel-run" class="nb-btn dark" style="padding:4px 10px;font-size:12px;">✕ 返回</button>
      </div>
      <div class="boss-banner">
        <strong>⚠️ 第 1 章 7 分鐘大店(1-3)預告：</strong>
        <span>${bossNames}</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:4px;flex:1;justify-content:center;">
        ${run.collectorOptions.map(cid => {
          const c = window.DB.collectorsMap[cid];
          return `
            <button class="wage-receipt" data-pick-hero="${c.id}" style="text-align:left;margin:0;cursor:pointer;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
                <strong style="font-size:18px;color:#09090f;">${c.name} · <span style="color:#b45309;">${c.title}</span></strong>
                <span style="background:#09090f;color:#fde047;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:900;">${typeLabels[c.abilityType] || "專屬異能"}</span>
              </div>
              <div style="font-size:13px;line-height:1.42;color:#1e293b;font-weight:700;margin-bottom:6px;">
                <b>【${c.abilityName}】</b>${c.effect}
              </div>
              <div style="font-size:11.5px;color:#475569;border-top:1px dashed rgba(0,0,0,0.2);padding-top:5px;">
                🎁 開局起始包：${c.starterPack}
              </div>
            </button>
          `;
        }).join("")}
      </div>
    `;

    document.getElementById("btn-cancel-run").onclick = () => {
      window.SFX.click();
      run = null;
      window.Game.saveRun(null);
      render();
    };
    appEl.querySelectorAll("[data-pick-hero]").forEach(btn => {
      btn.onclick = () => {
        window.SFX.coin();
        window.Game.selectCollectorAndStart(run, btn.dataset.pickHero);
        if (meta.fastRip && run.phase === "opening_pack") {
          window.Game.popActivePack(run);
        }
        render();
      };
    });
  }

  // =========================================================
  // 3. STATE 1: PREP SCREEN (BLIND ZONE ASSIGNMENT & PACK SHELF)
  // =========================================================
  function renderPrepScreen() {
    const stg = window.Game.getStageConfig(run.stageIndex);
    const activeBosses = window.Game.getActiveBossBlindsForStage(run, stg);
    const previewBossIds = run.anteBossBlinds[stg.ante] || [];
    const previewBosses = previewBossIds.map(id => window.DB.bossMap[id]).filter(Boolean);

    const quotaPreview = Math.round(
      stg.targetScore * (run.stakeQuotaMult || 1) * (run.nextQuotaWagerMult || 1) *
      (activeBosses.some(b => b.id === "boss_09") ? 1.5 : 1.0)
    );
    const durMin = Math.floor(stg.durationSec / 60);
    const durSecRem = stg.durationSec % 60;
    const durLabel = durSecRem ? `${durMin}分${durSecRem}秒` : `${durMin} 分鐘`;
    const interestNext = Math.min(window.Game.getMaxInterest(run), Math.floor((run.gold || 0) / 10));
    const refreshCost = window.Game.getRefreshCost(run);

    // Boss Banner Content
    let bossBannerHTML = "";
    if (activeBosses.length > 0) {
      bossBannerHTML = `
        <div class="boss-banner" style="border-color:#facc15;background:linear-gradient(90deg,rgba(220,38,38,0.45),rgba(162,28,175,0.45));">
          <strong>🔥 本店生效店規：</strong>
          <span>${activeBosses.map(b => `【${b.name}】${b.effect}`).join(" ｜ ")}</span>
        </div>
      `;
    } else if (previewBosses.length > 0) {
      bossBannerHTML = `
        <div class="boss-banner">
          <strong>⚠️ 本章 ${stg.ante}-3 (7m大店) 預告：</strong>
          <span>${previewBosses.map(b => `【${b.name}】${b.effect}`).join(" ｜ ")}</span>
        </div>
      `;
    }

    const inspectorHTML = renderTopInspectorHTML();

    // 3-Slot Pack Shelf
    const shelfSlotsHTML = [0, 1, 2].map(idx => {
      const off = run.shelf[idx];
      if (!off) {
        return `<div class="pack-slot sold-out"><span>已售罄</span><small>刷新補貨</small></div>`;
      }
      const price = window.Game.adjustOfferPrice(run, off);
      const canBuy = run.gold >= price;
      return `
        <button class="pack-slot" data-buy-slot="${idx}">
          ${off.peekedCard ? `<div class="peek-tag">🕵️ ${off.peekedCard}</div>` : ""}
          <div class="pack-thumb"><img src="${assetUrl(off.art)}" alt="${off.title}" decoding="sync" /></div>
          <div class="pack-title">${off.title}</div>
          <div class="pack-sub">${off.subtitle || ""}</div>
          <div class="pack-price-tag ${canBuy ? "" : "cant-afford"}">🪙 ${price}</div>
        </button>
      `;
    }).join("");

    // 3x3 Three-Zone Board
    const isReverseStage = activeBosses.some(b => b.id === "boss_11");
    const zoneMeta = [
      { key: "showcase", cls: "zone-showcase", title: "🌟 櫥窗展示區", hint: "跳動直接產出 基礎分×全局倍率", slotHint: "放主力得分手" },
      { key: "stage", cls: `zone-stage ${isReverseStage ? "reverse-order" : ""}`, title: "📢 霓虹舞台區", hint: isReverseStage ? "⚠️本店逆向：右 ➔ 左結算倍率" : "左 ➔ 右依序疊加 +Mult 與 ×Mult", slotHint: "左+Mult / 右×Mult" },
      { key: "backstage", cls: "zone-backstage", title: "⚙️ 後台動力區", hint: "推進同直列上方冷卻 ＆ 自動投餵/震源", slotHint: "放加速/投餵支援" }
    ];

    const selectingMonster = selectedSource && (selectedSource.itemKind === "monster");
    const selectingConsumable = selectedSource && (selectedSource.area === "sticker" || selectedSource.itemKind === "snack" || selectedSource.itemKind === "ticket");

    const zonesHTML = zoneMeta.map(zm => {
      const slotsHTML = [0, 1, 2].map(col => {
        if (col >= (stg.slotsPerZone || 3)) {
          return `<div class="work-slot locked">🔒 Stage 2-1<br/>免費擴建</div>`;
        }
        const u = run.board[zm.key][col];
        const isSel = selectedSource && selectedSource.area === "board" && selectedSource.zone === zm.key && selectedSource.col === col;
        const dropReady = selectingMonster && !isSel;
        if (!u) {
          return `
            <div class="work-slot ${dropReady ? "drop-ready" : ""}" data-board-zone="${zm.key}" data-board-col="${col}">
              <span class="slot-hint">${dropReady ? "👇 點此擺放" : zm.slotHint}</span>
            </div>
          `;
        }
        return `
          <div class="work-slot ${dropReady ? "drop-ready" : ""}" data-board-zone="${zm.key}" data-board-col="${col}">
            ${renderMonsterMiniCardHTML(u, zm.key, isSel, selectingConsumable)}
          </div>
        `;
      }).join("");

      return `
        <div class="zone-row ${zm.cls}">
          <div class="zone-header">
            <span>${zm.title}</span>
            <small>${zm.hint}</small>
          </div>
          <div class="zone-slots">${slotsHTML}</div>
        </div>
      `;
    }).join("");

    // Sticker Tray (3 slots) & Hand Tray (10 slots)
    const stickerSlotsHTML = [0, 1, 2].map(i => {
      const sid = run.stickerTray[i];
      if (!sid) return `<div class="sticker-slot-btn" title="貼紙暫存空位">🏷️</div>`;
      const isSel = selectedSource && selectedSource.area === "sticker" && selectedSource.index === i;
      return `<button class="sticker-slot-btn filled ${isSel ? "selected" : ""}" data-sticker-idx="${i}">${stickerEmoji(sid)}</button>`;
    }).join("");

    const handCap = window.Game.getHandCap(run);
    const handItemsHTML = run.hand.length === 0
      ? `<div style="color:#64748b;font-size:12px;font-weight:700;margin:auto;">手牌替補席空空如也 — 買包撕開或囤未拆卡包吧！</div>`
      : run.hand.map((item, idx) => {
          const isSel = selectedSource && selectedSource.area === "hand" && selectedSource.index === idx;
          if (item.kind === "monster") {
            return `<div class="hand-item-wrap" data-hand-idx="${idx}">${renderMonsterMiniCardHTML(item, "hand", isSel, selectingConsumable)}</div>`;
          }
          if (item.kind === "snack") {
            return `
              <div class="hand-item-wrap" data-hand-idx="${idx}">
                <div class="consumable-card snack ${isSel ? "selected" : ""}">
                  <span style="font-size:22px;">${item.icon}</span>
                  <strong style="font-size:10px;line-height:1.1;">${item.name}</strong>
                  <small style="font-size:9.5px;font-weight:900;">+${item.addP}⚡</small>
                </div>
              </div>
            `;
          }
          if (item.kind === "ticket") {
            return `
              <div class="hand-item-wrap" data-hand-idx="${idx}">
                <div class="consumable-card ticket ${isSel ? "selected" : ""}">
                  <span style="font-size:22px;">🎫</span>
                  <strong style="font-size:10px;line-height:1.1;">全息進化券</strong>
                  <small style="font-size:9px;font-weight:900;">直升✨閃卡</small>
                </div>
              </div>
            `;
          }
          if (item.kind === "pack") {
            return `
              <div class="hand-item-wrap" data-hand-idx="${idx}">
                <div class="consumable-card pack ${isSel ? "selected" : ""}">
                  <img src="${assetUrl(item.packOffer.art)}" alt="${item.packOffer.title}" decoding="sync" />
                  <span>📦 點開/囤包</span>
                </div>
              </div>
            `;
          }
          return "";
        }).join("");

    const prepSkillBtnHTML = renderCollectorPrepSkillButtonHTML();
    const boardUnitCount = ["showcase", "stage", "backstage"].reduce((s, z) => s + run.board[z].filter(Boolean).length, 0);

    appEl.innerHTML = `
      <div class="top-hud">
        <div class="stage-pill">Stage ${stg.stageId}</div>
        <div class="hud-quota">⏱️${durLabel} · 🎯<b>${window.Engine.formatShort(quotaPreview)}</b></div>
        <div class="gold-pill">🪙 ${run.gold} <small>(+${interestNext}息)</small></div>
        <button id="btn-prep-menu" class="nb-btn dark" style="padding:4px 8px;font-size:13px;">⚙️</button>
      </div>

      ${bossBannerHTML}
      ${inspectorHTML}

      <div class="pack-shelf-box">
        <div class="shelf-header">
          <span>🛒 卡包補給站（${stg.name}）</span>
          <div style="display:flex;gap:6px;">
            <button id="btn-quick-guide" class="nb-btn dark" style="padding:3px 8px;font-size:11.5px;">❓三區公式</button>
            <button id="btn-refresh-shelf" class="nb-btn cyan" style="padding:3px 9px;font-size:11.5px;">🔄 刷新 (${refreshCost}🪙)</button>
          </div>
        </div>
        <div class="shelf-grid">${shelfSlotsHTML}</div>
      </div>

      <div class="zones-board">${zonesHTML}</div>

      <div class="trays-wrap">
        <div class="tray-top-row">
          <div class="sticker-tray">
            <span style="font-size:11.5px;font-weight:900;color:#fde047;">🏷️貼紙(${run.stickerTray.length}/3)</span>
            ${stickerSlotsHTML}
          </div>
          <span style="font-size:11.5px;font-weight:800;color:#94a3b8;">🖐️替補手牌 (${run.hand.length}/${handCap})</span>
        </div>
        <div class="hand-scroll">${handItemsHTML}</div>
      </div>

      <div class="prep-actions">
        ${prepSkillBtnHTML}
        <button id="btn-start-shift" class="nb-btn gold cta-big" style="flex:1;" ${boardUnitCount === 0 ? "disabled" : ""}>
          🔓 打卡上班！（限時 ${durLabel} 驗收）
        </button>
      </div>
    `;

    bindPrepEvents();
  }

  function renderMonsterMiniCardHTML(u, zoneContext, isSelected, isTargetable) {
    const def = window.DB.cardsMap[u.id];
    const st = window.Engine.previewUnitStats(u, run);
    let rightBadgeText = `⏱️${st.cd}s`;
    let rightRoleCls = "";
    if (zoneContext === "stage") {
      rightBadgeText = `📢+${st.stageMult}`;
      rightRoleCls = "role-stage";
    } else if (zoneContext === "backstage") {
      rightBadgeText = `⚙️${st.haste}%`;
      rightRoleCls = "role-back";
    }

    const stDots = (u.stickers || []).map(sid => `<span class="sticker-dot">${stickerEmoji(sid)}</span>`).join("");
    const pairTag = (u.count || 1) >= 2 ? `<span class="pair-pill">2/3 對子</span>` : "";

    return `
      <div class="unit-card t${def.tier} ${u.isHolo ? "is-holo" : ""} ${u.glitchId ? "is-glitch" : ""} ${isSelected ? "selected" : ""} ${isTargetable ? "targetable" : ""}">
        <div class="unit-inner">
          <img src="${assetUrl("art/" + def.id + ".webp")}" alt="${def.name}" decoding="sync" />
          <div class="unit-top-left">
            <span class="mini-star">${u.isHolo ? "✨" : ""}${"★".repeat(def.tier)}</span>
            ${pairTag}
          </div>
          <div class="unit-name-strip">${def.name}</div>
        </div>
        <div class="sticker-stack">${stDots}</div>
        <div class="badge-power">⚡${st.power}</div>
        <div class="badge-role ${rightRoleCls}">${rightBadgeText}</div>
      </div>
    `;
  }

  function getSelectedObject() {
    if (!selectedSource || !run) return null;
    if (selectedSource.area === "board") {
      return run.board[selectedSource.zone][selectedSource.col];
    }
    if (selectedSource.area === "hand") {
      return run.hand[selectedSource.index];
    }
    if (selectedSource.area === "sticker") {
      const sid = run.stickerTray[selectedSource.index];
      return sid ? { kind: "sticker", stickerId: sid } : null;
    }
    return null;
  }

  function renderTopInspectorHTML() {
    const obj = getSelectedObject();
    if (!obj) return "";

    if (obj.kind === "sticker") {
      const s = window.DB.stickersMap[obj.stickerId];
      return `
        <div class="top-inspector">
          <div class="insp-head">
            <strong style="color:#fde047;font-size:13.5px;">${stickerEmoji(s.id)} ${s.name}（${"★".repeat(s.tier)} 電路貼紙）</strong>
            <div style="display:flex;gap:6px;">
              <button id="btn-sell-selected" class="nb-btn pink" style="padding:2px 8px;font-size:11px;">📦 賣出 (+1🪙)</button>
              <button id="btn-clear-sel" class="nb-btn dark" style="padding:2px 7px;font-size:11px;">✕</button>
            </div>
          </div>
          <div style="color:#e2e8f0;">${s.effect}</div>
          <div style="color:#67e8f9;font-size:11px;margin-top:3px;">👆 點選下方任一怪獸即可將此貼紙斜貼上去！（可疊貼：${s.stackable ? "是" : "否"}）</div>
        </div>
      `;
    }

    if (obj.kind === "snack" || obj.kind === "ticket") {
      return `
        <div class="top-inspector">
          <div class="insp-head">
            <strong style="color:#f9a8d4;font-size:13.5px;">${obj.icon} ${obj.name}</strong>
            <button id="btn-clear-sel" class="nb-btn dark" style="padding:2px 7px;font-size:11px;">✕</button>
          </div>
          <div style="color:#e2e8f0;">${obj.desc}</div>
          <div style="color:#86efac;font-size:11px;margin-top:3px;">👆 點選場上或手牌任一隻怪獸立即使用！</div>
        </div>
      `;
    }

    if (obj.kind === "pack") {
      return `
        <div class="top-inspector">
          <div class="insp-head">
            <strong style="color:#67e8f9;font-size:13.5px;">📦 未拆封原盒：${obj.packOffer.title}</strong>
            <div style="display:flex;gap:6px;">
              <button id="btn-rip-hand-pack" class="nb-btn gold" style="padding:3px 10px;font-size:11.5px;">✨ 立即撕開卡包！</button>
              <button id="btn-clear-sel" class="nb-btn dark" style="padding:2px 7px;font-size:11px;">✕</button>
            </div>
          </div>
          <div style="color:#cbd5e1;">${obj.packOffer.subtitle || "可隨時免費撕開選牌，或留在手牌供【幻彩龍裔】觸發常駐獨立 ×Mult 乘區！"}</div>
        </div>
      `;
    }

    if (obj.kind === "monster") {
      const def = window.DB.cardsMap[obj.id];
      const fm = window.Game.FACTION_META[def.faction];
      const st = window.Engine.previewUnitStats(obj, run);
      const sellVal = window.Game.getSellValue(obj);
      const trait = obj.isHolo && obj.holoTraitId ? window.DB.traitsMap[obj.holoTraitId] : null;
      const glitch = obj.glitchId ? window.Game.GLITCH_DEFS[obj.glitchId] : null;
      const stList = (obj.stickers || []).map(sid => {
        const sd = window.DB.stickersMap[sid];
        return `${stickerEmoji(sid)}<b>${sd.name}</b>(${sd.effect})`;
      }).join("；");

      return `
        <div class="top-inspector">
          <div class="insp-head">
            <div>
              <strong style="color:#fff;font-size:14px;">${obj.isHolo ? "✨" : ""}${def.name}</strong>
              <span style="color:#fde047;margin-left:5px;">${"★".repeat(def.tier)} · ${fm.icon}${fm.name}</span>
            </div>
            <div style="display:flex;gap:5px;">
              ${(obj.count || 1) >= 2 ? `<button id="btn-split-pair" class="nb-btn cyan" style="padding:2px 7px;font-size:11px;">拆開(2張)</button>` : ""}
              ${selectedSource.area === "board" ? `<button id="btn-to-hand" class="nb-btn dark" style="padding:2px 7px;font-size:11px;">收回手牌</button>` : ""}
              <button id="btn-sell-selected" class="nb-btn pink" style="padding:2px 8px;font-size:11px;">📦 賣 +${sellVal}🪙</button>
              <button id="btn-clear-sel" class="nb-btn dark" style="padding:2px 7px;font-size:11px;">✕</button>
            </div>
          </div>
          <div class="insp-stats">
            <span class="insp-chip" style="color:#fde047;">🌟櫥窗產能 ⚡${st.power}</span>
            <span class="insp-chip" style="color:#f9a8d4;">📢舞台單跳 +${st.stageMult} Mult</span>
            <span class="insp-chip" style="color:#67e8f9;">⚙️後台推進 ${st.haste}%</span>
            <span class="insp-chip" style="color:#cbd5e1;">⏱️冷卻 ${st.cd}s</span>
          </div>
          <div style="color:#e2e8f0;">${def.effect}</div>
          ${trait ? `<div style="color:#fef08a;margin-top:3px;font-weight:800;">✨ 跨族特技【${trait.name}】：${trait.effect}</div>` : ""}
          ${glitch ? `<div style="color:#fda4af;margin-top:3px;font-weight:800;">⚡ 異變【${glitch.name}】：${glitch.desc}</div>` : ""}
          ${stList ? `<div style="color:#a5f3fc;margin-top:3px;">🏷️ 已貼貼紙：${stList}</div>` : ""}
        </div>
      `;
    }
    return "";
  }

  function renderCollectorPrepSkillButtonHTML() {
    const cid = run.collectorId;
    if (cid === "col_05") {
      return `<button id="btn-prep-skill" class="nb-btn cyan" style="min-height:52px;padding:6px 11px;font-size:12.5px;" ${run.prepSkillUsed ? "disabled" : ""}>🏷️ 剝離<br/><small>1🪙</small></button>`;
    }
    if (cid === "col_06") {
      return `<button id="btn-prep-skill" class="nb-btn cyan" style="min-height:52px;padding:6px 11px;font-size:12.5px;" ${run.prepSkillUsed ? "disabled" : ""}>🕵️ 透視<br/><small>0🪙</small></button>`;
    }
    if (cid === "col_07") {
      return `<button id="btn-prep-skill" class="nb-btn cyan" style="min-height:52px;padding:6px 11px;font-size:12.5px;" ${run.prepSkillUsed ? "disabled" : ""}>📦 升規<br/><small>2🪙</small></button>`;
    }
    if (cid === "col_08") {
      return `<button id="btn-prep-skill" class="nb-btn pink" style="min-height:52px;padding:6px 11px;font-size:12.5px;" ${run.prepSkillUsed ? "disabled" : ""}>🩸 對賭<br/><small>+4🪙</small></button>`;
    }
    if (cid === "col_11" && !run.linnaCopyUsed) {
      return `<button id="btn-prep-skill" class="nb-btn cyan" style="min-height:52px;padding:6px 11px;font-size:12.5px;">🧬 複印<br/><small>限1次</small></button>`;
    }
    if (cid === "col_12" && !run.dahaoSweepUsed && run.stageIndex >= 3) {
      return `<button id="btn-prep-skill" class="nb-btn pink" style="min-height:52px;padding:6px 11px;font-size:12.5px;">🛒 全包<br/><small>限1次</small></button>`;
    }
    return "";
  }

  function bindPrepEvents() {
    document.getElementById("btn-prep-menu").onclick = () => { window.SFX.click(); overlayModal = "settings"; renderModals(); };
    document.getElementById("btn-quick-guide").onclick = () => { window.SFX.click(); overlayModal = "guide"; renderModals(); };

    document.getElementById("btn-refresh-shelf").onclick = () => {
      const res = window.Game.refreshShelf(run);
      if (!res.ok) { showToast(res.msg); return; }
      window.SFX.coin();
      render();
    };

    appEl.querySelectorAll("[data-buy-slot]").forEach(btn => {
      btn.onclick = () => {
        const slot = Number(btn.dataset.buySlot);
        // If collector is col_06/col_07 and holding shift or no, buy directly; prep skill button handles peek/upgrade
        const res = window.Game.buyShelfPack(run, slot);
        if (!res.ok) { showToast(res.msg); return; }
        window.SFX.coin();
        selectedSource = null;
        if (meta.fastRip && run.phase === "opening_pack") {
          window.Game.popActivePack(run);
          window.SFX.packPop(run.activePackModal.maxTier, run.activePackModal.isGodPack);
        }
        render();
      };
    });

    // Sticker tray clicks
    appEl.querySelectorAll("[data-sticker-idx]").forEach(btn => {
      btn.onclick = () => {
        window.SFX.click();
        const idx = Number(btn.dataset.stickerIdx);
        if (selectedSource && selectedSource.area === "sticker" && selectedSource.index === idx) {
          selectedSource = null;
        } else {
          selectedSource = { area: "sticker", index: idx, itemKind: "sticker" };
        }
        render();
      };
    });

    // Hand item clicks
    appEl.querySelectorAll("[data-hand-idx]").forEach(el => {
      el.onclick = () => {
        const idx = Number(el.dataset.handIdx);
        const targetItem = run.hand[idx];
        if (!targetItem) return;

        // Applying sticker / snack / ticket onto a monster in Hand!
        if (selectedSource && targetItem.kind === "monster") {
          if (tryApplySelectedConsumableToUnit(targetItem)) return;
        }

        // Swapping two hand items or deselecting
        if (selectedSource && selectedSource.area === "hand" && selectedSource.index === idx) {
          if (targetItem.kind === "pack") {
            openSealedHandPack(idx);
            return;
          }
          selectedSource = null;
          window.SFX.click();
          render();
          return;
        }

        // Moving board monster back to hand on click if desired, or selecting hand item
        window.SFX.click();
        selectedSource = { area: "hand", index: idx, itemKind: targetItem.kind };
        render();
      };
    });

    // 3x3 Board slot clicks (Place / Swap / Apply Sticker or Snack / Select)
    appEl.querySelectorAll("[data-board-zone]").forEach(el => {
      el.onclick = () => {
        const zone = el.dataset.boardZone;
        const col = Number(el.dataset.boardCol);
        const occupant = run.board[zone][col];

        // 1. Applying sticker / snack / ticket onto board monster
        if (selectedSource && occupant) {
          if (tryApplySelectedConsumableToUnit(occupant)) return;
        }

        // 2. Moving / Swapping selected monster to this board slot!
        if (selectedSource && selectedSource.itemKind === "monster") {
          if (selectedSource.area === "board" && selectedSource.zone === zone && selectedSource.col === col) {
            selectedSource = null;
            window.SFX.click();
            render();
            return;
          }
          moveSelectedMonsterToBoardSlot(zone, col);
          return;
        }

        // 3. Selecting existing board monster
        if (occupant) {
          window.SFX.click();
          selectedSource = { area: "board", zone, col, itemKind: "monster" };
          render();
        }
      };
    });

    // Inspector quick actions
    const clearBtn = document.getElementById("btn-clear-sel");
    if (clearBtn) clearBtn.onclick = () => { selectedSource = null; render(); };

    const sellBtn = document.getElementById("btn-sell-selected");
    if (sellBtn) {
      sellBtn.onclick = () => {
        const res = window.Game.sellItem(run, selectedSource);
        if (!res.ok) { showToast(res.msg || "無法販售"); return; }
        window.SFX.coin();
        showToast(`📦 已賣出，獲得 +${res.goldGained} 🪙！`);
        selectedSource = null;
        render();
      };
    }

    const toHandBtn = document.getElementById("btn-to-hand");
    if (toHandBtn) {
      toHandBtn.onclick = () => {
        if (!selectedSource || selectedSource.area !== "board") return;
        if (run.hand.length >= window.Game.getHandCap(run)) {
          showToast("手牌替補席已滿！");
          return;
        }
        const u = run.board[selectedSource.zone][selectedSource.col];
        run.board[selectedSource.zone][selectedSource.col] = null;
        run.hand.push(u);
        selectedSource = null;
        window.Game.saveRun(run);
        window.SFX.click();
        render();
      };
    }

    const splitPairBtn = document.getElementById("btn-split-pair");
    if (splitPairBtn) {
      splitPairBtn.onclick = () => {
        const obj = getSelectedObject();
        if (!obj || (obj.count || 1) < 2) return;
        if (run.hand.length >= window.Game.getHandCap(run)) {
          showToast("手牌已滿，無法拆開對子！");
          return;
        }
        obj.count = 1;
        const halfP = Math.floor((obj.permBonusP || 0) / 2);
        obj.permBonusP = (obj.permBonusP || 0) - halfP;
        const clone = {
          ...obj,
          uid: `u_${run.uidCounter++}`,
          count: 1,
          stickers: [],
          permBonusP: halfP
        };
        run.hand.push(clone);
        window.Game.saveRun(run);
        window.SFX.click();
        render();
      };
    }

    const ripHandBtn = document.getElementById("btn-rip-hand-pack");
    if (ripHandBtn) {
      ripHandBtn.onclick = () => {
        if (selectedSource && selectedSource.area === "hand") {
          openSealedHandPack(selectedSource.index);
        }
      };
    }

    const prepSkillBtn = document.getElementById("btn-prep-skill");
    if (prepSkillBtn) {
      prepSkillBtn.onclick = () => {
        const selObj = getSelectedObject();
        const res = window.Game.useCollectorPrepSkill(run, meta, { unit: selObj });
        if (!res.ok) { showToast(res.msg); return; }
        window.SFX.coin();
        showToast(res.msg);
        render();
      };
    }

    // START SHIFT!
    document.getElementById("btn-start-shift").onclick = () => {
      startShiftExecution();
    };
  }

  function openSealedHandPack(handIdx) {
    const item = run.hand[handIdx];
    if (!item || item.kind !== "pack") return;
    run.hand.splice(handIdx, 1);
    selectedSource = null;
    const offer = { ...item.packOffer, _fromHand: true };
    window.Game.openPackOffer(run, offer, true);
    if (meta.fastRip) {
      window.Game.popActivePack(run);
      window.SFX.packPop(run.activePackModal.maxTier, run.activePackModal.isGodPack);
    } else {
      window.SFX.click();
    }
    render();
  }

  function tryApplySelectedConsumableToUnit(targetUnit) {
    if (!selectedSource) return false;
    if (selectedSource.area === "sticker") {
      const res = window.Game.applyStickerToUnit(run, selectedSource.index, targetUnit);
      if (!res.ok) { showToast(res.msg); return true; }
      window.SFX.stickerSlap();
      showToast("🏷️ 貼紙改裝成功！");
      selectedSource = null;
      render();
      return true;
    }
    if (selectedSource.area === "hand" && selectedSource.itemKind === "snack") {
      const res = window.Game.feedSnackToUnit(run, selectedSource.index, targetUnit);
      if (!res.ok) { showToast(res.msg); return true; }
      window.SFX.snackEat();
      showToast(`🍬 餵食成功！永久 +${res.gainP} 產能！`);
      selectedSource = null;
      render();
      return true;
    }
    if (selectedSource.area === "hand" && selectedSource.itemKind === "ticket") {
      const res = window.Game.useHoloTicketOnUnit(run, meta, selectedSource.index, targetUnit);
      if (!res.ok) { showToast(res.msg); return true; }
      window.SFX.holoEvolve();
      selectedSource = null;
      render();
      return true;
    }
    return false;
  }

  function moveSelectedMonsterToBoardSlot(targetZone, targetCol) {
    const destOccupant = run.board[targetZone][targetCol];
    if (selectedSource.area === "board") {
      const srcU = run.board[selectedSource.zone][selectedSource.col];
      run.board[selectedSource.zone][selectedSource.col] = destOccupant;
      run.board[targetZone][targetCol] = srcU;
    } else if (selectedSource.area === "hand") {
      const handU = run.hand[selectedSource.index];
      if (!handU || handU.kind !== "monster") return;
      if ((handU.count || 1) >= 2) {
        // Unstack 1 copy onto the board, leaving 1 copy in hand (or swapping if occupied)
        const halfP = Math.floor((handU.permBonusP || 0) / 2);
        handU.count = 1;
        handU.permBonusP = (handU.permBonusP || 0) - halfP;
        const single = {
          ...handU,
          uid: `u_${run.uidCounter++}`,
          count: 1,
          stickers: [...handU.stickers],
          permBonusP: halfP
        };
        handU.stickers = [];
        run.board[targetZone][targetCol] = single;
        if (destOccupant) run.hand.push(destOccupant);
      } else {
        run.board[targetZone][targetCol] = handU;
        if (destOccupant) run.hand[selectedSource.index] = destOccupant;
        else run.hand.splice(selectedSource.index, 1);
      }
    }
    selectedSource = null;
    window.Game.saveRun(run);
    window.SFX.click();
    render();
  }

  // =========================================================
  // 4. STATE 2: AUTOMATED SHIFT EXECUTION (1m / 3m / 7m)
  // =========================================================
  function startShiftExecution() {
    const stg = window.Game.getStageConfig(run.stageIndex);
    const bosses = window.Game.getActiveBossBlindsForStage(run, stg);
    selectedSource = null;
    inspectedDuringShift = null;
    run.phase = "shift";
    activeSession = new window.Engine.ShiftSession(run, stg, bosses);
    window.SFX.shutterOpen();
    render();

    cancelAnimationFrame(rafId);
    lastFrameTime = performance.now();
    simAccumulator = 0;
    rafId = requestAnimationFrame(shiftLoop);
  }

  function renderShiftScreenShell() {
    const stg = activeSession.stage;
    const isReverseStage = activeSession.hasBoss("boss_11");
    const canEmergency = activeSession.canUseEmergencyButton();
    const colDef = window.DB.collectorsMap[run.collectorId];

    const zoneMeta = [
      { key: "showcase", cls: "zone-showcase", title: "🌟 櫥窗展示區（基礎分輸出）", ring: "#facc15" },
      { key: "stage", cls: `zone-stage ${isReverseStage ? "reverse-order" : ""}`, title: `📢 霓虹舞台區（${isReverseStage ? "右 ➔ 左" : "左 ➔ 右"}乘算倍率）`, ring: "#ec4899" },
      { key: "backstage", cls: "zone-backstage", title: "⚙️ 後台動力區（同列超頻＆投餵）", ring: "#06b6d4" }
    ];

    const zonesHTML = zoneMeta.map(zm => {
      const slotsHTML = [0, 1, 2].map(col => {
        if (col >= (stg.slotsPerZone || 3)) {
          return `<div class="work-slot locked">🔒 2-1 擴建</div>`;
        }
        return `<div class="work-slot" id="shift-slot-${zm.key}-${col}" data-shift-zone="${zm.key}" data-shift-col="${col}" style="--ring-color:${zm.ring};"></div>`;
      }).join("");
      return `
        <div class="zone-row ${zm.cls}">
          <div class="zone-header"><span>${zm.title}</span><small id="zone-stat-${zm.key}"></small></div>
          <div class="zone-slots">${slotsHTML}</div>
        </div>
      `;
    }).join("");

    appEl.innerHTML = `
      <div id="flame-board" class="flame-scoreboard">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#cbd5e1;margin-bottom:4px;">
          <strong>🏪 Stage ${stg.stageId} · ${stg.name}</strong>
          <span id="shift-combo-label">Combo 0</span>
        </div>
        <div class="score-main-row">
          <div>
            <span id="shift-score-now" class="score-big">0</span>
            <span style="font-size:13px;color:#94a3b8;font-weight:800;"> / ${window.Engine.formatShort(activeSession.targetScore)}</span>
          </div>
          <div id="shift-mult-pill" class="mult-flame-pill">× 1.0 Mult</div>
        </div>
        <div class="progress-track">
          <div id="shift-score-bar" class="progress-fill"></div>
          <div class="milestone-tick" style="left:20%;"></div>
          <div class="milestone-tick" style="left:40%;"></div>
          <div class="milestone-tick" style="left:60%;"></div>
          <div class="milestone-tick" style="left:80%;"></div>
        </div>
        <div class="timer-row">
          <span id="shift-timer-text" style="min-width:54px;">⏱️ 00:00</span>
          <div id="shift-timer-track" class="timer-track">
            <div id="shift-timer-bar" class="timer-fill" style="width:100%;"></div>
            <span class="bonus-mark" style="left:20%;">+1🪙</span>
            <span class="bonus-mark" style="left:40%;">+2🪙</span>
            <span class="bonus-mark" style="left:60%;">+3🪙</span>
            <span class="bonus-mark" style="left:80%;">+4🪙</span>
          </div>
        </div>
      </div>

      ${activeSession.bosses.length ? `<div class="boss-banner"><strong>🔥 店規生效中：</strong><span>${activeSession.bosses.map(b => `【${b.name}】${b.effect}`).join(" ｜ ")}</span></div>` : ""}

      <div id="shift-inspector-slot"></div>

      <div class="zones-board" style="flex:1;justify-content:center;">${zonesHTML}</div>

      <div class="shift-controls">
        <div class="speed-group">
          ${[1, 2, 4].map(sp => `<button class="speed-pill ${shiftSpeed === sp ? "active" : ""}" data-speed="${sp}">${sp}x</button>`).join("")}
        </div>
        ${canEmergency ? `<button id="btn-emergency-skill" class="nb-btn pink" style="flex:1;min-height:44px;">⚡ ${colDef.abilityName.split("＆")[0]}（限1次）</button>` : `<div style="font-size:11.5px;color:#94a3b8;font-weight:800;">🔒 營業鎖盤自動驗收中（點卡可看即時數值）</div>`}
      </div>
    `;

    // Populate initial unit DOM elements once so images never flicker!
    syncShiftUnitCardsDOM(true);
    updateShiftHUD();

    appEl.querySelectorAll("[data-speed]").forEach(btn => {
      btn.onclick = () => {
        window.SFX.click();
        shiftSpeed = Number(btn.dataset.speed);
        meta.defaultSpeed = shiftSpeed;
        window.Game.saveMeta(meta);
        appEl.querySelectorAll("[data-speed]").forEach(b => b.classList.toggle("active", Number(b.dataset.speed) === shiftSpeed));
      };
    });

    const emBtn = document.getElementById("btn-emergency-skill");
    if (emBtn) {
      emBtn.onclick = () => {
        if (activeSession.triggerEmergencyButton()) {
          window.SFX.emergency();
          emBtn.disabled = true;
          emBtn.textContent = "⚡ 已發動超頻！";
        }
      };
    }

    appEl.querySelectorAll("[data-shift-zone]").forEach(slotEl => {
      slotEl.onclick = () => {
        const z = slotEl.dataset.shiftZone;
        const c = Number(slotEl.dataset.shiftCol);
        const u = activeSession.grid[z][c];
        if (!u) { inspectedDuringShift = null; updateShiftInspector(); return; }
        window.SFX.click();
        inspectedDuringShift = (inspectedDuringShift === u.uid) ? null : u.uid;
        updateShiftInspector();
      };
    });
  }

  function syncShiftUnitCardsDOM(forceRebuild = false) {
    if (!activeSession) return;
    const stg = activeSession.stage;
    ["showcase", "stage", "backstage"].forEach(z => {
      for (let c = 0; c < (stg.slotsPerZone || 3); c++) {
        const slotEl = document.getElementById(`shift-slot-${z}-${c}`);
        if (!slotEl) continue;
        const u = activeSession.grid[z][c];
        const currentUid = slotEl.dataset.renderedUid || "";
        if (!u) {
          if (currentUid !== "") {
            slotEl.dataset.renderedUid = "";
            slotEl.innerHTML = `<span class="slot-hint">—</span>`;
          }
          continue;
        }
        if (forceRebuild || currentUid !== u.uid) {
          slotEl.dataset.renderedUid = u.uid;
          const def = window.DB.cardsMap[u.id];
          const stDots = u.stickers.map(sid => `<span class="sticker-dot">${stickerEmoji(sid)}</span>`).join("");
          slotEl.innerHTML = `
            <div class="unit-card t${def.tier} ${u.isHolo ? "is-holo" : ""} ${u.glitchId ? "is-glitch" : ""}" id="scard-${u.uid}">
              <div class="cd-ring" id="sring-${u.uid}"></div>
              <div class="unit-inner">
                <img src="${assetUrl("art/" + def.id + ".webp")}" alt="${def.name}" decoding="sync" />
                <div class="unit-top-left"><span class="mini-star">${u.isHolo ? "✨" : ""}${"★".repeat(def.tier)}</span></div>
                <div class="unit-name-strip">${def.name}</div>
                <div class="state-mask" id="smask-${u.uid}" style="display:none;"></div>
              </div>
              <div class="sticker-stack">${stDots}</div>
              <div class="badge-power" id="spow-${u.uid}">⚡0</div>
              <div class="badge-role ${z === "stage" ? "role-stage" : (z === "backstage" ? "role-back" : "")}" id="srole-${u.uid}"></div>
            </div>
          `;
        }

        // Fast attribute updates every animation frame
        const ringEl = document.getElementById(`sring-${u.uid}`);
        if (ringEl) ringEl.style.setProperty("--prog", `${Math.min(100, Math.round(u.prog * 100))}%`);

        const powEl = document.getElementById(`spow-${u.uid}`);
        if (powEl) powEl.textContent = `⚡${window.Engine.formatShort(activeSession.getEffectivePower(u))}`;

        const roleEl = document.getElementById(`srole-${u.uid}`);
        if (roleEl) {
          if (z === "showcase") roleEl.textContent = `⏱️${activeSession.getEffectiveCooldown(u).toFixed(1)}s`;
          else if (z === "stage") roleEl.textContent = `📢+${(u.baseM + u.tempM).toFixed(2)}`;
          else roleEl.textContent = `⚙️${Math.round(u.hastePct)}%`;
        }

        const maskEl = document.getElementById(`smask-${u.uid}`);
        if (maskEl) {
          if (u.banishWaitSec > 0) {
            maskEl.style.display = "grid";
            maskEl.textContent = `🌌蓄力 ${u.banishWaitSec.toFixed(0)}s`;
          } else if (u.burnoutWaitSec > 0) {
            maskEl.style.display = "grid";
            maskEl.textContent = `👻重塑 ${u.burnoutWaitSec.toFixed(1)}s`;
          } else if (u.overheatWaitSec > 0) {
            maskEl.style.display = "grid";
            maskEl.textContent = `🌡️散熱 ${u.overheatWaitSec.toFixed(1)}s`;
          } else {
            maskEl.style.display = "none";
          }
        }
      }
    });
  }

  function updateShiftHUD() {
    if (!activeSession) return;
    const gMult = activeSession.computeGlobalMult();
    const scoreNowEl = document.getElementById("shift-score-now");
    const multPillEl = document.getElementById("shift-mult-pill");
    const scoreBarEl = document.getElementById("shift-score-bar");
    const timerTextEl = document.getElementById("shift-timer-text");
    const timerBarEl = document.getElementById("shift-timer-bar");
    const timerTrackEl = document.getElementById("shift-timer-track");
    const flameBoard = document.getElementById("flame-board");
    const comboEl = document.getElementById("shift-combo-label");

    if (scoreNowEl) scoreNowEl.textContent = window.Engine.formatShort(activeSession.score);
    if (multPillEl) multPillEl.textContent = `🔥 × ${gMult >= 1000 ? window.Engine.formatShort(gMult) : gMult.toFixed(1)} Mult`;
    if (scoreBarEl) {
      const pct = Math.min(100, (activeSession.score / Math.max(1, activeSession.targetScore)) * 100);
      scoreBarEl.style.width = `${pct.toFixed(1)}%`;
    }
    if (comboEl) {
      comboEl.textContent = `連段 ${activeSession.comboCount}${activeSession.sideHustleGold > 0 ? ` · 外快 +${activeSession.sideHustleGold}🪙` : ""}`;
    }

    if (flameBoard) {
      flameBoard.classList.toggle("flame-1", gMult >= 10 && gMult < 100);
      flameBoard.classList.toggle("flame-2", gMult >= 100 && gMult < 1500);
      flameBoard.classList.toggle("flame-3", gMult >= 1500);
    }

    if (timerTextEl) {
      const sec = Math.ceil(activeSession.timeRemaining);
      const mm = String(Math.floor(sec / 60)).padStart(2, "0");
      const ss = String(sec % 60).padStart(2, "0");
      timerTextEl.textContent = `${activeSession.freezeTimerSec > 0 ? "❄️" : "⏱️"} ${mm}:${ss}`;
    }
    if (timerBarEl) {
      const tPct = Math.max(0, Math.min(100, (activeSession.timeRemaining / activeSession.durationLimit) * 100));
      timerBarEl.style.width = `${tPct.toFixed(1)}%`;
    }
    if (timerTrackEl) {
      timerTrackEl.classList.toggle("frozen", activeSession.freezeTimerSec > 0);
    }
  }

  function updateShiftInspector() {
    const box = document.getElementById("shift-inspector-slot");
    if (!box || !activeSession) return;
    if (!inspectedDuringShift) { box.innerHTML = ""; return; }
    const u = activeSession.allUnits.find(x => x.uid === inspectedDuringShift);
    if (!u) { box.innerHTML = ""; return; }
    const def = window.DB.cardsMap[u.id];
    box.innerHTML = `
      <div class="top-inspector">
        <div class="insp-head">
          <strong style="color:#fde047;">${u.isHolo ? "✨" : ""}${def.name}（本場已跳動 ${u.ticks} 次）</strong>
          <button class="nb-btn dark" style="padding:1px 6px;font-size:11px;" onclick="document.getElementById('shift-inspector-slot').innerHTML=''">✕</button>
        </div>
        <div style="color:#e2e8f0;">即時產能 <b>⚡${Math.round(activeSession.getEffectivePower(u))}</b> ｜ 實際冷卻 <b>⏱️${activeSession.getEffectiveCooldown(u).toFixed(2)}s</b></div>
        <div style="color:#cbd5e1;font-size:11px;margin-top:2px;">${def.effect}</div>
      </div>
    `;
  }

  function flushShiftVisualEvents() {
    if (!activeSession || !activeSession.events.length) return;
    const evs = activeSession.events.splice(0, activeSession.events.length);
    let spawnedPops = 0;

    evs.forEach(ev => {
      if (ev.type === "milestone") {
        window.SFX.milestone();
        showToast(ev.text);
        return;
      }
      if (!ev.uid) {
        if (ev.text) showToast(ev.text);
        return;
      }

      if (ev.type === "score" || ev.type === "mult" || ev.type === "beam") {
        window.SFX.tick(ev.zone || "showcase", activeSession.comboCount);
      }

      const cardEl = document.getElementById(`scard-${ev.uid}`);
      if (cardEl) {
        cardEl.classList.remove("tick-pop");
        void cardEl.offsetWidth;
        cardEl.classList.add("tick-pop");
      }

      if (spawnedPops < 6 && ev.zone != null && ev.col != null) {
        const slotEl = document.getElementById(`shift-slot-${ev.zone}-${ev.col}`);
        if (slotEl) {
          spawnedPops++;
          const pop = document.createElement("div");
          const cls = ev.type === "mult" ? "mult" : (ev.type === "beam" ? "beam" : (ev.type === "jackpot" || ev.type === "crit" ? "jackpot" : ""));
          pop.className = `float-pop ${cls}`;
          pop.textContent = ev.text;
          slotEl.appendChild(pop);
          setTimeout(() => pop.remove(), 700);
        }
      }
    });
  }

  function shiftLoop(now) {
    if (!activeSession || !run || run.phase !== "shift") return;
    const realDt = Math.min(0.12, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    simAccumulator += realDt * shiftSpeed;

    let stepsRun = 0;
    while (simAccumulator >= 0.05 && !activeSession.finished && stepsRun < 24) {
      activeSession.step(0.05);
      simAccumulator -= 0.05;
      stepsRun++;
    }

    syncShiftUnitCardsDOM(false);
    updateShiftHUD();
    if (inspectedDuringShift) updateShiftInspector();
    flushShiftVisualEvents();

    if (activeSession.finished) {
      if (activeSession.won) window.SFX.clockOutWin();
      else window.SFX.fail();
      const finishedSession = activeSession;
      activeSession = null;
      setTimeout(() => {
        window.Game.settleShiftEnd(run, meta, finishedSession);
        render();
      }, 450);
      return;
    }

    rafId = requestAnimationFrame(shiftLoop);
  }

  // =========================================================
  // 5. VICTORY / GAME OVER & 9:16 SHAREABLE POSTER
  // =========================================================
  function renderEndScreen() {
    const isWin = run.phase === "victory";
    const sum = run.lastWageSummary;
    const col = window.DB.collectorsMap[run.collectorId];
    const stg = window.Game.getStageConfig(run.stageIndex);

    appEl.innerHTML = `
      <div class="home-screen" style="justify-content:center;gap:12px;">
        <div style="text-align:center;">
          <div class="edition-pill">${isWin ? "🏆 午夜總本店破關奪冠！" : "⏰ 營業時限到・未達業績門檻"}</div>
          <h2 style="font-size:32px;font-weight:950;color:${isWin ? "#fde047" : "#fda4af"};margin-top:4px;">
            ${isWin ? "榮登午夜打工王！" : "本次巡迴打工結束"}
          </h2>
          <p style="font-size:13px;color:#cbd5e1;margin-top:4px;">
            收藏師：<b>${col.name}（${col.title}）</b> ｜ 抵達關卡：<b>Stage ${stg.stageId}</b>
          </p>
        </div>

        <div class="wage-receipt">
          <div class="receipt-line"><span>單店最高峰值分數</span><b>${window.Engine.formatShort(run.peakSingleShopScore || 0)}</b></div>
          <div class="receipt-line"><span>累計營業總耗時</span><b>${Math.round(run.totalElapsedShiftSec || 0)} 秒</b></div>
          <div class="receipt-line"><span>累計撕開鋁箔卡包</span><b>${run.packsRippedTotal || 0} 包</b></div>
          <div class="receipt-line"><span>本局隨機種子碼</span><b style="font-family:monospace;">${run.seedStr}</b></div>
          ${sum ? `<div class="receipt-total"><span>本關實領薪資</span><span>+${sum.totalEarned} 🪙</span></div>` : ""}
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${isWin ? `<button id="btn-endless" class="nb-btn pink cta-big">🌙 繼續無盡加班（挑戰 Stage 4-1 科學記號！）</button>` : ""}
          <button id="btn-download-poster" class="nb-btn cyan cta-big">📸 下載 9:16 午夜打工紀念海報 (PNG)</button>
          <button id="btn-back-home" class="nb-btn gold cta-big">🏠 返回奇蹟卡屋首頁</button>
        </div>
      </div>
    `;

    const endlessBtn = document.getElementById("btn-endless");
    if (endlessBtn) {
      endlessBtn.onclick = () => {
        window.SFX.coin();
        window.Game.advanceToNextStagePrep(run);
        render();
      };
    }

    document.getElementById("btn-download-poster").onclick = () => {
      window.SFX.click();
      downloadSharePosterPNG();
    };

    document.getElementById("btn-back-home").onclick = () => {
      window.SFX.click();
      run = null;
      window.Game.saveRun(null);
      render();
    };
  }

  function downloadSharePosterPNG() {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 1280;
    const g = canvas.getContext("2d");

    // Background gradient
    const grad = g.createLinearGradient(0, 0, 0, 1280);
    grad.addColorStop(0, "#0b1124");
    grad.addColorStop(0.5, "#1b1442");
    grad.addColorStop(1, "#090d1a");
    g.fillStyle = grad;
    g.fillRect(0, 0, 720, 1280);

    // Border frame
    g.strokeStyle = "#facc15";
    g.lineWidth = 8;
    g.strokeRect(24, 24, 672, 1232);

    g.fillStyle = "#fde047";
    g.font = "900 46px 'PingFang TC', sans-serif";
    g.textAlign = "center";
    g.fillText("《卡包怪物》午夜打工紀念單", 360, 108);

    const isWin = run.phase === "victory" || run.stageIndex >= 8;
    const col = window.DB.collectorsMap[run.collectorId];
    const stg = window.Game.getStageConfig(run.stageIndex);

    g.fillStyle = isWin ? "#4ade80" : "#fda4af";
    g.font = "800 28px 'PingFang TC', sans-serif";
    g.fillText(isWin ? `🏆 成功攻克 Stage ${stg.stageId} 榮登午夜打工王` : `⏱️ 止步於 Stage ${stg.stageId}（${stg.name}）`, 360, 162);

    // Stats Receipt Box
    g.fillStyle = "#fffbeb";
    g.fillRect(56, 200, 608, 220);
    g.strokeStyle = "#09090f";
    g.lineWidth = 5;
    g.strokeRect(56, 200, 608, 220);

    g.fillStyle = "#09090f";
    g.textAlign = "left";
    g.font = "800 24px 'PingFang TC', sans-serif";
    g.fillText(`駐店收藏師：${col.name}（${col.title}）`, 84, 248);
    g.fillText(`最高單店業績：${window.Engine.formatShort(run.peakSingleShopScore || 0)} 分`, 84, 292);
    g.fillText(`累計營業耗時：${Math.round(run.totalElapsedShiftSec || 0)} 秒 ｜ 撕開卡包：${run.packsRippedTotal || 0} 包`, 84, 336);
    g.fillText(`工牌難度：階級 ${run.stakeLevel || 1} ｜ 種子碼：${run.seedStr}`, 84, 380);

    // 3x3 Three-Zone Lineup Summary
    const zoneTitles = [
      { z: "showcase", label: "🌟 櫥窗展示區 (Base)", color: "#facc15", y: 470 },
      { z: "stage", label: "📢 霓虹舞台區 (Mult 左➔右)", color: "#f472b6", y: 720 },
      { z: "backstage", label: "⚙️ 後台動力區 (Engine)", color: "#22d3ee", y: 970 }
    ];

    zoneTitles.forEach(zt => {
      g.fillStyle = zt.color;
      g.font = "900 24px 'PingFang TC', sans-serif";
      g.textAlign = "left";
      g.fillText(zt.label, 60, zt.y);

      for (let c = 0; c < 3; c++) {
        const x = 60 + c * 206;
        const y = zt.y + 18;
        g.fillStyle = "rgba(15, 23, 42, 0.95)";
        g.fillRect(x, y, 188, 176);
        g.strokeStyle = zt.color;
        g.lineWidth = 3;
        g.strokeRect(x, y, 188, 176);

        const u = run.board[zt.z][c];
        if (!u) {
          g.fillStyle = "#475569";
          g.font = "700 20px sans-serif";
          g.textAlign = "center";
          g.fillText("— 空工位 —", x + 94, y + 95);
        } else {
          const def = window.DB.cardsMap[u.id];
          const st = window.Engine.previewUnitStats(u, run);
          g.fillStyle = u.isHolo ? "#fde047" : "#ffffff";
          g.font = "900 21px 'PingFang TC', sans-serif";
          g.textAlign = "center";
          g.fillText(`${u.isHolo ? "✨" : ""}${def.name}`, x + 94, y + 46);

          g.fillStyle = "#facc15";
          g.font = "800 18px sans-serif";
          g.fillText("★".repeat(def.tier), x + 94, y + 76);

          g.fillStyle = "#e2e8f0";
          g.font = "800 19px sans-serif";
          g.fillText(`⚡${st.power} | ⏱️${st.cd}s`, x + 94, y + 112);

          const stIcons = (u.stickers || []).map(stickerEmoji).join(" ");
          if (stIcons) {
            g.font = "20px sans-serif";
            g.fillText(stIcons, x + 94, y + 148);
          }
        }
      }
    });

    g.fillStyle = "#94a3b8";
    g.font = "700 18px sans-serif";
    g.textAlign = "center";
    g.fillText("Pack Monsters v5.0 · Wonder Pack Shop Incremental Roguelite", 360, 1226);

    const link = document.createElement("a");
    link.download = `pack-monsters-${run.seedStr}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("📸 紀念海報已下載！");
  }

  // =========================================================
  // 6. MODALS (PACK RIPPING, HOLO STAMPING, WAGE RECEIPT, BINDER, GUIDE, SETTINGS)
  // =========================================================
  function renderModals() {
    // Priority 1: Run phase modals (opening_pack, holo_choice, shift_summary)
    if (run && run.phase === "opening_pack" && run.activePackModal) {
      renderPackOpeningModal();
      return;
    }
    if (run && run.phase === "holo_choice" && run.pendingHoloQueue.length > 0) {
      renderHoloChoiceModal();
      return;
    }
    if (run && run.phase === "shift_summary" && run.lastWageSummary) {
      renderWageSummaryModal();
      return;
    }

    // Priority 2: User-opened overlay modals (guide, binder, settings)
    if (overlayModal === "guide") {
      renderGuideModal();
      return;
    }
    if (overlayModal === "binder") {
      renderBinderModal();
      return;
    }
    if (overlayModal === "settings") {
      renderSettingsModal();
      return;
    }

    modalRoot.innerHTML = "";
  }

  function renderPackOpeningModal() {
    const m = run.activePackModal;
    if (!m.popped) {
      const glowCls = m.isGodPack ? "glow-god" : (m.maxTier >= 3 ? `glow-${m.maxTier}` : "");
      modalRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box" style="text-align:center;">
            <div class="edition-pill">${m.offer.title}</div>
            <h3 style="font-size:22px;font-weight:950;color:#fde047;margin-bottom:4px;">👇 點一下鋁箔包充氣捏爆！</h3>
            <p style="font-size:12.5px;color:#94a3b8;">${m.offer.subtitle || `${m.options.length} 選 ${m.pickCount}`}</p>

            <div class="foil-stage">
              <div id="btn-tap-foil" class="foil-pack-big ${glowCls}">
                <img src="${assetUrl(m.offer.art)}" alt="${m.offer.title}" decoding="sync" />
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;gap:8px;margin-top:6px;">
              ${m.canStoreSealed ? `<button id="btn-store-sealed" class="nb-btn cyan" style="flex:1;">📥 原封收進手牌(養龍)</button>` : ""}
              <button id="btn-toggle-fastrip" class="nb-btn dark" style="flex:1;">⚡ 極速秒爆：${meta.fastRip ? "開" : "關"}</button>
            </div>
          </div>
        </div>
      `;

      document.getElementById("btn-tap-foil").onclick = function () {
        this.classList.add("swelling");
        window.SFX.foilSwell();
        setTimeout(() => {
          window.Game.popActivePack(run);
          window.SFX.packPop(m.maxTier, m.isGodPack);
          renderModals();
        }, 250);
      };

      const storeBtn = document.getElementById("btn-store-sealed");
      if (storeBtn) {
        storeBtn.onclick = () => {
          const res = window.Game.storeActivePackSealed(run);
          if (!res.ok) { showToast(res.msg); return; }
          window.SFX.click();
          showToast("📦 已原封不動收進手牌！");
          render();
        };
      }

      document.getElementById("btn-toggle-fastrip").onclick = () => {
        meta.fastRip = !meta.fastRip;
        window.Game.saveMeta(meta);
        window.SFX.click();
        renderModals();
      };
      return;
    }

    // Popped! Show N-pick-K cards
    const cols3 = m.options.length >= 3;
    const optionsHTML = m.options.map((opt, idx) => {
      const pickedIdx = m.selectedIndices.indexOf(idx);
      const isPicked = pickedIdx >= 0;

      if (opt.kind === "sticker") {
        const s = window.DB.stickersMap[opt.stickerId];
        return `
          <button class="pick-option ${isPicked ? "picked" : ""}" data-pick-idx="${idx}">
            ${isPicked ? `<span class="pick-badge-top">✓ 已選</span>` : ""}
            <div style="font-size:32px;text-align:center;padding:8px 0;">${stickerEmoji(s.id)}</div>
            <strong style="color:#fde047;font-size:13px;">${"★".repeat(s.tier)} ${s.name}</strong>
            <div class="pick-desc">${s.effect}</div>
          </button>
        `;
      }

      if (opt.kind === "snack") {
        return `
          <button class="pick-option ${isPicked ? "picked" : ""}" data-pick-idx="${idx}">
            ${isPicked ? `<span class="pick-badge-top">✓ 已選</span>` : ""}
            <div style="font-size:32px;text-align:center;padding:8px 0;">${opt.icon}</div>
            <strong style="color:#f9a8d4;font-size:13px;">${opt.name}</strong>
            <div class="pick-desc">${opt.desc}</div>
          </button>
        `;
      }

      // Monster option — check 2/3 pair or 3/3 triple!
      const def = window.DB.cardsMap[opt.id];
      const ownedCopies = countNonHoloInRun(opt.id);
      let topBadge = "";
      if (isPicked) topBadge = `<span class="pick-badge-top">✓ 選 ${pickedIdx + 1}</span>`;
      else if (ownedCopies >= 2) topBadge = `<span class="pick-badge-top triple">✨ 直接三連閃卡!</span>`;
      else if (ownedCopies === 1) topBadge = `<span class="pick-badge-top">🔥 湊 2/3 對子</span>`;

      const varLine = opt.glitchId
        ? `<div style="color:#fda4af;font-size:10px;font-weight:900;">⚡異變：${window.Game.GLITCH_DEFS[opt.glitchId].name}</div>`
        : (opt.stickers.length ? `<div style="color:#67e8f9;font-size:10px;font-weight:900;">🏷️預貼：${window.DB.stickersMap[opt.stickers[0]].name}</div>` : "");

      return `
        <button class="pick-option ${isPicked ? "picked" : ""}" data-pick-idx="${idx}">
          ${topBadge}
          <div class="card-preview-box">${renderMonsterMiniCardHTML(opt, def.preferredZone, false, false)}</div>
          ${varLine}
          <div class="pick-desc">${def.effect}</div>
        </button>
      `;
    }).join("");

    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-box">
          <div style="text-align:center;">
            ${m.isGodPack ? `<div class="edition-pill" style="background:#facc15;color:#09090f;">🌈 1% 奇蹟神包 GOD PACK 降臨！！</div>` : ""}
            <h3 style="font-size:20px;font-weight:950;color:#fde047;">啵啪！請揀選 ${m.pickCount} 項（已選 ${m.selectedIndices.length}/${m.pickCount}）</h3>
          </div>
          <div class="pack-options-grid ${cols3 ? "cols-3" : ""}">${optionsHTML}</div>
          <button id="btn-confirm-picks" class="nb-btn gold cta-big" ${m.selectedIndices.length !== m.pickCount ? "disabled" : ""}>
            ✓ 確認收下（${m.selectedIndices.length}/${m.pickCount}）
          </button>
        </div>
      </div>
    `;

    modalRoot.querySelectorAll("[data-pick-idx]").forEach(btn => {
      btn.onclick = () => {
        window.SFX.click();
        const idx = Number(btn.dataset.pickIdx);
        const pos = m.selectedIndices.indexOf(idx);
        if (pos >= 0) {
          m.selectedIndices.splice(pos, 1);
        } else {
          if (m.pickCount === 1) {
            m.selectedIndices = [idx];
          } else if (m.selectedIndices.length < m.pickCount) {
            m.selectedIndices.push(idx);
          } else {
            m.selectedIndices.shift();
            m.selectedIndices.push(idx);
          }
        }
        renderModals();
      };
    });

    document.getElementById("btn-confirm-picks").onclick = () => {
      const prevHoloLen = run.pendingHoloQueue.length;
      const res = window.Game.confirmPackPicks(run, meta);
      if (!res.ok) { showToast(res.msg); return; }
      if (run.pendingHoloQueue.length > prevHoloLen) window.SFX.holoEvolve();
      else window.SFX.coin();
      render();
    };
  }

  function countNonHoloInRun(cardId) {
    let n = 0;
    ["showcase", "stage", "backstage"].forEach(z => {
      run.board[z].forEach(u => { if (u && !u.isHolo && u.id === cardId) n += (u.count || 1); });
    });
    run.hand.forEach(h => { if (h && h.kind === "monster" && !h.isHolo && h.id === cardId) n += (h.count || 1); });
    return n;
  }

  function renderHoloChoiceModal() {
    const cur = run.pendingHoloQueue[0];
    const def = window.DB.cardsMap[cur.cardId];
    const unit = ["showcase", "stage", "backstage"].flatMap(z => run.board[z]).concat(run.hand)
      .find(x => x && x.uid === cur.unitUid) || { id: cur.cardId, isHolo: true, stickers: [] };

    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-box" style="text-align:center;">
          <div class="edition-pill">✨ 三連全息超進化開光！</div>
          <h3 style="font-size:22px;font-weight:950;color:#fde047;margin-bottom:4px;">【${def.name}】進化為跨族閃卡！</h3>
          <p style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">基礎產能＆舞台倍率 ×2.5 ｜ 冷卻 -15% ｜ 解鎖第 3 格貼紙槽</p>

          <div style="width:128px;aspect-ratio:0.80;margin:0 auto 14px;">
            ${renderMonsterMiniCardHTML(unit, def.preferredZone, false, false)}
          </div>

          <div style="text-align:left;font-size:12.5px;font-weight:900;color:#f9a8d4;margin-bottom:8px;">
            👇 請挑選 1 枚「非自身種族」的跨界增量特技印章烙印：
          </div>

          ${cur.choices.map(tid => {
            const tr = window.DB.traitsMap[tid];
            const fm = window.Game.FACTION_META[tr.sourceFaction];
            return `
              <button class="stamp-choice" data-pick-trait="${tr.id}">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="color:#fde047;font-size:15px;">${fm.icon} ${tr.name}</strong>
                  <span style="font-size:11px;color:#94a3b8;">${fm.name}跨界特技</span>
                </div>
                <div style="font-size:12.5px;color:#e2e8f0;line-height:1.4;">${tr.effect}</div>
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;

    modalRoot.querySelectorAll("[data-pick-trait]").forEach(btn => {
      btn.onclick = () => {
        window.SFX.stamp();
        window.Game.chooseHoloTrait(run, meta, btn.dataset.pickTrait);
        showToast("✨ 跨族特技印章烙印完成！");
        render();
      };
    });
  }

  function renderWageSummaryModal() {
    const s = run.lastWageSummary;
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-box">
          <div style="text-align:center;">
            <div class="edition-pill">🔓 提前達標・瀟灑打卡下班！</div>
            <h3 style="font-size:24px;font-weight:950;color:#fde047;margin-top:4px;">Stage ${s.stageId} 營業薪資單</h3>
            <p style="font-size:12.5px;color:#86efac;margin-top:2px;">
              僅耗時 <b>${s.elapsedSec}s</b> / ${s.limitSec}s 即衝破 ${window.Engine.formatShort(s.targetScore)} 分（終場倍率 ×${s.finalMult}）
            </p>
          </div>

          <div class="wage-receipt">
            <div class="receipt-line"><span>🏪 基本駐店底薪</span><b>+${s.baseWage} 🪙</b></div>
            <div class="receipt-line"><span>⚡ 提前下班效率獎金</span><b>+${s.timeBonus} 🪙</b></div>
            <div class="receipt-line"><span>🏦 1/10 存款利息</span><b>+${s.interest} 🪙</b></div>
            <div class="receipt-line"><span>🕹️ 怪獸兼職與手牌外快</span><b>+${s.sideGold} 🪙</b></div>
            <div class="receipt-total"><span>本關實領打工錢</span><span>+${s.totalEarned} 🪙</span></div>
          </div>

          ${s.logs && s.logs.length ? `
            <div style="background:rgba(9,13,26,0.75);border-radius:11px;padding:8px 10px;margin-bottom:10px;font-size:12px;color:#a5f3fc;line-height:1.45;">
              ${s.logs.map(l => `<div>• ${l}</div>`).join("")}
            </div>
          ` : ""}

          <button id="btn-next-stage" class="nb-btn gold cta-big">🛒 領薪水前往下一間店補給站！</button>
        </div>
      </div>
    `;

    document.getElementById("btn-next-stage").onclick = () => {
      window.SFX.coin();
      window.Game.advanceToNextStagePrep(run);
      render();
    };
  }

  function renderGuideModal() {
    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="guide-bg">
        <div class="modal-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="font-size:19px;font-weight:950;color:#fde047;">📖 30 秒看懂《午夜打工王》</h3>
            <button id="btn-close-modal" class="nb-btn dark" style="padding:3px 9px;">✕</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:9px;font-size:13px;line-height:1.48;color:#e2e8f0;">
            <div style="background:rgba(245,158,11,0.14);border-left:4px solid #facc15;padding:8px 10px;border-radius:8px;">
              <b style="color:#fde047;">1. 限時商店盲注（1m ➔ 3m ➔ 7m）</b><br/>
              每章依序挑戰 <b>小店(1分鐘) → 中店(3分鐘) → Boss大店(7分鐘)</b>。<b>分數一達標立刻停錶下班</b>，每剩餘 20% 時間多領 <b>+1🪙 效率獎金</b>！
            </div>
            <div style="background:rgba(236,72,153,0.14);border-left:4px solid #ec4899;padding:8px 10px;border-radius:8px;">
              <b style="color:#f9a8d4;">2. 三大特定乘區（同一隻怪放不同區效果不同！）</b><br/>
              • <b>🌟 櫥窗區（上排）</b>：冷卻滿直接產出 <code>基礎產能 × 全局倍率</code> 分數。<br/>
              • <b>📢 舞台區（中排）</b>：冷卻滿疊加 <code>+Mult</code>，並<b>由左至右</b>依序乘算 <code>×Mult</code>（把 +Mult 放左、×Mult 放最右！）。<br/>
              • <b>⚙️ 後台區（下排）</b>：冷卻滿直接推進<b>同直列正上方</b>友軍冷卻，並負責自動餵糖與放地震波！
            </div>
            <div style="background:rgba(6,182,212,0.14);border-left:4px solid #06b6d4;padding:8px 10px;border-radius:8px;">
              <b style="color:#67e8f9;">3. 店外盲排 ＆ 三連跨族閃卡</b><br/>
              店外排陣時產線不運轉，按下「打卡上班」才通電驗收！湊齊 <b>3 張同名怪</b>自動進化 <b>✨ 閃卡（數值 ×2.5、冷卻 -15%、3貼紙格＋跨族特技三選一）</b>；每滿 10🪙 存款下班還可領 +1🪙 利息！
            </div>
          </div>
          <button id="btn-ok-guide" class="nb-btn gold cta-big" style="margin-top:12px;">懂了，開撕卡包！</button>
        </div>
      </div>
    `;
    document.getElementById("btn-close-modal").onclick = () => { overlayModal = null; renderModals(); };
    document.getElementById("btn-ok-guide").onclick = () => { overlayModal = null; renderModals(); };
  }

  function renderBinderModal() {
    const facs = ["all", "goo", "clockwork", "dicefolk", "spirit", "dragon", "sweet", "dino", "arcade", "neutral"];
    const filtered = window.DB.cards.filter(c => binderFilter === "all" || c.faction === binderFilter);
    const ownedTotal = Object.keys(meta.binder || {}).filter(id => meta.binder[id].normal).length;

    const inspectedDef = binderInspectedId ? window.DB.cardsMap[binderInspectedId] : null;
    const inspectedRec = binderInspectedId ? (meta.binder[binderInspectedId] || {}) : null;

    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <h3 style="font-size:18px;font-weight:950;color:#fde047;">📒 實體活頁卡冊（${ownedTotal} / 170）</h3>
            <button id="btn-close-binder" class="nb-btn dark" style="padding:3px 9px;">✕</button>
          </div>

          <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:6px;">
            ${facs.map(f => {
              const label = f === "all" ? "全部" : `${window.Game.FACTION_META[f].icon}${window.Game.FACTION_META[f].name.slice(0,2)}`;
              return `<button class="nb-btn ${binderFilter === f ? "gold" : "dark"}" style="padding:3px 8px;font-size:11.5px;white-space:nowrap;" data-bfac="${f}">${label}</button>`;
            }).join("")}
          </div>

          ${inspectedDef ? `
            <div class="top-inspector" style="margin:6px 0;">
              <strong style="color:#fde047;">${"★".repeat(inspectedDef.tier)} ${inspectedDef.name}</strong>
              <span style="font-size:11px;color:#94a3b8;margin-left:6px;">⚡${inspectedDef.basePower}(閃${inspectedDef.holoBasePower}) · ⏱️${inspectedDef.cooldownSec}s · 📢+${inspectedDef.stageMult}</span>
              <div style="color:#e2e8f0;margin-top:3px;">${inspectedDef.effect}</div>
              <div style="color:#86efac;font-size:11px;margin-top:3px;">
                印章：${inspectedRec.normal ? "✓普通 " : ""}${inspectedRec.variant ? "🏷️改裝 " : ""}${inspectedRec.holo ? "✨閃卡 " : ""}${inspectedRec.champ ? "🏆億分總店金章" : ""}
              </div>
            </div>
          ` : ""}

          <div class="binder-grid-3x3" style="max-height:54dvh;overflow-y:auto;">
            ${filtered.map(c => {
              const rec = (meta.binder || {})[c.id] || {};
              return `
                <div class="binder-cell ${rec.normal ? "" : "unowned"}" data-bcard="${c.id}">
                  <div style="aspect-ratio:0.82;border-radius:7px;overflow:hidden;margin-bottom:3px;">
                    <img src="${assetUrl("art/" + c.id + ".webp")}" alt="${c.name}" decoding="sync" style="width:100%;height:100%;object-fit:cover;" />
                  </div>
                  <div style="font-size:11px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.name}</div>
                  <div class="stamp-row">
                    <span>${rec.normal ? "🟢" : "⚪"}</span>
                    <span>${rec.variant ? "🏷️" : "·"}</span>
                    <span>${rec.holo ? "✨" : "·"}</span>
                    <span>${rec.champ ? "🏆" : "·"}</span>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;

    document.getElementById("btn-close-binder").onclick = () => { overlayModal = null; renderModals(); };
    modalRoot.querySelectorAll("[data-bfac]").forEach(btn => {
      btn.onclick = () => { window.SFX.click(); binderFilter = btn.dataset.bfac; renderModals(); };
    });
    modalRoot.querySelectorAll("[data-bcard]").forEach(cell => {
      cell.onclick = () => { window.SFX.click(); binderInspectedId = cell.dataset.bcard; renderModals(); };
    });
  }

  function renderSettingsModal() {
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3 style="font-size:19px;font-weight:950;color:#fde047;">⚙️ 系統設定與統計</h3>
            <button id="btn-close-settings" class="nb-btn dark" style="padding:3px 9px;">✕</button>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;">
            <button id="btn-tog-mute" class="nb-btn ${meta.muted ? "dark" : "cyan"}" style="justify-content:space-between;padding:11px 14px;">
              <span>🔊 ASMR 撕包與跳分音效</span>
              <b>${meta.muted ? "已靜音" : "開啟中"}</b>
            </button>
            <button id="btn-tog-fast" class="nb-btn ${meta.fastRip ? "gold" : "dark"}" style="justify-content:space-between;padding:11px 14px;">
              <span>⚡ 極速秒爆開包（略過充氣動畫）</span>
              <b>${meta.fastRip ? "開啟" : "關閉"}</b>
            </button>

            <div class="wage-receipt" style="margin:4px 0;">
              <div class="receipt-line"><span>歷史最高單店爆分</span><b>${window.Engine.formatShort(meta.bestScore || 0)}</b></div>
              <div class="receipt-line"><span>總巡迴場次 / 奪冠次數</span><b>${meta.totalRuns || 0} 場 / ${meta.totalWins || 0} 冠</b></div>
              <div class="receipt-line"><span>已解鎖最高駐店工牌</span><b>階級 ${meta.unlockedStake || 1} / 8</b></div>
            </div>

            ${run ? `<button id="btn-abandon-home" class="nb-btn pink" style="padding:11px;">🏠 暫存並返回奇蹟卡屋主選單</button>` : ""}
          </div>
        </div>
      </div>
    `;

    document.getElementById("btn-close-settings").onclick = () => { overlayModal = null; renderModals(); };
    document.getElementById("btn-tog-mute").onclick = () => {
      meta.muted = !meta.muted;
      window.SFX.setMuted(meta.muted);
      window.Game.saveMeta(meta);
      if (!meta.muted) window.SFX.coin();
      renderModals();
    };
    document.getElementById("btn-tog-fast").onclick = () => {
      meta.fastRip = !meta.fastRip;
      window.Game.saveMeta(meta);
      window.SFX.click();
      renderModals();
    };
    const abBtn = document.getElementById("btn-abandon-home");
    if (abBtn) {
      abBtn.onclick = () => {
        window.SFX.click();
        overlayModal = null;
        run = null;
        render();
      };
    }
  }

  init();
})();
