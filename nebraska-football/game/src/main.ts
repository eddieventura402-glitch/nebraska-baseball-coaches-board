import * as THREE from 'three';
import { newDrive, endPlay, downText, DriveState, PlayEnd } from './rules';

// ================= types / constants =================
interface School { slug: string; name: string; city: string; mascot: string; primaryColor: string; secondaryColor: string; logo: string | null; logoOk: boolean; bbClass: string | null }
interface Colors { primary: string; secondary: string }
type Call = 'blitz' | 'zone' | 'man';
const HALF_W = 26.5, QLEN = 120;
const PLAYER_SPEED = 7, BURST_SPEED = 10.5, DEF_SPEED = 6.0, CPU_CARRIER_SPEED = 6.5;
const $ = (id: string) => document.getElementById(id)!;
const V2 = THREE.Vector2; type V2 = THREE.Vector2;

// ================= renderer / scene =================
const canvas = $('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fd0ff);
scene.fog = new THREE.Fog(0x8fd0ff, 70, 190);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xdff0ff, 0x4f7f3f, 1.5));
const sun = new THREE.DirectionalLight(0xfff2d6, 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 120 });
sun.shadow.bias = -0.0004; scene.add(sun, sun.target);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.75 ? 68 : 52; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ================= helpers =================
const matCache = new Map<string, THREE.MeshStandardMaterial>();
const mat = (c: string | number) => { const k = String(c); let m = matCache.get(k); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0 }); matCache.set(k, m); } return m; };
function box(w: number, h: number, d: number, color: string | number, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)); m.castShadow = shadow; m.receiveShadow = true; return m;
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const colorDist = (a: string, b: string) => { const x = new THREE.Color(a), y = new THREE.Color(b); return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b); };

// ================= avatars (shared geometry) =================
const G = {
  torso: new THREE.BoxGeometry(1.15, 1.3, 0.65), head: new THREE.BoxGeometry(0.8, 0.8, 0.8),
  helmet: new THREE.BoxGeometry(0.98, 0.55, 0.98), mask: new THREE.BoxGeometry(0.7, 0.34, 0.08),
  leg: new THREE.BoxGeometry(0.48, 1.2, 0.52).translate(0, -0.6, 0), arm: new THREE.BoxGeometry(0.36, 1.15, 0.38).translate(0, -0.5, 0),
  shoe: new THREE.BoxGeometry(0.5, 0.2, 0.7), ring: new THREE.RingGeometry(1.0, 1.3, 28).rotateX(-Math.PI / 2),
  numPlane: new THREE.PlaneGeometry(0.85, 0.85),
};
const numTex = new Map<string, THREE.CanvasTexture>();
function numberTexture(n: number, color: string) {
  const k = n + color; let t = numTex.get(k); if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  x.font = '900 100px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 10; x.strokeStyle = '#000a'; x.strokeText(String(n), 64, 70); x.fillStyle = color; x.fillText(String(n), 64, 70);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; numTex.set(k, t); return t;
}
const faceTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!;
  x.fillStyle = '#ffd8b0'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#222'; x.fillRect(16, 20, 8, 12); x.fillRect(40, 20, 8, 12);
  x.lineWidth = 5; x.strokeStyle = '#222'; x.beginPath(); x.arc(32, 36, 14, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.8 });
const skinMat = mat('#ffd8b0');

