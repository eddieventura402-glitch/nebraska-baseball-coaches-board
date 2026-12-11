import * as THREE from 'three';
import { newDrive, endPlay, downText, DriveState, PlayEnd } from './rules';

interface School { slug: string; name: string; city: string; mascot: string; primaryColor: string; secondaryColor: string; logo: string | null; logoOk: boolean; bbClass: string | null }
let homeSchool: School = { slug: 'home', name: 'Home', city: '', mascot: 'Hawks', primaryColor: '#c8102e', secondaryColor: '#ffffff', logo: null, logoOk: false, bbClass: null };
let awaySchool: School = { ...homeSchool, slug: 'away', name: 'Away', mascot: 'Wolves', primaryColor: '#1d3f8c', secondaryColor: '#f2c200' };

const HALF_W = 26.5;          // field half width in yards
const PLAYER_SPEED = 7, BURST_SPEED = 10.5, DEF_SPEED = 6.0;
const $ = (id: string) => document.getElementById(id)!;

// ---------- scene ----------
const canvas = $('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7ec8ff);
scene.fog = new THREE.Fog(0x7ec8ff, 60, 160);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xffffff, 0x4a7a3a, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(20, 40, -10); scene.add(sun);

function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function box(w: number, h: number, d: number, color: number | string) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
}

let homeColors = { primary: '#c8102e', secondary: '#ffffff' };
let awayColors = { primary: '#1d3f8c', secondary: '#f2c200' };

function buildField() {
  const g = new THREE.Group();
  for (let i = -10; i < 110; i += 5) {
    const strip = box(53.3, 0.1, 5, ((i / 5) & 1) ? 0x3f9b3a : 0x47a842); strip.position.set(0, -0.05, i + 2.5); g.add(strip);
  }
  for (const z of [-5, 105]) { const ez = box(53.3, 0.12, 10, z < 0 ? homeColors.primary : awayColors.primary); ez.position.set(0, -0.04, z); g.add(ez); }
  addDecals(g);
  for (let y = 0; y <= 100; y += 10) { const l = box(53.3, 0.13, 0.35, 0xffffff); l.position.set(0, 0, y); g.add(l); }
  for (const side of [-1, 1]) { const w = box(1, 0.8, 120, 0xffffff); w.position.set(side * 27.2, 0.3, 50); g.add(w);
    for (let r = 0; r < 4; r++) { const st = box(2, 1.2, 120, r % 2 ? homeColors.primary : '#cccccc'); st.position.set(side * (30 + r * 2), 1 + r * 1.2, 50); g.add(st); } }
  for (const z of [-10, 110]) { const p = box(0.4, 7, 0.4, 0xf2c200); p.position.set(0, 3.5, z); g.add(p);
    const b = box(6, 0.3, 0.3, 0xf2c200); b.position.set(0, 7, z); g.add(b); }
  return g;
}
function textTex(text: string, color: string) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d')!;
  x.font = '900 120px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color;
  x.strokeStyle = '#0006'; x.lineWidth = 8; x.strokeText(text.toUpperCase(), 512, 84); x.fillText(text.toUpperCase(), 512, 84);
  return new THREE.CanvasTexture(c);
}
function decal(tex: THREE.Texture, w: number, h: number, x: number, z: number, rotY = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = rotY; m.position.set(x, 0.2, z); return m;
}
function addDecals(g: THREE.Group) {
  const ez = (sch: School, z: number, rot: number) => { const t = textTex(sch.mascot, sch.secondaryColor); const d = decal(t, 40, 6.2, 0, z, rot); g.add(d); };
  ez(homeSchool, -5, 0); ez(awaySchool, 105, Math.PI);
  if (homeSchool.logoOk && homeSchool.logo) new THREE.TextureLoader().load('/' + homeSchool.logo, t => { const d = decal(t, 14, 14, 0, 50, Math.PI); (d.material as THREE.MeshBasicMaterial).opacity = 0.55; g.add(d); });
}
let field = new THREE.Group(); scene.add(field);

