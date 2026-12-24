// 보스 공격 하나를 시간별로 찍는다. node bpat.mjs keeper 1 900,1600   (0 은 단계가 오를 때 쓰는 큰 기술)
import {pair} from './pair.mjs';const {b,a}=await pair(8123,'',1);const R={keeper:3,necro:8,hunter:13,jarl:18,king:23,pede:3,chest:8,tree:13,bell:18,kiln:23};
try{await a.evaluate(()=>{__g.H.solo()});await a.waitForFunction(()=>__g.game,null,{timeout:8000});await a.waitForTimeout(400);
for(const job of process.argv.slice(2)){const [n,k,ts]=job.split(':');await a.evaluate(([n,r])=>{const w=__g.game.w;w.room=r;w.nextRoom('boss');w.players[0].st.maxhp=w.players[0].hp=9e5},[n,R[n]]);await a.waitForTimeout(500);
await a.evaluate(([n,k])=>{const g=__g.game,w=g.w,p=w.players[0];g.ctl.x=p.x=1;g.ctl.z=p.z=4;w.phase='fight';w.enemies=[];const e=w.boss=w.spawn(n,0,-4);e.a=0;e.st='chase';e.ph=e.pp=2;e.tg=0;e.cd=99;const d=Math.hypot(1,8),A=Math.atan2(1,8);if(k==='0')w[n+'S'](e,p,d,A);else w[n+'P'][k-1].call(w,e,p,d,A)},[n,k]);
let t=0;for(const T of ts.split(',').map(Number)){await a.waitForTimeout(Math.max(0,T-t));t=T;const s=await a.evaluate(()=>{const v=__g.view,w=__g.game.w;delete v.post.render;return [w.boss?.st,w.boss?.an]});const t0=Date.now();await a.waitForTimeout(120);await a.screenshot({path:`/tmp/P-${n}${k}-${T}.png`});await a.evaluate(()=>{__g.view.post.render=()=>{}});t+=Date.now()-t0}}
}catch(e){console.log(String(e).slice(0,500))}console.log(a.errs.slice(0,5));await b.close();