class Avatar {
  group = new THREE.Group(); body = new THREE.Group(); legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh; ring: THREE.Mesh;
  pos = new V2(); vel = new V2(); stun = 0; blocked = 0; phase = Math.random() * 6; yaw = 0; lean = 0;
  role = ''; man: Avatar | null = null; home = new V2(); route = { dir: 1, kind: 0 }; num: number; carrying = false;
  constructor(c: Colors, num: number, facing: 1 | -1) {
    this.num = num; this.yaw = facing > 0 ? 0 : Math.PI;
    const jersey = mat(c.primary), pants = mat(c.secondary), helmetC = mat(colorDist(c.primary, c.secondary) < 0.3 ? '#dddddd' : c.secondary);
    const torso = new THREE.Mesh(G.torso, jersey); torso.position.y = 1.95;
    const head = new THREE.Mesh(G.head, [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]); head.position.y = 3.0;
    const helmet = new THREE.Mesh(G.helmet, helmetC); helmet.position.y = 3.3;
    const mask = new THREE.Mesh(G.mask, mat('#2a2a2a')); mask.position.set(0, 3.0, 0.45);
    this.legL = new THREE.Mesh(G.leg, pants); this.legR = new THREE.Mesh(G.leg, pants);
    this.legL.position.set(-0.28, 1.3, 0); this.legR.position.set(0.28, 1.3, 0);
    this.armL = new THREE.Mesh(G.arm, jersey); this.armR = new THREE.Mesh(G.arm, jersey);
    this.armL.position.set(-0.78, 2.5, 0); this.armR.position.set(0.78, 2.5, 0);
    const shoes = [-0.28, 0.28].map(x => { const s = new THREE.Mesh(G.shoe, mat('#ffffff')); s.position.set(x, 0.1, 0.1); return s; });
    const nb = new THREE.Mesh(G.numPlane, new THREE.MeshBasicMaterial({ map: numberTexture(num, c.secondary), transparent: true })); nb.position.set(0, 1.95, -0.34); nb.rotation.y = Math.PI;
    const nf = new THREE.Mesh(G.numPlane, nb.material); nf.position.set(0, 1.95, 0.34);
    this.body.add(torso, head, helmet, mask, this.legL, this.legR, this.armL, this.armR, nb, nf, ...shoes);
    this.body.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    this.ring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.95 })); this.ring.position.y = 0.08; this.ring.visible = false;
    this.group.add(this.body, this.ring); this.group.scale.setScalar(0.92); scene.add(this.group);
  }
  setPos(x: number, z: number) { this.pos.set(x, z); this.sync(); }
  sync() { this.group.position.set(this.pos.x, 0, this.pos.y); this.group.rotation.y = this.yaw; }
  animate(dt: number) {
    const sp = this.vel.length(); this.phase += dt * (4 + sp * 1.5);
    const sw = Math.sin(this.phase) * Math.min(1, sp / 4) * 0.95;
    this.legL.rotation.x = sw; this.legR.rotation.x = -sw; this.armL.rotation.x = -sw * (this.carrying ? 0.2 : 1); this.armR.rotation.x = this.carrying ? -1.1 : sw;
    if (sp > 0.3) { const t = Math.atan2(this.vel.x, this.vel.y); let d = t - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 14); }
    this.body.position.y = Math.abs(Math.sin(this.phase)) * Math.min(1, sp / 6) * 0.18;
    this.body.rotation.z = this.stun > 0 ? Math.sin(this.phase * 3) * 0.35 : 0;
    this.body.rotation.x = sp > 5 ? 0.12 : 0;
  }
  remove() { scene.remove(this.group); }
}
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12).scale(0.7, 0.7, 1.1), mat('#7b3f00')); ball.castShadow = true; scene.add(ball);