// ---------- blocky avatars ----------
class Avatar {
  group = new THREE.Group(); legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh;
  pos = new THREE.Vector2(); vel = new THREE.Vector2(); stun = 0; phase = Math.random() * 6;
  constructor(shirt: string, pants: string, helmet: string) {
    const torso = box(1.1, 1.3, 0.6, shirt); torso.position.y = 1.9;
    const head = box(0.75, 0.75, 0.75, helmet); head.position.y = 2.95;
    const face = box(0.5, 0.3, 0.05, 0xffd7a8); face.position.set(0, 2.85, 0.39);
    this.legL = box(0.45, 1.25, 0.5, pants); this.legR = box(0.45, 1.25, 0.5, pants);
    this.legL.geometry.translate(0, -0.6, 0); this.legR.geometry.translate(0, -0.6, 0);
    this.legL.position.set(-0.27, 1.25, 0); this.legR.position.set(0.27, 1.25, 0);
    this.armL = box(0.35, 1.2, 0.35, shirt); this.armR = box(0.35, 1.2, 0.35, shirt);
    this.armL.geometry.translate(0, -0.5, 0); this.armR.geometry.translate(0, -0.5, 0);
    this.armL.position.set(-0.75, 2.5, 0); this.armR.position.set(0.75, 2.5, 0);
    this.group.add(torso, head, face, this.legL, this.legR, this.armL, this.armR);
    scene.add(this.group);
  }
  setPos(x: number, z: number) { this.pos.set(x, z); this.sync(); }
  sync() { this.group.position.set(this.pos.x, 0, this.pos.y); }
  animate(dt: number) {
    const sp = this.vel.length(); this.phase += dt * (3 + sp * 1.6);
    const sw = Math.sin(this.phase) * Math.min(1, sp / 4) * 0.9;
    this.legL.rotation.x = sw; this.legR.rotation.x = -sw; this.armL.rotation.x = -sw; this.armR.rotation.x = sw;
    if (sp > 0.3) this.group.rotation.y = Math.atan2(this.vel.x, this.vel.y);
    this.group.rotation.z = this.stun > 0 ? Math.sin(this.phase * 3) * 0.3 : 0;
  }
  remove() { scene.remove(this.group); }
}

const ball = box(0.35, 0.35, 0.7, 0x7b3f00); scene.add(ball);

// ---------- game state ----------
type Phase = 'choose' | 'live' | 'dead' | 'over';
let phase: Phase = 'choose';
let drive: DriveState = newDrive();
let totalPoints = 0, driveNo = 1;
let playType: 'run' | 'pass' = 'run';
let offense: Avatar[] = [], defense: Avatar[] = [];
let carrier!: Avatar; let qb: Avatar | null = null; let receivers: Avatar[] = [];
let blockers: Avatar[] = [];
let ballFlight: { from: THREE.Vector3; to: THREE.Vector3; t: number; target: Avatar; catchPos: THREE.Vector2 } | null = null;
let ballCarried = true, playTime = 0, juke = 0, jukeCool = 0, deadTimer = 0;

function clearPlayers() { [...offense, ...defense].forEach(a => a.remove()); offense = []; defense = []; blockers = []; receivers = []; qb = null; }

function setupPlay() {
  clearPlayers(); ballFlight = null; ballCarried = true; playTime = 0; juke = 0; jukeCool = 0;
  const los = drive.spot; const mk = (c: typeof homeColors) => new Avatar(c.primary, c.secondary, c.secondary);
  const dk = (c: typeof awayColors) => new Avatar(c.primary, c.secondary, c.secondary);
  for (let i = 0; i < 5; i++) { const b = mk(homeColors); b.setPos(-5 + i * 2.5, los - 0.6); blockers.push(b); offense.push(b); }
  if (playType === 'run') { carrier = mk(homeColors); carrier.setPos(0, los - 4); offense.push(carrier);
    for (const x of [-12, 12]) { const w = mk(homeColors); w.setPos(x, los - 0.6); offense.push(w); } }
  else { qb = mk(homeColors); qb.setPos(0, los - 4); carrier = qb; offense.push(qb);
    [[-12, -1], [12, 1], [7, -0.4]].forEach(([x, dir], i) => { const r = mk(homeColors); r.setPos(x, los - 0.6); (r as any).route = { dir, kind: i }; receivers.push(r); offense.push(r); }); }
  for (let i = 0; i < 4; i++) { const d = dk(awayColors); d.setPos(-4.5 + i * 3, los + 2.2); (d as any).role = 'rush'; defense.push(d); }
  for (let i = 0; i < 3; i++) { const d = dk(awayColors); d.setPos(-8 + i * 8, los + 6); (d as any).role = 'lb'; defense.push(d); }
  [-12, 12, 0].forEach((x, i) => { const d = dk(awayColors); d.setPos(x, los + 12); (d as any).role = 'db'; (d as any).man = receivers[i] ?? null; defense.push(d); });
  phase = 'live'; $('menu').innerHTML = ''; $('msg').textContent = '';
}

