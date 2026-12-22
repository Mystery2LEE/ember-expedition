// 네 명이 싸우는 무거운 장면의 비용을 잰다. node perf4.mjs [주소] → JSON
import {open} from './shot.mjs';const base=process.argv[2]||'http://localhost:8123/',biome=+(process.argv[3]||0);
const {b,p,errs}=await open(base+'?net=tab&seed=9&room='+(biome*5+2)+'&q=2',1280,720);await p.waitForFunction(()=>window.__g&&__g.S.net,null,{timeout:60000});
const out=await p.evaluate(async()=>{const g=__g,r=g.view.r,S=g.S;window.__stop=1;const prog0=r.info.programs.length;S.lobby={code:'AAAA',host:true};S.guests=['barbarian','mage','rogue'].map((h,i)=>({u:'g'+i,id:'g'+i,hero:h,nick:'손님'+i,meta:{},at:performance.now(),slot:i+1}));S.hero='knight';
let t=performance.now();g.H.start();const G=g.game,w=G.w,enter=performance.now()-t;G.mates.forEach(m=>Object.defineProperty(m,'at',{get:()=>performance.now(),set(){}}));w.players.forEach(p=>{p.st.maxhp=p.hp=1e6});
const gl=r.getContext(),px=new Uint8Array(4),fin=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);let clock=performance.now();const o=performance.now.bind(performance);performance.now=()=>clock;const rnd=(()=>{let s=7;return()=>(s=Math.imul(s,48271)%2147483647,(s&0x7fffffff)/2147483647)})();Math.random=rnd;
const fr=(d=1/60)=>{clock+=d*1000;g.step(clock,true)};
const render=g.view.post.render;g.view.post.render=()=>{};for(let i=0;i<150;i++)fr();
// 적을 채우고 효과를 계속 낸다
const load=i=>{const P=w.players;if(i%12===0)for(const q of P){const a=rnd()*6.28;w.event?0:0;g.view.fx.blast(['fire','frost','slam','dark'][i/12&3],q.x+Math.sin(a)*3,q.z+Math.cos(a)*3,2.6)}for(const e of w.enemies)e.hp=Math.max(e.hp,e.max*.6)};
for(let i=0;i<120;i++){load(i);fr()}
t=o();for(let i=0;i<300;i++){load(i);fr()}const js=(o()-t)/300;g.__prof&&0;
g.view.post.render=render;r.info.autoReset=false;r.info.reset();fr();fin();const info={calls:r.info.render.calls,tris:r.info.render.triangles};r.shadowMap.autoUpdate=false;r.info.reset();fr();const noSh={calls:r.info.render.calls,tris:r.info.render.triangles};r.shadowMap.autoUpdate=true;
const gpu=(n=8)=>{fin();const a=[];for(let i=0;i<n;i++){const t=o();fr();fin();a.push(o()-t)}a.sort((x,y)=>x-y);return +a[n>>1].toFixed(1)};const full=gpu(12);r.shadowMap.autoUpdate=false;const nsh=0;r.shadowMap.autoUpdate=true;
return{enemies:w.enemies.length,grid:[G.level.W,G.level.H],enterMs:+enter.toFixed(0),jsMs:+js.toFixed(2),...info,noSh,frame:full,frameNoShadow:nsh,mem:{...r.info.memory},progBefore:prog0,progAfter:r.info.programs.length,scene:(()=>{let n=0;g.view.scene.traverse(()=>n++);return n})()}});
console.log(JSON.stringify(out),errs.slice(0,3));if(process.argv[4])await p.screenshot({path:process.argv[4]});await b.close();
