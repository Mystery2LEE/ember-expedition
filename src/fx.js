// 입자, 칼자국, 바닥 예고, 폭발 등 화면 효과
import * as THREE from 'three';
import { flairParts } from './flair.js';
const C = new THREE.Color(), V = new THREE.Vector3(), TAU = Math.PI * 2, R = (a = 1, b) => b == null ? Math.random() * a : a + Math.random() * (b - a);

class Particles {
  constructor(scene, max, add) {
    this.max = max; this.n = 0; this.d = Array.from({ length: max }, () => ({ life: 0 })); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.v = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.p, this.c, this.v]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.p); g.setAttribute('aC', this.c); g.setAttribute('aV', this.v); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 aP,aC,aV; varying vec4 vC; varying vec2 vU; varying float vK; void main(){ vU=position.xy; vC=aC; vK=aV.w; vec4 mv=viewMatrix*vec4(aP.xyz,1.); vec3 vv=(viewMatrix*vec4(aV.xyz,0.)).xyz; float l=length(vv.xy); vec2 q=position.xy*aP.w; if(vK<.5&&l>.01){vec2 d=vv.xy/l; float st=1.+min(l*.16,5.); q=d*position.y*aP.w*st+vec2(-d.y,d.x)*position.x*aP.w*.5;} else if(vK>.5){float a=aV.x; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;} mv.xy+=q; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec4 vC; varying vec2 vU; varying float vK; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);} void main(){ float d=length(vU); if(d>1.) discard; float a=vK>1.5? smoothstep(1.,.1,d)*(.35+.65*n(vU*2.2+vC.a*3.)) : pow(1.-d,1.4); gl_FragColor=vec4(vC.rgb,vC.a*a); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 6 : 5; scene.add(this.mesh); this.i = 0;
  }
  // k: 0 불똥(늘어남) 1 둥근 빛 2 연기
  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, k = 0, grav = 0, drag = 0) { const q = this.d[this.i = (this.i + 1) % this.max]; Object.assign(q, { x, y, z, vx, vy, vz, life, max: life, s0, s1, r, g, b, a, k, grav, drag, rot: Math.random() * 6 }); }
  update(dt) {
    let n = 0; const P = this.p.array, Cc = this.c.array, Vv = this.v.array;
    for (const q of this.d) { if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) continue; const f = Math.exp(-q.drag * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < .05 && q.grav > 0) { q.y = .05; q.vy *= -.35; q.vx *= .6; q.vz *= .6; }
      const t = 1 - q.life / q.max, j = n * 4; P[j] = q.x; P[j + 1] = q.y; P[j + 2] = q.z; P[j + 3] = q.s0 + (q.s1 - q.s0) * t; Cc[j] = q.r; Cc[j + 1] = q.g; Cc[j + 2] = q.b; Cc[j + 3] = q.a * (q.k === 2 ? Math.min(1, t * 5) * (1 - t) : 1 - t * t); if (q.k > .5) { Vv[j] = q.rot + t * .8; Vv[j + 1] = Vv[j + 2] = 0; } else { Vv[j] = q.vx; Vv[j + 1] = q.vy; Vv[j + 2] = q.vz; } Vv[j + 3] = q.k; n++; }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of [this.p, this.c, this.v]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } // 쓰는 만큼만 보낸다
  }
}
class Debris { // 부서진 조각
  constructor(scene, max = 160) { const g = new THREE.BoxGeometry(1, 1, 1); this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .9 }), max); this.m.castShadow = true; this.m.frustumCulled = false; this.max = max; this.d = Array.from({ length: max }, () => ({ life: 0 })); this.i = 0; this.o = new THREE.Object3D(); for (let i = 0; i < max; i++) { this.m.setColorAt(i, C.set(0xffffff)); } scene.add(this.m); this.live = 0; this.upd(.001); }
  add(x, y, z, vx, vy, vz, s, col, life = 1.6) { this.i = (this.i + 1) % this.max; Object.assign(this.d[this.i], { x, y, z, vx, vy, vz, s, life, rx: R(6), ry: R(6), sp: R(-14, 14), l: R(.5, 1.8) }); this.m.setColorAt(this.i, C.set(col).multiplyScalar(R(.75, 1.15))); this.m.instanceColor.needsUpdate = true; this.live = Math.max(this.live || 0, life + .1); }
  upd(dt) { if (this.live < 0) return; this.live -= dt; this.m.visible = this.live >= 0; for (let i = 0; i < this.max; i++) { const q = this.d[i], o = this.o; if (q.life > 0) { q.life -= dt; q.vy -= 26 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.s * .4) { q.y = q.s * .4; q.vy *= -.38; q.vx *= .62; q.vz *= .62; q.sp *= .5; } q.rx += q.sp * dt; q.ry += q.sp * .7 * dt; const k = q.s * Math.min(1, q.life * 3); o.position.set(q.x, q.y, q.z); o.rotation.set(q.rx, q.ry, 0); o.scale.set(k, k * q.l, k); } else o.scale.setScalar(0); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); } this.m.instanceMatrix.needsUpdate = true; }
}
const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const DECAL = `varying vec2 vU; uniform float uT,uP,uA,uW,uK,uTime; uniform vec3 uC; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);} float gl(float d,float w){ return smoothstep(w+fwidth(d),w*.3,d)+.35*exp(-d*38.); } mat2 rot(float a){ float s=sin(a),c=cos(a); return mat2(c,-s,s,c); }`;
// 바닥 무늬 한 장. uT: 0 원 1 부채꼴 2 직선 3 고리(안전지대) 4 충격파 5 그을음 6 불바다 7 칼자국 8 마법진 9 빛나는 균열 10 섬광
function decalMat(add) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -4,
  uniforms: { uT: { value: 0 }, uP: { value: 0 }, uA: { value: 1 }, uW: { value: 0 }, uK: { value: 1 }, uC: { value: new THREE.Color() }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vU; void main(){ vU=vec2(position.x,position.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: DECAL + `void main(){ float d=length(vU),a=0.; vec3 c=uC; float px=fwidth(d)*1.5;
   if(uT<.5){ if(d>1.) discard; float e=smoothstep(1.-uK*.09-px,1.-uK*.05,d); a=.13+e*.85+(d<uP? .2+.25*smoothstep(uP-.12,uP,d):0.); }
   else if(uT<1.5){ float an=abs(atan(vU.x,vU.y)); if(d>1.||an>uW) discard; float e=max(smoothstep(1.-uK*.09,1.-uK*.05,d),smoothstep(uW-.03/max(d,.2),uW-.012/max(d,.2),an)); a=.12+e*.7+(d<uP? .17+.25*smoothstep(uP-.12,uP,d):0.); }
   else if(uT<2.5){ float y=vU.y*.5+.5; float e=max(smoothstep(.9,.97,abs(vU.x)),smoothstep(.985,.995,y)); a=.14+e*.7+(y<uP? .24:0.); a*=smoothstep(0.,.05,y); }
   else if(uT<3.5){ if(d>1.||d<uW) discard; a=.3+(d<mix(uW,1.,uP)?.3:0.); }
   else if(uT<4.5){ float w=.22*(1.-uP)+.02; float r=uP; a=smoothstep(r-w,r,d)*smoothstep(r+.03,r,d)*(1.-uP)*1.6; a*=.7+.5*n(vU*9.); }
   else if(uT<5.5){ float k=n(vU*3.5)*.5+n(vU*9.)*.25; a=smoothstep(1.,.25,d+k*.5)*(1.-uP)*.75; c=mix(uC*3.,vec3(.015,.01,.01),smoothstep(0.,.25,uP)); }
   else if(uT<6.5){ float k=n(vU*4.+vec2(0.,-uTime*1.6))*n(vU*7.-vec2(uTime,.3)); a=smoothstep(1.,.55,d+.25*n(vU*5.))*(.25+2.2*k)*smoothstep(0.,.06,uP)*smoothstep(1.,.85,uP); c=mix(uC,vec3(2.2,1.5,.4),k*1.6); }
   else if(uT<7.5){ float an=atan(vU.x,vU.y)/uW; float u=an*.5+.5; if(u<0.||u>1.||d>1.) discard; if(uK<0.) u=1.-u; float head=uP*1.55; float tr=smoothstep(head-.75,head,u)*step(u,head); float band=smoothstep(.38,.8,d)*smoothstep(1.,.93,d); float st=.55+.6*n(vec2(d*26.,u*3.)); a=tr*band*st*smoothstep(1.,.62,uP)*1.5; c=mix(uC,vec3(2.4),smoothstep(.8,.94,d)*tr*.8); }
   else if(uT<8.5){ if(d>1.) discard; float g=0.; g+=gl(abs(d-.97),.012)+gl(abs(d-.79),.007)*.8+gl(abs(d-.55),.006)*.7;
     vec2 p=rot(uTime*.5)*vU; float s1=max(max(dot(p,vec2(0.,1.)),dot(p,vec2(.866,-.5))),dot(p,vec2(-.866,-.5))),s2=max(max(-p.y,dot(p,vec2(.866,.5))),dot(p,vec2(-.866,.5))); g+=(gl(abs(s1-.385),.007)+gl(abs(s2-.385),.007))*step(d,.8)*.9;
     vec2 q=rot(-uTime*.35)*vU; float an=(atan(q.x,q.y)/6.2832+.5)*22.; vec2 cell=vec2(fract(an),(d-.83)/.1); if(cell.y>0.&&cell.y<1.&&cell.x>.2&&cell.x<.8){ vec2 b=floor(vec2((cell.x-.2)/.2,cell.y*4.)); g+=step(.45,h(b+floor(an)*7.3))*.75; }
     float o=smoothstep(.0,.12,uP); a=(g*smoothstep(1.,.75,uP)+.10*(1.-d)*smoothstep(1.,.6,uP))*step(d,o*1.05)*.95; c=mix(uC,vec3(1.6),clamp(g-.75,0.,1.)*.45); }
   else if(uT<9.5){ if(d>1.) discard; float an=atan(vU.x,vU.y); float w=n(vU*5.+uW)*.9+n(vU*13.)*.35; float k=9.; float f=abs(fract((an/6.2832+.5)*k+w*.55+uW)-.5)*2.; float th=mix(.34,.02,d); float ck=smoothstep(th,th*.25,f*mix(.35,1.,d)); float rg=smoothstep(.05,0.,abs(d-.45-.14*n(vU*4.+uW)))*step(.45,n(vU*3.+uW)); a=max(ck,rg*.7)*smoothstep(1.,.72,d+.2*n(vU*6.))*smoothstep(1.,.3,uP)*smoothstep(d-.1,d,uP*9.); c=mix(uC*1.3,uC+vec3(.7),ck*(1.-uP)*(1.-d)*.6); }
   else { if(d>1.) discard; float an=atan(vU.x,vU.y); float ry=pow(n(vec2(an*5.+uW*9.,uW*3.)),2.)*1.15+pow(n(vec2(an*13.-uW*5.,2.)),3.)*1.1; float e=1.-uP; a=(ry*smoothstep(1.,.1,d/mix(.35,1.,min(1.,uP*4.)))+pow(1.-d,3.)*.55)*e*e; c=mix(uC,vec3(1.35),pow(1.-d,5.)*e); }
   if(uT<3.5) c=mix(uC,vec3(1.,.72,.68),smoothstep(.62,1.,a)*.4);
   a=min(a*uA,1.); if(a<.004) discard; gl_FragColor=vec4(c,a); }` }); }

