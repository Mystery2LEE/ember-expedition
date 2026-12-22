// 제자리 공격이 몸을 밀지 않는지, 구르기가 걷기보다 빠르지 않은지, 연계가 되는지 잰다
import {pair} from './pair.mjs';const {b,a}=await pair(8123,'',1);
try{await a.evaluate(()=>{__g.H.hero('knight');__g.H.solo()});await a.waitForFunction(()=>__g.game,null,{timeout:8000});await a.evaluate(()=>{__g.view.post.render=()=>{};const w=__g.game.w;w.room=6;w.nextRoom('fight')});await a.waitForTimeout(700);
const r=await a.evaluate(async()=>{const G=__g.game,w=G.w,c=G.ctl,p=G.players[0],o={};window.__stop=1;await new Promise(r=>setTimeout(r,200));w.phase='fight';w.waves=[[]];w.wave=0;w.spawnLock=999;w.enemies=[];
const real=G.level;G.level={...real,solids:[],breaks:[],L:0,W:400,H:400,ox:-800,oz:-800,cell:Array.from({length:400},()=>Array(400).fill(1)),isFloor:()=>true};
const run=(T,f)=>{for(let t=0;t<T;t+=1/60){f?.(t);c.update(1/60,G,p,{x:c.x,z:c.z-5},()=>{})}};
c.place(0,0);__g.mouse.l=true;run(3);__g.mouse.l=false;o.standAttack=Math.hypot(c.x,c.z).toFixed(3);
c.place(0,0);run(.6);__g.keys.KeyD=true;run(6);o.walk=(c.x/6).toFixed(2);c.place(0,0);run(6,()=>__g.press('dash'));o.roll=(c.x/6).toFixed(2);__g.keys.KeyD=false;
c.place(0,0);__g.keys.KeyS=true;__g.mouse.l=true;run(3);o.kiteBack=(c.z/3).toFixed(2);__g.keys.KeyS=false;__g.mouse.l=false;G.level=real;
const W=w.players[0];W.x=0;W.z=0;const e=w.spawn('warrior',0,-2.5);e.st='chase';e.hp=e.max=1e6;e.stun=99;const hit=()=>{const h=e.hp;w.act(0,{k:0,s:0,a:Math.PI,x:0,z:0,tx:0,tz:-2,mv:0,rm:w.room});for(let i=0;i<30;i++)w.update(1/60);return h-e.hp};w.R=()=>.5;W.st.crit=0;o.base=hit();w.act(0,{k:4,s:0,a:0,x:0,z:0,tx:0,tz:0,mv:0,rm:w.room});o.afterRoll=hit();W.sk[1]='K7';W.sl[1]=1;w.act(0,{k:2,s:0,a:Math.PI,x:0,z:0,tx:0,tz:-2,mv:0,rm:w.room});for(let i=0;i<60;i++)w.update(1/60);o.mark=e.mk>0;w.events=[];o.afterQ=hit();o.cut=w.events.filter(v=>v[0]==='c').length;
W.hp=50;W.st.ls=.5;const h0=W.hp;for(let i=0;i<10;i++){w.hit(e,5000,0,{});}o.lifestealBurst=W.hp-h0+'/'+W.st.maxhp;return o});console.log(JSON.stringify(r))}catch(e){console.log(String(e).slice(0,500))}console.log(a.errs.slice(0,4));await b.close();
