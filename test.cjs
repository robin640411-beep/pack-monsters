const fs=require('fs'),assert=require('assert');
global.window={addEventListener(){}};eval(['db','game','battle','ai','roster','cloud'].map(f=>fs.readFileSync('public/'+f+'.js','utf8')).join('\n')+'\n('+test.toString()+')()')
function test(){
let seen=new Set(),stats=[0,0,0],total=0,draw=0;
for(let i=0;i<240;i++){
 newRun(3,'a'+i,[i%11],15);choose(1+i%12);
 function get(){
 while(s.phase==='pack'){
 openPack();s.selected=range(s.pack.k);accept();
 while(s.evo.length)stamp(s.evo[0].opts[0])
 }
 }
 get();
 for(let d=1;d<=15;d++){
 for(let j=0;j<3;j++)if(purchase(j)){nextPack();get()}
 let a=all().sort((a,b)=>b.a+b.h-a.a-a.h);s.board=a.slice(0,5);while(s.board.length<5)s.board.push(null);s.hand=[...a.slice(5),...s.hand.filter(y=>!y.id)].slice(0,maxHand());
 if(!team().length)give(card('goo_01'),true)
 if(s.stash.length)paste(team()[0],s.stash.pop());
 night();total++;draw+=Number(!s.fight.win);assert(s.fight.strikes<=80);
 for(let f of s.fight.frames){assert(f.B.every(z=>z.length===5));for(let x of f.B.flat().filter(Boolean)){seen.add(x.id);assert(Number.isFinite(x.h+x.a))}}
 finish();if(s.over){stats[s.wins===s.goal?2:s.honor?1:0]++;break}tomorrow();
 }
}
console.log({stats,total,draw,cards:seen.size});
for(let i=0;i<600;i++){
 newRun(0,i);choose(1);s.day=1+Math.floor(i/40);
 s.board=sample(cards,5).map(c=>{let x=card(c.id);evolve(x);give(x,true);stamp(s.evo[0].opts[0]);x.st=sample(stickers,3).map(j=>j.id);return x});
 let a=clone(s);night();let f=JSON.stringify(s.fight);s=a;night();assert(f===JSON.stringify(s.fight));assert(s.fight.frames.length<=82)
}
console.log('600 deterministic battles')
}
