// Pack Monsters v5.1 — Deterministic 50ms 3x3 Three-Zone Automated Incremental Engine
(function () {
  const ZONES = ["showcase", "stage", "backstage"];

  function cardDef(id) {
    return window.DB.cardsMap[id];
  }
  function stickerDef(id) {
    return window.DB.stickersMap[id];
  }
  function traitDef(id) {
    return window.DB.traitsMap[id];
  }

  function hasSticker(u, code) {
    return u.stickers && u.stickers.some(sid => {
      if (u._disableFirstSticker && u.stickers[0] === sid) return false;
      const s = stickerDef(sid);
      return s && s.exclusiveAbility === code;
    });
  }

  function countSticker(u, code) {
    if (!u.stickers) return 0;
    let n = 0;
    u.stickers.forEach((sid, idx) => {
      if (u._disableFirstSticker && idx === 0) return;
      const s = stickerDef(sid);
      if (s && s.exclusiveAbility === code) n++;
    });
    return n;
  }

  function hasKeyword(u, kw) {
    if (hasSticker(u, "SILENCE")) return false;
    const def = cardDef(u.id);
    if (def.keywords && def.keywords.includes(kw)) return true;
    if (u.extraKeywords && u.extraKeywords.includes(kw)) return true;
    if (u.tempKeywords && u.tempKeywords.includes(kw)) return true;
    if (u.isHolo && u.holoTraitId) {
      const tr = traitDef(u.holoTraitId);
      if (tr && tr.keywords && tr.keywords.includes(kw)) return true;
    }
    return false;
  }

  function isFaction(u, fac, allFactionMode) {
    if (allFactionMode) return true;
    const def = cardDef(u.id);
    if (def.faction === fac) return true;
    if (u.id === "neu_07" || u.id === "neu_26") return true;
    return false;
  }

  function getUnitFactions(u, allFactionMode) {
    const all8 = ["goo", "clockwork", "dicefolk", "spirit", "dragon", "sweet", "dino", "arcade"];
    if (allFactionMode || u.id === "neu_07" || u.id === "neu_26") return all8;
    const def = cardDef(u.id);
    return def.faction === "neutral" ? ["neutral"] : [def.faction];
  }

  // Compute display/preview stats in Prep Mode
  function previewUnitStats(inst, run) {
    const def = cardDef(inst.id);
    let baseP = (inst.isHolo ? def.holoBasePower : def.basePower) + (inst.permBonusP || 0);
    let baseM = (inst.isHolo ? def.holoStageMult : def.stageMult) + (inst.permBonusM || 0);
    let cd = (inst.isHolo ? def.holoCooldownSec : def.cooldownSec) * (inst.permCdMult || 1);
    let haste = inst.isHolo ? def.holoBackstageHastePct : def.backstageHastePct;

    const stCount = (inst.stickers || []).length;
    if (run && run.collectorId === "col_05" && stCount > 0) {
      baseP *= (1 + 0.20 * stCount);
      cd *= Math.pow(0.95, stCount);
    }
    if (inst.id === "clk_10" && stCount > 0) baseP *= (1 + 0.30 * stCount);
    if (inst.id === "clk_12" && stCount > 0) haste += 12 * stCount;
    if (inst.id === "clk_02") haste += 8;
    if (inst.id === "neu_11") haste = Math.max(haste, 42);
    if (inst.id === "drg_03" && (inst.isHolo || stCount > 0)) baseP *= 1.5;
    if (inst.id === "swt_17" && (inst.snacksEaten || 0) > 0) baseP *= (1 + 0.18 * inst.snacksEaten);

    if (inst.glitchId === "G1") baseP *= 2.2;
    if (inst.glitchId === "G2") cd /= 1.5;
    if (inst.glitchId === "G6") {
      const mult = Math.max(0.4, 3.0 - 0.3 * (inst.stagesAged || 0));
      baseP *= mult;
      baseM *= mult;
    }

    if (inst.stickers) {
      inst.stickers.forEach(sid => {
        const s = stickerDef(sid);
        if (!s) return;
        if (s.exclusiveAbility === "ARMOR") baseP += 12;
        if (s.exclusiveAbility === "FREEZE") cd *= 0.75;
        if (s.exclusiveAbility === "SHRINK") { baseP *= 0.70; cd /= 1.60; }
        if (s.exclusiveAbility === "SILENCE") baseP *= 2.5;
        if (s.exclusiveAbility === "GRAVITY") cd *= 1.20;
      });
    }

    return {
      power: Math.max(1, Math.round(baseP)),
      stageMult: Math.round(baseM * 100) / 100,
      cd: Math.max(0.35, Math.round(cd * 100) / 100),
      haste: Math.min(85, Math.round(haste))
    };
  }

  // Deterministic RNG (Mulberry32)
  function makeRng(seedInt) {
    let a = seedInt >>> 0;
    return function () {
      let t = (a += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class ShiftSession {
    constructor(run, stageInfo, bossBlindsActive) {
      this.run = run;
      this.stage = stageInfo;
      this.bosses = bossBlindsActive || [];
      this.rng = makeRng((run.seedInt || 12345) + run.stageIndex * 7919);

      const fastMod = (run.modifiers || []).includes("mod_10");
      this.allFactionMode = (run.modifiers || []).includes("mod_09");
      this.doubleEchoMod = (run.modifiers || []).includes("mod_04");
      this.fastMod = fastMod;

      const terms = window.Tour.plan(run, stageInfo, this.bosses);
      this.durationLimit = terms.time;
      this.timeRemaining = this.durationLimit;
      this.elapsed = 0;

      this.score = 0;
      this.multPool = 0;
      this.globalDynamicXMult = 1.0;
      if (this.hasBoss("boss_09")) this.globalDynamicXMult *= 1.25;

      this.comboCount = 0;
      this.echoTriggerCount = 0;
      this.milestonesHit = [false, false, false, false, false]; // 20, 40, 60, 80, 100%
      this.milestoneCount = 0;
      this.sideHustleGold = 0;
      this.freezeTimerSec = 0;
      this.overtimeUsed = false;
      this.halfRewindTriggered = false;
      this.emergencyBuffSec = 0;
      this.emergencyUsed = false;
      this.oneUpTriggered = false;
      this.sealBossSec = 0;
      this.bossWeakenMult = 1.0; // neu_08 reduces boss penalty by 50%
      this.catalyticVenomStacks = 0;

      this.finished = false;
      this.won = false;
      this.events = []; // visual feedback events consumed by UI
      this.permChanges = []; // log of permanent upgrades earned during shift

      // Build 3x3 active unit grid
      this.grid = { showcase: [null, null, null], stage: [null, null, null], backstage: [null, null, null] };
      this.allUnits = [];
      const slots = stageInfo.slotsPerZone || 3;

      ZONES.forEach(z => {
        for (let col = 0; col < slots; col++) {
          const src = run.board[z][col];
          if (!src) continue;
          const def = cardDef(src.id);
          const u = {
            uid: src.uid,
            sourceRef: src,
            id: src.id,
            name: def.name,
            tier: def.tier,
            faction: def.faction,
            zone: z,
            col: col,
            isHolo: !!src.isHolo,
            holoTraitId: src.holoTraitId || null,
            glitchId: src.glitchId || null,
            stickers: [...(src.stickers || [])],
            extraKeywords: [...(src.extraKeywords || [])],
            tempKeywords: [],
            baseP: (src.isHolo ? def.holoBasePower : def.basePower) + (src.permBonusP || 0),
            tempP: 0,
            tempPMult: 1.0,
            baseM: (src.isHolo ? def.holoStageMult : def.stageMult) + (src.permBonusM || 0),
            tempM: 0,
            unitXMult: 1.0,
            baseCd: (src.isHolo ? def.holoCooldownSec : def.cooldownSec) * (src.permCdMult || 1),
            cdMult: 1.0,
            hastePct: src.isHolo ? def.holoBackstageHastePct : def.backstageHastePct,
            prog: 0,
            ticks: 0,
            charge: 0,
            burnoutWaitSec: 0,
            banishWaitSec: 0,
            overheatWaitSec: 0,
            snacksEatenTotal: src.snacksEaten || 0,
            permWinsThisShop: 0,
            goldEarnedThisShop: 0,
            nextMarkBoost: 1.0,
            lastGainValue: 0,
            _disableFirstSticker: this.hasBoss("boss_10")
          };
          this.grid[z][col] = u;
          this.allUnits.push(u);
        }
      });

      this.targetScore = terms.target;
      window.Tour.init(this);
      window.Souvenirs.apply(this);
      this.initStartOfShift();
    }

    hasBoss(id) {
      if (this.sealBossSec > 0) return false;
      return this.bosses.some(b => b.id === id);
    }

    bossFactor(fullPenaltyFactor) {
      // If neu_08 weakened boss by 50%, blend toward 1.0
      return 1.0 - (1.0 - fullPenaltyFactor) * this.bossWeakenMult;
    }

    isBossImmune(u) {
      if (hasKeyword(u, "SHIELD")) return true;
      if (hasSticker(u, "ARMOR") || hasSticker(u, "PIERCE") || hasSticker(u, "TITAN_ARMOR")) return true;
      const sameColUnits = ZONES.map(z => this.grid[z][u.col]).filter(Boolean);
      if (sameColUnits.some(cu => cu.id === "neu_19")) return true;
      return false;
    }

    getTotalLucky() {
      let L = 0;
      if (this.run.collectorId === "col_02") L += 1;
      if ((this.run.modifiers || []).includes("mod_03")) L += 2;
      this.allUnits.forEach(u => {
        if (hasSticker(u, "SILENCE")) return;
        if (u.id === "dic_01" || u.id === "dic_11" || u.id === "neu_03") L += 1;
        if (u.id === "dic_06" || u.id === "dic_17" || u.id === "dic_18") L += 2;
        if (u.isHolo && u.holoTraitId === "ht_dic_1") L += 2;
      });
      return L;
    }

    rollProb(baseP) {
      const L = this.getTotalLucky();
      const p = Math.min(0.95, baseP + 0.10 * L);
      const hit = this.rng() < p;
      this.onRandomTriggered();
      return hit;
    }

    rollDie(sides) {
      const L = this.getTotalLucky();
      const extra = Math.min(3, Math.floor(L * 0.5 + (this.rng() < (L * 0.5) % 1 ? 1 : 0)));
      let best = 1 + Math.floor(this.rng() * sides);
      for (let i = 0; i < extra; i++) {
        const r = 1 + Math.floor(this.rng() * sides);
        if (r > best) best = r;
      }
      this.onRandomTriggered();
      if (best === sides) {
        // dic_11 max roll synergy
        this.allUnits.forEach(u => {
          if (u.id === "dic_11" && !hasSticker(u, "SILENCE")) {
            this.multPool += 2.0;
            this.allUnits.forEach(du => {
              if (isFaction(du, "dicefolk", this.allFactionMode)) du.tempPMult *= 1.20;
            });
          }
        });
      }
      return best;
    }

    onRandomTriggered() {
      this.allUnits.forEach(u => {
        if (hasSticker(u, "SILENCE")) return;
        if (u.id === "dic_16") {
          u.charge++;
          if (u.charge >= 4) {
            u.charge = 0;
            this.globalDynamicXMult *= 1.15;
            this.pushEvent("jackpot", u, "🎰 拉霸大獎 ×1.15!");
          }
        }
        if (u.isHolo && u.holoTraitId === "ht_dic_2") {
          u.charge++;
          if (u.charge >= 4) {
            u.charge = 0;
            this.globalDynamicXMult *= 1.15;
            this.pushEvent("jackpot", u, "🎰 全息大獎 ×1.15!");
          }
        }
      });
    }

    pushEvent(type, u, text, extra) {
      if (this.events.length < 48) {
        this.events.push({
          type,
          zone: u ? u.zone : null,
          col: u ? u.col : null,
          uid: u ? u.uid : null,
          text: text || "",
          extra: extra || null
        });
      }
    }

    addSideGold(u, amt, capPerShop = 3) {
      if ((u.goldEarnedThisShop || 0) >= capPerShop) return;
      const give = Math.min(amt, capPerShop - (u.goldEarnedThisShop || 0));
      if (give <= 0) return;
      u.goldEarnedThisShop = (u.goldEarnedThisShop || 0) + give;
      this.sideHustleGold += give;
      this.pushEvent("coin", u, `+${give} 🪙`);
    }

    initStartOfShift() {
      // Check neu_15 seal boss first & neu_08 weaken boss
      this.allUnits.forEach(u => {
        if (hasSticker(u, "SILENCE")) return;
        if (u.id === "neu_15" && this.bosses.length > 0) {
          this.sealBossSec = 90;
          this.pushEvent("buff", u, "🔕 封印店規 90s!");
        }
        if (u.id === "neu_08") {
          if (this.bosses.length > 0) {
            this.bossWeakenMult = 0.5;
            this.pushEvent("buff", u, "🎯 削弱店規 50%!");
          } else {
            this.multPool += 4;
          }
        }
      });

      // Sticker stk_22 Banish (first 25% -> x4)
      this.allUnits.forEach(u => {
        if (hasSticker(u, "BANISH")) {
          u.banishWaitSec = this.durationLimit * 0.25;
        }
      });

      // Ordered SHIFT_START: backstage -> stage -> showcase, left -> right
      const ordered = [];
      ["backstage", "stage", "showcase"].forEach(z => {
        for (let c = 0; c < 3; c++) if (this.grid[z][c]) ordered.push(this.grid[z][c]);
      });

      // Sticker copying first (clk_13, ht_clk_2, spi_17, ht_spi_2)
      ordered.forEach(u => {
        if (!hasSticker(u, "SILENCE")) {
          if (u.id === "clk_13" && u.col > 0) {
            const left = this.grid[u.zone][u.col - 1];
            if (left) u.stickers.forEach(s => { if (!left.stickers.includes(s)) left.stickers.push(s); });
          }
          if (u.isHolo && u.holoTraitId === "ht_clk_2") {
            [-1, 1].forEach(dc => {
              const nb = this.grid[u.zone][u.col + dc];
              if (nb) u.stickers.forEach(s => { if (!nb.stickers.includes(s)) nb.stickers.push(s); });
            });
          }
        }
      });

      ordered.forEach(u => {
        if (hasSticker(u, "SILENCE")) return;
        const packsRipped = this.run.packsRippedTotal || 0;
        const unopenedPacks = (this.run.hand || []).filter(h => h && h.kind === "pack").length;

        switch (u.id) {
          case "goo_12": {
            let gooSum = 0;
            this.allUnits.forEach(x => { if (isFaction(x, "goo", this.allFactionMode)) gooSum += x.baseP; });
            this.multPool += Math.floor(gooSum / 30) * 2.5;
            break;
          }
          case "goo_16": {
            const cnt = this.allUnits.filter(x => isFaction(x, "goo", this.allFactionMode) || hasKeyword(x, "SPLIT")).length;
            u.tempPMult *= (1 + 0.35 * cnt);
            break;
          }
          case "clk_04": {
            this.forEachAbove(u, ab => { ab.prog += 0.80; ab.tempP += 6; });
            break;
          }
          case "clk_11": {
            const cnt = this.allUnits.filter(x => hasKeyword(x, "SHIELD") || x.stickers.length > 0).length;
            this.multPool += cnt * 3.5;
            break;
          }
          case "dic_03": {
            if (this.rollProb(0.5)) this.multPool += 4;
            else u.tempPMult *= 1.8;
            break;
          }
          case "dic_12": {
            const r = Math.floor(this.rng() * 3);
            if (r === 0) u.tempKeywords.push("SWIFT");
            else if (r === 1) u.cdMult *= 0.70;
            else u.tempPMult *= 1.60;
            break;
          }
          case "dic_13": {
            const pool = window.DB.stickers.filter(s => s.tier >= 2 && s.tier <= 3);
            const cands = this.allUnits.filter(x => x.stickers.length < (x.isHolo ? 3 : 2));
            for (let i = 0; i < 2 && cands.length > 0; i++) {
              const pickU = cands[Math.floor(this.rng() * cands.length)];
              const pickS = pool[Math.floor(this.rng() * pool.length)];
              if (pickS && !pickU.stickers.includes(pickS.id)) pickU.stickers.push(pickS.id);
            }
            break;
          }
          case "dic_17": {
            const L = this.getTotalLucky();
            this.globalDynamicXMult *= (1 + 0.12 * L);
            break;
          }
          case "spi_05": {
            const colMax = Math.max(...ZONES.map(z => this.grid[z][u.col] ? this.grid[z][u.col].baseP : 0));
            if (colMax > u.baseP) u.baseP = colMax;
            break;
          }
          case "spi_15": {
            const left = this.grid[u.zone][0];
            if (left && left !== u && hasKeyword(left, "DEATHRATTLE")) this.triggerBurnout(left, false);
            break;
          }
          case "spi_17": {
            const others = this.allUnits.filter(x => x !== u).sort((a, b) => b.tier - a.tier || b.baseP - a.baseP);
            if (others[0]) {
              cardDef(others[0].id).keywords.forEach(k => { if (!u.tempKeywords.includes(k)) u.tempKeywords.push(k); });
              others[0].stickers.forEach(s => { if (!u.stickers.includes(s)) u.stickers.push(s); });
              u.tempPMult *= 1.4;
            }
            break;
          }
          case "drg_02": {
            this.score += 25 * this.computeGlobalMult();
            for (let c = 0; c < 3; c++) {
              const nb = this.grid[u.zone][c];
              if (nb) nb.prog += 0.25;
            }
            break;
          }
          case "drg_09": {
            this.multPool += packsRipped * 3.5;
            break;
          }
          case "drg_12": {
            if (unopenedPacks > 0) u.unitXMult *= Math.pow(1.18, unopenedPacks);
            break;
          }
          case "drg_14": {
            const stacks = Math.min(8, Math.floor((this.run.gold || 0) / 5));
            if (stacks > 0) u.unitXMult *= Math.pow(1.08, stacks);
            break;
          }
          case "drg_17": {
            const specialCnt = this.allUnits.filter(x => x.isHolo || x.glitchId || x.stickers.length > 0).length;
            if (specialCnt > 0) u.unitXMult *= Math.pow(1.20, specialCnt);
            break;
          }
          case "drg_18": {
            if (packsRipped >= 12) {
              this.allUnits.forEach(x => { if (isFaction(x, "dragon", this.allFactionMode)) x.cdMult *= 0.70; });
              this.globalDynamicXMult *= 2.20;
            }
            break;
          }
          case "din_03": {
            this.joltUnit(u);
            const right = this.grid[u.zone][u.col + 1];
            if (right) { this.joltUnit(right); right.tempP += 8; }
            u.tempP += 8;
            break;
          }
          case "din_08": {
            ZONES.forEach(z => {
              const cu = this.grid[z][u.col];
              if (cu) {
                this.joltUnit(cu);
                if (isFaction(cu, "dino", this.allFactionMode)) cu.tempPMult *= 1.15;
              }
            });
            break;
          }
          case "din_18": {
            this.allUnits.forEach(x => { if (!x.tempKeywords.includes("OVERKILL")) x.tempKeywords.push("OVERKILL"); });
            break;
          }
          case "arc_11": {
            let bothSwift = 0;
            [-1, 1].forEach(dc => {
              const nb = this.grid[u.zone][u.col + dc];
              if (nb) {
                nb.tempPMult *= 1.30;
                if (hasKeyword(nb, "SWIFT")) bothSwift++;
              }
            });
            if (bothSwift >= 2) this.globalDynamicXMult *= 1.25;
            break;
          }
          case "arc_17": {
            this.forEachAbove(u, ab => { if (!ab.tempKeywords.includes("SWIFT")) ab.tempKeywords.push("SWIFT"); });
            break;
          }
          case "neu_04": {
            this.forEachAbove(u, ab => { if (!ab.tempKeywords.includes("SHIELD")) ab.tempKeywords.push("SHIELD"); });
            break;
          }
          case "neu_06": {
            [-1, 1].forEach(dc => {
              const nb = this.grid[u.zone][u.col + dc];
              if (nb) { this.joltUnit(nb); nb.prog += 0.35; }
            });
            this.forEachAbove(u, ab => { this.joltUnit(ab); ab.prog += 0.35; });
            break;
          }
          case "neu_12": {
            const r = Math.floor(this.rng() * 3);
            if (r === 0) u.tempPMult *= 1.40;
            else if (r === 1) u.cdMult *= 0.80;
            else this.multPool += 3;
            break;
          }
          case "neu_13": {
            const top = this.grid.showcase[u.col];
            if (top) top._megaphoneSec = 30;
            break;
          }
          case "neu_18": {
            const ok3 = ZONES.every(z => this.grid[z].filter(Boolean).length >= 2);
            if (ok3) this.globalDynamicXMult *= 1.30;
            break;
          }
          case "neu_22": {
            this.allUnits.forEach(x => { if (hasKeyword(x, "CHARGE")) x.charge += 2; });
            break;
          }
          case "neu_25": {
            const cleared = this.run.stageIndex || 0;
            if (cleared > 0) u.unitXMult *= Math.pow(1.12, cleared);
            break;
          }
        }

        // Holo Traits SHIFT_START
        if (u.isHolo && u.holoTraitId) {
          if (u.holoTraitId === "ht_spi_2") {
            const others = this.allUnits.filter(x => x !== u).sort((a, b) => b.tier - a.tier || b.baseP - a.baseP);
            if (others[0]) {
              u.tempP += others[0].baseP;
              if (others[0].stickers[0] && !u.stickers.includes(others[0].stickers[0])) u.stickers.push(others[0].stickers[0]);
            }
          }
          if (u.holoTraitId === "ht_drg_1") {
            this.multPool += (this.run.packsRippedTotal || 0) * 4;
          }
          if (u.holoTraitId === "ht_din_2") {
            this.allUnits.forEach(x => {
              if (!x.tempKeywords.includes("OVERKILL")) x.tempKeywords.push("OVERKILL");
              this.joltUnit(x);
            });
            this.globalDynamicXMult *= 1.20;
          }
        }
      });

      // Sticker stk_21 STAT_SWAP
      this.allUnits.forEach(u => {
        if (hasSticker(u, "STAT_SWAP")) {
          const maxColP = Math.max(...ZONES.map(z => this.grid[z][u.col] ? this.getEffectivePower(this.grid[z][u.col]) : 0));
          const stacks = Math.min(6, Math.floor(maxColP / 40));
          if (stacks > 0) u.unitXMult *= Math.pow(1.25, stacks);
        }
      });
    }

    forEachAbove(u, fn) {
      if (u.zone === "backstage") {
        if (this.grid.stage[u.col]) fn(this.grid.stage[u.col]);
        if (this.grid.showcase[u.col]) fn(this.grid.showcase[u.col]);
      } else if (u.zone === "stage") {
        if (this.grid.showcase[u.col]) fn(this.grid.showcase[u.col]);
      }
    }

    pickAnchorOrRandom(filterFn) {
      const cands = this.allUnits.filter(u => u.banishWaitSec <= 0 && (!filterFn || filterFn(u)));
      if (!cands.length) return null;
      const anchors = cands.filter(u => hasKeyword(u, "ANCHOR"));
      const pool = anchors.length ? anchors : cands;
      return pool[Math.floor(this.rng() * pool.length)];
    }

    getEffectivePower(u) {
      let p = (u.baseP + u.tempP) * u.tempPMult;
      const stCount = u.stickers.length;
      if (this.run.collectorId === "col_05" && stCount > 0) p *= (1 + 0.20 * stCount);
      if (!hasSticker(u, "SILENCE")) {
        if (u.id === "clk_10" && stCount > 0) p *= (1 + 0.30 * stCount);
        if (u.id === "drg_03" && (u.isHolo || stCount > 0)) p *= 1.5;
        if (u.id === "drg_07" && (this.run.packsRippedThisPrep || 0) >= 2) p *= 1.6;
        if (u.id === "swt_17" && u.snacksEatenTotal > 0) p *= (1 + 0.18 * u.snacksEatenTotal);
      }
      if (u.glitchId === "G1") p *= 2.2;
      if (u.glitchId === "G6") p *= Math.max(0.4, 3.0 - 0.3 * (u.sourceRef.stagesAged || 0));

      const armorCnt = countSticker(u, "ARMOR");
      if (armorCnt > 0) p += 12 * armorCnt;
      if (hasSticker(u, "SHRINK")) p *= 0.70;
      if (hasSticker(u, "SILENCE")) p *= 2.50;
      if (hasSticker(u, "EXECUTE") && this.score >= this.targetScore * 0.60) p *= 2.50;

      if (this.hasBoss("boss_02") && u.tier === 1 && !u.isHolo && !this.isBossImmune(u)) {
        p *= this.bossFactor(0.5);
      }
      return Math.max(1, p);
    }

    getEffectiveCooldown(u) {
      let cd = u.baseCd * u.cdMult;
      const stCount = u.stickers.length;
      if (this.run.collectorId === "col_05" && stCount > 0) cd *= Math.pow(0.95, stCount);
      if (this.fastMod) cd /= 1.40;
      if (u.glitchId === "G2") cd /= 1.50;
      if (hasSticker(u, "FREEZE")) cd *= 0.75;
      if (hasSticker(u, "SHRINK")) cd /= 1.60;
      if (hasSticker(u, "GRAVITY")) cd *= Math.pow(1.20, countSticker(u, "GRAVITY"));
      if (hasSticker(u, "EXECUTE") && this.score >= this.targetScore * 0.60) cd *= 0.50;

      if (this.emergencyBuffSec > 0) cd /= 2.5;
      if (this.oneUpTriggered) cd /= 2.0;
      if (this.hasBoss("boss_12") && this.elapsed >= this.durationLimit * 2 / 3) cd /= 1.25;

      // Boss penalties
      if (!this.isBossImmune(u)) {
        if (this.hasBoss("boss_03") && u.zone === "showcase" && u.col === (this.stage.slotsPerZone - 1)) {
          cd *= (1 + 0.50 * this.bossWeakenMult);
        }
        if (this.hasBoss("boss_08")) {
          const factions = this.grid[u.zone].filter(Boolean)
            .flatMap(member => getUnitFactions(member, this.allFactionMode))
            .filter(f => f !== "neutral");
          const sameFac = new Set(factions).size < factions.length;
          if (sameFac) cd *= (1 + 0.35 * this.bossWeakenMult);
        }
      }
      if (this.hasBoss("boss_05") && u.zone === "showcase" && u.col === 0) {
        cd *= 0.70;
      }

      const minFloor = (this.hasBoss("boss_07") && !this.isBossImmune(u)) ? 1.20 : 0.25;
      return Math.max(minFloor, cd);
    }

    // Share ordinary activation values with the two live card badges.
    getStageGain(u, effScale = 1, tickCrit = 1) {
      let mGain = (u.baseM + u.tempM) * effScale * tickCrit;
      if (!hasSticker(u, "SILENCE") && u.id === "swt_08" && (u.sourceRef.snacksEaten || 0) >= 2) {
        mGain += 1.8;
      }
      if (hasSticker(u, "REFLECT")) {
        const below = this.grid.backstage[u.col];
        if (below && below.lastGainValue > 0) mGain += below.lastGainValue * 0.05;
      }
      if (this.hasBoss("boss_11") && u.col === 0 && !this.isBossImmune(u)) mGain *= this.bossFactor(.5);
      return mGain;
    }

    getBackstagePush(u, effScale = 1, tickCrit = 1) {
      let h = (u.hastePct / 100) * effScale * tickCrit;
      const stCount = u.stickers.length;
      if (!hasSticker(u, "SILENCE")) {
        if (u.id === "clk_02") h += 0.08;
        if (u.id === "clk_12") h += 0.12 * stCount;
        if (u.id === "neu_11") h = Math.max(h, 0.42);
      }
      if (this.hasBoss("boss_01") && !this.isBossImmune(u)) {
        h *= this.bossFactor(0.5);
      }
      return h;
    }

    computeGlobalMult(ignoreBossCaps = false) {
      const unopenedPacks = (this.run.hand || []).filter(h => h && h.kind === "pack").length;
      let addPool = this.multPool;

      // Passive flat +Mult auras
      const distinctFactions = new Set();
      this.allUnits.forEach(u => {
        getUnitFactions(u, this.allFactionMode).forEach(f => { if (f !== "neutral") distinctFactions.add(f); });
      });

      this.allUnits.forEach(u => {
        if (hasSticker(u, "SILENCE")) return;
        if (u.id === "drg_04") addPool += unopenedPacks * 3.0;
        if (u.id === "dic_15") addPool += Math.floor((this.run.packsAndRefreshesTotal || 0) / 3) * 4.0;
        if (u.id === "neu_09") addPool += 3.0;
        if (u.id === "neu_17") addPool += distinctFactions.size * 2.5;
      });

      if (this.hasBoss("boss_06") && !ignoreBossCaps) {
        addPool *= this.bossFactor(0.5);
      }

      let m = 1.0 + Math.max(0, addPool);

      // Stage left-to-right (or right-to-left under boss_11) evaluation
      const cols = this.hasBoss("boss_11") ? [2, 1, 0] : [0, 1, 2];
      cols.forEach(c => {
        const u = this.grid.stage[c];
        if (!u || u.banishWaitSec > 0) return;
        m *= this.getUnitXMult(u, distinctFactions.size, unopenedPacks);
      });

      // Showcase & Backstage global xMult contributors
      ["showcase", "backstage"].forEach(z => {
        for (let c = 0; c < 3; c++) {
          const u = this.grid[z][c];
          if (!u || u.banishWaitSec > 0) continue;
          m *= this.getUnitXMult(u, distinctFactions.size, unopenedPacks);
        }
      });

      m *= this.globalDynamicXMult;
      if (this.oneUpTriggered) m *= 1.8;
      if (this.catalyticVenomStacks > 0) m *= (1 + 0.02 * this.catalyticVenomStacks);

      if (this.hasBoss("boss_12") && this.elapsed < this.durationLimit * 2 / 3 && !ignoreBossCaps) {
        m = Math.min(30, m);
      }
      return Math.max(1.0, m);
    }

    getUnitXMult(u, distinctFactionCount, unopenedPacks) {
      let x = u.unitXMult || 1.0;
      const totalStickersOnBoard = this.allUnits.reduce((s, a) => s + a.stickers.length, 0);

      if (!hasSticker(u, "SILENCE")) {
        if (u.id === "clk_18" && u.stickers.length > 0) x *= Math.pow(1.25, u.stickers.length);
        if (u.id === "neu_23" && distinctFactionCount > 0) x *= Math.pow(1.08, distinctFactionCount);
        if (u.id === "drg_16" && (u.sourceRef.permXMultBonus || 0) > 0) x *= (1 + u.sourceRef.permXMultBonus);
      }
      if (u.isHolo && u.holoTraitId === "ht_drg_2" && unopenedPacks > 0) {
        x *= Math.pow(1.25, unopenedPacks);
      }
      if (u.glitchId === "G5") x *= 1.50;

      const grav = countSticker(u, "GRAVITY");
      if (grav > 0) x *= Math.pow(1.35, grav);
      if (hasSticker(u, "SILENCE")) x *= 1.30;
      if (hasSticker(u, "TITAN_ARMOR") && totalStickersOnBoard > 0) {
        x *= Math.pow(1.12, Math.min(15, totalStickersOnBoard));
      }
      return x;
    }

    // Step simulation by dt seconds (0.05s fixed step)
    step(dt = 0.05) {
      if (this.finished) return;

      this.elapsed += dt;
      if (this.sealBossSec > 0) this.sealBossSec = Math.max(0, this.sealBossSec - dt);
      if (this.emergencyBuffSec > 0) this.emergencyBuffSec = Math.max(0, this.emergencyBuffSec - dt);

      if (this.freezeTimerSec > 0 && this.freezeBudget > 0) {
        this.freezeBudget = Math.max(0, this.freezeBudget - dt);
        this.freezeTimerSec = Math.max(0, this.freezeTimerSec - dt);
      } else {
        this.timeRemaining = this.timeRemaining <= dt + 1e-8 ? 0 : this.timeRemaining - dt;
      }

      // Half-time Sticker stk_20 TIME_REWIND
      if (!this.halfRewindTriggered && this.elapsed >= this.durationLimit * 0.5) {
        this.halfRewindTriggered = true;
        this.allUnits.forEach(u => {
          if (hasSticker(u, "TIME_REWIND")) {
            u.tempP *= 2;
            u.tempPMult = 1 + (u.tempPMult - 1) * 2;
            this.multPool *= 1.35;
            this.timeRemaining += 10;
            this.pushEvent("jackpot", u, "⏳ 時光回溯! 成長×2 +10s");
          }
        });
      }

      // Every 15s checks: stk_11 REGEN, ht_din_2 shockwave, stk_06 30s swap
      const prev15 = Math.floor((this.elapsed - dt) / 15);
      const curr15 = Math.floor(this.elapsed / 15);
      if (curr15 > prev15 && curr15 > 0) {
        this.allUnits.forEach(u => {
          const regCnt = countSticker(u, "REGEN");
          if (regCnt > 0) {
            u.tempPMult *= Math.pow(1.10, regCnt);
            u.tempM += u.baseM * 0.10 * regCnt;
          }
          if (u.isHolo && u.holoTraitId === "ht_din_2") {
            this.allUnits.forEach(x => this.joltUnit(x));
          }
        });
      }

      const prev30 = Math.floor((this.elapsed - dt) / 30);
      const curr30 = Math.floor(this.elapsed / 30);
      if (curr30 > prev30 && curr30 > 0) {
        this.allUnits.forEach(u => {
          if (hasSticker(u, "POSITION_SWAP")) {
            const rightIdx = (this.stage.slotsPerZone || 3) - 1;
            const other = this.grid[u.zone][rightIdx];
            if (other && other !== u) {
              this.grid[u.zone][u.col] = other;
              this.grid[u.zone][rightIdx] = u;
              other.col = u.col;
              u.col = rightIdx;
              this.executeUnitTick(u, 1.0, true);
              this.executeUnitTick(other, 1.0, true);
              this.pushEvent("swap", u, "🔄 輪班換位連跳!");
            }
          }
        });
      }

      // 1-UP late shift fever (arc_15 at 15s, ht_arc_2 at 30s)
      if (!this.oneUpTriggered && this.score < this.targetScore) {
        const has30 = this.allUnits.some(u => u.isHolo && u.holoTraitId === "ht_arc_2");
        const has15 = this.allUnits.some(u => !hasSticker(u, "SILENCE") && u.id === "arc_15");
        if ((has30 && this.timeRemaining <= 30) || (has15 && this.timeRemaining <= 15)) {
          this.oneUpTriggered = true;
          this.pushEvent("jackpot", this.allUnits[0], "🍄 1-UP 續關狂熱 ×2 加速!");
        }
      }

      // Advance unit timers & cooldowns
      const readyQueue = [];
      const reverse = this.hasBoss("boss_11");
      ["backstage", "stage", "showcase"].forEach(z => {
        for (let i = 0; i < 3; i++) {
          const c = reverse && z === "stage" ? 2 - i : i;
          const u = this.grid[z][c];
          if (!u) continue;
          if (u._megaphoneSec > 0) u._megaphoneSec = Math.max(0, u._megaphoneSec - dt);
          if (u.banishWaitSec > 0) {
            u.banishWaitSec -= dt;
            if (u.banishWaitSec <= 0) {
              u.banishWaitSec = 0;
              u.tempPMult *= 4.0;
              u.unitXMult *= 1.5;
              this.pushEvent("jackpot", u, "🌌 破關而出 ×4.0!");
            }
            continue;
          }
          if (u.burnoutWaitSec > 0) {
            u.burnoutWaitSec = Math.max(0, u.burnoutWaitSec - dt);
            continue;
          }
          if (u.overheatWaitSec > 0) {
            u.overheatWaitSec = Math.max(0, u.overheatWaitSec - dt);
            continue;
          }
          const cd = this.getEffectiveCooldown(u);
          u.prog += dt / cd;
          if (u.prog >= 1.0) readyQueue.push(u);
        }
      });

      // Execute ready queue with carryover & per-frame safety cap
      readyQueue.forEach(u => {
        let safety = 0;
        while (u.prog >= 1.0 && safety < 4 && !this.finished) {
          u.prog -= 1.0;
          safety++;
          if (hasSticker(u, "DODGE") && this.rollProb(0.25)) {
            u.prog += 0.60;
          }
          this.runFullActivation(u);
        }
      });

      this.checkMilestonesAndWin();

      if (!this.finished && this.timeRemaining <= 0) {
        // Check stk_16 UNDYING overtime (+12s if >= 75%)
        const undyingCarrier = this.allUnits.find(u => hasSticker(u, "UNDYING"));
        if (!this.overtimeUsed && undyingCarrier && this.score >= this.targetScore * 0.75) {
          this.overtimeUsed = true;
          this.timeRemaining = 12.0;
          this.pushEvent("jackpot", undyingCarrier, "🛡️ 不死壓哨延長 +12s!");
        } else {
          this.finished = true;
          this.won = false;
        }
      }
    }

    runFullActivation(u) {
      const isSwift = hasKeyword(u, "SWIFT") || (u._megaphoneSec && u._megaphoneSec > 0);
      const reps = isSwift ? 2 : 1;
      for (let r = 0; r < reps; r++) {
        if (this.finished) break;
        this.executeUnitTick(u, 1.0, false);
      }

      // Glitch G3 random swap
      if (u.glitchId === "G3" && this.allUnits.length > 1) {
        const others = this.allUnits.filter(x => x !== u);
        const pick = others[Math.floor(this.rng() * others.length)];
        if (pick) {
          const z1 = u.zone, c1 = u.col, z2 = pick.zone, c2 = pick.col;
          this.grid[z1][c1] = pick; this.grid[z2][c2] = u;
          u.zone = z2; u.col = c2; pick.zone = z1; pick.col = c1;
          u.tempPMult *= 1.15; pick.tempPMult *= 1.15;
        }
      }
    }

    executeUnitTick(u, effScale = 1.0, isBonusTick = false) {
      if (!u || this.finished) return;
      u.ticks++;
      this.comboCount++;

      // Glitch G2 overheat every 10 ticks
      if (u.glitchId === "G2" && u.ticks % 10 === 0) {
        u.overheatWaitSec = 3.0;
      }

      // Global combo listeners (arc_06, arc_10, arc_18)
      this.allUnits.forEach(au => {
        if (hasSticker(au, "SILENCE")) return;
        if (au.id === "arc_06") {
          au.charge++;
          if (au.charge >= 6) { au.charge = 0; this.multPool += 2.2; }
        }
        if (au.id === "arc_10" && this.comboCount % 40 === 0) {
          this.addSideGold(au, 1, 3);
        }
        if (au.id === "arc_18") {
          au.charge++;
          if (au.charge >= 8) { au.charge = 0; this.globalDynamicXMult *= 1.08; }
        }
      });

      const pierce = hasSticker(u, "PIERCE");
      const sniper = hasSticker(u, "SNIPER");

      // Sticker stk_19 VENOM
      if (hasSticker(u, "VENOM")) {
        this.catalyticVenomStacks++;
      }

      // Sticker stk_17 STUN (freeze timer 1.5s every 3 ticks)
      if (hasSticker(u, "STUN") && this.freezeBudget > this.freezeTimerSec && u.ticks % 3 === 0) {
        this.freezeTimerSec = Math.min(this.freezeBudget,this.freezeTimerSec + 1.5);
        this.pushEvent("freeze", u, "⚡ 凍錶 1.5s!");
      }

      // Holo ht_dic_1 d6 x2.5
      let tickCrit = 1.0;
      if (u.isHolo && u.holoTraitId === "ht_dic_1") {
        if (this.rollDie(6) >= 5) tickCrit *= 2.5;
      }

      // 1. ZONE BASE ACTION
      if (u.zone === "showcase") {
        const blockedBySpotlight = this.hasBoss("boss_05") && u.col !== 0 && !pierce && !this.isBossImmune(u);
        if (!blockedBySpotlight) {
          let p = this.getEffectivePower(u) * effScale * tickCrit * (u.nextMarkBoost || 1.0);
          u.nextMarkBoost = 1.0;

          // Card ON_TICK Showcase modifiers
          if (!hasSticker(u, "SILENCE")) {
            if (u.id === "dic_05") {
              const d = this.rollDie(6);
              p += d * 8;
              if (d === 6) p *= 1.5;
            }
            if (u.id === "dic_14" && this.rollDie(20) >= 15) {
              p *= 3.0;
              this.pushEvent("crit", u, "🎲 D20 爆擊 ×3!");
            }
            if (u.id === "dic_18") {
              const d1 = this.rollDie(6), d2 = this.rollDie(6), d3 = this.rollDie(6);
              if (d1 + d2 + d3 >= 13) p *= 2.5;
              if (d1 === d2 && d2 === d3) {
                this.globalDynamicXMult *= 1.25;
                this.pushEvent("jackpot", u, "🎰 777 豹子 ×1.25!");
              }
            }
            if (u.id === "swt_11") {
              const boost = Math.min(3.0, (this.totalSnacksFedInShift || 0) * 0.15);
              p *= (1 + boost);
            }
            if (u.id === "arc_07") {
              const pct = (this.score / this.targetScore) * 100;
              const nextM = Math.ceil((pct + 0.01) / 20) * 20;
              if (nextM - pct <= 8) p *= 2.0;
            }
            if (u.id === "arc_12") {
              p += Math.floor(this.comboCount / 10) * 8;
            }
            if (u.id === "arc_14") {
              u.charge++;
              if (u.charge >= 4) { u.charge = 0; p *= 3.5; this.pushEvent("crit", u, "🕹️ 昇龍爆分拳!"); }
            }
            if (u.id === "clk_08" && hasKeyword(u, "SHIELD")) {
              p *= 1.5;
            }
          }

          const gMult = this.computeGlobalMult(pierce);
          const gained = p * gMult * window.Tour.showcase(this, u, pierce);
          this.score += gained;
          u.lastGainValue = p;
          this.pushEvent("score", u, `+${ formatShort(gained) }`);

          // OVERKILL splash
          if (hasKeyword(u, "OVERKILL") && p >= u.baseP * 2.4) {
            [-1, 1].forEach(dc => {
              const nb = this.grid.showcase[u.col + dc];
              if (nb) {
                this.score += gained * 0.35;
                this.pushEvent("splash", nb, `💥 溢能 +${formatShort(gained * 0.35)}`);
              }
            });
            if (!hasSticker(u, "SILENCE") && u.id === "drg_11") {
              [-1, 1].forEach(dc => {
                const nb = this.grid[u.zone][u.col + dc];
                if (nb && isFaction(nb, "dragon", this.allFactionMode)) nb.tempPMult *= 1.25;
              });
            }
            if (!hasSticker(u, "SILENCE") && u.id === "din_06") u.tempPMult *= 1.15;
            this.allUnits.forEach(du => {
              if (!hasSticker(du, "SILENCE") && du.id === "din_14") {
                this.globalDynamicXMult *= 1.04;
                if (du.permWinsThisShop < 3) {
                  du.permWinsThisShop++;
                  u.sourceRef.permBonusP = (u.sourceRef.permBonusP || 0) + 8;
                }
              }
            });
          }
        }
      } else if (u.zone === "stage") {
        const mGain = this.getStageGain(u,effScale,tickCrit);
        if (this.route.relay) this.relayBits[u.col] |= 1;
        this.multPool += mGain;
        u.lastGainValue = mGain;
        this.pushEvent("mult", u, `+${mGain.toFixed(2)} Mult`);
      } else if (u.zone === "backstage") {
        if (this.route.relay) this.relayBits[u.col] |= 2;
        const h = this.getBackstagePush(u,effScale,tickCrit);

        if (sniper) {
          const topCarry = [...this.allUnits].sort((a, b) => this.getEffectivePower(b) - this.getEffectivePower(a))[0];
          if (topCarry && topCarry !== u) {
            this.pushCooldownTo(topCarry, h * 1.2, u);
          }
        } else {
          this.forEachAbove(u, ab => this.pushCooldownTo(ab, h, u));
        }
        u.lastGainValue = h * 100;
        this.pushEvent("beam", u, `⚡ 推進 ${Math.round(h * 100)}%`);
      }

      // Sticker stk_03 LIFESTEAL (+6 P per stack each tick)
      const ls = countSticker(u, "LIFESTEAL");
      if (ls > 0) u.tempP += 6 * ls;

      // Sticker stk_05 MARK (+25% next showcase score in same col)
      const mk = countSticker(u, "MARK");
      if (mk > 0 && this.grid.showcase[u.col]) {
        this.grid.showcase[u.col].nextMarkBoost = (this.grid.showcase[u.col].nextMarkBoost || 1.0) + 0.25 * mk;
      }

      // Sticker stk_13 CLEAVE (50% splash tick to left/right neighbors, non-recursive)
      if (!isBonusTick && hasSticker(u, "CLEAVE")) {
        [-1, 1].forEach(dc => {
          const nb = this.grid[u.zone][u.col + dc];
          if (nb && nb.banishWaitSec <= 0 && nb.burnoutWaitSec <= 0) {
            this.executeUnitTick(nb, 0.50, true);
          }
        });
      }

      // Card-specific ON_TICK & periodic effects
      if (!hasSticker(u, "SILENCE")) {
        this.runCardOnTickAbilities(u, isBonusTick);
      }

      // Holo traits periodic effects
      if (u.isHolo && u.holoTraitId) {
        if (u.holoTraitId === "ht_goo_1" && !isBonusTick && u.ticks % 4 === 0) {
          this.triggerSplit(u, 2, 0.50);
        }
        if (u.holoTraitId === "ht_clk_1" && u.ticks % 5 === 0) {
          ZONES.forEach(z => {
            const cu = this.grid[z][u.col];
            if (cu && cu !== u) this.pushCooldownTo(cu, 1.0, u);
          });
          this.pushEvent("beam", u, "⚙️ 永動滿充能!");
        }
        if (u.holoTraitId === "ht_spi_1" && u.ticks % 5 === 0) {
          this.triggerBurnout(u, true, 2.0, 15.0);
        }
      }

      // Clockwork global charge listener (clk_14, clk_16)
      if (isFaction(u, "clockwork", this.allFactionMode)) {
        this.allUnits.forEach(cu => {
          if (hasSticker(cu, "SILENCE")) return;
          if (cu.id === "clk_16") {
            cu.charge++;
            if (cu.charge >= 4) {
              cu.charge = 0;
              cu.tempPMult *= 1.25;
              if (!isBonusTick) this.executeUnitTick(cu, 1.0, true);
            }
          }
        });
      }
      this.allUnits.forEach(cu => {
        if (!hasSticker(cu, "SILENCE") && cu.id === "clk_14" && cu.col === u.col && cu !== u) {
          cu.charge++;
          if (cu.charge >= 6) {
            cu.charge = 0;
            for (let c = 0; c < 3; c++) {
              const rowU = this.grid[cu.zone][c];
              if (rowU) this.pushCooldownTo(rowU, 0.45, cu);
            }
          }
        }
      });

      // Native SPLIT (every 4 ticks, 3 for goo_14/16)
      if (!isBonusTick && hasKeyword(u, "SPLIT")) {
        const period = (u.id === "goo_14" || u.id === "goo_16") ? 3 : 4;
        if (u.ticks % period === 0) {
          const waves = (u.id === "goo_07" || u.id === "goo_14" || u.id === "goo_16") ? 2 : 1;
          this.triggerSplit(u, waves, 0.55);
        }
      }

      // Native DEATHRATTLE Burnout Loop (every 4 ticks, 3 for spi_01, 5 for spi_12)
      if (!isBonusTick && hasKeyword(u, "DEATHRATTLE")) {
        const period = u.id === "spi_01" ? 3 : (u.id === "spi_12" ? 5 : 4);
        if (u.ticks % period === 0) {
          this.triggerBurnout(u, true, 2.6, 0);
        }
      }
    }

    pushCooldownTo(target, amount, source) {
      if (!target || target.banishWaitSec > 0) return;
      target.prog += amount;
      if (source && source.id === "neu_19") target.tempP += 15;
      if (!hasSticker(target, "SILENCE") && target.id === "clk_05") this.multPool += 0.8;
      const th = countSticker(target, "THORNS");
      if (th > 0) this.multPool += 2.0 * th;

      // Soul link shares 50% push to right neighbor
      if (hasSticker(target, "SOUL_LINK")) {
        const right = this.grid[target.zone][target.col + 1];
        if (right) right.prog += amount * 0.5;
      }
    }

    feedTempSnack(target, amountP, source) {
      if (!target) return;
      let val = amountP;
      if (this.allUnits.some(x => !hasSticker(x, "SILENCE") && x.id === "swt_15")) val *= 2.0;
      if (this.hasBoss("boss_04") && !this.isBossImmune(target)) val *= this.bossFactor(0.5);
      if (!hasSticker(target, "SILENCE") && target.id === "swt_02") val *= 1.5;
      if (target.isHolo && target.holoTraitId === "ht_swt_1") val *= 2.0;

      target.tempP += val;
      target.snacksEatenTotal++;
      this.totalSnacksFedInShift = (this.totalSnacksFedInShift || 0) + 1;
      this.pushEvent("snack", target, `🍬 +${Math.round(val)} 產能`, { fromCol: source ? source.col : target.col });

      if (!hasSticker(target, "SILENCE") && target.id === "swt_07" && target.col > 0) {
        const left = this.grid[target.zone][target.col - 1];
        if (left) left.tempP += val * 0.5;
      }
      if (hasSticker(target, "SOUL_LINK")) {
        const right = this.grid[target.zone][target.col + 1];
        if (right) right.tempP += val * 0.5;
      }

      // Global snack listeners (swt_10, swt_14, swt_18, ht_swt_2)
      this.allUnits.forEach(su => {
        if (hasSticker(su, "SILENCE")) return;
        if (su.id === "swt_10") {
          this.multPool += 1.5;
          this.allUnits.forEach(x => { if (isFaction(x, "sweet", this.allFactionMode)) x.tempP += 10; });
        }
        if (su.id === "swt_14" && !isFaction(target, "sweet", this.allFactionMode)) {
          su.tempP += val;
          this.globalDynamicXMult *= 1.03;
        }
        if (su.id === "swt_18") {
          su.charge++;
          if (su.charge >= 3) {
            su.charge = 0;
            this.globalDynamicXMult *= 1.14;
          }
        }
        if (su.isHolo && su.holoTraitId === "ht_swt_2") {
          this.allUnits.forEach(x => { x.tempPMult *= 1.05; });
        }
      });
    }

    joltUnit(target) {
      if (!target || target.banishWaitSec > 0) return;
      this.pushEvent("jolt", target, "⚡震盪!");

      // Global jolt charge listener (din_11)
      this.allUnits.forEach(du => {
        if (!hasSticker(du, "SILENCE") && du.id === "din_11") {
          du.charge++;
          if (du.charge >= 3) {
            du.charge = 0;
            const dinos = this.allUnits.filter(x => isFaction(x, "dino", this.allFactionMode));
            const pick = dinos[Math.floor(this.rng() * dinos.length)] || du;
            if (du.permWinsThisShop < 3) {
              du.permWinsThisShop++;
              pick.sourceRef.permBonusP = (pick.sourceRef.permBonusP || 0) + 8;
              pick.baseP += 8;
            } else {
              pick.tempP += 25;
            }
          }
        }
      });

      if (target.isHolo && target.holoTraitId === "ht_din_1") {
        target.tempPMult *= 1.20;
        target.tempM += target.baseM * 0.20;
        this.executeUnitTick(target, 1.0, true);
      }

      if (hasSticker(target, "SILENCE")) return;

      switch (target.id) {
        case "goo_04":
          if (!target._lastBubbleAt || this.elapsed - target._lastBubbleAt >= 5.0) {
            target._lastBubbleAt = this.elapsed;
            this.triggerSplit(target, 1, 0.50);
          }
          break;
        case "goo_11": {
          const goos = this.allUnits.filter(x => isFaction(x, "goo", this.allFactionMode));
          const pick = goos[Math.floor(this.rng() * goos.length)];
          if (pick) { pick.tempPMult *= 1.25; pick.prog += 0.30; }
          break;
        }
        case "dic_04": {
          const d = this.rollDie(6);
          this.score += d * 15 * this.computeGlobalMult();
          break;
        }
        case "swt_12": {
          for (let i = 0; i < 2; i++) {
            const c = this.pickAnchorOrRandom(x => x.zone === "showcase") || target;
            this.feedTempSnack(c, 15, target);
          }
          break;
        }
        case "din_01":
          target.tempP += 10;
          break;
        case "din_02":
          this.multPool += 1.5;
          break;
        case "din_05":
          this.score += this.getEffectivePower(target) * 0.80 * this.computeGlobalMult();
          break;
        case "din_09":
          this.allUnits.forEach(x => { if (isFaction(x, "dino", this.allFactionMode)) x.tempP += 12; });
          this.multPool += 2.5;
          break;
        case "din_13":
          target.tempP += 25;
          this.executeUnitTick(target, 1.0, true);
          break;
        case "din_15":
          target.charge++;
          if (target.charge >= 2) {
            target.charge = 0;
            this.multPool += 6.0;
            this.forEachAbove(target, ab => { ab.prog += 0.40; });
          }
          break;
        case "din_16":
          if (!target._enragedOnce) { target._enragedOnce = true; target.tempPMult *= 2.0; }
          else target.tempPMult *= 1.15;
          break;
        case "din_17":
          this.multPool += 10.0;
          target.charge++;
          if (target.charge >= 5) { target.charge = 0; this.globalDynamicXMult *= 1.18; }
          break;
      }
    }

    runCardOnTickAbilities(u, isBonusTick) {
      switch (u.id) {
        case "goo_03": {
          const right = this.grid[u.zone][u.col + 1];
          if (right && isFaction(right, "goo", this.allFactionMode)) {
            right.tempP += 4;
            if (u.zone === "stage") this.multPool += 0.4;
          }
          break;
        }
        case "goo_10": {
          this.forEachAbove(u, ab => {
            ab.tempP += 10;
            if (isFaction(ab, "goo", this.allFactionMode) && u.permWinsThisShop < 3) {
              u.permWinsThisShop++;
              ab.sourceRef.permBonusP = (ab.sourceRef.permBonusP || 0) + 4;
            }
          });
          break;
        }
        case "dic_01": {
          if (u.ticks <= 5 && this.rollProb(0.25)) this.addSideGold(u, 1, 1);
          break;
        }
        case "spi_13": {
          if (this.bosses.length > 0) this.multPool += 4.5;
          break;
        }
        case "spi_15": {
          if (!isBonusTick && u.ticks % 3 === 0) {
            const left = this.grid[u.zone][0];
            if (left && left !== u && hasKeyword(left, "DEATHRATTLE")) this.triggerBurnout(left, false);
          }
          break;
        }
        case "swt_06": {
          if (u.ticks % 2 === 0) {
            const top = this.grid.showcase[u.col] || this.pickAnchorOrRandom(x => x.zone === "showcase");
            if (top) this.feedTempSnack(top, 8, u);
          }
          break;
        }
        case "swt_09": {
          if (u.ticks % 3 === 0) {
            const pick = this.pickAnchorOrRandom();
            if (pick) this.feedTempSnack(pick, 12, u);
          }
          break;
        }
        case "swt_16": {
          if (u.ticks % 3 === 0) {
            this.grid.showcase.filter(Boolean).forEach(sc => this.feedTempSnack(sc, 25, u));
          }
          break;
        }
        case "din_03": {
          if (!isBonusTick && u.ticks % 2 === 0) {
            this.joltUnit(u);
            const right = this.grid[u.zone][u.col + 1];
            if (right) { this.joltUnit(right); right.tempP += 8; }
          }
          break;
        }
        case "din_08": {
          if (!isBonusTick && u.ticks % 3 === 0) {
            ZONES.forEach(z => {
              const cu = this.grid[z][u.col];
              if (cu) {
                this.joltUnit(cu);
                if (isFaction(cu, "dino", this.allFactionMode)) cu.tempPMult *= 1.15;
              }
            });
          }
          break;
        }
        case "din_12": {
          if (!isBonusTick) this.allUnits.forEach(x => this.joltUnit(x));
          break;
        }
        case "din_18": {
          if (!isBonusTick && u.ticks % 2 === 0) {
            this.allUnits.forEach(x => { this.joltUnit(x); x.prog += 0.20; });
          }
          break;
        }
        case "neu_22": {
          if (u.ticks % 3 === 0) {
            this.allUnits.forEach(x => { if (hasKeyword(x, "CHARGE")) x.charge += 1; });
          }
          break;
        }
      }
    }

    getEchoRepeatCount(sourceUnit) {
      let times = 1;
      if (this.doubleEchoMod) times++;
      if (this.allUnits.some(x => !hasSticker(x, "SILENCE") && x.id === "spi_09")) times++;
      if (this.allUnits.some(x => x !== sourceUnit && x.isHolo && x.holoTraitId === "ht_spi_1")) times++;
      this.echoTriggerCount++;
      if (this.run.collectorId === "col_03" && (this.echoTriggerCount === 1 || this.echoTriggerCount % 4 === 0)) {
        times++;
        this.multPool += 3.0;
      }
      return times;
    }

    triggerSplit(u, baseWaves, scale) {
      const extraFromTwin = this.allUnits.some(x => !hasSticker(x, "SILENCE") && x.id === "goo_13") ? 1 : 0;
      const hasMother = this.allUnits.some(x => !hasSticker(x, "SILENCE") && x.id === "goo_09");
      const eff = scale * (hasMother ? 1.40 : 1.0);
      const repeats = this.getEchoRepeatCount(u);
      const totalWaves = (baseWaves + extraFromTwin) * repeats;

      this.pushEvent("split", u, `🟢 分身連跳 ×${totalWaves}!`);
      for (let i = 0; i < totalWaves; i++) {
        this.executeUnitTick(u, eff, true);
        if (hasMother) this.multPool += 1.2;
        this.allUnits.forEach(gu => {
          if (hasSticker(gu, "SILENCE")) return;
          if (gu.id === "goo_15") {
            gu.charge++;
            if (gu.charge >= 3) { gu.charge = 0; this.globalDynamicXMult *= 1.08; }
          }
          if (gu.id === "goo_18") this.globalDynamicXMult *= 1.04;
        });
      }
    }

    triggerBurnout(u, applyReformWait = true, waitSec = 2.6, bonusTraitMult = 0) {
      const repeats = this.getEchoRepeatCount(u);
      if (applyReformWait) u.burnoutWaitSec = waitSec;
      this.run.burnoutsThisShop = (this.run.burnoutsThisShop || 0) + 1;
      this.pushEvent("burnout", u, "👻 燃盡謝幕!");

      for (let r = 0; r < repeats; r++) {
        if (bonusTraitMult > 0) this.multPool += bonusTraitMult;
        if (!hasSticker(u, "SILENCE")) {
          switch (u.id) {
            case "goo_06":
              [-1, 1].forEach(dc => { const nb = this.grid[u.zone][u.col + dc]; if (nb) nb.tempP += 12; });
              this.multPool += 1.5;
              break;
            case "clk_03": {
              const right = this.grid[u.zone][u.col + 1];
              if (right && isFaction(right, "clockwork", this.allFactionMode)) {
                right.prog += 0.50; right.tempP += 8;
              }
              break;
            }
            case "dic_02":
              this.multPool += this.rollDie(6) * 0.6;
              break;
            case "dic_09": {
              const roll = this.rng();
              if (roll < 0.50) this.multPool += 5.0;
              else if (roll < 0.80) this.allUnits.forEach(x => { x.prog += 0.35; });
              else this.globalDynamicXMult *= 1.12;
              break;
            }
            case "spi_01":
              this.score += this.getEffectivePower(u) * 2.5 * this.computeGlobalMult();
              break;
            case "spi_02": {
              const rightmost = [...this.grid[u.zone]].reverse().find(Boolean);
              if (rightmost) rightmost.tempPMult *= 1.25;
              this.multPool += 1.2;
              break;
            }
            case "spi_03":
              this.executeUnitTick(u, 0.75, true);
              this.executeUnitTick(u, 0.75, true);
              break;
            case "spi_04":
              this.forEachAbove(u, ab => { ab.cdMult = Math.max(0.64, ab.cdMult * 0.94); });
              break;
            case "spi_10": {
              const benchMonsters = (this.run.hand || []).filter(h => h && h.kind === "monster");
              if (benchMonsters.length) {
                const pick = benchMonsters[Math.floor(this.rng() * benchMonsters.length)];
                const st = previewUnitStats(pick, this.run);
                this.score += st.power * this.computeGlobalMult();
              }
              break;
            }
            case "spi_11": {
              const carry = [...this.grid.showcase].filter(Boolean).sort((a, b) => this.getEffectivePower(b) - this.getEffectivePower(a))[0];
              if (carry) {
                if (!carry.tempKeywords.includes("SHIELD")) carry.tempKeywords.push("SHIELD");
                carry.prog += 0.60;
              }
              break;
            }
            case "spi_12": {
              if (u.stickers.length > 0) {
                const stPick = u.stickers[Math.floor(this.rng() * u.stickers.length)];
                this.forEachAbove(u, ab => { if (!ab.stickers.includes(stPick)) ab.stickers.push(stPick); });
              }
              break;
            }
            case "spi_14":
              this.globalDynamicXMult *= 1.10;
              break;
            case "spi_16":
              this.allUnits.forEach(x => {
                if (isFaction(x, "spirit", this.allFactionMode)) {
                  x.burnoutWaitSec = 0;
                  x.tempPMult *= 1.30;
                }
              });
              break;
            case "swt_03":
              this.forEachAbove(u, ab => { ab.tempP += 10; ab.prog += 0.35; });
              break;
            case "arc_04": {
              const arc = this.grid[u.zone].find(x => x && isFaction(x, "arcade", this.allFactionMode));
              if (arc) { arc.prog += 0.60; arc.tempP += 10; }
              break;
            }
          }
        }

        // Global burnout listeners (goo_17, spi_06, spi_18)
        this.allUnits.forEach(lu => {
          if (hasSticker(lu, "SILENCE")) return;
          if (lu.id === "goo_17") {
            lu.tempPMult *= 1.15;
            if (lu.permWinsThisShop < 3) {
              lu.permWinsThisShop++;
              lu.sourceRef.permBonusP = (lu.sourceRef.permBonusP || 0) + 8;
            }
          }
          if (lu.id === "spi_06" && lu !== u) this.multPool += 1.8;
          if (lu.id === "spi_18") {
            lu.charge++;
            if (lu.charge >= 2) {
              lu.charge = 0;
              this.multPool += 12.0;
              this.globalDynamicXMult *= 1.06;
            }
          }
        });
      }
    }

    checkMilestonesAndWin() {
      const thresholds = [0.20, 0.40, 0.60, 0.80, 1.00];
      thresholds.forEach((th, idx) => {
        if (!this.milestonesHit[idx] && this.score >= this.targetScore * th) {
          this.milestonesHit[idx] = true;
          this.onMilestoneBreak(idx + 1);
        }
      });

      if (this.score >= this.targetScore && !this.finished && window.Tour.goals(this.stage, this).every(g => g.value >= g.max)) {
        this.finished = true;
        this.won = true;
      }
    }

    onMilestoneBreak(milestoneIndex) {
      const doubleSlay = this.allUnits.some(x => !hasSticker(x, "SILENCE") && x.id === "arc_17") ? 2 : 1;
      this.milestoneCount += doubleSlay;
      this.run.totalMilestonesInRun = (this.run.totalMilestonesInRun || 0) + doubleSlay;
      this.pushEvent("milestone", null, `🏆 突破 ${milestoneIndex * 20}% 業績里程碑!`);

      for (let rep = 0; rep < doubleSlay; rep++) {
        this.allUnits.forEach(u => {
          if (u.isHolo && u.holoTraitId === "ht_arc_1") {
            u.sourceRef.permBonusP = (u.sourceRef.permBonusP || 0) + 15;
            u.baseP += 15;
            this.addSideGold(u, 1, 4);
          }
          if (hasSticker(u, "SILENCE")) return;
          switch (u.id) {
            case "goo_08": {
              const bench = (this.run.hand || []).filter(h => h && h.kind === "monster");
              if (bench.length) {
                const pick = bench[Math.floor(this.rng() * bench.length)];
                pick.permBonusP = (pick.permBonusP || 0) + 8;
              }
              break;
            }
            case "dic_08":
              if (this.rollProb(0.35)) this.addSideGold(u, 1, 2);
              break;
            case "arc_01":
              u.tempP += 12;
              break;
            case "arc_02":
              if (milestoneIndex === 3) this.addSideGold(u, 1, 1);
              break;
            case "arc_05":
              if (u.permWinsThisShop < 2) {
                u.permWinsThisShop++;
                u.sourceRef.permBonusP = (u.sourceRef.permBonusP || 0) + 5;
                u.baseP += 5;
              }
              break;
            case "arc_08":
              ZONES.forEach(z => { if (this.grid[z][u.col]) this.grid[z][u.col].cdMult *= 0.90; });
              break;
            case "arc_09":
              this.executeUnitTick(u, 1.0, true);
              this.executeUnitTick(u, 1.0, true);
              break;
            case "arc_10":
              u.charge++;
              if (u.charge >= 2) { u.charge = 0; this.addSideGold(u, 1, 3); }
              break;
            case "arc_13":
              this.multPool += 5.0;
              if (u.permWinsThisShop < 2) {
                u.permWinsThisShop++;
                this.allUnits.forEach(x => {
                  if (isFaction(x, "arcade", this.allFactionMode)) {
                    x.sourceRef.permBonusP = (x.sourceRef.permBonusP || 0) + 6;
                    x.baseP += 6;
                  }
                });
              }
              break;
            case "arc_16":
              u.sourceRef.permBonusP = (u.sourceRef.permBonusP || 0) + 18;
              u.baseP += 18;
              this.globalDynamicXMult *= 1.15;
              break;
            case "neu_10":
              u.charge++;
              if (u.charge >= 2) {
                u.charge = 0;
                const addVal = u.isHolo ? 2 : 1;
                u.sourceRef.bountyGold = (u.sourceRef.bountyGold || 0) + addVal;
              }
              break;
          }
        });
      }
    }

    // Collector Emergency Shift Button (once per shop!)
    canUseEmergencyButton() {
      if (this.emergencyUsed || this.finished) return false;
      const cid = this.run.collectorId;
      if (cid === "col_10" || cid === "col_11" || cid === "col_12") return true;
      if (cid === "col_09" && this.run.minaAwakened) return true;
      return false;
    }

    triggerEmergencyButton() {
      if (!this.canUseEmergencyButton()) return false;
      this.emergencyUsed = true;
      const cid = this.run.collectorId;
      if (cid === "col_09") {
        // Mina: full board instant 1 round tick
        this.allUnits.forEach(u => this.executeUnitTick(u, 1.0, true));
        this.pushEvent("jackpot", null, "👑 千金撒幣：全場無冷卻連跳!");
      } else if (cid === "col_10") {
        // Kai: 8s x2.5 speed
        this.emergencyBuffSec = 8.0;
        this.pushEvent("jackpot", null, "🕹️ 投幣超頻：8 秒全場冷卻 ×2.5!");
      } else if (cid === "col_11") {
        // Linna: top showcase carry bursts 3 times
        const top = [...this.grid.showcase].filter(Boolean).sort((a, b) => this.getEffectivePower(b) - this.getEffectivePower(a))[0];
        if (top) {
          for (let i = 0; i < 3; i++) this.executeUnitTick(top, 1.0, true);
          this.pushEvent("jackpot", top, "🧬 全息殘影：主力連跳 3 次！");
        }
      } else if (cid === "col_12") {
        // Dahao: push all stage units to trigger 1 full wave + x1.20 surge
        this.grid.stage.filter(Boolean).forEach(su => {
          this.executeUnitTick(su, 1.5, true);
        });
        this.globalDynamicXMult *= 1.15;
        this.pushEvent("jackpot", null, "🛒 店長催單：舞台倍率暴衝!");
      }
      this.checkMilestonesAndWin();
      return true;
    }
  }

  function formatShort(n) {
    if (!isFinite(n)) return "0";
    if (n >= 1e16) return n.toExponential(2);
    if (n >= 1e12) return +(n / 1e12).toFixed(2) + "兆";
    if (n >= 1e8) return (n / 1e8).toFixed(2) + "億";
    if (n >= 1e4) return (n / 1e4).toFixed(1) + "萬";
    return Math.round(n).toLocaleString("en-US");
  }

  window.Engine = {
    ZONES,
    previewUnitStats,
    ShiftSession,
    formatShort,
    hasKeyword,
    hasSticker
  };
})();
