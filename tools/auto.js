// 브라우저 안에서 사람 입력을 흉내낸다
window.__auto=(o={})=>{const g=__g;let t=0;const iv=setInterval(()=>{const G=g.game;if(!G||G.ended)return;const p=G.players[G.me],c=G.ctl;t++;for(const k of ['KeyW','KeyA','KeyS','KeyD'])g.keys[k]=false;if(p.offer){G.choose(0);return}
let e=null,b=1e9;for(const q of G.enemies){const d=Math.hypot(q.x-c.x,q.z-c.z);if(d<b){b=d;e=q}}let tx=null,tz;const mate=G.players[1-G.me];
if(e){const s=g.view.proj(e.x,.9,e.z);g.mouse.x=s[0];g.mouse.y=s[1];g.mouse.l=b<(c.hero==='mage'?11:4.2);const R=c.hero==='mage'?7:2.4;if(b>R){tx=e.x;tz=e.z}else if(c.hero==='mage'&&b<4){tx=2*c.x-e.x;tz=2*c.z-e.z}if(t%7===0&&b<6)g.press(['rmb','q','ult'][(t/7|0)%3]);if(p.hp<p.maxhp*.6&&t%11===0)g.press('dash')}else g.mouse.l=false;
if(mate&&mate.down&&b>3){tx=mate.x;tz=mate.z}
if(G.phase==='doors'){const D=G.level.doors[0];tx=D.x;tz=D.z+.6;if(t%5===0&&G.near&&p.go<0)G.use()}
if(tx!=null){g.keys.KeyD=tx-c.x>.4;g.keys.KeyA=tx-c.x<-.4;g.keys.KeyS=tz-c.z>.4;g.keys.KeyW=tz-c.z<-.4}},50);return iv}
