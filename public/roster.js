"use strict";
// Both simulations and live players publish after dusk and before the first hit.
function snapshot(){
 const {day,hero,wins,honor,gold,opened,today,food,fed,kills,record,used,ultimate,rng,mode}=s;
 const units=s.board.map((x,i)=>x&&({
   id:x.id,u:-1-i,a:x.a,h:x.h,keys:[...x.keys],st:[...x.st],
   ...(x.holo?{holo:true,trait:x.trait}:{}),
   ...Object.fromEntries(['pre','split','hatch','g','q','ate','nights','bounty'].filter(k=>x[k]).map(k=>[k,x[k]]))
 }));
 return {version:'4.0.0',day,hero,wins,honor,gold,opened,today,food,fed,kills,mode,record:record.slice(),used:!!used,ultimate:!!ultimate,rng,
 packs:s.hand.filter(x=>x.kind==='pack').length,units}
}
