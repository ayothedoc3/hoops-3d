import * as THREE from 'three';
import { LEAGUE, TEAMS, findTeam } from './data/league';
import { Keyboard } from './input';
import { buildArena } from './render/arena';
import { BroadcastCamera } from './render/camera';
import { PlayerFigure, ballTexture } from './render/figures';
import { Hud } from './render/hud';
import { BALL_RADIUS, DT } from './sim/constants';
import { GameSim } from './sim/sim';

const params = new URLSearchParams(location.search);
const home = findTeam(params.get('home')) ?? TEAMS[0];
const away = findTeam(params.get('away')) ?? TEAMS[1];
const seed = Number(params.get('seed') ?? 7) || 7;
const cpu = params.get('cpu') === '1';
const sim = new GameSim(home, away, { seed, humanTeam: cpu ? null : 0 });
const s = sim.state;

const app = document.getElementById('app');
const hudRoot = document.getElementById('hud');
if (!app || !hudRoot) throw new Error('Missing #app or #hud');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
buildArena(scene, LEAGUE.abbr, '#7a2e3a');

const figures = s.players.map((p) => {
  const t = s.teams[p.team];
  const f = new PlayerFigure(p, t.colors.primary, t.colors.secondary);
  scene.add(f.group);
  return f;
});

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(BALL_RADIUS, 24, 16),
  new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.7 }),
);
ball.castShadow = true;
scene.add(ball);

const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.45, 0.58, 32),
  new THREE.MeshBasicMaterial({ color: '#ffeb3b', transparent: true, opacity: 0.9 }),
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.02;
scene.add(ring);

const cam = new BroadcastCamera(window.innerWidth / window.innerHeight);
const hud = new Hud(hudRoot, s);
const keyboard = new Keyboard(window);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  cam.resize(window.innerWidth / window.innerHeight);
});

// Handy for debugging in the console.
(window as unknown as { sim: GameSim }).sim = sim;

let last = performance.now();
let acc = 0;

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let input = keyboard.frame();
  let steps = 0;
  // Fixed-timestep simulation, decoupled from the render rate.
  while (acc >= DT && steps < 8) {
    const events = sim.step(cpu ? null : input);
    hud.handle(events, s, now);
    input = { ...input, pass: false, switchPlayer: false };
    acc -= DT;
    steps++;
  }
  if (steps === 8) acc = 0;

  s.players.forEach((p, i) => {
    const shooting = p.idx === s.controlled && s.shotMeter >= 0;
    figures[i].update(p, s.time, shooting);
  });
  ball.position.set(s.ball.pos.x, s.ball.pos.y, s.ball.pos.z);
  ball.rotation.x += Math.hypot(s.ball.vel.x, s.ball.vel.z) * dt * 2;
  const c = s.controlled >= 0 ? s.players[s.controlled] : null;
  ring.visible = c !== null;
  if (c) ring.position.set(c.pos.x, 0.02, c.pos.z);

  cam.update(s.ball.pos, dt);
  hud.update(s, now);
  renderer.render(scene, cam.camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