function showChoose() {
  phase = 'choose'; $('msg').textContent = '';
  const m = $('menu'); m.innerHTML = '<button id="run">RUN</button><button id="pass">PASS</button>';
  $('run').onclick = () => { playType = 'run'; setupPlay(); };
  $('pass').onclick = () => { playType = 'pass'; setupPlay(); };
  const ls = drive.spot; camera.position.set(0, 20, ls - 26); camera.lookAt(0, 0, ls + 8);
  clearPlayers(); const tmp = playType; playType = 'run'; previewFormation(); playType = tmp;
}
function previewFormation() {
  const los = drive.spot; const a = (c: typeof homeColors) => new Avatar(c.primary, c.secondary, c.secondary);
  for (let i = 0; i < 5; i++) { const b = a(homeColors); b.setPos(-5 + i * 2.5, los - 0.6); offense.push(b); }
  const r = a(homeColors); r.setPos(0, los - 4); offense.push(r);
  for (let i = 0; i < 7; i++) { const d = a(awayColors); d.setPos(-9 + i * 3, los + (i % 2 ? 2.5 : 6)); defense.push(d); }
}

function endThePlay(kind: PlayEnd, spot: number) {
  const label = endPlay(drive, kind, spot); phase = 'dead'; deadTimer = 1.6; $('msg').textContent = label;
  [...offense, ...defense].forEach(a => a.vel.set(0, 0));
}

// ---------- input ----------
const keys = new Set<string>(); let stick = new THREE.Vector2(); let actPressed = false;
addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'Space') { actPressed = true; e.preventDefault(); } if (phase === 'choose') { if (e.key === '1') $('run').click(); if (e.key === '2') $('pass').click(); } });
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
function inputDir(): THREE.Vector2 {
  const v = new THREE.Vector2(stick.x, stick.y);
  if (keys.has('KeyD') || keys.has('ArrowRight')) v.x += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) v.x -= 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) v.y += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) v.y -= 1;
  if (v.length() > 1) v.normalize(); return new THREE.Vector2(-v.x, v.y); // camera looks +z, so screen-right is world -x
}

