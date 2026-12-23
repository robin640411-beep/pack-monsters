"use strict";
// Each seed defines 40 distinct contenders for each day, independent of player strength.
function opponent(day,n){
 const [seed,uid]=[s.rng,s.uid];s.rng=hash('4.0.0/'+day+'/'+n);
 const w=odds[Math.min(day,12)-1],fav=races[n%8],count=Math.min(5,day+1+Number(day>1&&n%3===0)-Number(day===1&&n%5===0));
 let units=range(count).map((i)=>{
 let r=random()*100,t=w.findIndex(v=>(r-=v)<0)+1;
 let x=card(pick(cards.filter(c=>c.tier===t&&(i%2||c.faction===fav))).id);
 x.u=-1-i;
 if(day>=5&&i===0&&n%4<=Math.floor((day-5)/4)){
 x.holo=true;x.trait=pick(traits.filter(y=>y.sourceFaction!==faction(x))).id;buff(x,x.a,x.h)
 }
 if(day>2)buff(x,Math.floor(random()*day*.57),Math.floor(random()*day*.57));
 if(random()<.08+day*.025)x.st.push(sticker(1,Math.min(4,w.length)));
 return x
 });
 s.rng=seed;s.uid=uid;
 return {n,name:['薄荷','深夜','彗星','閃電','琥珀','霓虹','月光','幸運'][n%8]+['店長','收藏家','玩家','獵人','博士'][Math.floor(n/8)],hero:1+n%12,units,day}
}
function battle(ghost){
 let damage={},uid=50000,B=[s.board.map(x=>x&&clone(x)),clone(ghost.units)],frames=[],messages=[],dead=[[],[]],out=[[],[]],jobs=[],ops=0,strikes=0;
 const sides=[s.hero,ghost.hero],row=d=>B[d].filter(x=>x&&x.h>0),friends=x=>row(x.d),foes=x=>row(1-x.d),pow=x=>x.silent||x.token&&!x.native?'':x.id,hasKey=(x,k)=>!x.silent&&x.keys.includes(k)||tag(x)?.keywords.includes(k),race=(x,f)=>x&&(mod(9)||is(x,f)),st=(x,n)=>x.st.filter(j=>j===stickers[n-1].id).length;
 const best=(a,f)=>a.slice().sort((x,y)=>f(y)-f(x))[0],ally=(x,n)=>B[x.d][x.pos+n],near=x=>[ally(x,-1),ally(x,1)].filter(y=>y&&y.h>0),luckOf=x=>luck(friends(x),sides[x.d]),test=(x,p)=>chance(p,luckOf(x));
 const name=x=>x.label||C[x.id].name, say=t=>{if(messages.length<12)messages.push(t)},many=(a,n,m=n)=>a.forEach(y=>{if(y.h>0)buff(y,n,m)}),shield=x=>{if(x)x.shield=true},heal=(x,n)=>{if(x?.h>0)x.h=Math.min(x.max,x.h+n)};
 const orig=x=>x.d===0&&team().find(y=>y.u===x.u),perm=(x,a,h=a)=>{if(!x)return;buff(orig(x),a,h);if(x.h>0)buff(x,a,h)};
 function prize(x,n){if(!x.d){earn(n);say('獲得 '+n+' 金')}}
 function gift(x,y){if(!x.d){give(y);say('獲得 '+(y.name||S[y]?.name||'獎勵'))}}
 function init(x,d,pos){x.d=d;x.pos=pos;x.max=x.h;x.shield=!!hasKey(x,'SHIELD');x.q=x.q||0;x.actions=0;return x}
 B.forEach((a,d)=>{while(a.length<5)a.push(null);a.forEach((x,i)=>x&&init(x,d,i))});
 function snap(title,from,to){frames.push({title,log:messages.splice(0),from:from?.u,to:to?.u,B:clone(B),damage});damage={}}
 function spawn(x,id,a,h,keys=[],labels='分身',attrs={}){
 let d=x.d,i=B[d][x.pos]?B[d].indexOf(null):x.pos;if(i<0||ops++>850)return;
 let y=init({id,u:uid++,keys:[...keys],a:Math.max(0,a),h:Math.max(1,h),st:[],label:labels,token:true,...attrs},d,i);
 B[d][i]=y;say('召喚 '+labels);
 for(let z of friends(x)){
 if(pow(z)==='goo_09')buff(y,2);
 if(pow(z)==='goo_13'&&id.startsWith('goo'))buff(y,1);
 if(pow(z)==='goo_15'&&charge(z,3))many(friends(x),2)
 }return y
 }
 const bolt=(x,n,y=pick(foes(x)))=>{if(y)jobs.push(()=>hit(x,y,n))},area=(x,a,n)=>a.forEach(y=>bolt(x,n,y));
 function trigger(x){
 for(let y of friends(x)){
 if(pow(y)==='dic_16'&&charge(y,3)){
 let r=pick([0,1,2]);if(!r)many(friends(x),3);if(r===1)bolt(y,10);if(r===2)gift(y,mini())
 }
 if(y.trait==='ht_dic_2'&&charge(y,3)){many(friends(x),3);if(test(y,.5))gift(y,mini())}
 }}
 function dice(x,n=6){
 let l=luckOf(x),v=Math.max(...range(Math.min(4,1+(l>>1)+Number(l%2&&random()<.5))).map(()=>1+Math.floor(random()*n)));
 say(name(x)+' 擲出 '+v);trigger(x);
 if(v===n)for(let y of friends(x))if(pow(y)==='dic_11')many(friends(x).filter(z=>race(z,'dicefolk')),2);
 return v
 }
 function breakShield(y){
 y.shield=false;say(name(y)+' 破盾');
 if(y.trait==='ht_clk_1'&&!y.refill){y.refill=true;bolt(y,6);shield(y)}
 for(let z of friends(y)){
 if(pow(z)==='clk_14'&&charge(z,2))shield(pick(friends(y).filter(v=>!v.shield)));
 if(pow(z)==='clk_16'){bolt(z,5);buff(z,2,0)}
 }}
 function hurt(y,x){
 let a=friends(y),dinos=a.filter(z=>race(z,'dino'));
 for(let z of a)if(pow(z)==='din_11'&&charge(z,2))perm(pick(dinos),1,2);
 if(y.trait==='ht_din_1'){many([y],4,2);bolt(y,4)}
 switch(pow(y)){
 case 'goo_04':if(!y.bubble&&a.length<5)y.bubble=!!spawn(y,'goo_01',1,1,[],'氣泡軟泥');break;
 case 'goo_11':many(sample(a.filter(z=>race(z,'goo')),1),2);break;
 case 'dic_04':if(!y.fired){y.fired=true;bolt(y,dice(y,4))}break;
 case 'swt_12':{let z=pick(a);if(z)buff(z,race(z,'sweet')?3:2)}break;
 case 'din_01':many([y],2,0);break;
 case 'din_02':if(x!==y)bolt(y,1,x);break;
 case 'din_05':bolt(y,2);break;
 case 'din_09':many(dinos,1,2);break;
 case 'din_13':many([y],3,1);bolt(y,3);break;
 case 'din_15':if((y.babies||0)<2&&spawn(y,'din_04',4,4,['OVERKILL'],'小恐龍'))y.babies=(y.babies||0)+1;break;
 case 'din_16':if(!y.rage){y.rage=true;y.a*=2;heal(y,Math.ceil(y.max/2))}break;
 case 'din_17':many(a,3);bolt(y,4,best(foes(y),v=>v.h));break
 }}
 function loss(x,y,n,exec=false){
 if(!y||y.h<=0||n<=0)return;
 damage[y.u]=(damage[y.u]||0)+n;y.h-=n;
 if(y.h<=0&&st(y,16)&&!y.saved&&!exec){y.h=1;y.saved=true;say('不死護符鎖血')}
 if(y.h>0&&y.h*2<y.max&&st(y,20)&&!y.rewind){y.h=y.max;y.rewind=true;say('時光回溯')}
 if(y.h<=0)y.killer=x.u;
 jobs.push(()=>hurt(y,x))
 }
 function hit(x,y,n,physical=false,primary=false){
 if(!y||y.h<=0||n<=0||++ops>850)return;
 if(!physical&&st(y,15)&&!y.mirror&&x.d!==y.d){y.mirror=true;bolt(y,n,x);say('魔鏡反射');return}
 if(y.shield&&!st(x,9)){breakShield(y);return}
 let exec=physical&&st(x,23)&&y.h<y.max*.4;
 n=(exec?2*n:n)+(y.mark?2:0);
 if(st(y,24))n=Math.min(n,Math.ceil(y.max*.35));
 n=Math.max(1,n-st(y,1)*2);
 let l=ally(y,-1),link=st(y,12)&&ally(y,1)||l&&st(l,12)&&l;
 if(link?.h>0){n=Math.floor(n/2);loss(x,link,n)}
 if(!n)return;
 let excess=n-y.h;
 if(st(x,5))y.mark=true;
 loss(x,y,physical&&st(x,19)?Math.max(n,y.h):n,exec);
 if(physical){
 if(st(x,14)){y.silent=true;y.shield=false}
 if(st(x,7)&&!x.frost){x.frost=true;y.frozen=true}
 if(st(x,13)&&primary)near(y).forEach(z=>jobs.push(()=>hit(x,z,Math.floor(x.a/2),true)));
 if(st(x,3))heal(x,3);
 if(st(y,2))bolt(y,2*st(y,2),x);
 if(excess>0&&hasKey(x,'OVERKILL')&&pow(y)!=='neu_19'){
 bolt(x,excess);say('踐踏 '+excess);
 if(pow(x)==='din_06')many([x],2);
 if(pow(x)==='drg_11'&&race(ally(x,1),'dragon'))many([ally(x,1)],3);
 for(let z of friends(x))if(pow(z)==='din_14'&&(z.tramples||0)<3){z.tramples=(z.tramples||0)+1;perm(x,1)}
 }}
 }
 function score(x){
 for(let z of friends(x))if(pow(z)==='arc_18'&&charge(z,4)){many(friends(x),3);if(test(z,.25))gift(z,mini())}
 }
 function slay(x){
 score(x);let a=friends(x),l=ally(x,-1);
 if(l&&pow(l)==='arc_08')many([l],2);
 for(let z of a)if(pow(z)==='arc_10'&&charge(z,2)&&(z.cash||0)<3){z.cash=(z.cash||0)+1;prize(z,1)}
 if(x.trait==='ht_arc_1'){perm(x,3);if((x.coins||0)<2){x.coins=(x.coins||0)+1;prize(x,2)}}
 x.k=(x.k||0)+1;
 switch(pow(x)){
 case 'goo_08':if(!x.d)buff(pick(s.hand.filter(y=>y.id)),1,2);break;
 case 'dic_08':if(test(x,.4))prize(x,2);break;
 case 'arc_01':many([x],2);break;
 case 'arc_02':if(x.k===1)prize(x,1);break;
 case 'arc_05':if(x.k<=2)perm(x,1);break;
 case 'arc_09':if(x.k===1)shield(x);break;
 case 'arc_13':if(x.k<=2)a.filter(z=>race(z,'arcade')).forEach(z=>perm(z,1));break;
 case 'arc_16':perm(x,3);area(x,foes(x),3);break;
 case 'neu_10':if(orig(x))orig(x).bounty+=x.holo?2:1;break;
 case 'neu_14':if(!x.drop&&test(x,.5)){x.drop=true;gift(x,sticker())}break
 }}
 function death(x){
 let a=friends(x),b=foes(x),r=ally(x,1),z=pick(a);
 if(x.split)spawn(x,'goo_01',2,2,[],'軟泥');
 if(x.trait==='ht_goo_1')for(let i=0;i<2;i++)spawn(x,'goo_01',Math.ceil(x.a/2),Math.ceil(x.max/2),[],'全息分身');
 if(x.trait==='ht_spi_1')area(x,b,5);
 switch(pow(x)){
 case 'goo_01':spawn(x,x.id,1,1,[],'小軟泥');break;
 case 'goo_06':many(near(x),2);break;
 case 'goo_07':for(let i=0;i<2;i++)spawn(x,'goo_01',1,1,[],'果凍丁');break;
 case 'goo_14':for(let i=0;i<2;i++)spawn(x,'goo_02',2,2,['TAUNT'],'嘲諷軟泥',{st:i?[]:x.st.slice()});break;
 case 'goo_16':for(let i=0;i<2;i++)spawn(x,'goo_02',4,4,['TAUNT'],'軟泥護衛');break;
 case 'goo_18':for(let i=0;i<3;i++)spawn(x,'goo_01',3,3,[],'星雲軟泥');break;
 case 'clk_03':if(race(r,'clockwork'))many([r],2,1);break;
 case 'dic_02':if(z)buff(z,dice(x,4),0);break;
 case 'dic_09':{let t=2;for(let i=0;i<Math.floor(luckOf(x)/2);i++)if(random()<.35)t++;let c=pick(cards.filter(c=>c.tier===Math.min(t,5)));spawn(x,c.id,c.atk,c.hp,c.keywords,c.name,{native:true})}break;
 case 'spi_01':bolt(x,2);break;
 case 'spi_02':buff(a.at(-1),2,1);break;
 case 'spi_03':spawn(x,x.id,2,1,[],'碎紙幽靈');break;
 case 'spi_04':{let e=pick(b);if(e)e.a=Math.max(1,e.a-2)}break;
 case 'spi_07':if(dead[1-x.d].length)prize(x,1);break;
 case 'spi_10':if(test(x,.5)){let e=pick(ghostPool[1-x.d].filter(v=>tier(v)<=3));if(e)spawn(x,e.id,e.a,e.max,e.keys,name(e),{native:true})}break;
 case 'spi_11':shield(best(a,y=>y.a));break;
 case 'spi_12':if(z)z.st.push(...x.st);break;
 case 'spi_14':area(x,b,3);break;
 case 'spi_16':for(let e of sample(dead[x.d].filter(v=>v!==x),2))spawn(x,e.id,Math.ceil(e.a/2),Math.ceil(e.max/2),[...e.keys,'SWIFT'],name(e),{native:true});break;
 case 'swt_03':buff(z,2,0);bolt(x,1);break;
 case 'swt_05':if(!x.cream){x.cream=true;gift(x,snack(2,2,'奶油夾心'))}break;
 case 'arc_04':{let e=a.find(v=>race(v,'arcade'));heal(e,4);buff(e,1)}break;
 case 'arc_15':{let e=best(a,v=>v.a);if(e)e.revive=true}break;
 case 'neu_04':shield(r);break
 }
 for(let y of a)if(pow(y)==='spi_18'&&charge(y,2)){bolt(y,6);many(a,2)}
 }
 const ghostPool=B.map(a=>a.filter(Boolean));
 function settle(){
 while(ops++<850){
 while(jobs.length&&ops++<850)jobs.shift()();
 let fallen=B.flat().filter(x=>x&&x.h<=0);if(!fallen.length)break;
 for(let x of fallen){B[x.d][x.pos]=null;dead[x.d].push(x)}
 for(let x of fallen){
 let a=friends(x),d=x.d; say(name(x)+' 退場');
 let k=[...foes(x),...dead[1-d]].find(y=>y.u===x.killer);
 if(k){if(!k.d)s.kills++;slay(k);if(friends(k).some(y=>pow(y)==='arc_17'))slay(k)}
 for(let y of a){
 if(pow(y)==='spi_06')buff(y,1,2);
 if(pow(y)==='goo_17'&&(y.absorb||0)<3){y.absorb=(y.absorb||0)+1;perm(y,Math.min(5,Math.ceil(C[x.id].atk*.2)),Math.min(5,Math.ceil(C[x.id].hp*.2)))}
 }
 if(x.g===4)prize(x,2);
 if(!x.back&&(x.trait==='ht_arc_2'||x.revive)){let f=x.trait==='ht_arc_2'?1:.5;B[d][x.pos]={...x,h:Math.ceil(x.max*f),a:Math.ceil(x.a*f),back:true,killer:null};say('1-UP 續關')}
 let first=sides[d]===3&&dead[d][0]===x,hasDR=x.split||hasKey(x,'DEATHRATTLE')||hasKey(x,'SPLIT')||x.trait==='ht_spi_1'||pow(x)==='goo_16';
 if(first&&!hasDR)spawn(x,'spi_01',2,2,[],'卡套幽靈');
 if(hasDR){let times=1+Number(first)+Number(mod(4))+sum(a,v=>Number(pow(v)==='spi_09')+Number(v.trait==='ht_spi_1'));while(times-->0)death(x)}
 }
 for(let d of [0,1])while(out[d].length&&dead[d].length>=2&&B[d].includes(null)){let x=out[d].shift();x.pos=B[d].indexOf(null);B[d][x.pos]=x}
 }}
 function exchange(a,b){if(!a||!b)return;[B[a.d][a.pos],B[b.d][b.pos]]=[b,a];[a.pos,b.pos]=[b.pos,a.pos]}
 function start(x){
 let a=friends(x),b=foes(x),e=B[1-x.d][x.pos],high=best(b,tier),z=pick(a),packs=x.d?ghost.packs??Math.floor(s.day/4):s.hand.filter(y=>y.kind==='pack').length,opened=x.d?ghost.opened??s.day+1:s.opened;
 if(x.g===1)buff(x,x.a,x.h);if(x.g===2){x.a*=3;x.h=x.max=1}
 if(x.g===3){exchange(x,z);buff(x,2)}if(x.g===4)x.h=x.max=Math.ceil(x.h/2);
 if(x.g===5){buff(x,4);if(b.length)spawn(b[0],x.id,2,2,[],'錯印分身')}if(x.g===6)buff(x,5);
 if(st(x,6))exchange(b[0],b.at(-1));
 if(st(x,21)&&e)[x.a,e.a]=[e.a,x.a];
 if(st(x,22)&&b.length){let y=best(b,v=>v.a);B[y.d][y.pos]=null;out[y.d].push(y);say('放逐 '+name(y))}
 if(x.trait==='ht_clk_2')near(x).forEach(y=>y.st.push(...x.st));
 if(x.trait==='ht_spi_2'&&high){if(high.st.length)x.st.push(high.st.pop());buff(x,high.a>>1,0)}
 if(x.trait==='ht_drg_1')bolt(x,Math.min(18,opened));
 if(x.trait==='ht_drg_2')many(a,packs*3);
 if(x.trait==='ht_din_2'){area(x,[...a,...b],1);many(a,2);a.forEach(y=>addKey(y,'OVERKILL'))}
 switch(pow(x)){
 case 'goo_12':{let g=a.filter(y=>race(y,'goo')),v=Math.ceil(sum(g,y=>y.h)/g.length);g.forEach(y=>y.h=y.max=v+2)}break;
 case 'goo_16':buff(x,3*a.filter(y=>race(y,'goo')||hasKey(y,'SPLIT')).length);break;
 case 'clk_04':buff(a.find(y=>race(y,'clockwork')),2,0);break;
 case 'clk_10':buff(x,2*x.st.length,0);break;
 case 'clk_11':a.filter(y=>y.shield).forEach(()=>bolt(x,2));break;
 case 'clk_12':buff(x,0,4*x.st.length);break;
 case 'clk_13':ally(x,-1)?.st.push(...x.st);break;
 case 'dic_03':test(x,.5)?many(a,1):buff(x,2);trigger(x);break;
 case 'dic_12':{let k=rollKey();addKey(x,k);if(k==='SHIELD')shield(x);buff(x,2)}break;
 case 'dic_13':sample(a,2).forEach(y=>y.st.push(sticker()));break;
 case 'dic_17':for(let i=0;i<2;i++){let n=4+luckOf(x);random()<.5?area(x,b,n):many(a,n);trigger(x)}break;
 case 'spi_05':if(e)x.a=e.a;break;
 case 'spi_15':{let v=a.find(y=>hasKey(y,'DEATHRATTLE'));if(v)death(v)}break;
 case 'spi_17':if(high){x.keys=high.keys.slice();x.st.push(...high.st);x.shield=high.shield;buff(x,3)}break;
 case 'drg_02':bolt(x,1);break;
 case 'drg_03':if(x.holo||x.st.length)buff(x,2);break;
 case 'drg_04':buff(x,0,packs*2);break;
 case 'drg_09':bolt(x,Math.min(12,opened));break;
 case 'drg_12':sample(a.filter(y=>race(y,'dragon')),packs).forEach(shield);break;
 case 'drg_14':buff(x,Math.floor((x.d?ghost.gold??s.day:s.gold)/3));break;
 case 'drg_17':many(a,3*a.filter(special).length);break;
 case 'drg_18':if(opened>=12){a.filter(y=>race(y,'dragon')).forEach(shield);area(x,b,5)}break;
 case 'swt_08':if(x.ate>=2)buff(x,3,0);break;
 case 'din_03':for(let y of [x,ally(x,1)])if(y){buff(y,2,1);bolt(x,1,y)}break;
 case 'din_08':many(a.filter(y=>race(y,'dino')),2);area(x,a,1);break;
 case 'din_18':a.forEach(y=>addKey(y,'OVERKILL'));area(x,[...a,...b],1);break;
 case 'arc_11':{let g=near(x);many(g,g.filter(y=>hasKey(y,'SWIFT')).length===2?4:2)}break;
 case 'arc_17':a.slice(0,2).forEach(y=>addKey(y,'SWIFT'));break;
 case 'neu_06':bolt(x,1,a[0]);if(b.length)bolt(x,1,b[0]);break;
 case 'neu_08':bolt(x,1,pick(b.filter(y=>y.shield)));break;
 case 'neu_12':pick([()=>buff(x,3,0),()=>buff(x,0,4),()=>shield(x)])();break;
 case 'neu_13':buff(a[0],2);addKey(a[0],'SWIFT');break;
 case 'neu_15':if(high){high.shield=false;high.keys=high.keys.filter(k=>k!=='TAUNT')}break;
 case 'neu_18':if(b.length){bolt(x,4,best(b,y=>y.h));bolt(x,4,best(b,y=>-y.h))}break;
 case 'neu_22':a.filter(y=>hasKey(y,'CHARGE')).forEach(y=>y.q+=2);break;
 case 'neu_25':many(a,x.d?ghost.wins??Math.floor(s.day*.55):s.wins);break
 }
 }
 function attack(x,y){
 let a=friends(x),b=foes(x),r=ally(x,1),mult=1;
 score(x);for(let z of a)if(pow(z)==='arc_06'&&charge(z,4))many(sample(a,2),2);
 if(x.trait==='ht_dic_1')bolt(x,2*dice(x));
 switch(pow(x)){
 case 'goo_03':if(race(r,'goo'))buff(r,1);break;
 case 'goo_10':if(race(a[0],'goo'))perm(a[0],1);else buff(a[0],2);break;
 case 'clk_08':if(x.shield)bolt(x,2);break;
 case 'dic_01':if(!x.paid&&test(x,.5)){x.paid=true;prize(x,1)}break;
 case 'dic_05':bolt(x,dice(x));break;
 case 'dic_14':if(dice(x)>=5){mult=2;shield(x)}break;
 case 'dic_18':if(dice(x)+dice(x)+dice(x)>=12)area(x,b,7);break;
 case 'spi_13':if(y.st.length)x.st.push(y.st.pop());else{y.a=Math.max(0,y.a-2);y.h=Math.max(1,y.h-2);buff(x,2)}break;
 case 'drg_07':if((x.d?ghost.today??1:s.today)>=2)buff(x,3,0);break;
 case 'swt_11':for(let i=0;i<Math.min(4,x.d?ghost.food??1:s.food);i++)bolt(x,2);break;
 case 'swt_17':buff(x,(x.ate||0)*2);break;
 case 'din_12':area(x,[...a,...b],1);break;
 case 'arc_07':bolt(x,2,best(b,z=>-z.h));break;
 case 'arc_12':bolt(x,2);break;
 case 'arc_14':if(charge(x,2))bolt(x,8);break
 }
 if(st(x,10))y.a=Math.max(1,y.a>>1);
 settle();if(x.h<=0||y.h<=0)return;
 let n=x.stun?0:power(x)*mult,m=power(y);x.stun=false;
 if(st(y,4)&&test(y,.25)){say(name(y)+' 閃避');return}
 hit(x,y,n,true,true);hit(y,x,m,true);
 if(st(y,17))x.stun=true;
 if(x.g===1)loss(x,x,2);
 if(pow(x)==='clk_18'&&!x.shield&&test(x,.5))shield(x);
 settle()
 }
 function power(x){return Math.max(x.a>0?1:0,x.a-2*sum(foes(x),z=>st(z,18)))}
 let turn=row(0).length===row(1).length?pick([0,1]):Number(row(0).length<row(1).length),cursor=[0,0];
 snap(turn?'對手先攻':'我方先攻');
 for(let d of [turn,1-turn])for(let x of row(d))if(x.h>0&&friends(x).includes(x)){start(x);settle()}
 snap('開場技能');
 for(let guard=0;guard<180&&strikes<80&&ops<850&&row(0).length&&row(1).length;guard++){
 if(!B.flat().some(x=>x?.a>0))break;
 let x;
 for(let i=0;i<5;i++){
 let pos=cursor[turn];cursor[turn]=(pos+1)%5;
 if(!pos&&guard>1)for(let v of row(turn))if(st(v,11))heal(v,4);
 let v=B[turn][pos];if(!v||v.a<=0)continue;
 if(v.frozen){v.frozen=false;say(name(v)+' 解凍');continue}
 x=v;break
 }
 if(x)for(let j=0;j<(hasKey(x,'SWIFT')?2:1)&&strikes<80&&x.h>0&&foes(x).length;j++){
 let b=foes(x),taunts=b.filter(z=>hasKey(z,'TAUNT')),y=st(x,8)?b.at(-1):pick(taunts.length?taunts:b);
 strikes++;attack(x,y);snap((j?'連擊！':'')+name(x)+' 撞擊 '+name(y),x,y)
 }
 turn=1-turn
 }
 let win=strikes>=80||ops>=850?0:Number(!!row(0).length)-Number(!!row(1).length);
 if(s.hero===10&&s.kills>=12&&!s.ultimate){s.ultimate=true;s.voucher=true;note('擊殺達 12 隻！可使用進化券')}
 return {frames,win,ghost,strikes}
}
function night(){
 dusk();let n=pick(range(40).filter(i=>i!==s.last));s.last=n;
 let ghost=opponent(s.day,n);
 const shared=Object.values(meta.ghosts||{}).filter(g=>g.day===s.day&&g.player!==s.previousPlayer&&g.player!==meta.player);
 if(!s.training&&[0,3].includes(s.mode)&&shared.length)ghost=pick(shared);
 s.previousPlayer=ghost.player||'';
 if(s.training){ghost.name='練習夥伴';ghost.hero=1;let x=card('neu_05');ghost.units=[{...x,u:-1,a:1,h:1}]}
 s.fight=battle(ghost);s.frame=0;s.phase='battle'
}
function finish(){
 if(s.phase!=='battle')return;if(s.replay){s.replay=false;s.phase='result';return}
 let result=s.fight.win;s.record.push(result);
 if(result>0)s.wins++;if(result<0)s.honor=Math.max(0,s.honor-s.day);
 s.over=s.wins>=s.goal||!s.honor||s.day===s.limit;s.phase='result';
 note('第 '+s.day+' 夜　'+['落敗 −'+s.day+' 榮譽','平手','勝利'][result+1]);
 if(s.over){
 if(s.wins>=10){team().forEach(x=>record(x,true));if(team().filter(x=>x.holo).length===5)meta.awards.holo=true}
 if(s.mode===1)meta.rank=Math.max(0,meta.rank+s.wins-4);
 meta.history.unshift({mode:s.mode,hero:s.hero,day:s.day,seed:s.seed,wins:s.wins,honor:s.honor,champ:s.wins===s.goal,team:team().map(x=>x.id)});
 meta.history.length=Math.min(50,meta.history.length)
 }
}
function tomorrow(){s.day++;delete s.fight;morning()}
