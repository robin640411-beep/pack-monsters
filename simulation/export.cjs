const fs=require('fs'),data=require('../db/ai.json'),dir='outputs/AI陣容';
fs.mkdirSync(dir,{recursive:true});
const names=Object.fromEntries(JSON.parse(fs.readFileSync('public/db.js','utf8').split(']=')[1].slice(0,-1))[0].map(x=>[x.id,x.name]));
for(let [i,rows] of data.entries()){
 const list=rows.map(x=>({...x,units:x.units.map((u,j)=>u&&{position:j+1,name:names[u.id],...u})}));
 fs.writeFileSync(dir+'/Day'+String(i+1).padStart(2,'0')+'.json',JSON.stringify(list,null,2));
}
fs.copyFileSync('simulation/report.json',dir+'/report.json');
fs.copyFileSync('README.md',dir+'/說明.md')
