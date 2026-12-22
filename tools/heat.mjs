// 시련 고르기, 손님에게 보이는지, 판에 적용되는지
import {pair} from './pair.mjs';const {b,a,g}=await pair(8123,'',2);
const ok=(n,v,...x)=>console.log(v?'통과':'실패',n,...x);
try{const hv=p=>p.evaluate(()=>document.querySelector('.heat')?.innerText.replace(/\n/g,' | '));
await a.click('[data-ht="1"]');await a.click('[data-ht="1"]');ok('올리기',(await hv(a)).includes('시련 2'),await hv(a));await a.screenshot({path:'/tmp/H-solo.png'});
for(let i=0;i<3;i++)await a.evaluate(()=>__g.H.heat(1));ok('처음에는 3까지',(await a.evaluate(()=>__g.S.heat))===3,await hv(a));
await a.evaluate(()=>__g.H.host());await a.waitForSelector('.code');const code=await a.textContent('.code');await g.evaluate(c=>__g.H.join(c),code);await g.waitForFunction(()=>document.querySelector('.party .heat'),null,{timeout:8000});await g.waitForTimeout(900);ok('손님에게 보임',(await hv(g)).includes('시련 3'),await hv(g));await a.evaluate(()=>__g.H.heat(-1));await g.waitForTimeout(700);ok('바꾸면 따라 바뀜',(await hv(g)).includes('시련 2'));ok('손님은 못 바꿈',!(await g.$('[data-ht]')));await a.screenshot({path:'/tmp/H-lobby.png'});
await a.evaluate(()=>__g.H.start());await g.waitForFunction(()=>__g.game?.heat===2,null,{timeout:8000});ok('판에 적용',(await a.evaluate(()=>__g.game.w.heat))===2);
await a.evaluate(()=>{const w=__g.game.w;w.phase='win';w.ev('n','win')});await g.waitForFunction(()=>__g.S.save.win===2,null,{timeout:8000});ok('손님도 깬 기록',true);await a.waitForTimeout(1800);
await a.evaluate(()=>{__g.S.save.win=3});ok('깨면 열림',(await a.evaluate(()=>__g.S.maxHeat))===4)
}catch(e){console.log(String(e).slice(0,500))}console.log(a.errs.slice(0,4),g.errs?.slice(0,4));await b.close();
