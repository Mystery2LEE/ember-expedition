// 상점(손님 구매), 재접속, 중도 포기 보상, 결과창에서 자동 합류
import {pair,lobby} from './pair.mjs';const {b,a,g,mk}=await pair();const ok=(n,v,...x)=>console.log(v?'통과':'실패',n,...x);
await lobby(a,g);await g.evaluate(()=>__g.H.hero('rogue'));await a.waitForTimeout(300);await a.evaluate(()=>__g.H.start());await g.waitForFunction(()=>__g.game);await a.waitForTimeout(500);
await a.evaluate(()=>{const w=__g.game.w;w.players.forEach(p=>{p.gold=400;p.hp=50});w.room=3;w.nextRoom('shop')});await g.waitForFunction(()=>__g.game.type==='shop');await a.waitForTimeout(400);
for(const p of [a,g])await p.evaluate(()=>{__g.game.ctl.x=0;__g.game.ctl.z=2.2});await a.waitForTimeout(400);console.log(await g.evaluate(()=>!__g.game.shopOpen&&__g.game.near?.[1]==='상점 열기')?'통과':'실패','곁에 서도 F 전에는 안 열림');await g.screenshot({path:'/tmp/shopnear.png'});for(const p of [a,g])await p.keyboard.press('f');await g.waitForTimeout(60);
await g.keyboard.press('1');await g.waitForTimeout(100);const early=await g.evaluate(()=>__g.game.players[1].gold);await g.waitForTimeout(700);await g.screenshot({path:'/tmp/shop.png'});
const s0=await g.evaluate(()=>__g.game.players[1].shop);const i=s0.findIndex((o,k)=>k<4&&o.c<=400);await g.click(`.card[data-i="${i}"]`);await g.waitForTimeout(400);const s1=await g.evaluate(()=>[__g.game.players[1].gold,__g.game.players[1].shop,__g.game.players[1].boons,__g.game.players[1].hp]);
ok('손님 축복 구매',s1[0]===400-s0[i].c&&s1[1][i].sold,'가격',s0.map(o=>o.c),'→',s1[1].map(o=>o.c),'남은 금화',s1[0]);ok('창이 뜬 직후 누른 키는 무시',early===400);
await a.evaluate(()=>{__g.game.w.players[1].gold=400});await g.waitForTimeout(200);await g.click('.soup');await g.waitForTimeout(300);ok('물약',await g.evaluate(()=>__g.game.players[1].hp)>s1[3]);
// 손님 새로고침 뒤 같은 코드로
const code=await a.evaluate(()=>__g.S.lobby.code);await g.close();await a.waitForTimeout(1200);ok('방장: 이탈 감지',await a.evaluate(()=>__g.game.players[1].gone));await a.evaluate(()=>{__g.game.w.nextRoom('boon')});
const h=await mk();await h.evaluate(c=>__g.H.join(c),code);await h.waitForFunction(()=>__g.game,null,{timeout:12000}).catch(()=>{});await h.waitForTimeout(900);
ok('손님: 재접속, 영웅과 축복 유지',await h.evaluate(()=>__g.game?.heroes[1]==='rogue'&&Object.keys(__g.game.players[1].boons).length>0),await h.evaluate(()=>[__g.game?.heroes,__g.game?.players[1].boons,__g.S.err]));ok('방장: 동료 복귀',!await a.evaluate(()=>__g.game.players[1].gone));
for(const p of [a,h])await p.evaluate(()=>{__auto()});await a.waitForTimeout(9000);const k=await a.evaluate(()=>__g.game.w.players.map(p=>[p.kills,Math.round(p.dealt)]));ok('재접속 뒤 손님 공격이 들어감',k[1][1]>0,k);
// 전멸 → 방장만 돌아가 재출발 → 손님 자동 합류
await a.evaluate(()=>{for(const p of __g.game.w.players){p.self=0;p.hp=0;p.down=true;p.offer=null}});await a.waitForTimeout(2600);const e0=await h.evaluate(()=>[__g.game.ended,!!document.querySelector('.end'),__g.S.save.ember]);ok('손님 결과창과 잿불',e0[1]&&e0[2]>0,e0[2]);
await a.evaluate(()=>__g.H.back());await a.waitForTimeout(1300);await a.evaluate(()=>__g.H.start());await h.waitForTimeout(1200);ok('손님이 결과창에서 자동 합류',await h.evaluate(()=>__g.game&&!__g.game.ended&&!document.querySelector('.end')));
await h.evaluate(()=>{document.querySelector('.offer')});await a.evaluate(()=>{const w=__g.game.w;w.room=5;w.nextRoom('boon')});await a.waitForTimeout(500);const m0=await h.evaluate(()=>__g.S.save.ember);await h.keyboard.press('Escape');await h.waitForTimeout(150);await h.screenshot({path:'/tmp/esc.png'});await h.click('#quit');await h.waitForTimeout(200);ok('포기해도 잿불',await h.evaluate(()=>__g.S.save.ember)>m0);
// 승리 화면
await a.evaluate(()=>{const w=__g.game.w;w.room=24;w.phase='clear';w.pt=0;w.enemies=[];w.type='boss'});await a.waitForSelector('.tale',{timeout:9000});await a.keyboard.press('Escape');await a.waitForTimeout(400);ok('승리 화면',await a.evaluate(()=>document.querySelector('.end h1')?.textContent==='원정 성공'));await a.screenshot({path:'/tmp/win.png'});console.log(a.errs,h.errs);await b.close();
