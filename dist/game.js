"use strict";
const byId=a=>Object.fromEntries(a.map(x=>[x.id,x])),C=byId(cards),T=byId(traits),S=byId(stickers);
const F={goo:'扭蛋軟泥',clockwork:'發條玩具',dicefolk:'桌遊骰靈',spirit:'舊卡怪談',dragon:'幻彩龍裔',sweet:'零食糖怪',dino:'盒玩恐龍',arcade:'像素街機',neutral:'中立萬用'}, races=Object.keys(F).slice(0,8);
const odds=[[100],[65,35],[50,50],[35,45,20],[30,40,30],[25,35,40],[20,30,35,15],[18,24,33,25],[15,20,30,35],[12,18,28,30,12],[10,15,25,30,20],[10,12,23,30,25]];
const G=['','錯印倍增｜開場攻血加倍，每次主動撞擊後自損 2 血','玻璃雷射｜開場攻擊 ×3，生命變成 1','亂碼瞬移｜開場隨機換位並獲得 +2/+2','碎裂提款機｜死亡 +2 金，開場生命減半','買一送敵｜開場 +4/+4，送敵方一隻 2/2 分身','透支未來｜開場 +5/+5，明日少領 1 金'];
const clone=x=>JSON.parse(JSON.stringify(x)), range=n=>Array.from({length:n},(_,i)=>i), sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const hash=str=>Array.from(String(str)).reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261);
let s=null,meta={book:{},history:[],sound:true,speed:2,rank:0,awards:{},mat:'',fast:false};
function random(){s.rng=(Math.imul(1664525,s.rng)+1013904223)>>>0;return s.rng/4294967296}
const pick=a=>a[Math.floor(random()*a.length)],sample=(a,n)=>{a=a.slice();return range(Math.min(n,a.length)).map(()=>a.splice(Math.floor(random()*a.length),1)[0])};
const mod=n=>s.mods.includes(n), team=()=>s.board.filter(Boolean),all=()=>[...team(),...s.hand.filter(x=>x.id)],has=id=>team().some(x=>x.id===id);
const maxHand=()=>s.hero===9?11:10, slots=x=>2+Number(!!x.holo)+Number(mod(2)), tag=x=>T[x.trait], tier=x=>C[x.id]?.tier||1, faction=x=>C[x.id]?.faction;
const is=(x,f)=>!!x&&(faction(x)===f||['neu_07','neu_26'].includes(x.id)), special=x=>x.holo||x.g||x.pre;
const buff=(x,a,b=a)=>{if(x){x.a+=a;x.h+=b;if(x.max!=null)x.max+=b}};
function addKey(x,k){if(x&&!x.keys.includes(k))x.keys.push(k)}
const rollKey=()=>pick(['TAUNT','SHIELD','SWIFT']);
function card(id){let c=C[id];return {id,u:++s.uid,a:c.atk,h:c.hp,st:[],keys:[...c.keywords],bounty:0}}
const snack=(a,h,name='彩虹軟糖',extra='')=>({kind:'snack',name,a,h,extra}),mini=()=>({kind:'pack',k:1,m:2,n:2,name:'迷你體驗包'}),ticket=(limit=5)=>({kind:'ticket',limit,name:'全息進化券'});
function note(t){s.notes.unshift(t);s.notes.length=Math.min(45,s.notes.length)}
function earn(n){s.gold+=n;if(s.gold>=30&&s.hero===9&&!s.ultimate){s.prize=true;s.ultimate=true}}
function getSticker(id){if(s.stash.length<3)s.stash.push(id);else{earn(1);note('貼紙欄已滿，'+S[id].name+' 換成 1 金')}}
function sticker(lo=1,hi=5){return pick(stickers.filter(v=>v.tier>=lo&&v.tier<=hi)).id}
function record(x,champ=false){let b=meta.book[x.id]??={traits:[]};if(x.g||x.pre)b.rare=true;if(x.holo){b.holo=true;if(x.trait&&!b.traits.includes(x.trait))b.traits.push(x.trait)}if(champ)b.champ=true}
function give(x,deploy=false){
 if(typeof x==='string')return getSticker(x);
 if(x.id)record(x);
 if(x.id&&(deploy||s.hand.length>=maxHand())&&team().length<5)s.board[s.board.indexOf(null)]=x;
 else if(s.hand.length<maxHand())s.hand.push(x);
 else {earn(x.id?value(x):1);note('空間不足，已回收 '+(C[x.id]?.name||x.name))}
}
function luck(board=team(),hero=s.hero){return (hero===2?1:0)+(mod(3)?2:0)+sum(board,x=>(x.trait==='ht_dic_1'?2:0)+(x.silent?0:({dic_01:1,dic_06:2,dic_11:1,dic_17:2,dic_18:2,neu_03:1}[x.id]||0)))}
const chance=(p,L=luck())=>random()<Math.min(.95,p+L*.10);
function newRun(mode,seed,mods=[],gold=0,honor=28){
 s={mode,seed,mods:mods.slice(),rng:hash(seed),uid:0,day:1,wins:0,gold,honor:mods.includes(10)?15:honor,goal:mods.includes(10)?7:10,limit:mods.includes(10)?11:15,hand:[],stash:[],board:Array(5).fill(null),notes:[],queue:[],opened:0,kills:0,dry:0,pity:0,fed:0,phase:'heroes',record:[],evo:[],debt:0};
 s.choices=sample(range(12).map(i=>i+1),3)
}
function choose(h){
 s.hero=h;morning();if(mod(6))give(ticket(3));
 if(h===9){earn(2);give(pack(2,1));return}
 if(h===7||h===8)earn(h-6);
 let a=range(3).map(()=>card(pick(cards.filter(x=>x.tier===1)).id));
 if(h===2&&chance(.5,0))a[0]=card(pick(cards.filter(x=>x.tier===2)).id);
 if(h===3)a[0]=card(pick(cards.filter(x=>x.tier===1&&x.keywords.some(k=>['DEATHRATTLE','SPLIT'].includes(k)))).id);
 if(h===4)a[2]=snack(1,2,'水果糖');
 if(h===5)a[2]=sticker(1,1);
 if(h===6)a[1]=card(a[0].id);
 if(h===10)a[0]=card(pick(cards.filter(x=>x.tier===1&&(x.atk>=3||x.keywords.includes('SWIFT')||x.keywords.includes('SLAY')))).id);
 s.pack={kind:'pack',starter:true,name:heroes[h-1].starterPack.split('（')[0],k:[1,6].includes(h)?2:[4,5].includes(h)?3:1,n:3,cards:a,m:2};s.phase='pack'
}
function morning(){
 s.phase='shop';s.used=false;s.today=0;s.refresh=0;s.bought=0;s.food=0;s.pasted=0;s.sold=0;
 let interest=Math.floor(s.gold/10),base=mod(7)?8:5,bonus=sum(s.hand,x=>x.id==='neu_05'?(x.holo?2:1):0);
 for(let x of team()){x.shares=0;if(x.id==='neu_03'&&chance(.3))bonus++;if(x.id==='drg_13')give(mini())}
 s.income=base+interest+bonus-s.debt;earn(Math.max(0,s.income));note('第 '+s.day+' 天　收入 '+s.income+' 金，含利息 '+interest+'、怪物 '+bonus+'、透支 −'+s.debt);s.debt=0;
 if(interest>=5)meta.awards.rich=true;
 if(s.hero===4&&s.day%2)give(snack(2,2,'驚喜軟糖'));
 if(mod(8))give(mini());while(s.gifts>0){give(pack(2,2));s.gifts--}
 shelf()
}
function pack(m,k,r=[]){return {kind:'pack',m,k,r,n:m===5?2:2*k+1,cost:m===5?5:1+m*k,name:m===5?'異能貼紙包':m===2?'一般卡包':m===3?r.map(f=>F[f].slice(-2)).join('×'):F[r[0]]+'包'}}
function shelf(){
 const types=sample([2,3,4,5,6],3);
 s.shop=types.map(m=>pack(m===6?4:m,m===5?1:pick(s.day===1?[1]:s.day<4?[1,2]:[1,2,3]),m===6?['neutral']:m===4?[pick(races)]:m===3?sample(races,2):[]))
}
const price=p=>Math.max(2,p.cost-Number(mod(1))+Number(mod(7))-Number(s.hero===6&&!s.bought));
const reroll=()=>Math.max(0,s.refresh-Number(has('neu_16')));
function charge(x,n){x.q=(x.q||0)+1;if(x.q>=n){x.q-=n;return true}return false}
function bingo(){for(let x of team())if(x.id==='dic_15'&&charge(x,3))team().forEach(y=>buff(y,1,2))}
function refresh(){if(s.gold<reroll())return false;s.gold-=reroll();s.refresh++;bingo();shelf();return true}
function variant(x,force=false){
 let m=(mod(3)?2:1)*(has('neu_21')?1.5:1),r=random(),g=mod(5)?.2:m*(s.day<6?.03:.05);
 if(r<g)x.g=pick([1,2,3,4,5,6]);else if(force||r<g+m*(s.day<6?.1:.15)){x.pre=true;x.st.push(sticker(1,2))}
}
function contents(p,preview=false){
 if(p.m===5)return sample(stickers,2).map(x=>x.id);
 let w=odds[Math.min(s.day,12)-1],top=w.length;
 let a=range(p.n).map(i=>{
 let n=random()*100,t=w.findIndex(v=>(n-=v)<0)+1;
 if(!i&&(s.dry>=3||s.day===2&&!s.day2))t=top;
 let race=p.m===2?null:random()<.2?'neutral':pick(p.r);
 let c=pick(cards.filter(x=>x.tier===t&&(!race||x.faction===race)));return card(c.id)});
 return sample(a,a.length)
}
function purchase(i,free=false){
 let p=s.shop[i];if(!p||(!free&&s.gold<price(p)))return false;
 if(!free)s.gold-=price(p);s.bought++;s.shop[i]=null;p.paid=true;
 team().filter(x=>x.id==='neu_26').forEach(x=>buff(x,2));s.queue.push(p);return true
}
function nextPack(){if(s.queue.length){s.pack=s.queue.shift();s.phase='pack'}else{s.pack=null;s.phase='shop'}}
function hatch(x){if(!x.hatch){x.hatch=true;x.a=6;x.h=6;x.keys=['SHIELD'];note('燙金龍蛋孵化為 6/6 聖盾幻彩龍')}}
function openPack(){
 let p=s.pack;if(!p||s.phase!=='pack')return;
 if(!p.cards)p.cards=contents(p);
 if(s.extra&&p.m!==5){p.cards.push(contents({...p,n:1})[0]);p.k++;p.n++;s.extra=false}
 if(p.m!==5){
 let a=p.cards.filter(x=>x.id),top=odds[Math.min(11,s.day-1)].length;
 if(!p.starter){if((s.dry>=3||s.day===2&&!s.day2)&&!a.some(x=>tier(x)===top)){let x=pick(a);Object.assign(x,card(pick(cards.filter(c=>c.tier===top&&c.faction===faction(x))).id))}
 if(s.day===2)s.day2=true;s.dry=a.some(x=>tier(x)===top)?0:s.dry+1}
 let lucky=s.hero===2&&chance(.25);
 for(let x of a){if(!s.training)variant(x,s.pity>=11||lucky);lucky=false;s.pity=special(x)?0:s.pity+1}
 }
 s.opened++;s.today++;if(s.opened>=25)meta.awards.packs=true;
 if(s.hero===1&&s.opened%3===0)s.extra=true;
 bingo();
 for(let x of team()){
 if(x.trait==='ht_drg_1')buff(x,2);
 if(x.id==='drg_01')buff(x,1);
 if(x.id==='drg_06'&&charge(x,3))hatch(x);
 if(x.id==='drg_10'&&p.paid)buff(x,p.n>=7?2:1);
 if(x.id==='drg_15'&&p.n>=5)buff(x,2);
 if(x.id==='drg_16'&&p.n>=7)team().filter(y=>is(y,'dragon')).forEach(y=>{buff(y,3);addKey(y,rollKey())})
 }
 s.selected=p.k===p.cards.length?range(p.k):[];s.phase='pick'
}
function accept(){
 if(s.phase!=='pick'||s.selected.length!==s.pack.k)return;
 for(let i of s.selected){
 let x=s.pack.cards[i];
 if(x.id&&team().length===5&&s.hand.length>=maxHand()&&sum(all().filter(y=>y.id===x.id&&!y.holo),y=>y.pair?2:1)>=2){s.hand.push(x);record(x);merge()}else give(x,true);if(x.id==='goo_13'&&chance(.5))give(card(x.id))
 }
 nextPack();merge();if(s.training){s.gold=0;s.shop=[null,null,null];note("練習賽　·　點下方開戰，看看怪物如何出手")}
}
function evolve(x,materials=[x]){
 let c=C[x.id];x.a=c.holoBaseAtk+sum(materials,y=>y.a-c.atk);x.h=c.holoBaseHp+sum(materials,y=>y.h-c.hp);x.holo=true;
 x.bounty=sum(materials,y=>y.bounty);x.keys=[...new Set(materials.flatMap(y=>y.keys))];x.g=materials.find(y=>y.g)?.g;x.pre=materials.some(y=>y.pre);delete x.pair;
 const arr=materials.flatMap(y=>y.st);x.st=[];
 for(let id of arr)if(x.st.length<slots(x)&&(!x.st.includes(id)||S[id].stackable))x.st.push(id);else getSticker(id);
 let opts=sample(races.filter(f=>f!==c.faction),3).map(f=>pick(traits.filter(t=>t.sourceFaction===f)).id);
 s.evo.push({u:x.u,opts});record(x)
}
function remove(x){let i=s.board.indexOf(x);if(i>=0)s.board[i]=null;else if(s.hand.includes(x))s.hand.splice(s.hand.indexOf(x),1)}
function merge(){
 for(let x of all()){
 let group=all().filter(y=>!y.holo&&y.id===x.id);
 let pieces=group.flatMap(y=>y.pair?[y,y.pair]:[y]);if(pieces.length<3)continue;
 let [a,b,c]=pieces;for(let y of [b,c]){remove(y);if(y.pair&&!pieces.slice(0,3).includes(y.pair))give(y.pair)}
 evolve(a,[a,b,c]);return merge()
 }
}
function stamp(id){let e=s.evo[0];if(!e?.opts.includes(id))return;let x=all().find(y=>y.u===e.u);x.trait=id;record(x);s.evo.shift()}
const value=x=>!x.id?1:(x.holo?2:1)+x.st.length+x.bounty+Number(x.id==='neu_01');
function sell(x){remove(x);if(x.pair)give(x.pair);earn(value(x));s.sold++;if(x.id==='clk_01')getSticker(sticker(1,1));if(x.id==='swt_01')give(snack(1,2,'水果糖'))}
function paste(x,id,replace=-1){
 if(x.st.includes(id)&&!S[id].stackable)return false;
 if(x.st.length>=slots(x)&&replace<0)return false;
 if(replace>=0)x.st.splice(replace,1);
 x.st.push(id);s.pasted++;if(s.hero===5)buff(x,1);if(x.id==='clk_07')buff(x,1,2);
 for(let y of team())if(y.id==='clk_09')team().filter(z=>is(z,'clockwork')).forEach(z=>buff(z,1,2));return true
}
function feed(x,f){
 let n=team().filter(y=>y.id==='swt_15').length+Number(s.hero===4&&chance(.5)),m=x.trait==='ht_swt_1'?2:1,a=(f.a+n)*m,b=(f.h+n)*m;
 buff(x,a,b);x.ate=(x.ate||0)+1;s.fed++;s.food++;
 if(f.extra==='key')addKey(x,rollKey());if(f.extra==='shield'&&chance(.3))addKey(x,'SHIELD');
 if(x.id==='swt_02')buff(x,0,2);
 if(x.id==='swt_07')buff(s.board[s.board.indexOf(x)-1],a>>1,b>>1);
 for(let y of team()){
 if(y.trait==='ht_swt_2')team().forEach(z=>buff(z,1));
 if(y.id==='swt_10')team().filter(z=>is(z,'sweet')).forEach(z=>buff(z,1));
 if(y.id==='swt_14'&&!is(x,'sweet')&&(y.shares||0)<2){y.shares=(y.shares||0)+1;buff(y,a,b);earn(1)}
 if(y.id==='swt_18'&&charge(y,3))give(snack(4,4,'終極金糖','key'))
 }
}
function dusk(){
 for(let round=0;round<(has('neu_20')?2:1);round++)for(let x of team()){
 let a=team(),i=s.board.indexOf(x),l=s.board[i-1],r=s.board[i+1],packs=s.hand.filter(y=>y.kind==='pack').length,n=new Set(a.map(faction)).size;
 if(x.trait==='ht_goo_2'||x.id==='goo_05'){
 let y=s.hand.findLast(y=>y.id);if(y){remove(y);if(y.pair)give(y.pair);if(x.trait==='ht_goo_2')buff(x,y.a,y.h);else {buff(x,y.a>>1,y.h>>1);if(y.st.length&&chance(.5)){let st=pick(y.st);if(x.st.length<slots(x)&&(!x.st.includes(st)||S[st].stackable))x.st.push(st)}}note(C[x.id].name+' 吞噬了 '+C[y.id].name)}
 }
 if(x.trait==='ht_drg_2'&&chance(.5))give(mini());if(x.trait==='ht_swt_1')give(snack(4,4,'全息巨糖'));
 switch(x.id){
 case 'goo_02':if(x.h===Math.min(...a.map(y=>y.h)))buff(x,1);break;
 case 'goo_18':{let y=pick(a.filter(z=>!z.keys.includes('SPLIT')&&!z.split));if(y)y.split=true}break;
 case 'clk_06':sample(a.filter(y=>y.st.length),2).forEach(y=>buff(y,1));break;
 case 'clk_15':if(s.pasted)getSticker(sticker(2,2));break;
 case 'clk_17':getSticker(sticker(2,4));buff(x,x.st.length);break;
 case 'dic_07':buff(pick([l,x,r].filter(Boolean)),2,1);if(chance(.15))earn(1);break;
 case 'dic_10':if(chance(.35))give(mini());break;
 case 'spi_08':buff(x,Math.min(3,s.sold),0);break;
 case 'drg_05':for(let j=0;j<packs;j++)sample(a,2).forEach(y=>buff(y,1,2));break;
 case 'drg_06':x.nights=(x.nights||0)+1;if(x.nights>=2)hatch(x);break;
 case 'drg_08':a.filter(special).forEach(y=>buff(y,1));break;
 case 'swt_04':if(s.food)buff(x,1);break;
 case 'swt_06':give(pick([snack(2,0,'跳跳糖'),snack(0,3,'汽水糖')]));break;
 case 'swt_09':{let b=2+Math.floor(s.fed/4);give(snack(b,b))}break;
 case 'swt_13':give(snack(3,3,'法式馬卡龍','shield'));break;
 case 'swt_16':a.forEach(y=>feed(y,snack(2,2)));break;
 case 'din_07':a.filter(y=>y.h>=5).forEach(y=>buff(y,0,2));break;
 case 'neu_02':buff(r,1,0);break;
 case 'neu_09':if(l&&r&&faction(l)!==faction(r)){buff(l,1);buff(r,1)}break;
 case 'neu_17':buff(x,n);break;
 case 'neu_23':a.forEach(y=>buff(y,2*n));break;
 case 'neu_24':s.gifts=(s.gifts||0)+1;getSticker(sticker(3,3));break
 }
 }
 s.debt=team().filter(x=>x.g===6).length
}
