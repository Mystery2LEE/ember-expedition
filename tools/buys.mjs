const old=process.argv[2]==='old';const {World}=await import(old?'/tmp/oldsim/src/sim.js':'/home/user/game/src/sim.js');const {run}=await import(old?'./simold-simbot.mjs':'./simbot.mjs');
const V=[];const nr=World.prototype.nextRoom;World.prototype.nextRoom=function(t){if(this.type==='shop'&&this.players[0].shop)for(const p of this.players)V.push([this.room,p.shop.filter(o=>o.sold&&o.id!=='potion').length]);return nr.call(this,t)};
for(const h of [['knight'],['barbarian'],['knight','mage'],['barbarian','knight']])for(let s=1;s<=8;s++)run(h,s*77,.9);
const n=[0,0,0,0,0];V.forEach(v=>n[v[1]]++);console.log(old?'이전':'새',`상점 ${V.length}회, 산 축복 수 0~4개:`,n.join(' / '),'평균',(V.reduce((a,v)=>a+v[1],0)/V.length).toFixed(2));