const PSND = { fire: 'fireb', pop: 'fireb', slam: 'slam', cut: 'cut' };
export class FX {
  constructor(scene) {
    this.scene = scene; this.add = new Particles(scene, 3600, true); this.smk = new Particles(scene, 500, false); this.deb = new Debris(scene); this.dec = []; this.free = { a: [], n: [] }; this.beams = []; this.time = 0; this.lights = []; this.shake = 0; this.drops = []; this.pools = []; this.mark = .6; this.dim = 1; Object.assign(this, flairParts(scene)); // mark: 적의 공격 표시 진하기
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffffff, 0, 16, 1.7); l.userData = { t: 0, m: 1, i: 0 }; scene.add(l); this.lights.push(l); }
    this.bgeo = new THREE.PlaneGeometry(1, 1); 
  }
  decal(o) { // {t,x,z,r,w,a,arc,c,dur,add,y,id,lin}
    const f = o.add === false ? this.free.n : this.free.a, m = f.pop() || new THREE.Mesh(flat, decalMat(o.add !== false)); m.userData.add = o.add !== false; m.renderOrder = o.t === 7 ? 7 : o.t === 5 ? 1 : 2; const u = m.material.uniforms;
    u.uT.value = o.t; u.uP.value = 0; u.uA.value = o.al ?? 1; u.uW.value = o.arc || o.w || 0; u.uK.value = o.k ?? 1 / Math.max(.4, o.r / 3); u.uC.value.set(o.c ?? 0xffffff); if (o.hdr) u.uC.value.multiplyScalar(o.hdr); if (this.dim < 1 && !o.tel) u.uA.value *= this.dim;
    m.position.set(o.x, o.y ?? .13 + Math.random() * .03, o.z); m.rotation.set(o.rx || 0, o.a || 0, o.rz || 0, 'YXZ'); if (o.t === 2) { m.scale.set(o.w, 1, o.r / 2); m.position.x += Math.sin(o.a) * o.r / 2; m.position.z += Math.cos(o.a) * o.r / 2; } else m.scale.set(o.r, 1, o.r);
    const d = { m, o, t: 0, dur: o.dur || .5 }; this.scene.add(m); this.dec.push(d); return d;
  }
  drop(d) { const i = this.dec.indexOf(d); if (i < 0) return; this.dec.splice(i, 1); d.m.removeFromParent(); (d.m.userData.add ? this.free.a : this.free.n).push(d.m); }
  light(x, y, z, c, i, t) { i *= this.dim; const l = this.lights.sort((a, b) => a.userData.t - b.userData.t)[0]; l.position.set(x, y, z); l.color.set(c); l.userData = { t, m: t, i }; }
  /* 기술 연출용 도형. dim 이 작으면(동료의 기술) 옅고 적게 나온다 */
  sweep(x, z, a, r, arc, c, dir, y, dur, al, tilt) { this.slash(x, z, a, r, arc, c === 0xffffff ? 0xd8e8ff : c, dir, y, dur, al * .5, tilt); }
  rune(x, z, r, c, dur = 1.2, hdr = 1.7) { this.decal({ t: 8, x, z, r, c, dur, hdr }); }
  crack(x, z, r, c, dur = 1.6) { this.decal({ t: 9, x, z, r, c, dur, hdr: 1.05, w: R(20), a: R(6) }); }
  star(x, z, r, c, dur = .3) { this.decal({ t: 10, x, z, r, c, dur, hdr: 1.15, w: R(20), y: .5 }); }
  pillar(x, z, w, h, c, d = .6, al = .9) { this.pillars.add({ x, z, w, h, c, d, al: al * this.dim }); }
  dome(x, z, r, c, d = .4, al = .8, into = 0) { this.domes.add({ x, z, r, c, d, al: al * this.dim, in: into }); }
  spike(x, z, s, c, a, tilt, dur, at) { if (this.dim < 1 && R() < .5) return; this.spikes.add(x, z, s, c, a, tilt, dur, at); }
  mote(x, y, z, vx, vy, vz, life, s, c, k = 1) { if (this.dim < 1 && R() < .6) return; C.set(c); const i = 1.9 * (this.dim < 1 ? .6 : 1); this.add.add(x, y, z, vx, vy, vz, life, s, s * .15, C.r * i, C.g * i, C.b * i, .95, k); }
  streak(x, y, z, n, c, sp, a) { for (let i = 0; i < n; i++) { const b = a == null ? R(TAU) : a + R(-.55, .55), v = R(.35, 1) * sp; this.mote(x, y + R(-.3, .3), z, Math.sin(b) * v, R(-.1, .45) * sp * .5, Math.cos(b) * v, R(.2, .5), R(.1, .2), c, 0); } }
  rise(x, z, r, n, c) { for (let i = 0; i < n; i++) { const a = R(TAU), q = Math.sqrt(R()) * r; this.mote(x + Math.sin(a) * q, R(.1, .6), z + Math.cos(a) * q, 0, R(2, 6.5), 0, R(.4, .95), R(.12, .22), c, 0); } }
  gather(x, z, r, n, c, y = 1) { for (let i = 0; i < n; i++) { const a = R(TAU), q = R(.6, 1) * r, t = R(.18, .32); this.mote(x + Math.sin(a) * q, y + R(-.6, 1.2), z + Math.cos(a) * q, -Math.sin(a) * q / t, 0, -Math.cos(a) * q / t, t, R(.12, .2), c, 0); } }
  chill(x, z, r, n) { this.smoke(x, .3, z, n, 0xb8dcf0, 1.5, { v: r * 1.4, al: .22 }); }
  ghost(o, c) { this.glow(o.x, .7, o.z, c, .9, .26, .55); this.glow(o.x, 1.5, o.z, c, .7, .26, .55); }
  kick(v) { if (this.dim < 1) v *= .4; this.shake = Math.min(1.2, Math.max(this.shake, v)); }
  spark(x, y, z, n, c, sp = 9, o = {}) { n = Math.ceil(n * this.dim); C.set(c); for (let i = 0; i < n; i++) { const a = o.a != null ? o.a + R(-.7, .7) : R(TAU), s = R(.35, 1) * sp; this.add.add(x, y, z, Math.sin(a) * s, R(.1, .8) * sp * .6, Math.cos(a) * s, R(.18, .45), R(.07, .14), .02, C.r * 3, C.g * 3, C.b * 3, 1, 0, 14, 2.5); } }
  glow(x, y, z, c, s, t = .15, i = 2) { i *= this.dim; C.set(c); this.add.add(x, y, z, 0, 0, 0, t, s, s * 1.5, C.r * i, C.g * i, C.b * i, .8, 1); }
  smoke(x, y, z, n, c, s = 1, o = {}) { C.set(c); for (let i = 0; i < n; i++) { const a = R(TAU), v = R(.4, 1) * (o.v ?? 3); this.smk.add(x + R(-.3, .3), y + R(.3), z + R(-.3, .3), Math.sin(a) * v, R(.3, 1.4), Math.cos(a) * v, R(.5, 1.1), s * .5, s * R(1.2, 2), C.r, C.g, C.b, o.al ?? .35, 2, -.4, 2.4); } }
  fire(x, y, z, n, s = 1, v = 3) { n = Math.ceil(n * this.dim); for (let i = 0; i < n; i++) { const a = R(TAU), k = R(); this.add.add(x + R(-.3, .3) * s, y, z + R(-.3, .3) * s, Math.sin(a) * v * k, R(1.5, 5), Math.cos(a) * v * k, R(.25, .6), R(.3, .55) * s, .05, 2.4, R(.5, 1.1), .12, .8, 1, -2, 2); } }
  slash(x, z, a, r, arc, c, dir, y = 1.15, dur = .2, al = 1, tilt = .1 * dir) { this.decal({ t: 7, x, z, a, r: r * 1.12, arc, c, dur, y, k: dir, rx: .1, hdr: .5 + 1.2 * al, al, rz: tilt }); }
  bolt(x1, z1, x2, z2, c = 0xffe45e) { let px = x1, pz = z1; const n = 6; for (let i = 1; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t + (i < n ? R(-.45, .45) : 0), z = z1 + (z2 - z1) * t + (i < n ? R(-.45, .45) : 0); this.beam(px, pz, x, z, .16, c, .16); px = x; pz = z; } this.glow(x2, 1.2, z2, c, 1.1, .16, 1.6); }
  beam(x1, z1, x2, z2, w, c, t, y = 1.2) { const m = this.bp?.pop() || new THREE.Mesh(this.bgeo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.material.color.set(c).multiplyScalar(2.2); const L = Math.hypot(x2 - x1, z2 - z1); m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); m.rotation.set(-Math.PI / 2, 0, Math.atan2(x2 - x1, z2 - z1) + Math.PI, 'YXZ'); m.rotation.set(-Math.PI / 2, Math.atan2(x2 - x1, z2 - z1), 0, 'YXZ'); m.scale.set(w, L, 1); m.renderOrder = 7; this.scene.add(m); this.beams.push({ m, t, d: t, w }); }

  /* 규칙이 보낸 폭발 종류별 연출 */
  // own: 0 적이나 세상, 1 내 기술, 2 동료의 기술
  blast(k, x, z, r, own = 0) { if (!own) return this.burst(k, x, z, r); const d = this.dim; this.dim = own === 2 ? .4 : 1; try { const s = this.burst(k, x, z, r); this.punch(k, x, z, r); return PSND[k] || s; } finally { this.dim = d; } }
  // 내 기술이 맞는 자리에 더하는 화려함
  punch(k, x, z, r) {
    const L = (n, f) => { const e = { holyl: 17, voltl: 15, crackl: 12, firel: 23, lance: 10, ray: 13 }[k]; for (let i = 0; i < n; i++) { const q = (i + .6) / n * e; f(x + Math.sin(r) * q, z + Math.cos(r) * q, i); } };
    switch (k) {
      case 'fire': case 'boom': case 'meteor2': this.star(x, z, r * 1.7, 0xffb050, .3); this.dome(x, z, r * 1.15, 0xff8a30, .38); this.pillar(x, z, r * 1.1, r * 2.2, 0xff9a40, .4); this.crack(x, z, r * .95, 0xff7a20, 1.8); this.streak(x, .8, z, 16, 0xffb050, 17); break;
      case 'slam': this.star(x, z, r * 1.5, 0xffd890, .3); this.dome(x, z, r * 1.05, 0xffcf80, .34); this.crack(x, z, r * 1.05, 0xffa840, 1.8); this.streak(x, .6, z, 14, 0xffcf80, 16); break;
      case 'shock': this.dome(x, z, r, 0xdfe8ff, .28, .6); break;
      case 'dark': this.star(x, z, r * 1.6, 0xb070ff, .34); this.dome(x, z, r * 1.1, 0xa060ff, .42); this.pillar(x, z, r * .8, r * 1.9, 0x9a5cff, .42); this.crack(x, z, r, 0x9050ff, 1.4); break;
      case 'frost': for (let i = 0; i < 7; i++) { const a = R(TAU), q = R(r * .8); this.spike(x + Math.sin(a) * q, z + Math.cos(a) * q, R(.9, 1.8), 0x9fe2ff, a, .35, .8, R(.05)); } this.star(x, z, r * 1.6, 0x8fdcff, .26); break;
      case 'poison': this.dome(x, z, r, 0x8af060, .45); break;
      case 'strike': this.pillar(x, z, 2.2, 10, 0xffe66a, .26, 1); this.star(x, z, r * 1.9, 0xfff0a0, .26); this.crack(x, z, r * .9, 0xffd040, .9); break;
      case 'cut': this.slash(x, z, r, 1.9, 1.5, 0x8affc4, R() < .5 ? 1 : -1, 1.1, .2, 1, R(-.5, .5)); this.glow(x, 1.1, z, 0xffffff, .9, .1, 1.4); break;
      case 'rain': this.pillar(x, z, .7, 7, 0x8affc4, .22, .9); this.star(x, z, r * 1.2, 0x8affc4, .2); break;
      case 'mark': this.pillar(x, z, .9, 4, 0xb070ff, .9, .7); break;
      case 'holy': this.pillar(x, z, r * .8, r * 2.4, 0xffe6a0, .45); this.star(x, z, r * 1.7, 0xffe6a0, .3); this.dome(x, z, r, 0xffd070, .35); this.crack(x, z, r * .9, 0xffc850, 1.2); break;
      case 'punch': this.star(x, z, r * 1.5, 0xffc070, .2); this.dome(x, z, r * .9, 0xffb060, .22, .7); break;
      case 'stomp': for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + R(.4); this.spike(x + Math.sin(a) * r * .75, z + Math.cos(a) * r * .75, R(.7, 1.2), 0xa88a70, a, .5, .6, 0); } this.crack(x, z, r, 0xff9a30, 1); break;
      case 'fang': this.star(x, z, 2.4, 0x8af060, .24); for (const q of [-.5, .5]) this.slash(x, z, q, 1.6, 1.1, 0x8af060, q > 0 ? 1 : -1, 1.1, .2, 1, q); break;
      case 'flash': this.star(x, z, r * 2, 0xfff6d8, .4); this.dome(x, z, r, 0xfff2c0, .4); this.pillar(x, z, 3, 7, 0xfff2c0, .35, .8); break;
      case 'lance': L(4, (X, Z) => { this.star(X, Z, 2.2, 0xffe6a0, .2); this.streak(X, 1, Z, 3, 0xffe6a0, 9); }); break;
      case 'ray': L(5, (X, Z) => { if (R() < .5) this.star(X, Z, 1.8, 0xa060ff, .16); this.streak(X, 1.1, Z, 1, 0xb890ff, 9); }); break;
      case 'smite': break;
      case 'icewall': for (let q = .3; q < 9; q += .55) this.spike(x + Math.sin(r) * q + R(-.25, .25), z + Math.cos(r) * q + R(-.25, .25), R(2, 3.1), 0x9fe2ff, R(TAU), R(.02, .16), 3.1, q * .012); break;
      case 'holyl': L(5, (X, Z) => this.dome(X, Z, 2, 0xffe6a0, .24, .5)); L(9, (X, Z) => this.streak(X, 1, Z, 3, 0xffe6a0, 12)); break;
      case 'voltl': L(5, (X, Z) => this.star(X, Z, 2.4, 0xffe66a, .22)); break;
      case 'firel': L(6, (X, Z) => { this.pillar(X, Z, 3, 5.5, 0xff8a30, .42); this.star(X, Z, 3.6, 0xffa040, .26); }); break;
      case 'crackl': L(8, (X, Z) => this.streak(X, .4, Z, 3, 0xffcf80, 11)); break;
    }
  }
  burst(k, x, z, r) {
    const ring = (c, rr = r, d = .45, h = 1.6) => this.decal({ t: 4, x, z, r: rr * 1.15, c, dur: d, hdr: h }), scorch = (c = 0x401000, d = 3) => this.decal({ t: 5, x, z, r: r * .95, c, dur: d, add: false, a: R(6) });
    const dust = (n = 10, c = 0x8a7a6a) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; C.set(c); this.smk.add(x + Math.sin(a) * r * .5, .3, z + Math.cos(a) * r * .5, Math.sin(a) * 5, R(.5, 1.5), Math.cos(a) * 5, R(.5, .9), .5, R(1.3, 2.1), C.r, C.g, C.b, .32, 2, 0, 3); } };
    const rock = (n, c) => { for (let i = 0; i < n; i++) { const a = R(TAU), v = R(2, 8); this.deb.add(x + Math.sin(a) * r * .4, .3, z + Math.cos(a) * r * .4, Math.sin(a) * v, R(5, 11), Math.cos(a) * v, R(.1, .28), c); } };
    switch (k) {
      case 'fire': case 'boom': case 'bomb': case 'meteor2': { const b = k === 'boom' ? .7 : 1; ring(0xff7a2a); scorch(); this.fire(x, .5, z, 26 * b, r * .42, r * 2.2); this.spark(x, .8, z, 16 * b, 0xffa040, 13); this.smoke(x, .8, z, 6, 0x2a2220, r * .6); this.glow(x, 1, z, 0xff8030, r * 1.3, .2, 1.5); this.light(x, 2.2, z, 0xff7a2a, 90 * b, .35); this.kick(.32 * b + (k === 'bomb' ? .15 : 0)); return 'boom'; }
      case 'slam': ring(0xffc080, r * 1.15); dust(18); rock(16, 0x6d6560); this.decal({ t: 5, x, z, r, c: 0x201510, dur: 4, add: false, a: R(6) }); this.kick(.6); this.light(x, 2, z, 0xffb060, 50, .25); return 'slam';
      case 'crack': dust(10); rock(8, 0x6d6560); ring(0xffd0a0, r, .3, 1); this.kick(.26); return 'slam';
      case 'shock': ring(0xdfe8ff, r, .35); dust(8); this.kick(.16); return 'hit2';
      case 'weak': ring(0x7df0ff, r * 1.5, .3, 2.2); this.glow(x, 1.2, z, 0x9af4ff, 1.5, .16, 1.6); this.spark(x, 1.3, z, 14, 0x7df0ff, 13); this.kick(.22); return 'crit';
      case 'pop': ring(0xffb040, r, .3, 1.7); this.fire(x, .8, z, 14, r * .35, r * 2); this.spark(x, 1, z, 10, 0xffc060, 11); this.light(x, 2, z, 0xff9a40, 45, .25); this.kick(.16); return 'fireb';
      case 'portal': this.decal({ t: 8, x, z, r, c: 0xff3a60, dur: 1, hdr: 1.8 }); this.decal({ t: 3, x, z, r, arc: .86, c: 0xff2038, dur: 1, add: false }); this.smoke(x, .4, z, 6, 0x2a0a1c, 1.2); return 'dark';
      case 'haven': this.decal({ t: 8, x, z, r: 3.7, c: 0x7af0b8, dur: r + .2, hdr: 2.2 }); this.pool({ x, z, r: 3.2, c: 0x7af0b8, t: r, k: 0 }); this.light(x, 3, z, 0x7af0b8, 90, r + .4); return 'ready';
      case 'wave': this.decal({ t: 4, x, z, r: r * 1.08, c: 0x9fe4ff, dur: .4, hdr: 1.8 }); for (let i = 0; i < 26; i++) { const a = R(TAU), q = r - R(3); this.deb.add(x + Math.sin(a) * q, .2, z + Math.cos(a) * q, Math.sin(a) * 2, R(4, 9), Math.cos(a) * 2, R(.12, .3), 0xbfe6ff); } this.kick(.34); return 'slam';
      case 'flame': case 'soul': case 'chillb': { const L = k === 'soul' ? 20 : k === 'flame' ? 18 : 15, c = { flame: 0xff7020, soul: 0xa050ff, chillb: 0x8fdcff }[k]; C.set(c); const cr = C.r, cg = C.g, cb = C.b; for (let i = 0; i < 26; i++) { const a = r + R(-.24, .24), v = R(24, 46), q = R(2, 5); this.add.add(x + Math.sin(a) * q, R(1, 2.6), z + Math.cos(a) * q, Math.sin(a) * v, R(-2, 1), Math.cos(a) * v, L / v * R(.6, 1), R(.5, 1), .25, cr * 1.6, cg * 1.6, cb * 1.6, .5, 0, 0, 1); } this.beam(x + Math.sin(r) * 3, z + Math.cos(r) * 3, x + Math.sin(r) * L, z + Math.cos(r) * L, 2.6, c, .2, k === 'flame' ? .3 : .16); this.light(x + Math.sin(r) * 6, 2.5, z + Math.cos(r) * 6, c, 80, .3); this.kick(.12); return k === 'chillb' ? 'ice' : k === 'soul' ? 'dark' : 'boom'; }
      case 'half': for (let i = 0; i < 46; i++) { const X = x + R(-r, r), Z = z + R(-14, 14); this.fire(X, .4, Z, 3, 1.3, 5); } for (let i = 0; i < 5; i++) this.decal({ t: 5, x: x + R(-r, r) * .7, z: z + R(-10, 10), r: 4.5, c: 0x401000, dur: 2.5, add: false, a: R(6) }); this.light(x, 5, z, 0xff7020, 220, .5); this.kick(.7); return 'boom';
      case 'grave': ring(0xffd0a0, r, .3, 1); dust(12); rock(10, 0x6d6560); this.kick(.3); return 'slam';
      case 'grl': case 'sweep': { const L = k === 'grl' ? 8 : 20, c = k === 'grl' ? 0xff4a50 : 0xff5a18, ex = x + Math.sin(r) * L, ez = z + Math.cos(r) * L; this.beam(x, z, ex, ez, 1.5, c, .24, .5); this.beam(x, z, ex, ez, .4, 0xffffff, .16, .6); for (let i = 1; i < L; i += 1.7) { const X = x + Math.sin(r) * i, Z = z + Math.cos(r) * i; if (k === 'grl') this.deb.add(X, .2, Z, R(-2, 2), R(3, 7), R(-2, 2), R(.1, .24), 0x6d6560, .9); else this.fire(X, .3, Z, 1, .9, 1); } this.kick(.16); return k === 'grl' ? 'slam' : 'boom'; }
      case 'holy': ring(0xffe09a, r * 1.1, .45, 2); this.spark(x, 1, z, 16, 0xffe6a0, 13); this.light(x, 3, z, 0xffe0a0, 60, .3); this.kick(.3); return 'boom';
      case 'punch': ring(0xffc890, r, .2, 1.2); this.spark(x, 1.1, z, 10, 0xffd8a0, 12); this.kick(.14); return 'hit2';
      case 'stomp': ring(0xffb878, r, .3, 1.2); dust(8); rock(5, 0x6d6560); this.kick(.16); return 'slam';
      case 'fang': this.spark(x, 1.1, z, 9, 0x8af060, 9); return 'cut';
      case 'flash': ring(0xfff6d8, r, .3, 1.8); this.spark(x, 1.4, z, 22, 0xfff2c0, 17); this.light(x, 3, z, 0xfff2d0, 80, .3); this.kick(.2); return 'crit';
      // 보스가 힘을 모은다. r 초 뒤에 충격파가 터진다
      case 'charge': { const n = Math.ceil(r / .12); for (let i = 0; i < n; i++) this.later?.push([i * .12, () => { for (let q = 0; q < 6; q++) { const a = R(TAU), d = R(5, 7.5); this.add.add(x + Math.sin(a) * d, R(.3, 2.4), z + Math.cos(a) * d, -Math.sin(a) * d * 2.4, 0, -Math.cos(a) * d * 2.4, .38, .2, .06, 2.4, .5, .25, .9, 0); } }]); this.light(x, 3, z, 0xff4a2a, 90, r); return 'dark'; }
      case 'root': case 'roots': { const n = k === 'roots' ? 16 : 7; for (let i = 0; i < n; i++) { const a = k === 'roots' ? i / n * TAU : R(TAU), q = k === 'roots' ? r : R(r * .75); this.spike(x + Math.sin(a) * q, z + Math.cos(a) * q, k === 'roots' ? R(1.5, 2.3) : R(.9, 1.7), 0x6f5440, a, k === 'roots' ? -.3 : R(-.5, .5), .9, R(.05)); } dust(8); rock(6, 0x4a3a2c); this.kick(.2); return 'slam'; }
      case 'thorn': ring(0xff9a9a, r, .3); return 'hit2';
      case 'cry': ring(0x6fb4ff, r, .55); ring(0xffffff, r * .7, .4, 1); this.decal({ t: 8, x, z, r: r * .8, c: 0x6fb4ff, dur: .9, hdr: 1.4 }); this.light(x, 2, z, 0x6fb4ff, 60, .5); this.kick(.25); return 'cry';
      case 'nova': ring(r > 9 ? 0x6a8ae0 : 0x9fe4ff, r, .5, r > 9 ? .8 : 2); if (r <= 9) ring(0x5fb0ff, r * .75, .6); for (let i = 0; i < 40; i++) { const a = R(TAU), v = R(6, 16); this.add.add(x, .7, z, Math.sin(a) * v, R(0, 3), Math.cos(a) * v, R(.3, .7), .16, .04, 1, 2, 3, 1, 0, 3, 3); } this.light(x, 2, z, 0x80d0ff, 70, .5); this.kick(.25); return 'ice';
      case 'frost': ring(0x9fe4ff, r, .45, 1.8); rock(9, 0xbfe6ff); for (let i = 0; i < 18; i++) { const a = R(TAU), q = R(r * .85); this.add.add(x + Math.sin(a) * q, .2, z + Math.cos(a) * q, 0, R(3, 9), 0, R(.25, .55), .18, .03, .9, 1.8, 2.6, 1, 0, 0, 1); } this.decal({ t: 5, x, z, r: r * .95, c: 0x1c4a66, dur: 1.8, add: false }); this.light(x, 1.6, z, 0x80d0ff, 45, .3); this.kick(.22); return 'ice';
      case 'poison': ring(0x7af08a, r, .4, 1.6); for (let i = 0; i < 18; i++) { const a = R(TAU), q = R(r * .8); this.add.add(x + Math.sin(a) * q, .3, z + Math.cos(a) * q, 0, R(1, 4), 0, R(.4, .8), .2, .05, .5, 2, .7, .9, 1); } this.smoke(x, .5, z, 8, 0x3a6a3a, r * .5); this.light(x, 1.5, z, 0x60e070, 40, .3); return 'brk';
      case 'smoke': this.smoke(x, .8, z, 14, 0x7a8480, r * .55, { v: r * .9, al: .5 }); return 'blink';
      case 'mark': this.decal({ t: 8, x, z, r: 1.6, c: 0xb070ff, dur: 1.1, hdr: 1.8 }); this.glow(x, 2.4, z, 0xb070ff, .9, .3, 1.6); return null;
      case 'rain': { this.beam(x + .5, z - 1.4, x, z, .14, 0x9affc8, .16, 1.6); ring(0x8affc0, r, .22, 1.3); this.spark(x, .4, z, 6, 0x9affc8, 8); this.kick(.07); return 'cut'; }
      case 'strike': { for (let q = 0; q < 2; q++) this.bolt(x + R(-2, 2), z - 9, x, z); ring(0xffe45e, r, .3, 1.8); this.spark(x, .6, z, 12, 0xfff0a0, 12); this.light(x, 3, z, 0xffe080, 90, .2); this.kick(.2); return 'zap'; }
      case 'rage': case 'roar': ring(k === 'rage' ? 0xff5a2a : 0xffa060, r, .6, 1); ring(0xffd0a0, r * .7, .4, .5); dust(16); this.kick(k === 'roar' ? .9 : .5); return 'roar';
      case 'spring': this.decal({ t: 8, x, z, r, c: 0x7af0b8, dur: 1.4, hdr: 1.6 }); for (let i = 0; i < 24; i++) this.add.add(x + R(-2, 2), .2, z + R(-2, 2), 0, R(1, 3), 0, R(.7, 1.4), .1, .03, .6, 2.4, 1.4, 1, 1); return 'heal';
      case 'duo': ring(0x7af0b8, r * 1.5, .3, 2.2); this.glow(x, 1.2, z, 0x9affd0, 1.5, .16, 1.6); this.spark(x, 1.3, z, 12, 0x7af0b8, 12); this.kick(.2); return 'duo';
      case 'exec': this.glow(x, 1.2, z, 0xffffff, 1.4, .14); this.beam(x - 1.6, z - 1.2, x + 1.6, z + 1.2, .2, 0xffffff, .2); this.beam(x + 1.6, z - 1.2, x - 1.6, z + 1.2, .2, 0xffffff, .2); return 'crit';
      case 'cut': { const a = r; this.beam(x - Math.sin(a) * 2.3, z - Math.cos(a) * 2.3, x + Math.sin(a) * 2.3, z + Math.cos(a) * 2.3, .22, 0x8affc0, .2); this.spark(x, 1.2, z, 5, 0x8affc0, 10); this.kick(.1); return 'cut'; }
      case 'dark': ring(0xa050ff, r, .4, 1.8); for (let i = 0; i < 16; i++) { const a = R(TAU), q = R(r * .8); this.add.add(x + Math.sin(a) * q, .2, z + Math.cos(a) * q, 0, R(4, 9), 0, R(.25, .5), .2, .04, 1.2, .4, 2.4, 1, 0, 0, 1); } this.decal({ t: 5, x, z, r: r * .9, c: 0x200840, dur: 1.6, add: false }); this.light(x, 1.5, z, 0x9040ff, 40, .3); this.kick(.15); return 'dark';
      case 'blink': ring(0x9affc8, r, .35); this.smoke(x, 1, z, 9, 0x1c2a24, 1.3); this.spark(x, 1.2, z, 14, 0x9affc8, 8); return 'blink';
      case 'dash': dust(12); this.kick(.35); return 'dashb';
      case 'lance': case 'ray': { const L = k === 'ray' ? 13 : 10, c = k === 'ray' ? 0x9a5cff : 0xffd070, ex = x + Math.sin(r) * L, ez = z + Math.cos(r) * L; this.beam(x, z, ex, ez, k === 'ray' ? 1.9 : 1.3, c, k === 'ray' ? .13 : .3, 1); this.beam(x, z, ex, ez, k === 'ray' ? .6 : .4, 0xffffff, k === 'ray' ? .11 : .24, 1.05); this.spark(ex, 1, ez, k === 'ray' ? 4 : 10, c, 9); if (k === 'lance') { this.pillars.add({ x: ex - Math.sin(r), z: ez - Math.cos(r), w: .7, h: 3.4, c, d: .75, al: .9 * this.dim }); this.kick(.14); } return k === 'ray' ? null : 'hit2'; }
      case 'chain': for (const q of [-.42, 0, .42]) this.beam(x, z, x + Math.sin(r + q) * 9, z + Math.cos(r + q) * 9, .28, 0xffd070, .34, 1); return 'block';
      case 'smite': this.slash(x, z, r, 5.2, 1.5, 0xffe6a0, R() < .5 ? 1 : -1, 1.1, .24, 1, .15); this.kick(.2); return 'hit2';
      case 'icewall': this.kick(.25); this.light(x + Math.sin(r) * 4.5, 2, z + Math.cos(r) * 4.5, 0x8fdcff, 60, .4); return 'ice';
      case 'holyl': case 'voltl': { const L = k === 'holyl' ? 17 : 15, c = k === 'holyl' ? 0xffd070 : 0xffe45e, ex = x + Math.sin(r) * L, ez = z + Math.cos(r) * L; if (k === 'holyl') this.beam(x, z, ex, ez, 3.4, c, .2, .7); this.beam(x, z, ex, ez, k === 'holyl' ? 1.2 : .5, 0xffffff, .18, .8); if (k === 'voltl') for (let q = 0; q < 3; q++) this.bolt(x, z, ex, ez); for (let i = 1; i < L; i += 1.4) this.spark(x + Math.sin(r) * i, .8, z + Math.cos(r) * i, 2, c, 7); this.light(x + Math.sin(r) * 4, 2, z + Math.cos(r) * 4, c, 70, .25); this.kick(.2); return k === 'holyl' ? 'hit2' : 'zap'; }
      case 'beam': case 'firel': case 'icel': case 'crackl': { const L = k === 'crackl' ? 12 : k === 'icel' ? 17 : 23, c = k === 'icel' ? 0x7fd8ff : k === 'beam' ? 0xb060ff : k === 'firel' ? 0xff7020 : 0xffc890, ex = x + Math.sin(r) * L, ez = z + Math.cos(r) * L; if (k !== 'crackl') { this.beam(x, z, ex, ez, 2.6, c, .3, .5); this.beam(x, z, ex, ez, .8, 0xffffff, .22, .6); } for (let i = 0; i < L; i += .8) { const X = x + Math.sin(r) * i, Z = z + Math.cos(r) * i; if (k === 'beam') this.add.add(X, .3, Z, R(-1, 1), R(2, 7), R(-1, 1), R(.2, .5), .2, .03, 1.4, .5, 2.6, 1, 0); else if (k === 'firel') this.fire(X, .3, Z, 2, 1, 1.5); else { this.deb.add(X, .2, Z, R(-2, 2), R(4, 8), R(-2, 2), R(.12, .28), k === 'icel' ? 0xbfe6ff : 0x6d6560, 1); this.smoke(X, .3, Z, 1, k === 'icel' ? 0xa8d0e8 : 0x8a7a6a, 1); } } this.kick(.4); return k === 'icel' ? 'ice' : k === 'firel' ? 'boom' : k === 'beam' ? 'dark' : 'slam'; }
      case 'sword': case 'meteor': this.drops.push({ k, x, z, r, t: 0, own: this.dim < 1 ? 2 : 1, d: k === 'sword' ? .28 : .45 }); this.decal({ t: 0, x, z, r, c: 0x7fd8ff, dur: .45, al: .45 }); return null;
    }
  }
  // 바닥에 남는 기운에서 피어오르는 입자
  pool(o) { this.pools.push(o); }
  later = [];
  update(dt, onLand) {
    for (let i = this.later.length - 1; i >= 0; i--) if ((this.later[i][0] -= dt) <= 0) this.later.splice(i, 1)[0][1]();
    for (const o of [...this.pools]) { if ((o.t -= dt) <= 0) { this.pools.splice(this.pools.indexOf(o), 1); continue; } if (Math.random() > dt * 26) continue; C.set(o.c); const a = R(TAU), q = Math.sqrt(R()) * o.r, X = o.x + Math.sin(a) * q, Z = o.z + Math.cos(a) * q, v = o.k === 3 ? -4 : 0; this.add.add(X, .25, Z, Math.sin(a) * v, R(.8, 2.4), Math.cos(a) * v, R(.5, 1), .15, .03, C.r * 2, C.g * 2, C.b * 2, .9, 1); }
    this.time += dt; this.add.update(dt); this.smk.update(dt); this.deb.upd(dt); this.pillars.update(dt); this.domes.update(dt); this.spikes.update(dt); this.shake = Math.max(0, this.shake - dt * 2.4);
    for (const d of [...this.dec]) { d.t += dt; const u = d.m.material.uniforms; u.uP.value = Math.min(1, d.t / d.dur); if (d.o.tel) { const k = Math.max(0, u.uP.value - .55) / .45; u.uA.value = d.o.al * this.mark * (.62 + .38 * k * k); } u.uTime.value = this.time; if (d.t >= d.dur) this.drop(d); }
    for (const b of [...this.beams]) { b.t -= dt; const k = b.t / b.d; b.m.scale.x = b.w * k; b.m.material.opacity = k; if (b.t <= 0) { this.beams.splice(this.beams.indexOf(b), 1); b.m.removeFromParent(); (this.bp || (this.bp = [])).push(b.m); } }
    for (const l of this.lights) { const q = l.userData; q.t = Math.max(0, q.t - dt); l.intensity = q.i * (q.t / q.m) ** 2; }
    for (const p of [...this.drops]) { p.t += dt; onLand?.(p, dt); if (p.t >= p.d) { this.drops.splice(this.drops.indexOf(p), 1); } }
  }
  clear() { this.later.length = 0; this.pillars.clear(); this.domes.clear(); this.spikes.clear(); for (const d of [...this.dec]) this.drop(d); for (const p of this.drops) p.m?.removeFromParent(); this.drops.length = this.pools.length = 0; for (const s of [this.add, this.smk]) for (const q of s.d) q.life = 0; }
}