// ================= field / stadium =================
function textTex(text: string, color: string, w = 1024, h = 160, font = 120) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!;
  x.font = `900 ${font}px system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 10; x.strokeStyle = '#0007'; x.strokeText(text.toUpperCase(), w / 2, h / 2 + 4); x.fillStyle = color; x.fillText(text.toUpperCase(), w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function decal(tex: THREE.Texture, w: number, h: number, x: number, z: number, rot = 0, opacity = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity, fog: true }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, 0.16, z); return m;
}
let field = new THREE.Group(); scene.add(field);
function buildField(u: School, uc: Colors, c: School, cc: Colors) {
  const g = new THREE.Group();
  const grass = box(80, 0.2, 140, 0x3b8f35, false); grass.position.set(0, -0.15, 50); g.add(grass);
  for (let i = -10; i < 110; i += 5) { const st = box(53.3, 0.06, 5, ((i / 5) & 1) ? 0x3c9a38 : 0x49ad45, false); st.position.set(0, -0.02, i + 2.5); st.castShadow = false; g.add(st); }
  const ez0 = box(53.3, 0.08, 10, uc.primary, false); ez0.position.set(0, 0, -5); g.add(ez0);
  const ez1 = box(53.3, 0.08, 10, cc.primary, false); ez1.position.set(0, 0, 105); g.add(ez1);
  for (let y = 0; y <= 100; y += 5) { const l = box(53.3, 0.1, y % 10 ? 0.15 : 0.3, 0xffffff, false); l.position.set(0, 0.03, y); g.add(l); }
  for (const x of [-26.6, 26.6]) { const l = box(0.4, 0.1, 100, 0xffffff, false); l.position.set(x, 0.03, 50); g.add(l); }
  for (let y = 10; y <= 90; y += 10) { const n = Math.min(y, 100 - y); const t = textTex(String(n), '#ffffff', 256, 160, 130);
    for (const side of [-1, 1]) g.add(decal(t, 4, 2.5, side * 19, y, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0.85)); }
  g.add(decal(textTex(u.mascot, uc.secondary), 40, 6.2, 0, -5, 0)); g.add(decal(textTex(c.mascot, cc.secondary), 40, 6.2, 0, 105, Math.PI));
  if (u.logo) new THREE.TextureLoader().load('/' + u.logo, t => { t.colorSpace = THREE.SRGBColorSpace; g.add(decal(t, 15, 15, 0, 50, Math.PI, 0.6)); });
  // sideline + stands + crowd
  for (const side of [-1, 1]) {
    for (let r = 0; r < 6; r++) { const st = box(3, 1, 118, r % 2 ? '#b8bcc4' : '#d2d6dc', false); st.position.set(side * (32 + r * 3), 0.5 + r * 1.1, 50); g.add(st); }
    const N = 520, crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 1.6, 1.0), new THREE.MeshLambertMaterial(), N); const col = new THREE.Color(), m4 = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { const r = Math.floor(Math.random() * 6);
      m4.setPosition(side * (32 + r * 3 + (Math.random() - 0.5) * 1.8), 1.6 + r * 1.1, -2 + Math.random() * 104); crowd.setMatrixAt(i, m4);
      col.set(Math.random() < 0.55 ? uc.primary : Math.random() < 0.5 ? cc.primary : '#e9e9e9').offsetHSL(0, 0, (Math.random() - 0.5) * 0.2); crowd.setColorAt(i, col); }
    g.add(crowd);
    for (const z of [-4, 104]) { const pole = box(0.6, 26, 0.6, '#555', false); pole.position.set(side * 40, 13, z); const lamp = new THREE.Mesh(new THREE.BoxGeometry(6, 2.4, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff6c8 })); lamp.position.set(side * 40, 26, z); g.add(pole, lamp); }
  }
  for (const z of [-10, 110]) { const p = box(0.4, 7, 0.4, 0xf2c200); p.position.set(0, 3.5, z); const b = box(6, 0.3, 0.3, 0xf2c200); b.position.set(0, 7, z);
    const l = box(0.3, 3, 0.3, 0xf2c200); l.position.set(-3, 8.5, z); const r = box(0.3, 3, 0.3, 0xf2c200); r.position.set(3, 8.5, z); g.add(p, b, l, r); }
  return g;
}

// ================= game state =================
type Phase = 'pick' | 'choose' | 'live' | 'dead' | 'over';
let phase: Phase = 'pick';
let user!: { s: School; c: Colors }, cpu!: { s: School; c: Colors };
const score = { user: 0, cpu: 0 };
let possUser = true, quarter = 1, clock = QLEN;
let drive: DriveState = newDrive();
let playType: 'run' | 'pass' = 'run', call: Call = 'zone';
let offense: Avatar[] = [], defense: Avatar[] = [], blockers: Avatar[] = [], receivers: Avatar[] = [];
let carrier!: Avatar; let qb: Avatar | null = null; let ctl: Avatar | null = null;
let ballFlight: { from: THREE.Vector3; to: THREE.Vector3; t: number; target: Avatar; catchPos: V2 } | null = null;
let ballCarried = true, playTime = 0, juke = 0, jukeCool = 0, deadTimer = 0, dive = 0, diveCool = 0, aiThrowAt = 2.4, aiScramble = false;
let hitstop = 0, trauma = 0;

const offColors = () => (possUser ? user.c : cpu.c), defColors = () => (possUser ? cpu.c : user.c);
function clearPlayers() { [...offense, ...defense].forEach(a => a.remove()); offense = []; defense = []; blockers = []; receivers = []; qb = null; ctl = null; }

function formation(pt: 'run' | 'pass', dcall: Call) {
  clearPlayers(); ballFlight = null; ballCarried = true; playTime = 0; juke = 0; jukeCool = 0; dive = 0; diveCool = 0; aiScramble = false; aiThrowAt = 2.2 + Math.random() * 0.9;
  const los = drive.spot, oc = offColors(), dc = defColors();
  const O = (n: number, x: number, z: number) => { const a = new Avatar(oc, n, 1); a.setPos(x, z); offense.push(a); return a; };
  const D = (n: number, x: number, z: number, role: string) => { const a = new Avatar(dc, n, -1); a.setPos(x, z); a.home.set(x, z); a.role = role; defense.push(a); return a; };
  [-5, -2.5, 0, 2.5, 5].forEach((x, i) => blockers.push(O(60 + i, x, los - 0.6)));
  const q = O(12, 0, los - 4.2); const rb = O(28, pt === 'run' ? 2.2 : -2.5, los - 5.5);
  const w = [O(81, -14, los - 0.6), O(85, 14, los - 0.6), O(88, 8.5, los - 1.4)];
  w.forEach((r, i) => { r.route = { dir: i === 0 ? -1 : 1, kind: i }; });
  receivers = pt === 'pass' ? [...w, rb] : []; qb = pt === 'pass' ? q : null; carrier = pt === 'pass' ? q : rb; (rb as any).route = { dir: -1, kind: 3 };
  const rush = dcall === 'blitz' ? 6 : 4;
  const dl = [-4.5, -1.5, 1.5, 4.5].map((x, i) => D(90 + i, x, los + 1.3, 'rush'));
  const lb = [-6, 0, 6].map((x, i) => D(50 + i, x, los + 4.5, i === 1 && dcall === 'blitz' || i === 2 && rush === 6 ? 'rush' : 'lb'));
  const cb = [-14, 14].map((x, i) => D(20 + i, x, los + 7, 'db'));
  const sf = [-6, 6].map((x, i) => D(30 + i, x, los + 13, 'db'));
  const assign = [[cb[0], w[0]], [cb[1], w[1]], [sf[0], w[2]], [lb[0], rb]] as [Avatar, Avatar][];
  if (dcall === 'man') assign.forEach(([d, r]) => { d.man = r; });
  void dl;
  offense.forEach(a => (a.carrying = false)); carrier.carrying = true;
}

function playerCtl(): Avatar | null { return possUser ? carrier : ctl; }
function setRings() { [...offense, ...defense].forEach(a => (a.ring.visible = a === playerCtl())); }

function showChoose() {
  phase = 'choose'; $('msg').textContent = ''; hitstop = 0;
  call = (['blitz', 'zone', 'man'] as Call[])[Math.floor(Math.random() * 3)]; formation('run', 'zone'); ctl = null;
  const m = $('menu'); m.innerHTML = '';
  const mk = (label: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; m.appendChild(b); };
  if (possUser) { $('hint').textContent = 'YOUR BALL: pick a play'; mk('RUN', () => snap('run', call)); mk('PASS', () => snap('pass', call)); }
  else { $('hint').textContent = 'CPU HAS THE BALL: pick a defense'; const pt = Math.random() < 0.5 ? 'run' : 'pass';
    mk('BLITZ', () => snap(pt, 'blitz')); mk('ZONE', () => snap(pt, 'zone')); mk('MAN', () => snap(pt, 'man')); }
  $('act').textContent = possUser ? 'JUKE / THROW' : 'DIVE TACKLE';
  camera.position.set(0, 20, drive.spot - 26); camera.lookAt(0, 0, drive.spot + 8);
}
function snap(pt: 'run' | 'pass', dcall: Call) {
  playType = pt; call = dcall; formation(pt, dcall); phase = 'live'; $('menu').innerHTML = ''; $('hint').textContent = ''; $('msg').textContent = '';
  if (!possUser) ctl = nearestTo(defense, carrier.pos); setRings();
}
function endThePlay(kind: PlayEnd, spot: number, extra = 0) {
  if (kind === 'tackle' && Math.random() < 0.04) { kind = 'turnover'; $('msg').textContent = ''; }
  const label = endPlay(drive, kind, spot); phase = 'dead'; deadTimer = 1.7; $('msg').textContent = kind === 'turnover' && drive.result === 'turnover' && label === 'TURNOVER!' ? (ballFlight === null && extra === 1 ? 'INTERCEPTED!' : 'FUMBLE!') : label;
  if (extra === 1) $('msg').textContent = 'INTERCEPTED!';
  clock = Math.max(0, clock - 5); [...offense, ...defense].forEach(a => a.vel.set(0, 0)); ctl && (ctl.ring.visible = false);
  if (kind === 'tackle' || kind === 'turnover') { hitstop = 0.09; trauma = Math.max(trauma, kind === 'turnover' ? 0.8 : 0.45); }
  if (kind === 'touchdown') trauma = 0.7;
}
function afterPlay() {
  if (drive.over) {
    const r = drive.result!;
    if (r === 'td') { (possUser ? score : score).user += possUser ? 7 : 0; if (!possUser) score.cpu += 7; }
    if (r === 'safety') { if (possUser) score.cpu += 2; else score.user += 2; }
    const spot = r === 'td' || r === 'safety' ? 25 : clamp(100 - drive.spot, 1, 99);
    possUser = !possUser; drive = newDrive(spot);
  }
  if (clock <= 0) {
    quarter++; clock = QLEN;
    if (quarter === 3) { possUser = false; drive = newDrive(25); }
    if (quarter > 4) return gameOver();
  }
  showChoose();
}
function gameOver() {
  phase = 'over'; const w = score.user > score.cpu ? 'YOU WIN!' : score.user < score.cpu ? 'YOU LOSE' : 'TIE GAME';
  $('msg').textContent = `FINAL ${user.s.mascot} ${score.user} - ${cpu.s.mascot} ${score.cpu}\n${w}`; $('hint').textContent = '';
  $('menu').innerHTML = '<button id="again">NEW GAME</button>'; $('again').onclick = () => { $('pick').style.display = 'flex'; $('msg').textContent = ''; $('menu').innerHTML = ''; phase = 'pick'; };
}

// ================= input =================
const keys = new Set<string>(); const stick = new V2(); let actPressed = false;
addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'Space') { actPressed = true; e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(e.code));
$('act').addEventListener('pointerdown', () => { actPressed = true; });
const stickEl = $('stick'), nub = $('nub');
stickEl.addEventListener('pointerdown', e => { stickEl.setPointerCapture(e.pointerId); moveStick(e); });
stickEl.addEventListener('pointermove', e => { if (e.buttons) moveStick(e); });
stickEl.addEventListener('pointerup', () => { stick.set(0, 0); nub.style.left = '40px'; nub.style.top = '40px'; });
function moveStick(e: PointerEvent) {
  const r = stickEl.getBoundingClientRect(); let dx = (e.clientX - r.left - 60) / 60, dy = (e.clientY - r.top - 60) / 60;
  const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  stick.set(dx, -dy); nub.style.left = 40 + dx * 40 + 'px'; nub.style.top = 40 + dy * 40 + 'px';
}
function inputDir(): V2 {
  const v = new V2(stick.x, stick.y);
  if (keys.has('KeyD') || keys.has('ArrowRight')) v.x += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) v.x -= 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) v.y += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) v.y -= 1;
  if (v.length() > 1) v.normalize(); return new V2(-v.x, v.y); // camera looks +z: screen-right is world -x
}

// ================= AI helpers =================
function nearestTo(list: Avatar[], p: V2): Avatar { return list.reduce((b, c) => (c.pos.distanceTo(p) < b.pos.distanceTo(p) ? c : b), list[0]); }
function steer(c: Avatar): V2 { // CPU ball carrier: run to the goal line around defenders
  const dir = new V2(0, 1.2);
  for (const d of defense) { const to = c.pos.clone().sub(d.pos); const dist = to.length(); if (dist < 9 && d.pos.y > c.pos.y - 1.5) dir.addScaledVector(to.normalize(), 5 / Math.max(1.2, dist)); }
  if (Math.abs(c.pos.x) > 18) dir.x -= Math.sign(c.pos.x) * (Math.abs(c.pos.x) - 18) * 0.25;
  return dir.normalize();
}
function throwTo(r: Avatar) {
  if (!qb) return; const lead = r.pos.clone().addScaledVector(r.vel, 0.9);
  ballCarried = false; carrier.carrying = false;
  ballFlight = { from: ball.position.clone(), to: new THREE.Vector3(lead.x, 1.8, lead.y), t: 0, target: r, catchPos: lead };
}

// ================= simulation =================
function step(dt: number) {
  playTime += dt; clock = Math.max(0, clock - dt); jukeCool = Math.max(0, jukeCool - dt); juke = Math.max(0, juke - dt); diveCool = Math.max(0, diveCool - dt); dive = Math.max(0, dive - dt);
  const dir = inputDir(); const act = actPressed; actPressed = false;

  // ---- offense ----
  if (possUser) {
    if (act) { if (qb && ballCarried && carrier === qb) {
        let best = receivers[0], bs = -1e9; for (const r of receivers) { const to = r.pos.clone().sub(qb.pos).normalize(); const s = dir.length() > 0.2 ? to.dot(dir) : r.pos.y - qb.pos.y; if (s > bs) { bs = s; best = r; } }
        throwTo(best);
      } else if (ballCarried && jukeCool === 0) { juke = 0.45; jukeCool = 1.4; for (const d of defense) if (d.pos.distanceTo(carrier.pos) < 2.6) d.stun = 0.7; } }
    if (ballCarried) { const sp = juke > 0 ? BURST_SPEED : PLAYER_SPEED * (qb === carrier ? 0.75 : 1); carrier.vel.copy(dir).multiplyScalar(sp); }
  } else if (ballCarried) {
    if (qb === carrier && !aiScramble) {
      carrier.vel.set(0, playTime < 0.9 ? -3.5 : 0);
      const pressure = nearestTo(defense, carrier.pos).pos.distanceTo(carrier.pos) < 3.6 && playTime > 1.2;
      if (playTime > aiThrowAt && receivers.length) { const open = receivers.filter(r => r.pos.y > carrier.pos.y + 3);
        const pick = (open.length ? open : receivers).reduce((b, r) => (nearestTo(defense, r.pos).pos.distanceTo(r.pos) > nearestTo(defense, b.pos).pos.distanceTo(b.pos) ? r : b));
        throwTo(pick); } else if (pressure && Math.random() < dt * 2.2) aiScramble = true;
    } else { carrier.vel.copy(steer(carrier)).multiplyScalar(juke > 0 ? BURST_SPEED : CPU_CARRIER_SPEED);
      if (jukeCool === 0 && nearestTo(defense, carrier.pos).pos.distanceTo(carrier.pos) < 2.4 && Math.random() < 0.4) { juke = 0.4; jukeCool = 1.6; for (const d of defense) if (d.pos.distanceTo(carrier.pos) < 2.4) d.stun = 0.5; } }
  } else carrier.vel.set(0, 0);
  if (ballCarried || carrier.vel.lengthSq() > 0) carrier.pos.addScaledVector(carrier.vel, dt);

  // receivers run routes (user or CPU)
  for (const r of [...receivers, ...(playType === 'run' ? offense.filter(o => !blockers.includes(o) && o !== carrier && o !== qb) : [])]) {
    if (r === carrier && ballCarried) continue; const rt = r.route, t = playTime;
    const go = t < 2.4 ? 6.2 : 0; let vx = 0;
    if (rt.kind === 2) vx = t > 1.2 && t < 2.4 ? -rt.dir * 5 : 0; else if (rt.kind === 3) vx = t < 1.6 ? rt.dir * 6 : 0; else vx = t > 1.6 && t < 2.8 ? -rt.dir * 4.5 : 0;
    r.vel.set(vx, rt.kind === 3 ? (t < 0.7 ? 0 : 1.5) : go); if (playType === 'run') r.vel.x = 0;
    r.pos.addScaledVector(r.vel, dt);
  }
  // linemen block
  for (const b of blockers) { const t = nearestTo(defense, b.pos), to = t.pos.clone().sub(b.pos), l = to.length();
    if (l > 1.2) { b.vel.copy(to.normalize().multiplyScalar(4)); b.pos.addScaledVector(b.vel, dt); } else { b.vel.set(0, 0); t.blocked = 0.15; } }

  // ---- defense ----
  if (!possUser) {
    if (!ctl || (ctl.pos.distanceTo(ballFlight ? ballFlight.catchPos : carrier.pos) > nearestTo(defense, ballFlight ? ballFlight.catchPos : carrier.pos).pos.distanceTo(ballFlight ? ballFlight.catchPos : carrier.pos) + 2.5)) { ctl = nearestTo(defense, ballFlight ? ballFlight.catchPos : carrier.pos); }
    if (act && diveCool === 0) { dive = 0.35; diveCool = 1.6; }
    const sp = dive > 0 ? BURST_SPEED + 0.5 : DEF_SPEED + 0.5; if (ctl.stun <= 0) ctl.vel.copy(dir).multiplyScalar(sp); else ctl.vel.set(0, 0);
    ctl.pos.addScaledVector(ctl.vel, dt); if (dive === 0 && diveCool > 1.2 && diveCool < 1.35) ctl.stun = 0.4;
    setRings();
  }
  for (const d of defense) {
    if (d === ctl && !possUser) continue;
    d.stun = Math.max(0, d.stun - dt); const blockedNow = d.blocked > 0; d.blocked = Math.max(0, d.blocked - dt);
    let target: V2; let sp = DEF_SPEED;
    if (ballFlight) target = ballFlight.catchPos.clone();
    else if (playType === 'pass' && carrier === qb && ballCarried && playTime < 3.4) {
      if (d.role === 'rush') target = carrier.pos.clone();
      else if (d.man) { target = d.man.pos.clone().add(new V2(0, 1.4)); sp *= 1.05; }
      else target = new V2(d.home.x * 0.8 + carrier.pos.x * 0.15, d.home.y + Math.min(5, playTime * 2.2));
    } else if (playType === 'run' && playTime < 0.35 && d.role !== 'rush') target = d.pos.clone();
    else target = carrier.pos.clone();
    if (d.stun > 0) { d.vel.set(0, 0); continue; }
    const to = target.sub(d.pos), l = to.length(); d.vel.copy(l > 0.05 ? to.normalize().multiplyScalar(sp * (blockedNow ? 0.25 : 1)) : new V2()); d.pos.addScaledVector(d.vel, dt);
  }

  // ---- ball ----
  if (ballFlight) { ballFlight.t += dt / 0.9; const f = Math.min(1, ballFlight.t);
    ball.position.lerpVectors(ballFlight.from, ballFlight.to, f); ball.position.y += Math.sin(f * Math.PI) * 4; ball.rotation.z += dt * 14; if (f >= 1) resolveCatch(); }
  else ball.position.set(carrier.pos.x + 0.5 * Math.cos(carrier.yaw), 2.3, carrier.pos.y + 0.5);

  // ---- end conditions ----
  if (ballCarried && phase === 'live') {
    if (carrier.pos.y >= 100) return endThePlay('touchdown', 100);
    if (Math.abs(carrier.pos.x) > HALF_W) return endThePlay('tackle', carrier.pos.y);
    for (const d of defense) { const r = d === ctl && dive > 0 ? 1.9 : 1.0; if (d.stun <= 0 && d.pos.distanceTo(carrier.pos) < r) return endThePlay('tackle', carrier.pos.y); }
    if (qb && carrier === qb && playTime > 9) return endThePlay('tackle', carrier.pos.y);
  }
}
function resolveCatch() {
  if (!ballFlight) return; const { target, catchPos } = ballFlight; ballFlight = null;
  const dd = Math.min(...defense.map(d => d.pos.distanceTo(catchPos)));
  if (target.pos.distanceTo(catchPos) > 2.2 || Math.abs(catchPos.x) > HALF_W) return endThePlay('incomplete', drive.spot);
  if (dd < 1.4 && Math.random() < (possUser ? 0.4 : 0.5)) return endThePlay('turnover', catchPos.y, 1);
  if (dd < 2.4 && Math.random() < 0.5) return endThePlay('incomplete', drive.spot);
  carrier = target; ballCarried = true; carrier.carrying = true; if (qb) qb.vel.set(0, 0); qb = null; setRings();
}

// ================= camera / hud / loop =================
function hud() {
  const m = Math.floor(clock / 60), s = Math.floor(clock % 60).toString().padStart(2, '0');
  $('score').textContent = `${user?.s.mascot ?? ''} ${score.user} – ${score.cpu} ${cpu?.s.mascot ?? ''}  ·  Q${quarter} ${m}:${s}`;
  $('down').textContent = downText(drive) + (possUser ? '' : '  ·  DEFENSE');
}
const camPos = new THREE.Vector3(0, 20, -1);
function followCam(dt: number) {
  const tz = carrier ? carrier.pos.y : drive.spot, tx = carrier ? carrier.pos.x * 0.55 : 0;
  const goal = new THREE.Vector3(tx, 20, tz - 25), k = 1 - Math.exp(-5 * dt); camPos.lerp(goal, k);
  trauma = Math.max(0, trauma - dt * 1.8); const sh = trauma * trauma * 0.9;
  camera.position.set(camPos.x + (Math.random() - 0.5) * sh, camPos.y + (Math.random() - 0.5) * sh, camPos.z); camera.lookAt(tx * 0.8, 0, tz + 9);
  sun.position.set(tx + 22, 45, tz - 12); sun.target.position.set(tx, 0, tz + 6);
}
let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (hitstop > 0) hitstop -= dt;
  else if (phase === 'live') step(dt);
  else if (phase === 'dead') { deadTimer -= dt; if (deadTimer <= 0) afterPlay(); }
  [...offense, ...defense].forEach(a => { a.sync(); a.animate(dt); });
  if (phase === 'live' || phase === 'dead') followCam(dt); else if (phase === 'choose') { camPos.set(0, 20, drive.spot - 26); camera.position.copy(camPos); camera.lookAt(0, 0, drive.spot + 8); sun.position.set(22, 45, drive.spot - 12); sun.target.position.set(0, 0, drive.spot + 6); }
  hud(); renderer.render(scene, camera); requestAnimationFrame(loop);
}

// ================= boot / picker =================
function startGame(list: School[], uIdx: number, cIdx: number) {
  const us = list[uIdx], cs = list[cIdx];
  const uc: Colors = { primary: us.primaryColor, secondary: us.secondaryColor }; let cc: Colors = { primary: cs.primaryColor, secondary: cs.secondaryColor };
  if (colorDist(uc.primary, cc.primary) < 0.45) cc = { primary: cc.secondary, secondary: cc.primary }; // jersey clash: opponent wears its other color
  user = { s: us, c: uc }; cpu = { s: cs, c: cc };
  scene.remove(field); field = buildField(us, uc, cs, cc); scene.add(field);
  score.user = score.cpu = 0; quarter = 1; clock = QLEN; possUser = true; drive = newDrive(25);
  $('pick').style.display = 'none'; showChoose();
}
interface FTeam { team: string; footballClass: string; players: number; coop: boolean; schoolSlug: string; mascot: string; primaryColor: string; secondaryColor: string; logo: string | null; logoOk: boolean }
async function boot() {
  requestAnimationFrame(loop);
  let teams: FTeam[] = [];
  try { teams = (await (await fetch('/data/schools.json')).json()).footballTeams; } catch { /* none */ }
  const order = ['A', 'B', 'C1', 'C2', 'D1', 'D2', 'D3', 'D6'];
  const asSchool = (t: FTeam): School => ({ slug: t.schoolSlug, name: t.team, city: '', mascot: t.mascot, primaryColor: t.primaryColor, secondaryColor: t.secondaryColor, logo: t.logo, logoOk: t.logoOk, bbClass: t.footballClass });
  const cs = $('classSel') as HTMLSelectElement, hs = $('homeSel') as HTMLSelectElement, as = $('awaySel') as HTMLSelectElement;
  cs.innerHTML = '<option value="">All classes</option>' + order.map(c => `<option>${c}</option>`).join('');
  let list: FTeam[] = [];
  const prev = (sel: HTMLSelectElement, id: string) => { const x = list[+sel.value]; if (!x) return;
    $(id).innerHTML = `<span class="sw" style="background:${x.primaryColor}"></span><span class="sw" style="background:${x.secondaryColor}"></span>` + (x.logo ? `<img src="/${x.logo}" alt="">` : '') + `<b>${x.mascot}</b> <small>${x.footballClass} · ${x.players}-man${x.players !== 11 ? ' (plays as 11-man for now)' : ''}</small>`; };
  const fill = () => { list = teams.filter(t => !cs.value || t.footballClass === cs.value).sort((a, b) => order.indexOf(a.footballClass) - order.indexOf(b.footballClass) || a.team.localeCompare(b.team));
    hs.innerHTML = as.innerHTML = list.map((x, i) => `<option value="${i}">${x.team} ${x.mascot} (${x.footballClass})</option>`).join(''); as.value = String(Math.min(1, list.length - 1)); upd(); };
  const upd = () => { prev(hs, 'homePrev'); prev(as, 'awayPrev'); };
  cs.onchange = fill; hs.onchange = as.onchange = upd; cs.value = 'A'; fill();
  $('start').onclick = () => { const sch = list.map(asSchool); startGame(sch, +hs.value, +as.value); };
}
boot();
(window as any).__game = { get phase() { return phase; }, get drive() { return drive; }, score, get possUser() { return possUser; }, get quarter() { return quarter; } };
