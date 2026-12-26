// Pack Monsters v5.2 — 9:16 Dual-State UI Controller, Shift Animation Loop & Shareable Poster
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
  let sandboxStage = 0;
  let nextSeed = "";
  let previewRun = null;
  let paused = false;
  let selectedSkill = false;
  let preShift = null;
  const safeSeed = text => text.toUpperCase().replace(/[^A-Z0-9_-]/g,"").slice(0,24);

  document.addEventListener("click", e => {
    const button = e.target.closest("[data-route]");
    if (!button) return;
    const resume = activeSession && !paused;
    if (resume) togglePause();
    Parade.route(run || previewRun, meta, Number(button.dataset.route));
    document.querySelector(".route-dialog")?.addEventListener("close", () => {
      if (resume && activeSession && paused) togglePause();
    }, {once:true});
  });

  // Prep interactive selection state
  // { area: 'board'|'hand'|'sticker', zone?, col?, index?, uid? }
  let selectedSource = null;

  // Active Shift runtime state
  let activeSession = null;
  let floor = null;
  let noticeEnds = 0;
  const reducedFx = () => meta.reducedFx ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && activeSession && !paused) togglePause();
  });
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
    const screen = run?.phase || "home";
    if (appEl.dataset.screen !== screen) {
      window.scrollTo(0,0);
      if (screen === "shift" || appEl.dataset.screen === "shift") {
        clearTimeout(toastTimer);
        toastEl.classList.remove("show");
      }
    }
    if(screen!=="prep") appEl.classList.remove("lineup");
    appEl.dataset.screen = screen;
    if (!run) {
      renderHome();
    } else if (run.phase === "pick_hero") {
      renderHeroSelect();
    } else if (run.phase === "prep" || run.phase === "opening_pack" || run.phase === "holo_choice" || run.phase === "shift_summary") {
      renderPrepScreen();
    } else if (run.phase === "shift") {
      renderShiftScreenShell();
    } else if (run.phase === "victory" || run.phase === "game_over" || run.phase === "retry") {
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

    if (!nextSeed) nextSeed = "PM-" + Math.random().toString(36).slice(2,8).toUpperCase();
    previewRun = Game.createRunDraft("standard", {
      seedStr: homeMode === "daily" ? daily.seedStr : homeMode === "sandbox" && sandboxSeed ? sandboxSeed : nextSeed,
      stakeLevel:homeMode === "stakes" ? selectedStake : 1
    });
    if (homeMode === "sandbox") {
      previewRun.stageIndex = sandboxStage;
      previewRun.modifiers = sandboxMods;
    }
    if (homeMode === "daily") previewRun.modifiers = [daily.modifierId];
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
          <div class="sb-fields">
            <label>起點 <select id="sb-stage">${DB.stages.map((st,i)=>`<option value="${i}" ${sandboxStage===i?"selected":""}>${st.stageId} ${st.name}</option>`).join('')}</select></label>
            <label>種子 <input id="sb-seed" maxlength="24" placeholder="隨機" value="${sandboxSeed}"></label>
          </div>
          <p class="sb-hint">中途起跑附體驗隊伍。沙盒不計戰績。種子可用英數、底線、連字號。</p>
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
          <div class="edition-pill">午夜巡遊　✦　v5.2</div>
          <h1 class="home-logo">卡包<span>怪物</span></h1>
          <button class="home-sub map-link" data-route="${previewRun.stageIndex}">${savedRun?"新局地圖":"巡遊地圖"}　·　查看 6 區 BOSS 限制 ›</button>
        </div>

        <div class="home-fan">
          <div class="fan-item"><img src="${assetUrl("art/swt_09.webp")}" alt="彩虹糖販賣機" decoding="sync" /></div>
          <div class="fan-item"><img src="${assetUrl("art/drg_17.webp")}" alt="初版全息神龍" decoding="sync" /></div>
          <div class="fan-item"><img src="${assetUrl("art/dic_05.webp")}" alt="骰子射手" decoding="sync" /></div>
        </div>

        <div class="mode-grid">
          <button class="mode-card ${homeMode === "standard" ? "active" : ""}" data-mode="standard">
            <strong>🏪 標準巡迴打工</strong>
            <small>6 區 18 關，挑戰 1 兆分</small>
          </button>
          <button class="mode-card ${homeMode === "stakes" ? "active" : ""}" data-mode="stakes">
            <strong>🪪 進階工牌挑戰</strong>
            <small>已解鎖 ${meta.unlockedStake || 1} / 8 階</small>
          </button>
          <button class="mode-card ${homeMode === "daily" ? "active" : ""}" data-mode="daily">
            <strong>📅 每日種子競速</strong>
            <small>同一副牌，挑戰通關時間</small>
          </button>
          <button class="mode-card ${homeMode === "sandbox" ? "active" : ""}" data-mode="sandbox">
            <strong>🧪 自訂沙盒房</strong>
            <small>任選關卡、收藏師與異變</small>
          </button>
        </div>

        ${subPanelHTML}

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${savedRun ? `<button id="btn-resume" class="nb-btn cyan cta-big">▶️ 繼續駐店巡迴（Stage ${window.Game.getStageConfig(savedRun.stageIndex).stageId} · 🪙${savedRun.gold}）</button>` : ""}
          <button id="btn-start-new" class="nb-btn gold cta-big">${savedRun ? "放棄舊局，重新出發" : "開始午夜巡遊　➔"}</button>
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
    const selectStage = document.getElementById("sb-stage");
    if (selectStage) selectStage.onchange = e => {sandboxStage=Number(e.target.value); render()};
    const seedField=document.getElementById("sb-seed");
    if (seedField) seedField.oninput=e=>{
      sandboxSeed=e.target.value=safeSeed(e.target.value);
      previewRun = Game.createRunDraft("standard",{seedStr:sandboxSeed||nextSeed});
      previewRun.stageIndex=sandboxStage;
      previewRun.modifiers=sandboxMods;
    };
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
      if (savedRun && !confirm("重新出發會取代原來的進度，確定開新局？")) return;
      const opts = {seedStr:previewRun.seedStr};
      if (homeMode === "stakes") opts.stakeLevel = selectedStake;
      if (homeMode === "sandbox") {
        opts.collectorId = sandboxCollector;
        opts.modifiers = sandboxMods;
        opts.startGold = sandboxGold;
        opts.startStage = sandboxStage;
      }
      run = window.Game.createRunDraft(homeMode, opts);
      nextSeed = "";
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
      ${Parade.banner(run)}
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
    const {target:quotaPreview,time} = Tour.plan(run,stg,activeBosses);
    const durLabel = time + " 秒";
    const interestNext = Math.min(window.Game.getMaxInterest(run), Math.floor((run.gold || 0) / 10));
    const refreshCost = window.Game.getRefreshCost(run);

    const bossBannerHTML = Parade.banner(run);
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
      { key: "stage", cls: `zone-stage ${isReverseStage ? "reverse-order" : ""}`, title: "📢 霓虹舞台區", hint: isReverseStage ? "⚠️本店逆向：右 ➔ 左結算倍率" : "每次發動，累積全場倍率", slotHint: "放倍率主力" },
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
    const boardUnitCount = Object.values(run.board).flat().filter(Boolean).length;

    appEl.innerHTML = `
      <div class="top-hud">
        <div class="stage-pill">Stage ${stg.stageId}</div>
        <div class="hud-quota">⏱️${durLabel} · 🎯<b>${window.Engine.formatShort(quotaPreview)}</b></div>
        <div class="gold-pill">🪙 ${run.gold} <small>(+${interestNext}息)</small></div>
        <button id="btn-prep-menu" class="nb-btn dark" style="padding:4px 8px;font-size:13px;">⚙️</button>
      </div>

      ${bossBannerHTML}
      ${inspectorHTML}
      ${Parade.shelf(run)}

      <div class="pack-shelf-box">
        <div class="shelf-header">
          <span>🛒 ${stg.name}</span>
          <div style="display:flex;gap:6px;">
            <button id="btn-quick-guide" class="nb-btn dark" style="padding:3px 8px;font-size:11.5px;">玩法</button>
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
          ${Tour.orders[run.order||0].name}開店 · ${durLabel}　▶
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

    return `
      <div class="unit-card t${def.tier} ${u.isHolo ? "is-holo" : ""} ${u.glitchId ? "is-glitch" : ""} ${isSelected ? "selected" : ""} ${isTargetable ? "targetable" : ""}">
        <div class="unit-inner">
          <img src="${assetUrl("art/" + def.id + ".webp")}" alt="${def.name}" decoding="sync" />
          <div class="unit-top-left">
            <span class="mini-star">${u.isHolo ? "✨" : ""}${"★".repeat(def.tier)}</span>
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
          ${run.copies && !obj.isHolo && def.tier<=4 ? `<button id="use-copy" class="nb-btn cyan">複印並進化 · 剩 ${run.copies} 券</button>` : ""}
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
    const arrange = document.getElementById("lineup-toggle");
    arrange.textContent=appEl.classList.contains("lineup")?"回到商店":"專心排陣";
    arrange.onclick=()=>{ appEl.classList.toggle("lineup"); selectedSkill=false; render(); };
    if(selectedSource && matchMedia("(max-width:919px)").matches) {
      window.scrollTo(0,0);
      const hand = appEl.querySelector(".hand-scroll");
      const sel = hand.querySelector(".selected");
      if(sel) hand.scrollLeft=sel.parentElement.offsetLeft - hand.clientWidth/2;
    }
    appEl.querySelectorAll("[data-order]").forEach(btn=>btn.onclick=()=>{
      run.order = Number(btn.dataset.order);
      window.SFX.click();
      Game.saveRun(run);
      render();
    });
    document.getElementById("relic-list").onclick = () => {
      modalRoot.innerHTML=Parade.inventory(run);
      document.getElementById("close-relics").onclick=renderModals;
    };
    const copy=document.getElementById("use-copy");
    if (copy) copy.onclick=()=>{
      const res=Game.useCopy(run,meta,getSelectedObject());
      showToast(res.msg);
      if(res.ok) {selectedSource=null; window.SFX.stamp(); render();}
    };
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
        if (selectedSkill) {
          const result=Game.useCollectorPrepSkill(run,meta,{slot});
          if(result.ok) {selectedSkill=false; window.SFX.coin(); render();}
          showToast(result.msg);
          return;
        }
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
      if (selectedSkill) {
        prepSkillBtn.textContent="取消選包";
        appEl.querySelector(".pack-shelf-box").classList.add("select-pack");
      }
      prepSkillBtn.onclick = () => {
        if (["col_06","col_07"].includes(run.collectorId)) {
          selectedSource=null;
          appEl.classList.remove("lineup");
          selectedSkill=!selectedSkill;
          render();
          if (selectedSkill) showToast("請點選貨架上的怪物包，再按一次技能可取消");
          return;
        }
        const selObj = getSelectedObject();
        const res = window.Game.useCollectorPrepSkill(run, meta, { unit: selObj });
        if (!res.ok) { showToast(res.msg); return; }
        window.SFX.coin();
        showToast(res.msg);
        selectedSource=null;
        render();
      };
    }

    // START SHIFT!
    document.getElementById("btn-start-shift").onclick = () => {
      const flags=Parade.issues(run);
      if (flags.length && !confirm(flags.join("\n")+"\n仍要開店嗎？")) return;
      selectedSkill=false;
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
      run.board[targetZone][targetCol] = handU;
      if (destOccupant) run.hand[selectedSource.index] = destOccupant;
      else run.hand.splice(selectedSource.index, 1);
    }
    selectedSource = null;
    window.Game.saveRun(run);
    window.SFX.click();
    render();
  }

  // =========================================================
  // 4. STATE 2: AUTOMATED SHIFT EXECUTION
  // =========================================================
  function startShiftExecution() {
    const stg = window.Game.getStageConfig(run.stageIndex);
    const bosses = window.Game.getActiveBossBlindsForStage(run, stg);
    selectedSource = null;
    inspectedDuringShift = null;
    preShift = structuredClone(run);
    Game.saveRun(preShift);
    paused = false;
    noticeEnds = 0;
    run.phase = "shift";
    activeSession = new window.Engine.ShiftSession(run, stg, bosses);
    window.SFX.startShift(stg.ante, stg.hasBossBlind);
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
      { key: "showcase", cls: "zone-showcase", title: "櫥窗", stats: "冷卻", ring: "#facc15" },
      { key: "stage", cls: `zone-stage ${isReverseStage ? "reverse-order" : ""}`, title: "舞台", stats: "倍率", ring: "#ec4899" },
      { key: "backstage", cls: "zone-backstage", title: "後台", stats: "推進", ring: "#06b6d4" }
    ];

    const zonesHTML = zoneMeta.map(zm => {
      const slotsHTML = [0, 1, 2].map(col => {
        if (col >= (stg.slotsPerZone || 3)) {
          return `<div class="work-slot locked" aria-label="第 2 區開放">🔒</div>`;
        }
        return `<button type="button" class="work-slot" id="shift-slot-${zm.key}-${col}" data-shift-zone="${zm.key}" data-shift-col="${col}" style="--ring-color:${zm.ring};"></button>`;
      }).join("");
      return `
        <div class="zone-row ${zm.cls}">
          <span class="lane-name">${zm.title}</span>
          <div class="zone-slots">${slotsHTML}</div>
          <span class="lane-metric">${zm.stats}</span>
        </div>
      `;
    }).join("");

    appEl.innerHTML = `
      <div id="flame-board" class="flame-scoreboard">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#cbd5e1;margin-bottom:4px;">
          <div class="shift-title"><button id="shift-mute" type="button" aria-label="營業音效靜音"></button>
            <strong>${stg.stageId} · ${stg.name}</strong>
          </div>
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

      ${Parade.banner(run, activeSession, true)}
      <div class="live-goals" id="live-goals"></div>
      <div id="shift-inspector-slot"></div>

      <div class="arena">
        <div class="zones-board">${zonesHTML}</div>
      </div>

      <section class="encore-bar">
        <div class="encore-label"><strong id="encore-count"></strong><span>分數或時間達 15%、45%、75% 各充一次</span></div>
        <div class="encore-buttons">${["左","中","右"].slice(0,stg.slotsPerZone).map((label,i)=>`<button data-encore="${i}">${label}列安可 <small>連跳 ×2</small></button>`).join("")}</div>
      </section>
      <div class="shift-controls">
        <button class="nb-btn dark" id="pause-shift">暫停</button>
        <div class="speed-group">
          ${[1, 2, 4, 8].map(sp => `<button class="speed-pill ${shiftSpeed === sp ? "active" : ""}" data-speed="${sp}">${sp}x</button>`).join("")}
        </div>
        ${canEmergency ? `<button id="btn-emergency-skill" class="nb-btn pink" style="flex:1;min-height:44px;">⚡ ${colDef.abilityName.split("＆")[0]}（限1次）</button>` : `<div style="font-size:11.5px;color:#94a3b8;font-weight:800;">點頭像看能力</div>`}
      </div>
    `;

    const sound = document.getElementById("shift-mute");
    const syncSound = () => {
      sound.textContent = meta.muted ? "🔇" : "🔊";
      sound.setAttribute("aria-pressed", String(!!meta.muted));
      sound.title = meta.muted ? "開啟音效" : "關閉音效";
    };
    syncSound();
    sound.onclick = () => { toggleMute(); syncSound(); };
    document.getElementById("pause-shift").onclick=togglePause;
    appEl.querySelectorAll("[data-encore]").forEach(btn=>btn.onclick=()=>{
      if (paused || !activeSession) return;
      const lane=Number(btn.dataset.encore);
      if (!Tour.encore(activeSession,lane)) return;
      floor.encore(lane);
      updateShiftHUD();
    });
    // Populate initial unit DOM elements once so images never flicker!
    syncShiftUnitCardsDOM(true);
    updateShiftHUD();
    floor = ShiftFloor.create(appEl.querySelector(".arena"), activeSession, reducedFx());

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
        if (!paused && activeSession?.triggerEmergencyButton()) {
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
        const u = activeSession?.grid[z][c];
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
            slotEl.classList.remove("resting");
            slotEl.removeAttribute("aria-label");
            slotEl.innerHTML = `<span class="slot-hint">—</span>`;
          }
          continue;
        }
        if (forceRebuild || currentUid !== u.uid) {
          slotEl.dataset.renderedUid = u.uid;
          const def = window.DB.cardsMap[u.id];
          slotEl.setAttribute("aria-label", "查看"+def.name+"的能力");
          slotEl.innerHTML = `
            <span class="unit-card t${def.tier} ${u.isHolo ? "is-holo" : ""} ${u.glitchId ? "is-glitch" : ""}" id="scard-${u.uid}">
              <span class="cd-ring" id="sring-${u.uid}"></span>
              <span class="unit-inner">
                <img src="${assetUrl("art/" + def.id + ".webp")}" alt="${def.name}" decoding="sync" />
              </span>
              <span class="shift-stats">
                <span class="badge-power" id="spow-${u.uid}"></span>
                <span class="badge-role ${z === "stage" ? "role-stage" : (z === "backstage" ? "role-back" : "")}" id="srole-${u.uid}"></span>
              </span>
            </span>
          `;
        }

        // Fast attribute updates every animation frame
        const ringEl = document.getElementById(`sring-${u.uid}`);
        if (ringEl) ringEl.style.setProperty("--prog", `${Math.min(100, Math.round(u.prog * 100))}%`);

        const power = Math.round(activeSession.getEffectivePower(u));
        const left = power < 10000 ? String(power) : compactValue(power);
        const right = z === "showcase" ? activeSession.getEffectiveCooldown(u).toFixed(1)+"s"
          : z === "stage" ? "+" + compactValue(activeSession.getStageGain(u),2)
          : Math.round(activeSession.getBackstagePush(u)*100)+"%";
        const powEl = document.getElementById("spow-"+u.uid);
        const roleEl = document.getElementById("srole-"+u.uid);
        if (powEl && powEl.textContent !== left) powEl.textContent = left;
        if (roleEl && roleEl.textContent !== right) roleEl.textContent = right;
        slotEl.classList.toggle("resting", !!restStatus(u));
      }
    });
  }

  function compactValue(n, digits=0) {
    if (n < 10000) return n.toFixed(Math.max(0,Math.min(digits,3-Math.floor(Math.log10(Math.max(1,n))))));
    if (n >= 1e16) return n.toExponential(0);
    const [factor,unit] = n>=1e12 ? [1e12,"兆"] : n>=1e8 ? [1e8,"億"] : [1e4,"萬"];
    return +(n/factor).toFixed(n<factor*10?1:0) + unit;
  }

  function restStatus(u) {
    if (u.banishWaitSec > 0) return "蓄力 " + u.banishWaitSec.toFixed(1) + " 秒";
    if (u.burnoutWaitSec > 0) return "重塑 " + u.burnoutWaitSec.toFixed(1) + " 秒";
    if (u.overheatWaitSec > 0) return "散熱 " + u.overheatWaitSec.toFixed(1) + " 秒";
    return "";
  }

  function togglePause() {
    if (!activeSession || activeSession.finished) return;
    paused=!paused;
    window.SFX.pauseShift(paused);
    document.getElementById("pause-shift").textContent=paused?"繼續":"暫停";
    appEl.classList.toggle("paused",paused);
    lastFrameTime=performance.now();
    const button=document.getElementById("btn-emergency-skill");
    if(button) button.disabled=paused||activeSession.emergencyUsed;
    updateShiftHUD();
  }
  function updateShiftHUD() {
    if (!activeSession) return;
    const s = activeSession;
    const charges=Tour.charge(s);
    const name=document.getElementById("encore-count");
    name.textContent="安可 "+charges+" / 3";
    const goals=Tour.goals(s.stage,s);
    const sign=appEl.querySelector(".boss-ticket.now .boss-goal");
    const goalText=Parade.target(goals,true);
    if(sign && sign.innerHTML!==goalText) sign.innerHTML=goalText;
    const missing=goals.some(g=>g.value<g.max);
    const live=document.getElementById("live-goals");
    const pending=s.score>=s.targetScore && missing;
    live.classList.toggle("pending",pending);
    live.textContent=[pending?"分數達標，仍需完成任務":"",Tour.status(s),!sign ? goals.map(g=>g.name+" "+g.value+"/"+g.max).join(" · "):"",s.sealBossSec>0?"店規暫停 "+Math.ceil(s.sealBossSec)+"s":""].filter(Boolean).join("　");
    appEl.querySelectorAll("[data-encore]").forEach(btn=>{
      const col=Number(btn.dataset.encore);
      btn.disabled=paused||s.finished||charges<1||!Tour.performers(s,col).length;
      const lamp=s.route.light&&Tour.lit(s)===col;
      btn.classList.toggle("light",lamp);
      const slot=document.getElementById("shift-slot-showcase-"+col);
      slot.classList.toggle("spot",lamp);
      slot.classList.toggle("relayed",s.relayBits[col]===3);
      slot.classList.toggle("lit-before",s.litColumns.has(col));
    });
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
    const u = activeSession.allUnits.find(x => x.uid === inspectedDuringShift);
    if (!u) {
      delete box.dataset.uid;
      box.replaceChildren();
      return;
    }
    if (box.dataset.uid !== u.uid) {
      box.dataset.uid = u.uid;
      const def = window.DB.cardsMap[u.id];
      box.innerHTML = `
        <div class="top-inspector">
          <div class="insp-head">
            <strong style="color:#fde047;">${u.isHolo ? "✨" : ""}${def.name}（本場已跳動 <span></span> 次）</strong>
            <button aria-label="關閉卡片說明" class="nb-btn dark" style="padding:4px 10px;">✕</button>
          </div>
          <div class="inspect-rest" style="color:#ffbd9c"></div>
          <div style="color:#e2e8f0;">即時產能 <b></b> ｜ 實際冷卻 <b></b></div>
          <div style="color:#cbd5e1;font-size:12px;margin-top:3px;">${def.effect}</div>
          <div style="color:#ffdf83;margin-top:4px;">${"★".repeat(def.tier)}　${u.stickers.map(sid=>stickerEmoji(sid)+DB.stickersMap[sid].name).join("　")}</div>
          ${u.holoTraitId ? `<div style="color:#65f5d7;margin-top:3px">${DB.traitsMap[u.holoTraitId].name}　${DB.traitsMap[u.holoTraitId].effect}</div>` : ""}
        </div>`;
      box.querySelector("button").onclick = () => {
        inspectedDuringShift = null;
        updateShiftInspector();
      };
    }
    box.querySelector(".inspect-rest").textContent=restStatus(u);
    box.querySelector("strong span").textContent=u.ticks;
    const [power, cooldown] = box.querySelectorAll("b");
    power.textContent="⚡"+Math.round(activeSession.getEffectivePower(u));
    cooldown.textContent="⏱️"+activeSession.getEffectiveCooldown(u).toFixed(2)+"s";
  }

  function shiftNotice(text) {
    // Use the shop title temporarily. Notices must never hide the Boss rules.
    const title = appEl.querySelector(".shift-title strong");
    title.classList.add("shift-notice");
    title.textContent = text;
    toastEl.textContent = text;
    noticeEnds = performance.now() + 1450;
  }

  function flushShiftVisualEvents() {
    if (noticeEnds && performance.now() >= noticeEnds) {
      const title = appEl.querySelector(".shift-title strong");
      title.classList.remove("shift-notice");
      title.textContent = activeSession.stage.stageId + " · " + activeSession.stage.name;
      noticeEnds = 0;
    }
    if (!activeSession.events.length) return;
    const evs = activeSession.events.splice(0, activeSession.events.length);
    floor.react(evs);
    const pulsed = new Set();
    const now = performance.now();

    evs.forEach(ev => {
      if (ev.type === "milestone") {
        window.SFX.milestone();
        shiftNotice(ev.text);
        return;
      }
      if (!ev.uid) {
        if (ev.text) shiftNotice(ev.text);
        return;
      }

      if (ev.type === "score" || ev.type === "mult" || ev.type === "beam") {
        window.SFX.tick(ev.zone || "showcase", activeSession.comboCount);
      }

      const cardEl = document.getElementById(`scard-${ev.uid}`);
      if (cardEl && !floor.reduced && !pulsed.has(ev.uid) && now - (cardEl.lastPulse ?? -200) > 180) {
        cardEl.lastPulse = now;
        pulsed.add(ev.uid);
        cardEl.classList.remove("tick-pop");
        void cardEl.offsetWidth;
        cardEl.classList.add("tick-pop");
      }
    });
  }

  function shiftLoop(now) {
    if (!activeSession || !run || run.phase !== "shift") return;
    if (paused) {lastFrameTime=now; rafId=requestAnimationFrame(shiftLoop); return;}
    const realDt = Math.max(0,Math.min(0.12, (now - lastFrameTime) / 1000));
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
    floor.draw(realDt);

    if (activeSession.finished) {
      window.SFX.endShift();
      if (activeSession.won) window.SFX.clockOutWin();
      else window.SFX.fail();
      const finishedSession = activeSession;
      appEl.querySelectorAll("button").forEach(b=>b.disabled=true);
      activeSession = null;
      // Animate only the closing lights while the simulation is stopped.
      function curtain(t) {
        floor.draw(Math.min(.12, (t - lastFrameTime) / 1000));
        lastFrameTime = t;
        rafId = requestAnimationFrame(curtain);
      }
      rafId = requestAnimationFrame(curtain);
      setTimeout(() => {
        cancelAnimationFrame(rafId);
        floor.destroy();
        floor = null;
        if (!finishedSession.won && !preShift.retried && ["standard","sandbox"].includes(run.mode)) {
          const failed=finishedSession;
          run=preShift;
          run.phase="retry";
          run.lastResult={score:Math.floor(failed.score),target:failed.targetScore,goals:Tour.goals(failed.stage,failed),combo:failed.comboCount};
          Game.saveRun(run);
        } else {
          window.Game.settleShiftEnd(run,meta,finishedSession);
        }
        preShift=null;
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
    const retry=run.phase==="retry";
    const sum = isWin?run.lastWageSummary:null;
    const result=run.lastResult;
    const col = window.DB.collectorsMap[run.collectorId];
    const stg = window.Game.getStageConfig(run.stageIndex);

    appEl.innerHTML = `
      <div class="home-screen" style="justify-content:center;gap:12px;">
        <div style="text-align:center;">
          <div class="edition-pill">${run.mode==="sandbox"?"沙盒演練 · 不計戰績":isWin ? "🏆 18 關全數完成！" : "營業時間結束"}</div>
          <h2 style="font-size:32px;font-weight:950;color:${isWin ? "#fde047" : "#fda4af"};margin-top:4px;">
            ${isWin ? (run.mode==="sandbox"?"總決賽演練成功":"榮登午夜打工王！") : "本關挑戰失敗"}
          </h2>
          <p style="font-size:13px;color:#cbd5e1;margin-top:4px;">
            收藏師：<b>${col.name}（${col.title}）</b> ｜ 抵達關卡：<b>Stage ${stg.stageId}</b>
          </p>
        </div>

        <div class="wage-receipt">
          ${result?`<div class="receipt-line"><span>本店得分</span><b>${Parade.fmt(result.score)} / ${Parade.fmt(result.target)}</b></div>
            <div class="receipt-line"><span>連段 ${result.combo}</span><b>★ ${(run.stamps||[]).reduce((a,b)=>a+(b||0),0)} 顆</b></div>
            ${result.goals.map(g=>`<div class="receipt-line"><span>${g.name}</span><b>${g.value} / ${g.max} ${g.value<g.max?'未完成':'✓'}</b></div>`).join("")}`:''}
          <div class="receipt-line"><span>單店最高峰值分數</span><b>${window.Engine.formatShort(run.peakSingleShopScore || 0)}</b></div>
          <div class="receipt-line"><span>累計營業總耗時</span><b>${Math.round(run.totalElapsedShiftSec || 0)} 秒</b></div>
          <div class="receipt-line"><span>累計撕開鋁箔卡包</span><b>${run.packsRippedTotal || 0} 包</b></div>
          <div class="receipt-line"><span>本局隨機種子碼</span><b style="font-family:monospace;">${run.seedStr}</b></div>
          ${sum ? `<div class="receipt-total"><span>本關實領薪資</span><span>+${sum.totalEarned} 🪙</span></div>` : ""}
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${retry?`<p class="retry-note">整局限一次。回到開店前，可換陣或改委託。這次營業的強化不會帶回。</p><button class="nb-btn pink cta-big" id="retry-shop">再排一次 · 回到本關整備</button>`:""}
          ${isWin ? `<button id="btn-endless" class="nb-btn pink cta-big">🌙 進入無盡加班 · 第 7 區</button>` : ""}
          <button id="btn-download-poster" class="nb-btn cyan cta-big">📸 下載 9:16 午夜打工紀念海報 (PNG)</button>
          <button id="btn-back-home" class="nb-btn gold cta-big">🏠 返回奇蹟卡屋首頁</button>
        </div>
      </div>
    `;

    const retryBtn=document.getElementById("retry-shop");
    if(retryBtn)retryBtn.onclick=()=>{
      run.retried=true;
      run.phase="prep";
      Game.saveRun(run);
      render();
    };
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
      if (retry && run.mode !== "sandbox" && run.stageIndex < DB.stages.length) {
        meta.totalRuns++;
        Game.saveMeta(meta);
      }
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
    g.fillText(run.mode==="sandbox" ? "《卡包怪物》沙盒演練" : "《卡包怪物》午夜巡遊紀念單", 360, 108);

    const isWin = run.phase === "victory";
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
    g.fillText("Pack Monsters v5.2 · Wonder Pack Shop Incremental Roguelite", 360, 1226);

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
            ${Parade.banner(run, null, true)}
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
        if (this.classList.contains("swelling")) return;
        this.classList.add("swelling");
        window.SFX.foilSwell();
        setTimeout(() => {
          if(run?.activePackModal!==m || m.popped) return;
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
    const draft = draftResult(m,m.selectedIndices);
    const nextSelection = idx => [...m.selectedIndices, idx].slice(-m.pickCount);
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

      const def = window.DB.cardsMap[opt.id];
      const result = isPicked ? draft : draftResult(m,nextSelection(idx));
      const samePack = m.pickCount > 1 && m.options.some((other,i) =>
        i !== idx && other.id === opt.id && draftResult(m,[idx,i]).paired.size === 2);
      let topBadge = "";
      if (result.overflow.has(idx)) topBadge = `<span class="pick-badge-top">${isPicked?"✓ ":""}滿位換金</span>`;
      else if (result.paired.has(idx)) topBadge = `<span class="pick-badge-top pair">${isPicked?"✓ 二連閃卡":"✨ 選了進化"}</span>`;
      else if (isPicked) topBadge = `<span class="pick-badge-top">✓ 選 ${pickedIdx+1}</span>`;
      else if (samePack) topBadge = `<span class="pick-badge-top twins">同包可二連</span>`;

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
          ${Parade.banner(run, null, true)}
          ${m.packKind==="monster_pack" ? `<div class="pair-hint">${draft.overflow.size ?
            "空位不足，標示「滿位換金」的卡會自動售出" :
            "同名普通怪兩張就進化，場上和手牌都算"}</div>` : ""}
          <div class="pack-options-grid ${cols3 ? "cols-3" : ""}">${optionsHTML}</div>
          <button id="btn-confirm-picks" class="nb-btn gold cta-big" ${m.selectedIndices.length !== m.pickCount ? "disabled" : ""}>
            ${draft.count ? "✨ 進化 "+draft.count+" 張閃卡" : "✓ 確認收下"}（${m.selectedIndices.length}/${m.pickCount}）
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
        Game.saveRun(run);
        const scroll=modalRoot.querySelector(".modal-box").scrollTop;
        renderModals();
        modalRoot.querySelector(".modal-box").scrollTop=scroll;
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

  // Preview guaranteed matches in selection order. Random gifts resolve after confirmation.
  function draftResult(m, indices) {
    const singles = new Map();
    const paired = new Set(), overflow = new Set();
    const slots = Game.getStageConfig(run.stageIndex).totalBoardSlots;
    let space = slots - Object.values(run.board).flat().filter(Boolean).length + Game.getHandCap(run) - run.hand.length;
    let count = 0;
    for (const index of indices) {
      const item = m.options[index];
      if (item.kind !== "monster") continue;
      const id = item.id;
      if (!singles.has(id) && Game.countNonHoloCopies(run,id)) singles.set(id,-1);
      if (singles.has(id) && singles.get(id) !== null) {
        if (singles.get(id) !== -1) paired.add(singles.get(id));
        paired.add(index);
        singles.set(id,null);
        count++;
      } else if (space > 0) {
        singles.set(id,index);
        space--;
      } else overflow.add(index);
    }
    return {paired,overflow,count};
  }

  function renderHoloChoiceModal() {
    const cur = run.pendingHoloQueue[0];
    const def = window.DB.cardsMap[cur.cardId];
    const unit = ["showcase", "stage", "backstage"].flatMap(z => run.board[z]).concat(run.hand)
      .find(x => x && x.uid === cur.unitUid) || { id: cur.cardId, isHolo: true, stickers: [] };

    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-box" style="text-align:center;">
          ${Parade.banner(run, null, true)}
          <div class="edition-pill">✨ 跨族閃卡進化</div>
          <h3 style="font-size:22px;font-weight:950;color:#fde047;margin-bottom:4px;">${def.name}</h3>
          <p style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">產能 ${def.basePower} → ${def.holoBasePower}　舞台 +${def.stageMult} → +${def.holoStageMult}<br>冷卻 ${def.cooldownSec} → ${def.holoCooldownSec} 秒　後台 ${def.backstageHastePct}% → ${def.holoBackstageHastePct}%　多 1 格貼紙</p>

          <div style="width:128px;aspect-ratio:0.80;margin:0 auto 14px;">
            ${renderMonsterMiniCardHTML(unit, def.preferredZone, false, false)}
          </div>

          <div style="text-align:left;font-size:12.5px;font-weight:900;color:#f9a8d4;margin-bottom:8px;">
            選一種跨族特技${run.pendingHoloQueue.length > 1 ? "　剩 "+run.pendingHoloQueue.length+" 張待選":""}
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
    const choices=Souvenirs.offers(run);
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-box">
          <div style="text-align:center;">
            <div class="edition-pill">${"★".repeat(s.stars||1)}　${Tour.orders[run.order||0].name}委託達成</div>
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
            ${s.orderBonus?`<div class="receipt-line"><span>快閃加碼</span><b>+3 🪙</b></div>`:""}
            ${run.order===2?`<div class="receipt-line"><span>頭條加碼</span><b>複印券 ×1</b></div>`:""}
            <div class="receipt-total"><span>本關實領打工錢</span><span>+${s.totalEarned} 🪙</span></div>
          </div>

          ${s.logs && s.logs.length ? `
            <div style="background:rgba(9,13,26,0.75);border-radius:11px;padding:8px 10px;margin-bottom:10px;font-size:12px;color:#a5f3fc;line-height:1.45;">
              ${s.logs.map(l => `<div>• ${l}</div>`).join("")}
            </div>
          ` : ""}

          ${Parade.banner(run,null,true,run.stageIndex+1)}
          ${choices.length?`<div class="reward-title"><b>選一件紀念品</b><small>保留到本局結束</small></div>
            ${choices.map(item=>Parade.souvenir(item,true)).join('')}`:""}
          <button id="btn-next-stage" class="nb-btn gold cta-big" ${choices.length?"disabled":""}>${choices.length?"先選一件紀念品":"前往 "+Game.getStageConfig(run.stageIndex+1).stageId+" 整備"}</button>
        </div>
      </div>
    `;

    let chosen=null;
    const go=document.getElementById("btn-next-stage");
    modalRoot.querySelectorAll("[data-trinket]").forEach(btn=>btn.onclick=()=>{
      chosen=btn.dataset.trinket;
      modalRoot.querySelectorAll("[data-trinket]").forEach(other=>other.setAttribute("aria-pressed",String(other===btn)));
      go.disabled=false;
      go.textContent="收下"+choices.find(x=>x.id===chosen).name+" · 進入 "+Game.getStageConfig(run.stageIndex+1).stageId;
      window.SFX.click();
    });
    go.onclick = () => {
      if (choices.length && !Souvenirs.claim(run,chosen)) return;
      go.disabled=true;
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
            <h3 style="font-size:19px;font-weight:950;color:#fde047;">📖 30 秒看懂《午夜巡遊》</h3>
            <button id="btn-close-modal" class="nb-btn dark" style="padding:3px 9px;">✕</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:9px;font-size:13px;line-height:1.48;color:#e2e8f0;">
            <div class="rules-note"><b>先看 BOSS，再拆包</b>每區兩間普通店和一間 BOSS 店。點紅色預告看完整地圖。分數和店規任務都達標才過關。營業時限依店鋪和委託而定。</div>
            <div class="rules-note"><b>上排得分，中排疊倍率，下排幫忙加速</b>點一隻怪，再點目的地即可換位。營業時左下是產能，右下依序是冷卻、倍率、推進。點頭像可看能力。上排每次得分為產能 × 全局倍率。中排累積加法倍率，再套用獨立乘數。下排推進同列上方兩隻怪的冷卻。</div>
            <div class="rules-note"><b>選擇委託</b>一般最寬鬆。快閃限時縮到 45%，多領 3 金。頭條只給 60% 時間，目標 ×3，贏得一張複印券。用券可讓 1～4 星普通怪立即進化。</div>
            <div class="rules-note"><b>用安可救場</b>時間或分數進度到達 15%、45%、75% 各得一次。點任一直列安可，該列能行動的怪從後台到櫥窗額外跳兩輪。可留到追光或列車進站時用。凍錶總量上限為時限的 30%，最多 45 秒。</div>
            <div class="rules-note"><b>把強化帶到下一店</b>兩張同名普通怪自動二連進化，基礎產能和舞台倍率翻倍，冷卻縮短 10%。閃卡不再合成。每次進化從三種跨族特技中選一種。存款每 10 金生 1 金利息。過關後可收集 8 件紀念品。</div>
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
                印章：${inspectedRec.normal ? "✓普通 " : ""}${inspectedRec.variant ? "🏷️改裝 " : ""}${inspectedRec.holo ? "✨閃卡 " : ""}${inspectedRec.champ ? "🏆總決賽金章" : ""}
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

  function toggleMute() {
    meta.muted = !meta.muted;
    window.SFX.setMuted(meta.muted);
    window.Game.saveMeta(meta);
    if (!meta.muted) window.SFX.coin();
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
              <span>🔊 撕包與營業音效</span>
              <b>${meta.muted ? "已靜音" : "開啟中"}</b>
            </button>
            <button id="btn-tog-fx" class="nb-btn ${reducedFx() ? "dark" : "cyan"}" style="justify-content:space-between;padding:11px 14px;">
              <span>✨ 營業背景特效</span>
              <b>${reducedFx() ? "減少動態" : "完整動態"}</b>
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
      toggleMute();
      renderModals();
    };
    document.getElementById("btn-tog-fx").onclick = () => {
      meta.reducedFx = !reducedFx();
      window.Game.saveMeta(meta);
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
        selectedSource = null; selectedSkill = false;
        run = null;
        render();
      };
    }
  }

  init();
})();
