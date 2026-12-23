// 사람 대신 간단한 봇이 끝까지 플레이해 규칙 오류와 난이도를 본다
import {World,hyp,inShape} from '/home/user/game/src/sim.js';import {SKILLS,skillCd} from '/home/user/game/src/skills.js';import {HEROES,DASH} from '/home/user/game/src/data.js';import {collide} from '/home/user/game/src/level.js';
export function run(heroes,seed,skill=.8,meta={},opt={},maxT=3600){const w=new World({seed,startRoom:opt.room||0,players:heroes.map((h,i)=>({hero:h,remote:i>0,meta}))});const st=opt.st;const c=heroes.map(()=>({busy:0,s:0,rcd:0,qcd:0,dc:2,dt:0,dash:0}));let T=0,mx=0,log=[],teles=[],lr=-1,maxE=0;
 while(T<maxT){const dt=1/30;T+=dt;w.update(dt);
  for(const ev of w.events){for(const v of ev)if(typeof v==='number'&&!isFinite(v))throw new Error('NaN '+ev);if(ev[0]==='t')teles.push({t:['circle','cone','line','ring'][ev[2]],x:ev[3],z:ev[4],a:ev[5],r:ev[6],arc:ev[7],w:ev[7],left:ev[8],see:Math.random()<skill})}
  mx=Math.max(mx,JSON.stringify(w.events).length);w.events=[];teles=teles.filter(t=>(t.left-=dt)>0);maxE=Math.max(maxE,w.enemies.length);
  if(w.room!==lr){lr=w.room;teles=[];log.push([w.room,w.type,Math.round(T),w.players.map(p=>Math.round(p.hp)+'/'+p.st.maxhp).join(' ')])}
  if(w.phase==='over'||w.phase==='win')break;
  w.players.forEach((p,i)=>{const b=c[i];if(p.offer){const f=opt.force,k=f?p.offer.findIndex(o=>f.includes(o.id)):-1;w.choose(i,k>=0?k:p.offer[0]&&SKILLS[p.offer[0].id]&&p.okind==='skill'?0:(Math.random()*p.offer.length)|0);return}if(p.shop){if(p.hp<p.st.maxhp*.5)w.choose(i,4);[0,1,2,3].forEach(k=>w.choose(i,k))}if(p.down)return;b.busy-=dt;b.rcd-=dt;b.qcd-=dt;b.dash-=dt;b.dt+=dt;if(b.dt>DASH.cd){b.dt=0;b.dc=Math.min(p.st.dashes,b.dc+1)}
   let vx=0,vz=0,tgt=null,bd=1e9;for(const e of w.enemies){const d=hyp(e.x-p.x,e.z-p.z);if(d<bd&&e.st!=='spawn'){bd=d;tgt=e}}
   const o=w.players.find(q=>q!==p&&q.down);const H=HEROES[p.hero],rng=p.hero==='mage'?9:2.6;
   const dg=teles.find(t=>t.see&&t.left<.35&&inShape(t,p.x,p.z,.6));
   let a=p.a;const A=(k,s=0)=>{const S=SKILLS[p.sk[k-1]],d=S?.dist?(S.mv==='leap'?Math.min(S.dist,bd):p.hero==='mage'?-1:S.dist-1):bd;const q=collide(w.level,{x:p.x+Math.sin(a)*Math.min(d,10),z:p.z+Math.cos(a)*Math.min(d,10)},.55,w.broken);w.act(i,{k,s,a,x:p.x,z:p.z,tx:q.x,tz:q.z,rm:w.room});return q};
   if(dg&&b.dc>0&&b.dash<=0){const e=Math.atan2(p.x-dg.x,p.z-dg.z)+.9;a=e;A(4);b.dc--;const q=collide(w.level,{x:p.x+Math.sin(a)*5,z:p.z+Math.cos(a)*5},.55,w.broken);p.x=q.x;p.z=q.z;b.dash=.25;b.busy=0;return}
   if(w.phase==='doors'){const D=w.doorPos(0);const v=w.ff[i]&&hyp(D.x-p.x,D.z-p.z);if(w.type==='spring'&&!p.healed){vx=-p.x;vz=-p.z}else{vx=D.x-p.x;vz=D.z+1-p.z;if(p.go<0&&hyp(vx,vz)<1)w.goDoor(i,0)}}
   else if(o&&bd>4){vx=o.x-p.x;vz=o.z-p.z}
   else if(tgt){a=Math.atan2(tgt.x-p.x,tgt.z-p.z);if(bd-tgt.r>rng){vx=tgt.x-p.x;vz=tgt.z-p.z}else if(p.hero==='mage'){let ax=0,az=0;for(const e of w.enemies){const q=hyp(e.x-p.x,e.z-p.z)||.1;if(q<8){ax+=(p.x-e.x)/q/q;az+=(p.z-e.z)/q/q}}const cx=-p.x*.02,cz=-p.z*.02;vx=(ax+cx)*6+Math.cos(a)*.5;vz=(az+cz)*6-Math.sin(a)*.5}
    if(b.busy<=0&&bd-tgt.r<rng+1){const s=p.st;const use=n=>{const id=p.sk[n],S=SKILLS[id];if(st)(st[id]??=[0,0])[0]++;const q=A(n+1);if(S.dist){p.x=q.x;p.z=q.z}b.busy=Math.min(.8,S.mv==='spin'?S.dur:S.dur);return S.cd?skillCd(id,p.sl[n],s):0};if(p.sk[2]&&p.ult>=1)use(2);else if(p.sk[1]&&b.qcd<=0)b.qcd=use(1);else if(p.sk[0]&&b.rcd<=0)b.rcd=use(0);else{A(0,b.s);b.busy=H.combo[b.s%3].dur/s.as+.04;b.s++}}}
   const n=hyp(vx,vz);if(n>.3){const sp=p.st.speed*(b.busy>0?.4:1);p.x+=vx/n*sp*dt;p.z+=vz/n*sp*dt}collide(w.level,p,.55,w.broken);p.a=a});
 }
 return {res:w.phase,room:w.room,T:Math.round(T),log,mx,maxE,kills:w.players.map(p=>p.kills),duo:w.stats.duo,emb:w.embers(),gold:w.players.map(p=>p.gold)}}
// 사용: node simbot.mjs 실력 "knight,knight+mage" 화로단계 판수
const MT={at:10,as:8,cr:8,cx:8,cd:8,ul:6,hp:10,df:8,hl:6,ms:5,ds:1,rv:2,gd:6,sp:5,rr:5,sb:3,em:5};export const metaAt=f=>Object.fromEntries(Object.entries(MT).map(([k,m])=>[k,Math.floor(m*f)]));
if(process.argv[1].endsWith('simbot.mjs')){const N=+process.argv[5]||10;for(const h of (process.argv[3]||'knight,barbarian,mage,rogue,knight+mage,barbarian+rogue').split(',').map(x=>x.split('+'))){const R=[];for(let s=1;s<=N;s++)R.push(run(h,s*99,+process.argv[2]||.8,metaAt(+process.argv[4]||0)));const w=R.filter(r=>r.res==='win');console.log(h.join('+'),'승리 '+w.length+'/'+N,'평균방 '+(R.reduce((a,r)=>a+r.room,0)/N).toFixed(1),R.map(r=>r.room).join(','),'분',w.length?(w.reduce((a,r)=>a+r.T,0)/w.length/60).toFixed(0):'-','evmax',Math.max(...R.map(r=>r.mx)),'적',Math.max(...R.map(r=>r.maxE)),'잿불',(R.reduce((a,r)=>a+r.emb,0)/N).toFixed(0))}}
