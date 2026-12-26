// Compact shop signage shared by hero selection, draft, prep, and the actual shift.
(function () {
  "use strict";
  const picture = id => window.ASSET_URLS?.["art/"+id+".webp"] || "art/"+id+".webp";
  const fmt = n => n >= 1e12 ? +(n/1e12).toFixed(2)+"兆" :
    n >= 1e8 ? +(n/1e8).toFixed(2)+"億" : n>=1e4 ? +(n/1e4).toFixed(2)+"萬" : n.toLocaleString("en-US");
  function target(goals, live) {
    return goals.map(g => '<span class="'+(live && g.value===g.max?"met":"")+'">'+
      g.name+" "+(live ? g.value+"/":"")+g.max+'</span>').join(" · ");
  }
  function bossText(run, stage, live, tight) {
    const bosses = Game.getActiveBossBlindsForStage(run,stage);
    const goals = Tour.goals(stage,live);
    if (!bosses.length) return "";
    const active = stage.stageId === Game.getStageConfig(run.stageIndex).stageId;
    return `<div class="boss-ticket ${active?'now':''} ${tight?'tight':''}">
      <img src="${picture(bosses[0].art)}" alt="">
      <div><div class="boss-head"><b>${stage.hasBossBlind?'BOSS':'店規'} ${stage.stageId} · ${active?(live?'生效中':'本關'):'預告'}</b>
      <strong>${bosses.map(b=>b.name).join(' ＋ ')}</strong></div>
      <div class="boss-rule">${bosses.map(b=>b.effect).join(' ')}</div>
      ${goals.length?`<div class="boss-goal">${live?'':'還需達成　'}${target(goals,live)}</div>`:''}
      ${!tight?`<div class="boss-tip">應對　${bosses.map(b=>b.tip).join(' ')}</div>`:''}
      </div></div>`;
  }
  function banner(run, live=null, tight=false, idx=run.stageIndex) {
    const stage = Game.getStageConfig(idx);
    const bossStage = Game.getStageConfig(idx + 2 - idx % 3);
    let html = '';
    if (!stage.hasBossBlind && idx === run.stageIndex) html += bossText(run,stage,live,true);
    if (!live || stage.hasBossBlind || !html) html += bossText(run,bossStage,stage.hasBossBlind ? live : null,tight);
    return html ? `<button class="boss-panel" type="button" data-route="${idx}" aria-label="查看所有關卡與 Boss 限制">${html}<span class="more-stages">›</span></button>` : '';
  }

  function route(run, meta, focus) {
    const list = DB.stages.filter(s=>s.hasBossBlind).map((b,i)=>{
      const shops = DB.stages.slice(i*3,i*3+3);
      return `<section class="district" id="district-${i}">
        <h3>0${i+1}　${b.district} <small>${shops.map(s=>s.name).join(' · ')}</small></h3>
        <div class="shop-steps">${shops.map((s,j)=>{
          const index=i*3+j, here = index===run.stageIndex;
          const score = (run.stamps||[])[index];
          const best = (meta.bestStars||[])[index]||0;
          const {time,target:quota} = Tour.plan(here?run:{...run,board:{},nextQuotaWagerMult:1},s,Game.getActiveBossBlindsForStage(run,s),here?run.order||0:0);
          const extra = !s.hasBossBlind && Tour.goals(s).length ? `<small>${target(Tour.goals(s))}</small>` : "";
          return `<div class="${here?'here':''}"><b>${s.stageId} ${here?'現在':score?'★'.repeat(score):best?'曾獲'+best+'★':''}</b><span>${time} 秒</span><strong>${fmt(quota)}</strong>${extra}</div>`;
        }).join('')}</div>
        <div class="district-info">${Tour.explain(b).join(" ")}</div>
        ${run.stakeLevel>=5 ? bossText(run,shops[1],null,true):''}
        ${bossText(run,b,null,false)}
      </section>`;
    }).join('');
    const layer=document.createElement('dialog');
    layer.className='route-dialog';
    layer.innerHTML=`<header><b>巡遊地圖　·　6 區 18 關</b><button class="nb-btn gold" autofocus>返回</button></header>
      <div class="map-scroll"><p>每區的 BOSS 限制已固定。後續關卡顯示一般委託的目標，尚未計入錯印與對賭。</p>${list}</div>`;
    document.body.append(layer);
    layer.querySelector('button').onclick=()=>layer.close();
    layer.onclose=()=>layer.remove();
    layer.showModal();
    const current=layer.querySelector('#district-'+Math.min(5,Math.floor(focus/3)));
    if(current) layer.querySelector('.map-scroll').scrollTop=current.offsetTop-current.parentNode.offsetTop-6;
  }

  function shelf(run) {
    const stg=Game.getStageConfig(run.stageIndex);
    const bosses=Game.getActiveBossBlindsForStage(run,stg);
    const badges=Souvenirs.owned(run);
    const on=badges.filter(x=>x.active).length;
    return `<div class="ticket-menu">
      <div class="district-label"><button data-route="${run.stageIndex}">${stg.district} · 地圖 ›</button>
      <button id="lineup-toggle">專心排陣</button>
      <button id="relic-list">紀念品 ${on}/${badges.length} ${run.copies?'・複印券 ×'+run.copies:''} ›</button></div>
      <div class="order-grid">${Tour.orders.map((o,i)=>{
        const {time,target}=Tour.plan(run,stg,bosses,i);
        return `<button class="commission" data-order="${i}" aria-pressed="${i===(run.order||0)}">
          <strong>${o.name} <i>${'★'.repeat(o.stars)}</i></strong>
          <span>${time}s · ${fmt(target)}</span><small>${['標準薪資','多領 3 金','複印券 ×1'][i]}</small></button>`;
      }).join('')}</div>
      <div class="stage-tip">${Tour.explain(stg).join(' ')}${!stg.hasBossBlind && Tour.goals(stg).length?' 還需達成 '+target(Tour.goals(stg)):''}</div>
    </div>`;
  }

  function souvenir(item, selectable) {
    return `<button class="trinket ${item.active?'lit':''}" ${selectable?'data-trinket="'+item.id+'"':'tabindex="-1"'}>
      <img src="${picture(item.art)}" alt="">
      <div><strong>${item.name}</strong><small>${item.active?'✦ ':''}${item.hint}</small><p>${item.desc}</p></div>
    </button>`;
  }
  function inventory(run) {
    const badges=Souvenirs.owned(run);
    return `<div class="modal-backdrop"><div class="modal-box parade-popup">
      <h2>巡遊紀念品</h2>
      <p>金色表示目前的排陣能觸發效果。紀念品會保留到這局結束。</p>
      ${badges.map(t=>souvenir(t,false)).join('')||'<p>通過第 1、3、5、6、8、11、14、17 關時，各選 1 件。</p>'}
      <h3>複印券　×${run.copies||0}</h3>
      <p>完成頭條委託可獲得。整備時點選 1～4 星非閃卡，再按「複印」。複製一張基礎卡並立即二連進化，滿手牌也能用。</p>
      <button class="nb-btn gold cta-big" id="close-relics">回到整備</button></div></div>`;
  }
  function issues(run) {
    const b=run.board, stg=Game.getStageConfig(run.stageIndex);
    const flags=[];
    if(!b.showcase.some(Boolean)) flags.push("櫥窗沒有怪物，只有特殊技能能得分。");
    const lightGoal=Tour.goals(stg).find(g=>g.name==="追光列");
    if (lightGoal && b.showcase.filter(Boolean).length < lightGoal.max) flags.push("追光挑戰需點亮 "+lightGoal.max+" 列，建議把上排放滿。");
    if (stg.hasBossBlind && Tour.rules(stg).relay && !b.showcase.some((u,i)=>u&&b.stage[i]&&b.backstage[i])) flags.push("接力需要同一直列三格都有怪物。");
    if (Game.getActiveBossBlindsForStage(run,stg).some(b=>b.id==="boss_05")&&!b.showcase[0]) flags.push("本關只有最左側櫥窗可以正常得分。");
    return flags;
  }
  window.Parade={banner,route,shelf,inventory,souvenir,issues,target,fmt};
})();