// ---------- simulation ----------
function step(dt: number) {
  playTime += dt; jukeCool = Math.max(0, jukeCool - dt); juke = Math.max(0, juke - dt);
  const dir = inputDir();
  // action: juke (carrier with ball) or throw (qb before throw)
  if (actPressed) {
    actPressed = false;
    if (qb && ballCarried && carrier === qb) throwBall();
    else if (ballCarried && jukeCool === 0) { juke = 0.45; jukeCool = 1.4;
      for (const d of defense) if (d.pos.distanceTo(carrier.pos) < 2.6) d.stun = 0.7; }
  }
  // carrier movement
  if (!(qb && carrier === qb && ballCarried && false)) {
    const sp = juke > 0 ? BURST_SPEED : PLAYER_SPEED * (qb && carrier === qb ? 0.75 : 1);
    carrier.vel.copy(dir).multiplyScalar(sp);
    carrier.pos.addScaledVector(carrier.vel, dt);
  }
  // receivers run routes
  for (const r of receivers) { if (r === carrier) continue; const rt = (r as any).route; const t = playTime;
    const vz = t < 2.2 ? 6.2 : 0; const vx = rt.kind === 2 ? (t > 1.2 && t < 2.4 ? -rt.dir * 5 : 0) : (t > 1.6 && t < 2.8 ? -rt.dir * 4.5 : 0);
    r.vel.set(vx, vz); r.pos.addScaledVector(r.vel, dt); }
  // blockers: shove nearest defender
  for (const b of blockers) { const t = nearest(b, defense); if (!t) continue; const to = t.pos.clone().sub(b.pos); const l = to.length();
    if (l > 1.1) { to.normalize(); b.vel.copy(to).multiplyScalar(4); b.pos.addScaledVector(b.vel, dt); } else { b.vel.set(0, 0); (t as any).blocked = 0.15; } }
  // defenders
  for (const d of defense) {
    d.stun = Math.max(0, d.stun - dt); const role = (d as any).role; let target: THREE.Vector2 | null = null; let sp = DEF_SPEED;
    const blocked = ((d as any).blocked ?? 0) > 0; (d as any).blocked = Math.max(0, ((d as any).blocked ?? 0) - dt);
    if (ballCarried || !ballFlight) {
      if (role === 'db' && playType === 'pass' && qb === carrier && (d as any).man && playTime < 3.2) {
        const m = (d as any).man as Avatar; target = m.pos.clone().add(new THREE.Vector2(0, 1.2)); sp = DEF_SPEED * 1.05; }
      else if (role === 'lb' && playType === 'pass' && qb === carrier && playTime < 1.8) target = new THREE.Vector2(d.pos.x * 0.7, drive.spot + 5);
      else target = carrier.pos.clone();
    } else if (ballFlight) target = ballFlight.catchPos.clone();
    if (d.stun > 0 || !target) { d.vel.set(0, 0); continue; }
    const to = target.sub(d.pos); const l = to.length();
    d.vel.copy(l > 0.05 ? to.normalize().multiplyScalar(sp * (blocked ? 0.25 : 1)) : new THREE.Vector2());
    d.pos.addScaledVector(d.vel, dt);
  }
  // ball
  if (ballFlight) {
    ballFlight.t += dt / 0.9; const f = Math.min(1, ballFlight.t);
    ball.position.lerpVectors(ballFlight.from, ballFlight.to, f); ball.position.y += Math.sin(f * Math.PI) * 4;
    if (f >= 1) resolveCatch();
  } else ball.position.set(carrier.pos.x + 0.5, 2.2, carrier.pos.y + 0.5);

  // end conditions
  if (ballCarried && phase === 'live') {
    if (carrier.pos.y >= 100) return endThePlay('touchdown', 100);
    if (Math.abs(carrier.pos.x) > HALF_W) return endThePlay('tackle', carrier.pos.y);
    for (const d of defense) if (d.stun <= 0 && d.pos.distanceTo(carrier.pos) < 1.0) return endThePlay('tackle', carrier.pos.y);
    if (qb && carrier === qb && playTime > 8) return endThePlay('tackle', carrier.pos.y);
  }
}
const nearest = (a: Avatar, list: Avatar[]) => list.reduce<Avatar | null>((b, c) => (!b || c.pos.distanceTo(a.pos) < b.pos.distanceTo(a.pos) ? c : b), null);

function throwBall() {
  if (!qb) return; const dir = inputDir(); // aim by stick; default: best receiver downfield
  let best = receivers[0], bestScore = -1e9;
  for (const r of receivers) { const to = r.pos.clone().sub(qb.pos).normalize(); const s = dir.length() > 0.2 ? to.dot(dir) : r.pos.y - qb.pos.y; if (s > bestScore) { bestScore = s; best = r; } }
  const lead = best.pos.clone().addScaledVector(best.vel, 0.9);
  ballCarried = false; ballFlight = { from: ball.position.clone(), to: new THREE.Vector3(lead.x, 1.8, lead.y), t: 0, target: best, catchPos: lead };
}
function resolveCatch() {
  if (!ballFlight) return; const { target, catchPos } = ballFlight; ballFlight = null;
  const dists = defense.map(d => d.pos.distanceTo(catchPos)).sort((a, b) => a - b); const dd = dists[0];
  const rd = target.pos.distanceTo(catchPos);
  if (rd > 2.2 || Math.abs(catchPos.x) > HALF_W) return endThePlay('incomplete', drive.spot);
  if (dd < 1.2 && Math.random() < 0.45) return endThePlay('turnover', catchPos.y);
  if (dd < 2.2 && Math.random() < 0.5) return endThePlay('incomplete', drive.spot);
  carrier = target; ballCarried = true; if (qb) qb.vel.set(0, 0);
}

