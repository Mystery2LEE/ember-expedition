import {World} from '/home/user/game/src/sim.js';import {run} from './simbot.mjs';
// 방마다 한 사람이 번 금화 누계를 본다(봇 완주 여부와 무관하게 누적)
const g0=World.prototype.gold,nr=World.prototype.nextRoom;const inc={};World.prototype.gold=function(n,x,z){const k=(this.co?'co':'solo');const r=(inc[k]??=[]);r[this.room]??=[];const t=r[this.room];t.w??=new Map();t.w.set(this,(t.w.get(this)||0)+n);return g0.call(this,n,x,z)};
for(const h of [['knight'],['barbarian'],['knight','mage'],['barbarian','knight']])for(let s=1;s<=10;s++)run(h,s*77,.95);
for(const k in inc)console.log(k,inc[k].map((t,i)=>{const v=[...t.w.values()];return i+':'+Math.round(v.reduce((a,b)=>a+b,0)/v.length)+'('+v.length+')'}).join(' '));
