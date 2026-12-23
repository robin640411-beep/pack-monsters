
"use strict";
const $=q=>document.querySelector(q),app=$('#app'),overlay=$('#overlay');
let home=true,mode=0,dialog='',page=0,filter='',target='',timer,paused=false,inspected,held=0,ctx,toastTimer,opening=false,ghostReplay=false;
const modes=['標準錦標賽','輕排位天梯','每日挑戰','自訂沙盒'],modeIcon=['Trophy','Medal','CalendarDays','Dices'],color=['','#E2E8F0','#34D399','#3B82F6','#C026D3','#F59E0B'],badge=['Scissors','Dices','Ghost','Candy','Sparkles','Eye','Zap','Heart','Wallet','Gamepad2','Copy','ShoppingBag'],stIcon='Shield Zap Heart Ghost Target Shuffle Snowflake Crosshair Swords Minus HeartPulse HandHeart Swords VolumeX Copy Heart Zap Magnet Skull Timer Shuffle Moon Scissors ShieldCheck'.split(' ');
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'), art=id=>`art/${id}.webp`,ic=(name,size=21)=>`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.Star}</svg>`,btn=(act,label,cl='',off=false)=>`<button data-act="${act}" class="${cl}" ${off?'disabled':''}>${label}</button>`,iconBtn=(act,name,desc)=>`<button class="ico" data-act="${act}" aria-label="${desc}">${ic(name,22)}</button>`;
const coin=n=>`<span class="coin"><i>$</i>${n}</span>`,today=()=>new Date().toISOString().slice(0,10),rank=()=>['銅牌學徒','銀牌好手','黃金收藏師','鑽石大師','午夜傳奇'][Math.min(4,Math.floor(meta.rank/12))];
const cardRef=id=>({...C[id],a:C[id].atk,h:C[id].hp,st:[],keys:C[id].keywords});
try{Object.assign(meta,JSON.parse(localStorage.getItem('pm.meta'))||{});s=JSON.parse(localStorage.getItem('pm.run'));if(s?.mode!=null)mode=s.mode}catch{}
function save(){try{localStorage.setItem('pm.meta',JSON.stringify(meta));localStorage.setItem('pm.run',JSON.stringify(s))}catch{toast('裝置儲存空間不足，這局無法存檔')}}
function toast(t){clearTimeout(toastTimer);$('#toast').textContent=t;$('#toast').className='on';toastTimer=setTimeout(()=>$('#toast').className='',2200)}
function beep(f=520,len=.09,end=750,type='sine'){
 if(!meta.sound)return;
 try{ctx??=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume();
 let o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.type=type;o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(end,t+len);g.gain.setValueAtTime(.065,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(ctx.destination);o.start();o.stop(t+len)}catch{}
}
function sparkle(i){return `<svg class="spark s${i}" viewBox="0 0 64 72"><path d="M31 3 Q33 31 61 35 Q34 38 32 69 Q29 40 3 36 Q28 31 31 3Z" fill="currentColor" stroke="#100d24" stroke-width="3" stroke-linejoin="round"/></svg>`}
function stickerBadge(id){return `<span class="decal">${ic(stIcon[+id.slice(-2)-1],16)}</span>`}
function face(x,style='small',extra=''){
 if(!x)return '<div class="blank">＋</div>';
 if(typeof x==='string')return `<div class="stickerItem">${stickerBadge(x)}<strong>${S[x].name.replace('貼紙','')}</strong></div>`;
 if(!x.id)return `<div class="item ${x.kind}">${ic(x.kind==='pack'?'Package':x.kind==='snack'?'Candy':'Ticket',28)}<b>${x.name}</b>${x.kind==='snack'?`+${x.a}/+${x.h}`:x.kind==='pack'?x.n+' 選 '+x.k:'閃卡'}</div>`;
 let c=C[x.id],t=c.tier,big=style==='large',title=x.label||(x.hatch?'聖盾幻彩龍':c.name);
 return `<div class="card ${style} ${extra} ${x.holo?'foil':''} ${x.g?'glitch':''} ${x.shield||x.shield==null&&x.keys.includes('SHIELD')?'bubble':''} ${!x.silent&&x.keys.includes('TAUNT')?'guard':''} ${x.frozen?'frozen':''}" style="--rar:${color[t]}">
 <div class="tag">${style==='small'?'':`<b>#${x.id.replace('_','-').toUpperCase()} · ${'★'.repeat(t)}</b><em>${x.holo?'✦ HOLO×2':F[c.faction]}</em>`}</div>
 <div class="photo"><img draggable="false" src="${art(x.id)}" alt="${title}">${style==='small'?'':`<b class="name">${title}</b>`}</div>
 ${big?`<div class="desc">${tag(x)?`<strong class="trait">✦ ${tag(x).name}</strong>`:''}${x.hatch?'孵化完成，獲得聖盾。':x.token&&!x.native?'戰鬥召喚的衍生物。':c.effect}</div>`:''}
 <div class="decalRow">${x.st.slice(0,4).map(stickerBadge).join('')}</div>
 <strong class="stat atk">${x.a}</strong><strong class="stat hp">${x.h}</strong>
 ${x.silent?'<i class="mute">封技</i>':''}${x.pair?'<i class="pair">2/3</i>':x.holo?'<i class="pair">✦</i>':x.g?'<i class="pair">⚡</i>':''}</div>`
}
function mark(){return `<svg viewBox="0 0 44 38" width="39" height="35" fill="#ffdf35" stroke="#0b0914" stroke-width="3" stroke-linejoin="round"><path d="M4 16 1 2 15 9Q22 6 29 9L42 2 39 16Q46 36 22 36T4 16Z"/><path d="M10 17 19 20Q13 29 10 17M34 17 25 20Q31 29 34 17" fill="#100e17"/><path d="M18 28 22 30 26 28" fill="none"/></svg>`}
function front(){
 let resume=s&&!s.over;
 return `<div class="home"><header><div class="brand">${mark()}奇蹟卡屋</div><div class="row">${iconBtn('sound',meta.sound?'Volume2':'VolumeX','音效')}${iconBtn('settings','Settings','設定')}</div></header>
 <div class="splash">
 <div class="logo"><h1><span>卡包</span><span>怪物</span></h1><b>★　PACK MONSTERS　★</b></div>
 <div class="fan">${['goo_01','drg_17','arc_14'].map((id,i)=>`<button data-act="view:${id}" class="cover c${i}">${face(cardRef(id),'covercard')}</button>`).join('')}
 ${range(5).map(sparkle).join('')}<i class="bolt">ϟ</i><i class="bolt right">ϟ</i></div>
 </div>
 <div class="launch">${resume?`<p>${(s.training?'新手練習':modes[s.mode])}　·　第 ${s.day} 天　·　${s.wins} 勝</p>`:btn('modes',`${ic(modeIcon[mode])}${modes[mode]}${ic('ChevronDown',18)}`,'mode')}
 ${btn(resume?'resume':'start',ic(resume?'Play':'Swords',30)+(resume?'繼續遊戲':'開始遊戲'),'cta')}
 ${resume?btn('restart','開啟新局','textBtn'):''}</div>
 <nav>${[['book','BookOpen','怪物卡冊'],['history','Trophy','戰績'],['help','CircleHelp','玩法指南']].map(([k,n,v])=>btn(k,ic(n,24)+v,'navBtn')).join('')}</nav>
 </div>`
}
const screenTopBar=(title,sub='')=>`<header>${iconBtn('home','House','回主畫面')}<h2>${title}</h2>${iconBtn('help','CircleHelp','玩法指南')}</header>${sub?`<p class="sub">${sub}</p>`:''}`;
function heroesScreen(){return `<div class="stage choose">${screenTopBar('選擇收藏師',modes[s.mode]+'　／　選擇一位夥伴開局')}
 ${s.mods.length?btn('rules','今日異變　'+s.mods.map(m=>mods[m-1].name).join('、'),'strip'):''}
 <div class="heroList">${s.choices.map(h=>{let v=heroes[h-1];return `<button class="hero" data-act="choose:${h}"><div class="heroTop"><b>${ic(badge[h-1],25)}${v.name}</b><strong>${v.abilityName}</strong><small>${h<=4?'被動':h<=8?'每日':'限定'}</small></div><div>${v.effect}</div><div class="starter">${ic('Package',17)}${v.starterPack}</div></button>`}).join('')}</div>
 <p class="sub">點選收藏師，領取專屬起始包</p></div>`}
const hud=()=>`<header class="hud">${btn('rules',`<small>DAY</small>${s.day}<small>/${s.limit}</small>`,'day')}<b>${ic('Heart')}${s.honor}</b><b>${ic('Trophy')}${s.wins}/${s.goal}</b><b>${coin(s.gold)}</b>${iconBtn('settings','Settings','設定')}</header>`;
function packFace(p,i=0){
 let sticker=p.m===5,ids={goo:'goo_01',clockwork:'clk_05',dicefolk:'dic_05',spirit:'spi_09',dragon:'drg_17',sweet:'swt_04',dino:'din_01',arcade:'arc_14',neutral:'neu_03'},id=p.starter?'drg_01':ids[p.r?.[0]]||(sticker?'swt_04':'goo_16');
 return `<div class="wrapper m${p.m} ${p.r?.[0]==='neutral'?'silver':''}"><small>PACK MONSTERS</small><div class="wrapart"><img src="${art(id)}" draggable="false" alt="">${p.r?.[1]?`<img src="${art(ids[p.r[1]])}" alt="">`:''}</div><strong>${p.name}</strong><b>${p.n} 選 ${p.k}</b></div>`
}
function packScreen(){
 let p=s.pack;
 if(s.phase==='pack')return `<div class="stage opening">${hud()}<h2>${p.name}</h2><p class="sub">點一下卡包，從 ${p.n} 張中選 ${p.k} 張</p><button class="unpack" data-act="open">${packFace(p)}${range(4).map(sparkle).join('')}</button>${btn('open',ic('Zap')+'拆開卡包','cta')}${!p.starter?btn('keep',`留在手牌　${s.hand.length}/${maxHand()}`,'textBtn',s.hand.length>=maxHand()):''}</div>`;
 let n=p.cards.length;
 return `<div class="stage pick">${hud()}<h2>選擇 ${p.k} 張帶走</h2><p class="sub">點一下選取，長按查看完整能力</p>
 <div class="pickGrid n${n}">${p.cards.map((x,i)=>{
 let count=x.id?sum(all().filter(y=>y.id===x.id&&!y.holo),y=>y.pair?2:1):0,num=s.selected.indexOf(i);
 return `<button class="option ${num>=0?'on':''}" data-act="pick:${i}" data-ref="p${i}" style="--i:${i}">${typeof x==='string'?`<div class="stChoice">${face(x)}<p>${S[x].effect}</p></div>`:`${face(x)}<strong>${C[x.id]?.name||x.name}</strong>${n<=3&&x.id?`<small>${C[x.id].effect}</small>`:''}`}${count?`<em>${count===1?'2/3':'三連！'}</em>`:''}${num>=0?`<i>${num+1}</i>`:''}</button>`
 }).join('')}</div>
 <p class="sub">${all().length+n>maxHand()+5?'空間不足時，多出的卡會依賣價回收':'怪物優先上場，滿員後收入手牌'}</p>
 ${btn('accept',ic('Check')+`確認選擇　${s.selected.length}/${p.k}`,'cta',s.selected.length!==p.k)}</div>`
}
function unit(x,ref,action='inspect'){
 return `<button class="unit ${target&&x?.id?'available':''}" data-act="${action}:${ref}" data-ref="${ref}">${face(x)}</button>`
}
function shop(){
 let h=heroes[s.hero-1];
 return `<div class="stage store">${hud()}
 <section class="market"><div class="line"><h3>${ic('Store')}每日商店</h3>${standard()?btn('pool',ic('Ghost',16)+'對戰池','poolBtn'):''}${btn('refresh',ic('RefreshCw',17)+'刷新 '+(reroll()?coin(reroll()):'免費'),'tiny',reroll()>s.gold)}</div>
 <div class="shelf">${s.shop.map((p,i)=>p?btn('buy:'+i,packFace(p,i)+coin(price(p)),`offer ${s.gold<price(p)?'poor':''}`):'<div class="sold">售罄</div>').join('')}</div></section>
 <div class="status">${target?btn('cancel',ic('X',16)+'取消　'+targetText(),'strip'):btn('notes',s.notes[0]||'查看紀錄','strip')}</div>
 <section class="field"><div class="line"><h3>出戰隊伍 <small>${team().length}/5</small></h3>${btn('arrange',ic('WandSparkles',16)+'自動上陣','linkBtn')}</div>
 <div class="board">${s.board.map((x,i)=>unit(x,'b'+i)).join('')}</div></section>
 <section class="tray"><div class="line"><h3>手牌 <small>${s.hand.length}/${maxHand()}</small></h3><span>拖曳換位 · 點卡操作</span></div>
 <div class="hand">${s.hand.length?s.hand.map((x,i)=>unit(x,'h'+i)).join(''):'<span>上場滿 5 隻後，新卡會放在這裡</span>'}</div></section>
 <div class="bar"><div class="stash"><b>貼紙</b>${range(3).map(i=>s.stash[i]?`<button data-ref="s${i}" data-act="inspect:s${i}" aria-label="${S[s.stash[i]].name}">${stickerBadge(s.stash[i])}</button>`:'<i></i>').join('')}</div>${btn('skill',ic(badge[s.hero-1],18)+(s.prize||s.voucher?'領獎':h.name)+' · '+(s.hero<=4?'被動':s.used||s.ultimate&&!s.prize&&!s.voucher?'已用':'能力'),'skill')}</div>
 <div class="actions">${iconBtn('book','BookOpen','卡冊')}${btn('night',ic('Swords',25)+'開戰！','cta')}</div>
 <div id="bin">${ic('Trash2')} 放開賣出</div></div>`
}
function fight(){
 let {frames,ghost}=s.fight,f=frames[s.frame],last=s.frame===frames.length-1;
 const line=d=>`<div class="board side">${f.B[d].map((x,i)=>x?`<button data-act="inspect:f${d}${i}" data-ref="f${d}${i}" data-u="${x.u}" class="unit">${face(x)}</button>`:'<div class="empty"></div>').join('')}</div>`;
 return `<div class="stage fight">${hud()}<div class="line"><h3>${ghost.name}</h3><small>第 ${s.day} 天 · ${s.fight.source||'歷史陣容'}</small></div>${line(1)}
 <div class="mid"><b>${f.title}</b><span>${f.log.slice(-3).join(' · ')}</span></div>${line(0)}
 <div class="line"><h3>${heroes[s.hero-1].name} · 我方</h3><small>戰況 ${s.frame+1}/${frames.length}</small></div>
 <progress value="${s.frame+1}" max="${frames.length}"></progress>
 <div class="ctrl">${btn('pause',ic(paused?'Play':'Pause')+(paused?'繼續':'暫停'))}${btn('speed',meta.speed+'×')}${btn('log',ic('ScrollText')+'紀錄')}${btn('skip',ic('SkipForward')+(last?'結算':'跳過'))}</div>${paused?'<p class="sub">已暫停　·　點怪物查看詳情</p>':''}</div>`
}
function result(){
 let win=s.fight.win;
 return `<div class="stage result">${hud()}<div class="victory">${ic(s.wins===s.goal?'Crown':win>0?'Trophy':win<0?'Heart':'Shield',60)}<h2>${s.over?s.wins===s.goal?'冠軍誕生！':s.honor?'賽季結束':'榮譽歸零':['戰敗','平手','勝利！'][win+1]}</h2><b>第 ${s.day} 夜　${['榮譽 −'+s.day,'榮譽不變','勝場 +1'][win+1]}</b></div>
 <div class="board">${s.board.map((x,i)=>unit(x,'b'+i)).join('')}</div>
 <div class="line">${s.record.map(x=>`<i class="record r${x}">${['敗','和','勝'][x+1]}</i>`).join('')}</div>
 ${!s.training?btn('pool',ic('Ghost',18)+(s.fight.source||'歷史陣容')+' · '+s.fight.ghost.name+(s.fight.stats?'　真人 '+s.fight.stats.humans+'/100':''),'poolBtn'):''}
 <p>累積 ${s.wins} 勝　·　拆包 ${s.opened} 次　·　擊殺 ${s.kills} 隻</p>
 <div class="row">${btn('replay',ic('RotateCw')+'重播','tiny')}${btn('log','戰鬥紀錄','tiny')}${s.over?btn('poster',ic('Share2')+'戰報','tiny'):''}</div>
 ${btn(s.over?'end':'next',s.over?'返回主畫面':s.training?'領取三連材料':'進入第 '+(s.day+1)+' 天','cta')}</div>`
}


function pop(title,body,kind=''){
 clearTimeout(timer);dialog=kind||'popup';overlay.innerHTML=`<div class="shade ${kind}"><section class="sheet"><div class="line"><h2>${title}</h2>${kind==='evolve'?'':iconBtn('close','X','關閉')}</div>${body}</section></div>`;
}
function close(){dialog='';overlay.innerHTML='';if(!home&&s.phase==='battle')schedule()}
function render(){
 clearTimeout(timer);save();document.body.className=home?'lobby':s.phase;document.body.style.setProperty('--mat',meta.mat||'#3826a0');
 app.innerHTML=home?front():s.phase==='heroes'?heroesScreen():s.phase==='shop'?shop():s.phase==='battle'?fight():s.phase==='result'?result():s.phase==='lesson'?lesson():packScreen();
 if(!home&&s.training&&s.phase==='shop'){app.querySelectorAll('button').forEach(b=>{if(!['night','settings','rules'].includes(b.dataset.act))b.disabled=true})}
 if(!home&&s.evo.length){
 let e=s.evo[0],x=all().find(y=>y.u===e.u);
 pop('三連！選擇跨族特技',`<div class="evolved">${face(x)}</div><h3>${C[x.id].name}　✦ HOLO ×2</h3>${e.opts.map(id=>btn('stamp:'+id,`<strong>${T[id].name}　·　${F[T[id].sourceFaction]}</strong>${T[id].effect}`,'choice')).join('')}`,'evolve')
 }
 if(!home&&s.phase==='battle')schedule()
}
function schedule(){
 clearTimeout(timer);if(paused||dialog||home||s.phase!=='battle')return;
 let frames=s.fight.frames,f=frames[s.frame],n=Math.min(...f.B.map(a=>a.filter(Boolean).length)),delay=n<=1?1050:s.frame>9?350:1050/meta.speed;
 if(s.frame<frames.length-1){
 let next=frames[s.frame+1],a=$(`[data-u="${next.from}"]`),b=$(`[data-u="${next.to}"]`);
 if(a&&b){
 let r=a.getBoundingClientRect(),t=b.getBoundingClientRect(),move=`translate(${t.left-r.left}px,${(t.top-r.top)*.82}px)`;
 for(let [uid,val] of Object.entries(next.damage||{})){
 let el=$('[data-u="'+uid+'"]');if(!el)continue;let txt=document.createElement('strong');txt.className='hit';txt.textContent='−'+val;txt.style.animationDelay=Math.round(delay*.61)+'ms';el.append(txt)
 }
 a.style.zIndex=5;a.animate([{transform:'none',offset:0},{transform:'scale(1.12)',offset:.4},{transform:move+' scale(1.09)',offset:.74},{transform:'none'}],delay);
 b.animate([{filter:'none',offset:.68},{filter:'brightness(3)',transform:'rotate(8deg)',offset:.78},{filter:'none'}],delay)
 }}
 timer=setTimeout(()=>{if(++s.frame>=frames.length){s.frame=frames.length-1;ghostReplay=false;finish();beep(450,.27,s.fight.win>0?1060:180)}else beep(160,.12,45,'triangle');render()},delay)
}
function ref(r){
 let i=+r.slice(1);switch(r[0]){case 'b':return s.board[i];case 'h':return s.hand[i];case 's':return s.stash[i];case 'p':return s.pack.cards[i];case 'f':return s.fight.frames[s.frame].B[+r[1]][+r[2]]}
}
function details(x){
 let c=C[x.id],b=meta.book[x.id],baseA=x.holo?c.holoBaseAtk:c.atk,baseH=x.holo?c.holoBaseHp:c.hp;
 return `<div class="detail">${face(x,'large')}<div class="extra"><b>${F[c.faction]}　${'★'.repeat(c.tier)}</b><p>基礎 ${baseA}/${baseH}　目前 ${x.a}/${x.h}</p>${x.pair?'<p>預疊兩張，僅第一張參戰</p>':''}${x.g?`<p class="alert">試玩異變 · ${G[x.g]}</p>`:''}${tag(x)?`<p>${tag(x).name}　${tag(x).effect}</p>`:''}${x.st.map(id=>`<p>${stickerBadge(id)} ${S[id].effect}</p>`).join('')}
 <p>貼紙 ${x.st.length}/${!home?slots(x):x.holo?3:2} ${x.split?' · 分裂 2/2':''} ${x.silent?' · 已沉默':''} ${x.q?' · 充能 '+x.q:''}</p>
 ${b?.traits.length?`<p>曾學會 ${b.traits.map(id=>T[id].name).join('、')}</p>`:''}</div></div>`
}
function inspect(r,readOnly=false){
 let x=ref(r);if(!x){if(r[0]==='b')toast('可從手牌拖曳上場');return}
 if(s.phase==='battle'){paused=true;document.getAnimations().filter(a=>a.effect?.target?.classList.contains('unit')).forEach(a=>a.pause())}
 inspected=r;
 let i=+r.slice(1),hand=r[0]==='h',body='',actions='',shop=s.phase==='shop'&&!readOnly;
 if(typeof x==='string'){
 body=`${face(x)}<p>${S[x].effect}</p>`;if(shop)actions=btn('use','貼到怪物','yellow')
 }else if(x.id){
 body=details(x);
 if(shop){
 actions=btn('switch',hand?'上場／交換':'收回手牌','yellow');
 if(x.pair)actions+=btn('split','拆成兩張');
 if(!x.pair&&!x.holo&&all().some(y=>x!==y&&y.id===x.id&&!y.holo))actions+=btn('stack','預疊同名卡');
 if(!hand)actions+=btn('move','換位');
 }
 }else{
 body=`${face(x)}<p>${x.kind==='pack'?`${x.n} 選 ${x.k}，拆開時依當天星級抽卡`:x.kind==='ticket'?`指定 ${x.limit} 星以下怪物進化為閃卡`:`永久 +${x.a}/+${x.h}${x.extra==='shield'?'，有機會獲得聖盾':x.extra?'，附加隨機關鍵字':''}`}</p>`;
 if(shop)actions=btn('use',x.kind==='pack'?'拆包':x.kind==='ticket'?'進化':'餵食','yellow')
 }
 if(shop)actions+=btn('sell',ic('Trash2',17)+'出售 '+coin(value(x)),'red');
 pop(x.id?C[x.id].name:S[x]?.name||x.name,body+(actions?`<div class="ctrl">${actions}</div>`:''),'inspector')
}
function book(){
 let a=cards.filter(c=>!filter||c.faction===filter),pages=Math.ceil(a.length/9);page=Math.min(pages-1,Math.max(0,page));
 pop('怪物卡冊',`<div class="line"><select id="race"><option value="">全部種族</option>${Object.entries(F).map(([id,n])=>`<option value="${id}" ${id===filter?'selected':''}>${n}</option>`).join('')}</select><b>收錄 ${Object.keys(meta.book).length} / 170</b></div>
 <div class="binder">${a.slice(page*9,page*9+9).map(c=>{let b=meta.book[c.id];return btn('card:'+c.id,face({...cardRef(c.id),holo:b?.holo})+`<small>${b?.champ?'♛':b?.rare?'⚡':''}${c.name}</small>`,b?'':'locked')}).join('')}</div>
 <div class="line">${btn('prev',ic('ChevronLeft')+'上頁','tiny',!page)}${page+1} / ${pages}${btn('more','下頁'+ic('ChevronRight'),'tiny',page>=pages-1)}</div><p class="muted">點剪影也能查能力。取得怪物後，卡冊會顯示彩色立繪。</p>`,'book')
}
function history(){
 pop('戰績與收藏',`${btn('pool',ic('Ghost')+'同日對戰池','tiny')}<h3>${ic('Trophy')}${rank()}　${meta.rank} 分</h3>
 <p>本機近 ${meta.history.length} 局　·　${meta.history.filter(x=>x.champ).length} 次奪冠</p>
 <div class="strip">變體 ${Object.values(meta.book).filter(x=>x.rare).length}　閃卡 ${Object.values(meta.book).filter(x=>x.holo).length}　金章 ${Object.values(meta.book).filter(x=>x.champ).length}</div>
 <p>${[['rich','大金主'],['packs','剪刀手傳說'],['holo','全息展覽館']].map(([k,n])=>(meta.awards[k]?'★':'☆')+n).join('　')}</p>
 ${meta.history.map(x=>`<div class="rec"><strong>${modes[x.mode]} · ${heroes[x.hero-1].name} · ${x.wins} 勝</strong><small>第 ${x.day} 天　種子 ${esc(x.seed)}</small>${x.team.map(id=>`<img src="${art(id)}" alt="${C[id].name}">`).join('')}</div>`).join('')||'<p>完成第一局後，最終陣容會保存在這裡。</p>'}`)
}
function help(){
 pop('玩法指南',`${home&&(!s||s.over)?btn('train',ic('Gamepad2')+'新手練習 · 拆包與三連','cta'):''}<h3>1　挑一位收藏師</h3><p>三選一後，點專屬卡包拆封。點選喜歡的怪物再確認，會自動填入出戰空位。</p>
 <h3>2　逛商店，調整隊伍</h3><p>每日領 5 金，每存 10 金另加 1 金利息。第一輪刷新免費，之後每次多 1 金。當天可以一直買包。</p>
 <p>戰場最多 5 隻。拖曳換位或點卡操作，按住 0.18 秒查能力。普通怪賣 1 金，閃卡 2 金，每張貼紙多 1 金。食物和貼紙可拖到怪物身上。</p>
 <h3>3　湊三張同名怪</h3><p>兩張可預疊省格。三張自動進化，基本攻血翻倍，保留永久加成，再選一個跨族特技。普通怪能貼兩張貼紙，閃卡能貼三張。</p>
 <h3>4　夜晚自動對戰</h3><p>人數多的一方先攻，平手隨機。雙方由左至右輪流撞擊，優先打嘲諷。青色泡泡代表聖盾，金色底座代表嘲諷。雙方全滅或 80 次碰撞算和局。</p>
 <p>起始 28 榮譽，輸一場扣當天天數，歸零淘汰。15 天內累積 10 勝奪冠。標準與排位會將黃昏結算後的匿名陣容存入雲端，並從同一天的 100 筆陣容中隨機配對。離線時使用 AI 備份。</p>${btn('rules','查看機率與異變','tiny')}`)
}
function rules(){
 pop('賽事規則',`${s&&!home?`<p>${modes[s.mode]}　種子 ${esc(s.seed)}</p><p>第 ${s.day} 天 · ${s.goal} 勝通關 · 上限 ${s.limit} 天</p>${s.mods.map(n=>`<p><b>${mods[n-1].name}</b> ${mods[n-1].effect}</p>`).join('')}`:''}
 <h3>星級機率（%）</h3><table><tr><th>天</th>${range(5).map(i=>`<th>${i+1}★</th>`).join('')}</tr>${odds.map((w,i)=>`<tr><th>${i===11?'12–15':i+1}</th>${range(5).map(t=>`<td>${w[t]||'–'}</td>`).join('')}</tr>`).join('')}</table><p>第 2 天首個怪物包保底 2★。連續三包未見當日最高星，下一包保底。每 12 張至少一張改裝或錯印。</p>
 <h3>錯印效果 · 試玩設定</h3>${G.slice(1).map(t=>`<p>${t}</p>`).join('')}`)
}
function settings(){
 let unlocked=Object.keys(F).filter(f=>cards.filter(x=>x.faction===f).every(x=>meta.book[x.id]));
 pop('設定',`<div class="settings">${btn('sound',ic(meta.sound?'Volume2':'VolumeX')+'遊戲音效　'+(meta.sound?'開':'關'))}${btn('fast',ic('Zap')+'買包後立即拆開　'+(meta.fast?'開':'關'))}${btn('speed',ic('FastForward')+'戰鬥速度　'+meta.speed+'×')}${btn('help','玩法指南')}${btn('pool',ic('Ghost')+'同日對戰池')}${btn('exchange','沙盒陣容交換')}${btn('rules','賽事規則')}${!home?btn('home','存檔並回主畫面','yellow'):''}</div>
 <p>對戰墊　<select id="mat"><option value="">午夜紫</option>${unlocked.map(f=>`<option ${meta.mat===color[Object.keys(F).indexOf(f)%5+1]?'selected':''} value="${color[Object.keys(F).indexOf(f)%5+1]}">${F[f]}</option>`).join('')}</select></p>
 <small>收集同種族全套可解鎖對戰墊。進度與段位自動存在此瀏覽器。排位使用同日對戰池，結算分數為勝場減 4，最低 0 分。</small>`, 'config')
}
function skill(){
 let h=heroes[s.hero-1],text=h.effect,action='';
 if(s.prize)action=races.map(f=>btn('prize:'+f,F[f],'tiny')).join('');
 else if(s.voucher)action=btn('activate','指定進化','yellow');
 else if(s.hero===9)text+='　目前 '+s.gold+'/30 金';
 else if(s.hero===10)text+='　擊殺 '+s.kills+'/12';
 else if([5,6,7,8,11,12].includes(s.hero))action=btn('activate',s.used||s.ultimate?'已使用':'發動能力','yellow',s.used||s.ultimate);
 pop(h.name+' · '+h.abilityName,`<p>${text}</p><div class="ctrl">${action}</div>`)
}
function targetText(){return ({s:'點要改裝的怪物',h:'點選目標卡牌',m:'點選出戰位置',b:'點選出戰位置',copy:'選擇要複製的怪物',peel:'選擇要剝離的怪物',ticket:'選擇出戰怪物',peek:'選擇透視的卡包',up:'選擇要升規的卡包'})[target]||'點選目標或空位'}
function activate(){
 switch(s.hero){
 case 5:if(s.gold<1)return toast('需要 1 金');target='peel';break;
 case 6:target='peek';break;
 case 7:if(s.gold<2)return toast('需要 2 金');target='up';break;
 case 8:if(s.honor<=2)return toast('榮譽不足');s.honor-=2;earn(3);s.used=true;break;
 case 10:target='ticket';break;
 case 11:target='copy';break;
 case 12:if(s.day<4||!s.shop.some(Boolean))return toast('第 4 天起且貨架有卡包才能使用');s.ultimate=true;range(3).forEach(i=>purchase(i,true));nextPack();break
 }
}
function move(r,t){
 let x=['copy','peel','ticket'].includes(r)?{}:ref(r),y=ref(t),a=+r.slice(1),b=+t.slice(1);
 if(!x||r===t)return;
 if(r==='peel'){
 if(!y?.st?.length||t[0]!=='b'||s.stash.length===3)return toast('請選場上已貼貼紙的怪物，並保留貼紙空位');
 inspected=t;return pop('剝離哪一張？',y.st.map((id,i)=>btn('peel:'+i,S[id].name,'choice')).join(''))
 }
 if(r==='copy'){
 if(!y?.id||y.holo||tier(y)>4||s.hand.length>=maxHand())return toast('需要 1–4 星普通怪與一格手牌');
 give(card(y.id));s.ultimate=true;merge();return
 }
 if(r==='ticket'||x.kind==='ticket'){
 if(!y?.id||y.holo||tier(y)>(x.limit||5)||r==='ticket'&&t[0]!=='b')return toast('請選符合條件的普通怪');
 if(y.pair)return toast('請先拆開預疊卡');
 if(r==='ticket')s.voucher=false;else remove(x);evolve(y);return
 }
 if(r[0]==='s'){
 if(!y?.id)return toast('請選怪物');
 if(y.st.includes(x)&&!S[x].stackable)return toast('不能重複貼這張');
 if(y.st.length>=slots(y)){inspected=[r,t];return pop('覆蓋哪一張？',y.st.map((id,i)=>btn('replace:'+i,S[id].name,'choice')).join(''))}
 if(paste(y,x))s.stash.splice(a,1);return
 }
 if(x.kind==='snack'){if(!y?.id)return toast('請選怪物');remove(x);feed(y,x);return}
 if(!x.id||y&&!y.id||!['h','b'].includes(t[0]))return;
 if(x.id===y?.id&&r[0]==='h'&&t[0]==='h'&&!x.holo&&!y.holo){y.pair=x;remove(x);return}
 if(t[0]==='h'&&b===s.hand.length&&b>=maxHand())return toast('手牌已滿');
 const A=r[0]==='h'?s.hand:s.board,D=t[0]==='h'?s.hand:s.board;
 D[b]=x;A[a]=y||null;s.hand=s.hand.filter(Boolean)
}

function startGame(seed,custom=[],gold=0,h=28){
 home=false;target='';paused=false;ghostReplay=false;
 newRun(mode,seed,mode===2?[hash(seed)%10+1]:custom,gold,h)
}
function sandbox(){
 pop('自訂沙盒',`<label>種子碼<input id="seed" maxlength="32" placeholder="留空則隨機"></label><div class="row"><label>額外金幣<input type="number" id="cash" value="10" min="0" max="999"></label><label>起始榮譽<input type="number" id="honor" value="28" min="1" max="999"></label></div>${mods.map((m,i)=>`<label class="mod"><input type="checkbox" value="${i+1}"><div><b>${m.name}</b><br>${m.effect}</div></label>`).join('')}${btn('custom','進入沙盒','cta')}`)
}


const newSeed=()=>Math.random().toString(36).slice(2,10).toUpperCase();
function applyBuy(i){
 let p=s.shop[i];if(!p)return;
 if(target==='peek'){s.used=true;target='';p.cards??=contents(p);let x=p.cards.slice().sort((a,b)=>(C[b.id]||S[b]).tier-(C[a.id]||S[a]).tier)[0];render();return pop('X 光透視眼',x.id?details(x):face(x)+S[x].effect)}
 if(target==='up'){if(p.m===5||p.k===3)return toast('只能升級小包或中包');s.gold-=2;s.used=true;p.k++;p.n+=2;target='';render();return}
 target='';
 if(!purchase(i))return toast('金幣不足，可出售卡片或刷新商店');
 nextPack();if(meta.fast)openPack();render()
}
function action(str){
 let [a,r]=str.split(':'),i=+r,config=dialog==='config';beep();
 if(a==='close'){if(dialog==='evolve')return;close();if(!home&&s.phase==='battle')render();return}
 if(a==='sound'||a==='speed'||a==='fast'){
 if(a==='sound')meta.sound=!meta.sound;
 else if(a==='speed')meta.speed=meta.speed>=3?1:meta.speed+1;
 else meta.fast=!meta.fast;
 render();if(config)settings();return
 }
 if(a==='exchange')return exchangeDialog();
 if(a==='copyCode'){let el=$('#myCode');el.select();if(navigator.clipboard?.writeText)navigator.clipboard.writeText(el.value).then(()=>toast('已複製陣容碼')).catch(()=>toast('長按文字複製代碼'));else toast('長按文字複製代碼');return}
 if(a==='importCode'){
 try{let gh=readGhost($('#theirCode').value.trim());meta.ghosts??={};meta.ghosts[gh.day+'-'+gh.player]=gh;exchangeDialog();toast('已加入第 '+gh.day+' 天對手')}catch(e){toast(e.message?.startsWith('不能')?e.message:'請檢查版本、貼紙數量或陣容碼')}return}
 if(a==='deleteCode'){delete meta.ghosts[r];return exchangeDialog()}
 if(a==='custom'){
 let num=(id,min)=>Math.min(999,Math.max(min,Math.floor(+$(id).value||0)));
 startGame($('#seed').value.trim()||newSeed(),Array.from(overlay.querySelectorAll(':checked'),e=>+e.value),num('#cash',0),num('#honor',1));close();render();return
 }
 close();
 switch(a){
 case 'home':home=true;target='';break;
 case 'resume':home=false;if(s.awaiting)return multiplayer();break;
 case 'restart':return pop('開啟新局？',`<p>目前的對局將被取代，卡冊與已完成的戰績都會保留。</p>${btn('abandon','結束這局並選擇模式','red')}`);
 case 'abandon':s=null;render();return action('modes');
 case 'modes':return pop('遊戲模式',modes.map((v,j)=>btn('mode:'+j,`<strong>${ic(modeIcon[j])} ${v}${mode===j?' ✓':''}</strong>${['同日雲端配對，15 天內挑戰 10 勝。',rank()+' · 同日雲端配對，本機累積段位。',today()+' · '+mods[hash(today())%10].name+'，每日同一種子。','調整金幣、榮譽、種子與十種店鋪異變。'][j]}`,'choice')).join(''));
 case 'mode':mode=i;break;
 case 'train':training();break;
 case 'start':if(mode===3)return sandbox();startGame(mode===2?today():newSeed());break;
 case 'choose':choose(i);break;
 case 'settings':return settings();
 case 'help':return help();
 case 'pool':return poolDialog();
 case 'rules':return rules();
 case 'history':return history();
 case 'book':filter='';page=0;return book();
 case 'prev':page--;return book();
 case 'more':page++;return book();
 case 'view':case 'card':return pop(C[r].name,details(cardRef(r))+(a==='card'?btn('backbook','回到卡冊','tiny'):''));
 case 'backbook':return book();
 case 'open':
 if(opening)return;opening=true;$('.unpack')?.classList.add('popping');beep(130,.25,1050,'triangle');
 return setTimeout(()=>{opening=false;openPack();render();beep(930,.2,360);navigator.vibrate?.(20)},260);
 case 'keep':give(s.pack);nextPack();break;
 case 'pick':{let v=s.selected,j=v.indexOf(i);if(j!==-1)v.splice(j,1);else{if(v.length>=s.pack.k)v.shift();v.push(i)}}break;
 case 'accept':accept();if(s.evo.length)beep(280,.4,1100);break;
 case 'stamp':stamp(r);if(s.training)s.learned=true;beep(370,.33,1130,'triangle');break;
 case 'skill':return skill();
 case 'activate':activate();break;
 case 'prize':s.prize=false;s.pack=pack(4,3,[r]);s.phase='pack';break;
 case 'notes':return pop('本局紀錄',s.notes.map(t=>`<p>${t}</p>`).join(''));
 case 'refresh':refresh();target='';break;
 case 'buy':return applyBuy(i);
 case 'inspect':
 if(target){let t=target;target='';move(t,r);if(dialog)return;break}
 return inspect(r);
 case 'arrange':for(let x of [...s.hand])if(x.id&&team().length<5){remove(x);give(x,true)}target='';break;
 case 'switch':if(inspected[0]==='h'){if(team().length===5)target=inspected;else move(inspected,'b'+s.board.indexOf(null))}else move(inspected,'h'+s.hand.length);break;
 case 'split':{let x=ref(inspected);if(team().length===5&&s.hand.length===maxHand())return toast('先空出一格');give(x.pair);delete x.pair}break;
 case 'stack':{let x=ref(inspected),y=all().find(v=>v!==x&&v.id===x.id&&!v.holo);if(y){remove(y);x.pair=y}}break;
 case 'use':{let x=ref(inspected);if(x.kind==='pack'){remove(x);s.pack=x;s.phase='pack'}else target=inspected}break;
 case 'move':target=inspected;break;
 case 'sell':if(inspected[0]==='s'){s.stash.splice(+inspected.slice(1),1);earn(1)}else sell(ref(inspected));target='';break;
 case 'peel':getSticker(ref(inspected).st.splice(i,1)[0]);s.gold--;s.used=true;break;
 case 'replace':{let [from,to]=inspected;paste(ref(to),ref(from),i);s.stash.splice(+from.slice(1),1)}break;
 case 'cancel':target='';break;
 case 'night':if(!team().length)return pop('尚未派出怪物',`<p>可先買包，或從手牌選一張怪物上場。空隊出戰會扣除 ${s.day} 點榮譽。</p>${btn('empty','跳過本日並認輸','red')}`);return multiplayer();
 case 'empty':target='';paused=false;night();finish();break;
 case 'pause':paused=!paused;break;
 case 'skip':s.frame=s.fight.frames.length-1;ghostReplay=false;finish();break;
 case 'replay':s.phase='battle';s.frame=0;s.replay=true;ghostReplay=true;paused=false;break;
 case 'log':return pop('戰鬥紀錄',s.fight.frames.slice(0,s.phase==='battle'?s.frame+1:undefined).map((f,j)=>`<p><b>${j+1}　${f.title}</b><br>${f.log.join(' · ')}</p>`).join(''));
 case 'poster':return poster();
 case 'next':if(s.training){s.phase='lesson';give(card('goo_01'));give(card('goo_01'));getSticker('stk_08')}else tomorrow();break;
 case 'lesson':{let x=team()[0];if(x.id!=='goo_01'){remove(x);give(card('goo_01'),true)}paste(team()[0],s.stash.pop());merge()}break;
 case 'graduate':startGame(newSeed());break;
 case 'end':s=null;home=true;break;
 }
 render()
}
async function poster(){
 let c=document.createElement('canvas');c.width=900;c.height=1600;let g=c.getContext('2d');g.fillStyle='#39239b';g.fillRect(0,0,900,1600);g.fillStyle='#ffffff16';for(let y=0;y<1600;y+=18)for(let x=0;x<900;x+=18)g.fillRect(x,y,4,4);
 g.textAlign='center';g.fillStyle='#ffe22f';g.font='bold 106px sans-serif';g.fillText('卡包怪物',450,172);
 g.fillStyle='white';g.font='bold 54px sans-serif';g.fillText(`${heroes[s.hero-1].name}　·　第 ${s.day} 天　·　${s.wins} 勝`,450,287);
 await Promise.all(team().map(async(x,i)=>{let img=new Image();img.src=art(x.id);await img.decode();let l=(i<3?48:188)+i%3*276,t=i<3?380:860;g.fillStyle='#09090d';g.fillRect(l-6,t-6,262,450);g.fillStyle=color[tier(x)];g.fillRect(l,t,250,12);g.drawImage(img,l,t+12,250,333);g.font='bold 25px sans-serif';g.fillStyle='#fff';g.fillText(C[x.id].name,l+125,t+374,244);g.fillStyle='#ffdf32';g.fillText((x.holo?'✦ ':'')+x.a+'/'+x.h+(x.g?' ⚡':''),l+125,t+403);g.font='bold 16px sans-serif';g.fillText([tag(x)?.name,...x.st.map(id=>S[id].name.replace('貼紙',''))].filter(Boolean).join(' · '),l+125,t+429,240)}));
 g.font='bold 27px sans-serif';g.fillStyle='#fff';g.fillText(heroes[s.hero-1].title+'    ★    '+modes[s.mode],450,338);g.fillText(s.mods.map(i=>mods[i-1].name).join(' · '),450,1380,840);g.fillStyle='#ffdf35';g.fillText('PACK MONSTERS    ★    '+s.seed,450,1490,840);
 try{let png=c.toDataURL();pop('賽季戰報',`<img style="width:100%" src="${png}" alt="賽季戰報"><a class="tiny" download="戰報.png" href="${png}">下載戰報</a>`)}catch{pop('賽季戰報',c.outerHTML);$('canvas').getContext('2d').drawImage(c,0,0)}
}
document.addEventListener('click',e=>{
 if(matching||opening||performance.now()<held)return;
 let b=e.target.closest('[data-act]');if(b&&!b.disabled)action(b.dataset.act);else if(e.target.classList.contains('shade'))action('close')
});
document.addEventListener('change',e=>{if(e.target.id==='race'){page=0;filter=e.target.value;book()}if(e.target.id==='mat'){meta.mat=e.target.value;render()}});
let point,hold,drag,swipe;
document.addEventListener('pointerdown',e=>{
 let b=e.target.closest('[data-ref]');
 if(dialog==='book')swipe=e.clientX;
 if(!b||dialog||home||opening||s.training&&s.phase==='shop')return;
 point={x:e.clientX,y:e.clientY,b,r:b.dataset.ref};let r=point.r;
 if(ref(r))hold=setTimeout(()=>{if(!point||drag)return;held=performance.now()+450;point=null;inspect(r)},185)
});
document.addEventListener('pointermove',e=>{
 if(!point)return;
 let dx=e.clientX-point.x,dy=e.clientY-point.y;
 if(!drag&&Math.hypot(dx,dy)>8){
 clearTimeout(hold);let r=point.r,x=ref(r);
 if(s.phase!=='shop'||!x||r[0]==='h'&&Math.abs(dx)>Math.abs(dy)*1.4){point=null;return}
 drag=point.b.cloneNode(true);drag.className='drag';document.body.append(drag);$('#bin').classList.add('show')
 }
 if(drag){e.preventDefault();drag.style.left=e.clientX+'px';drag.style.top=e.clientY+'px'}
},{passive:false});
function release(e){
 clearTimeout(hold);
 if(swipe!=null&&dialog==='book'&&Math.abs(e.clientX-swipe)>65){page+=e.clientX<swipe?1:-1;book();held=performance.now()+300}swipe=null;
 if(drag){let r=point.r;let bin=$('#bin').getBoundingClientRect();drag.remove();drag=null;held=performance.now()+320;$('#bin').classList.remove('show');if(e.type==='pointerup'){
 let el=document.elementFromPoint(e.clientX,e.clientY),to=el?.closest('[data-ref]')?.dataset.ref;
 if(el?.closest('#bin')||e.clientX>=bin.left&&e.clientX<=bin.right&&e.clientY>=bin.top){inspected=r;action('sell')}
 else if(to){move(r,to);if(!dialog)render()}
 else if(el?.closest('.tray')&&r[0]==='b'){move(r,'h'+s.hand.length);render()}
 }}
 point=null
}
document.addEventListener('pointerup',release);document.addEventListener('pointercancel',release);
document.addEventListener('contextmenu',e=>{if(e.target.closest('button'))e.preventDefault()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dialog)action('close')});
render()


function training(){
 mode=0;startGame('TRAINING');choose(1);s.training=true;s.pack.name='新手改裝包';s.pack.k=1;
 s.pack.cards=['goo_01','arc_03','clk_02'].map((id,i)=>{let x=card(id);x.st.push(['stk_01','stk_03','stk_02'][i]);x.pre=true;return x})
}
function lesson(){
 return `<div class="stage">${screenTopBar('三連閃卡練習')}<div><h2>${s.learned?'進化成功！':'店長送來三連材料'}</h2><p>${s.learned?'現在來挑戰十勝冠軍。':'三張果凍小球，配上一張狙擊鏡貼紙。'}</p></div>
 ${s.learned?details(team()[0]):`<div class="row lesson">${range(3).map(()=>face(cardRef('goo_01'))).join('')}</div>${face('stk_08')}<p>進化後基礎攻血翻倍，保留貼紙，<br>再從其他種族挑一個特技。</p>`}
 ${btn(s.learned?'graduate':'lesson',s.learned?'開始標準錦標賽':'貼上狙擊鏡，合成閃卡','cta')}</div>`
}


// Offline exchange only. Import reconstructs all objects from known records.
function ghostCode(){
 if(!s||s.phase!=='shop'||!team().length||s.training)return '';
 return 'PM4-'+btoa(JSON.stringify([meta.player,s.day,s.hero,s.wins,s.gold,s.opened,s.today,s.food,s.hand.filter(x=>x.kind==='pack').length,s.board.map(x=>x&&[x.id,x.a,x.h,x.trait||'',x.st,x.g||0,x.keys,+!!x.split,x.ate||0,+!!x.pre])]))
}
function readGhost(code){
 if(!/^PM4-[a-zA-Z0-9+/=]{1,4800}$/.test(code))throw Error('陣容碼格式錯誤');
 const data=JSON.parse(atob(code.slice(4)));
 let [player,day,hero,wins,gold,opened,today,food,packs,units]=data;
 const num=(i,n,min=0)=>Number.isInteger(i)&&i>=min&&i<=n;
 if(!/^[A-Z0-9]{5,10}$/.test(player)||!num(day,15,1)||!num(hero,12,1)||!num(wins,day-1)||![gold,opened,today,food,packs].every(v=>num(v,1e6))||!Array.isArray(units)||units.length!==5||!units.some(Boolean))throw Error();
 if(player===meta.player)throw Error('不能匯入自己的陣容');
 let board=units.map((u,i)=>{
 if(!u)return null;
 let [id,a,h,trait,st,g,keys,split,ate,pre]=u;
 if(typeof id!=='string'||!Object.hasOwn(C,id)||!num(a,1e6)||!num(h,1e6,1)||typeof trait!=='string'||trait&&(!Object.hasOwn(T,trait)||T[trait].sourceFaction===C[id].faction)||!num(g,6)||!num(ate,1e5)||!Array.isArray(keys)||keys.length>16||!keys.every(k=>C[id].keywords.includes(k)||['TAUNT','SHIELD','SWIFT'].includes(k))||!Array.isArray(st)||st.length>(trait?3:2)||!st.every((v,j)=>typeof v==='string'&&Object.hasOwn(S,v)&&(S[v].stackable||st.indexOf(v)===j)))throw Error();
 return {u:-1-i,id,a,h,st,trait,holo:!!trait,g,keys,split:!!split,ate,pre:!!pre,bounty:0}
 });
 return {name:'收藏師 '+player,player,day,hero,wins,gold,opened,today,food,packs,units:board}
}
function exchangeDialog(){
 if(!meta.player)meta.player=newSeed();save();let code=ghostCode(),entries=Object.values(meta.ghosts||{});
 pop('幽靈陣容交換',`<p>在商店整編後複製目前陣容。另一台裝置可貼入代碼，在沙盒模式的同一天遇到這支隊伍。</p>
 ${code?`<textarea readonly id="myCode">${code}</textarea>${btn('copyCode',ic('Copy')+'複製第 '+s.day+' 天陣容','tiny')}`:'<p>組好隊伍後，在商店的設定中取得陣容碼。</p>'}
 <p>匯入其他裝置的隊伍</p><textarea id="theirCode" maxlength="4810" placeholder="PM4-…"></textarea>${btn('importCode',ic('Ghost')+'加入對手','tiny')}
 <p>本機已存 ${entries.length} 組。優先遇見匯入的隊伍，連續兩天會避開同一名玩家。資料不會自動上傳。</p>
 ${entries.map(x=>`<div class="line"><b>第 ${x.day} 天　${x.player}</b>${btn('deleteCode:'+x.day+'-'+x.player,'移除','tiny')}</div>`).join('')}`)
}

