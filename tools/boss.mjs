// 보스 하나를 여러 동작으로 가까이 찍는다. node boss.mjs keeper,necro
import {pair} from './pair.mjs';const {b,a}=await pair(8123,'',1);
const R={keeper:3,necro:8,hunter:13,jarl:18,king:23},AN=[[1,300],[3,500],[5,850],[16,900],[12,900],[17,700]];
try{await a.evaluate(()=>{__g.H.solo()});await a.waitForFunction(()=>__g.game,null,{timeout:8000});await a.waitForTimeout(500);await a.evaluate(()=>{const st=document.createElement('style');st.textContent='#ui,canvas+canvas{opacity:0}';document.head.append(st);__g.view.post.render=()=>{}});
for(const n of (process.argv[2]||'keeper,necro,hunter,jarl,king').split(',')){await a.evaluate(([n,r])=>{const w=__g.game.w;w.room=r;w.nextRoom('boss');w.players[0].st.maxhp=w.players[0].hp=9e5},[n,R[n]]);await a.waitForTimeout(300);await a.evaluate(n=>{const g=__g.game,w=g.w;w.phase='fight';w.enemies=[];w.boss=w.spawn(n,0,0);w.boss.a=.5;w.boss.st='chase';w.boss.frz=0;w.stepEnemy=()=>{};g.cine={p:[4.5,7.5,14.5],l:[0,2,0],f:34}},n);
for(const [an,ms] of AN){await a.evaluate(an=>{const w=__g.game.w;w.play(w.boss,an)},an);await a.waitForTimeout(ms);await a.evaluate(()=>{delete __g.view.post.render});await a.waitForTimeout(250);await a.screenshot({path:`/tmp/B-${n}-${an}.png`,clip:{x:250,y:25,width:600,height:600}});await a.evaluate(()=>{__g.view.post.render=()=>{}})}}
}catch(e){console.log(String(e).slice(0,600))}console.log(a.errs.slice(0,5));await b.close();