// ---------- loop ----------
function hud() { $('score').textContent = `${homeSchool.mascot} ${totalPoints}  ·  Drive ${driveNo}  ·  vs ${awaySchool.mascot}`; $('down').textContent = downText(drive); }
function followCam(dt: number) {
  const tz = (carrier ? carrier.pos.y : drive.spot), tx = carrier ? carrier.pos.x * 0.6 : 0;
  camera.position.lerp(new THREE.Vector3(tx, 20, tz - 25), Math.min(1, dt * 5)); camera.lookAt(tx * 0.6, 0, tz + 9);
}
let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (phase === 'live') step(dt);
  else if (phase === 'dead') { deadTimer -= dt; if (deadTimer <= 0) {
      if (drive.over) { totalPoints += drive.points; hud(); phase = 'over'; $('menu').innerHTML = '<button id="next">NEXT DRIVE</button>';
        $('next').onclick = () => { drive = newDrive(); driveNo++; showChoose(); }; }
      else showChoose(); } }
  [...offense, ...defense].forEach(a => { a.sync(); a.animate(dt); });
  if (phase === 'live' || phase === 'dead') followCam(dt);
  hud(); renderer.render(scene, camera); requestAnimationFrame(loop);
}

function applySchools() {
  homeColors = { primary: homeSchool.primaryColor, secondary: homeSchool.secondaryColor };
  awayColors = { primary: awaySchool.primaryColor, secondary: awaySchool.secondaryColor };
  // color clash: if the two jerseys look alike, the opponent wears its secondary color
  const near = (a: string, b: string) => (() => { const x = new THREE.Color(a), y = new THREE.Color(b); return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b); })() < 0.45;
  if (near(homeColors.primary, awayColors.primary)) awayColors = { primary: awayColors.secondary, secondary: awayColors.primary };
  scene.remove(field); field = buildField(); scene.add(field);
}
function startGame() {
  applySchools(); $('pick').style.display = 'none'; drive = newDrive(); totalPoints = 0; driveNo = 1; showChoose();
}
async function boot() {
  requestAnimationFrame(loop);
  let list: School[] = [];
  try { list = (await (await fetch('/data/schools.json')).json()).schools; } catch { /* defaults */ }
  const homeSel = $('homeSel') as HTMLSelectElement, awaySel = $('awaySel') as HTMLSelectElement;
  list.sort((a, b) => a.name.localeCompare(b.name));
  const opts = list.map((x, i) => `<option value="${i}">${x.name} ${x.mascot} (${x.city})</option>`).join('');
  homeSel.innerHTML = awaySel.innerHTML = opts;
  const preview = (sel: HTMLSelectElement, id: string) => { const x = list[+sel.value]; if (!x) return;
    $(id).innerHTML = `<span class="sw" style="background:${x.primaryColor}"></span><span class="sw" style="background:${x.secondaryColor}"></span>` +
      (x.logoOk && x.logo ? `<img src="/${x.logo}" alt="">` : '') + `<b>${x.mascot}</b>`; };
  const upd = () => { if (list.length) { homeSchool = list[+homeSel.value]; awaySchool = list[+awaySel.value]; } preview(homeSel, 'homePrev'); preview(awaySel, 'awayPrev'); };
  if (list.length) awaySel.value = String(Math.min(1, list.length - 1));
  homeSel.onchange = awaySel.onchange = upd; upd();
  $('start').onclick = startGame; applySchools();
}
boot();
// expose for tests/debug
(window as any).__game = { get phase() { return phase; }, get drive() { return drive; } };
