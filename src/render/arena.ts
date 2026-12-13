import * as THREE from 'three';
import {
  BACKBOARD_BOTTOM,
  BACKBOARD_FROM_BASELINE,
  BACKBOARD_HEIGHT,
  BACKBOARD_THICKNESS,
  BACKBOARD_WIDTH,
  CENTER_CIRCLE_RADIUS,
  CORNER_THREE_LENGTH,
  CORNER_THREE_Z,
  COURT_LENGTH,
  COURT_WIDTH,
  HALF_L,
  HALF_W,
  KEY_LENGTH,
  KEY_WIDTH,
  RESTRICTED_RADIUS,
  RIM_RADIUS,
  THREE_PT_RADIUS,
  hoopCenter,
  type Side,
} from '../sim/constants';
import { createRng, nextFloat, nextInt } from '../sim/rng';

const APRON = 3;
const PX = 40;

/** Court markings drawn onto a canvas: no image assets needed. */
function courtTexture(leagueAbbr: string, paint: string): THREE.CanvasTexture {
  const w = Math.round((COURT_LENGTH + APRON * 2) * PX);
  const h = Math.round((COURT_WIDTH + APRON * 2) * PX);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D canvas not available');
  const u = (x: number) => (x + HALF_L + APRON) * PX;
  const v = (z: number) => (z + HALF_W + APRON) * PX;

  g.fillStyle = '#2b2f3a';
  g.fillRect(0, 0, w, h);
  // Wood planks.
  const rng = createRng(99);
  const plank = 0.12 * PX;
  for (let y = v(-HALF_W); y < v(HALF_W); y += plank) {
    const l = 52 + nextInt(rng, 8);
    g.fillStyle = 'hsl(30, 48%, ' + l + '%)';
    g.fillRect(u(-HALF_L), y, COURT_LENGTH * PX, plank);
  }
  g.lineWidth = 3;
  g.strokeStyle = '#ffffff';
  const line = (x1: number, z1: number, x2: number, z2: number) => {
    g.beginPath();
    g.moveTo(u(x1), v(z1));
    g.lineTo(u(x2), v(z2));
    g.stroke();
  };
  const arc = (x: number, z: number, r: number, a0: number, a1: number) => {
    g.beginPath();
    g.arc(u(x), v(z), r * PX, a0, a1);
    g.stroke();
  };

  for (const side of [1, -1] as Side[]) {
    const base = side * HALF_L;
    const keyEnd = side * (HALF_L - KEY_LENGTH);
    g.fillStyle = paint;
    g.fillRect(Math.min(u(base), u(keyEnd)), v(-KEY_WIDTH / 2), KEY_LENGTH * PX, KEY_WIDTH * PX);
    g.strokeRect(Math.min(u(base), u(keyEnd)), v(-KEY_WIDTH / 2), KEY_LENGTH * PX, KEY_WIDTH * PX);
    arc(keyEnd, 0, CENTER_CIRCLE_RADIUS, 0, Math.PI * 2);
    const h0 = hoopCenter(side);
    const facing = side === 1 ? Math.PI : 0;
    const half = Math.atan2(CORNER_THREE_Z, CORNER_THREE_LENGTH - (HALF_L - Math.abs(h0.x)));
    arc(h0.x, 0, THREE_PT_RADIUS, facing - half, facing + half);
    for (const zs of [1, -1]) line(base, zs * CORNER_THREE_Z, side * (HALF_L - CORNER_THREE_LENGTH), zs * CORNER_THREE_Z);
    arc(h0.x, 0, RESTRICTED_RADIUS, facing - Math.PI / 2, facing + Math.PI / 2);
  }
  g.strokeRect(u(-HALF_L), v(-HALF_W), COURT_LENGTH * PX, COURT_WIDTH * PX);
  line(0, -HALF_W, 0, HALF_W);
  g.fillStyle = paint;
  g.beginPath();
  g.arc(u(0), v(0), CENTER_CIRCLE_RADIUS * PX, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.font = 'bold ' + Math.round(0.9 * PX) + 'px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(leagueAbbr, u(0), v(0));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildHoop(side: Side): THREE.Group {
  const g = new THREE.Group();
  const h = hoopCenter(side);
  const steel = new THREE.MeshStandardMaterial({ color: '#30343f', metalness: 0.6, roughness: 0.4 });
  const padding = new THREE.MeshStandardMaterial({ color: '#c62828', roughness: 0.8 });

  const boardX = side * (HALF_L - BACKBOARD_FROM_BASELINE + BACKBOARD_THICKNESS / 2);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(BACKBOARD_THICKNESS, BACKBOARD_HEIGHT, BACKBOARD_WIDTH),
    new THREE.MeshPhysicalMaterial({ color: '#e3f2fd', transparent: true, opacity: 0.35, roughness: 0.05 }),
  );
  board.position.set(boardX, BACKBOARD_BOTTOM + BACKBOARD_HEIGHT / 2, 0);
  g.add(board);
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(board.geometry),
    new THREE.LineBasicMaterial({ color: '#ffffff' }),
  );
  frame.position.copy(board.position);
  g.add(frame);
  const square = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.59, 0.45)),
    new THREE.LineBasicMaterial({ color: '#ffffff' }),
  );
  square.rotation.y = Math.PI / 2;
  square.position.set(boardX - side * 0.03, BACKBOARD_BOTTOM + 0.15 + 0.225, 0);
  g.add(square);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(RIM_RADIUS, 0.018, 10, 32),
    new THREE.MeshStandardMaterial({ color: '#ff6d00', metalness: 0.4, roughness: 0.4 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(h.x, h.y, h.z);
  rim.castShadow = true;
  g.add(rim);
  const connector = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.08), rim.material);
  connector.position.set(h.x + side * (RIM_RADIUS + 0.06), h.y, 0);
  g.add(connector);

  const net = new THREE.Mesh(
    new THREE.CylinderGeometry(RIM_RADIUS, RIM_RADIUS * 0.6, 0.42, 12, 3, true),
    new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.8 }),
  );
  net.position.set(h.x, h.y - 0.21, h.z);
  g.add(net);

  // Stanchion: base behind the baseline, pole, and arm to the board.
  const baseX = side * (HALF_L + 1.6);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.6), padding);
  base.position.set(baseX, 0.5, 0);
  base.castShadow = true;
  g.add(base);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.2, 0.25), padding);
  pole.position.set(baseX, 2.1, 0);
  g.add(pole);
  const armLen = Math.abs(baseX - boardX);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.14, 0.14), steel);
  arm.position.set((baseX + boardX) / 2, BACKBOARD_BOTTOM + BACKBOARD_HEIGHT / 2, 0);
  g.add(arm);
  return g;
}

/** Stepped stands with an instanced crowd on all four sides. */
function buildStands(): THREE.Group {
  const g = new THREE.Group();
  const rows = 10;
  const rowDepth = 0.9;
  const rise = 0.45;
  const seatMat = new THREE.MeshStandardMaterial({ color: '#1c2333', roughness: 0.9 });
  const rng = createRng(2026);
  const spots: { x: number; y: number; z: number; rot: number }[] = [];

  const sides = [
    { len: COURT_LENGTH + APRON * 2 + rows * rowDepth * 2, off: HALF_W + APRON, axis: 'z' as const, sign: 1 },
    { len: COURT_LENGTH + APRON * 2 + rows * rowDepth * 2, off: HALF_W + APRON, axis: 'z' as const, sign: -1 },
    { len: COURT_WIDTH + APRON * 2, off: HALF_L + APRON, axis: 'x' as const, sign: 1 },
    { len: COURT_WIDTH + APRON * 2, off: HALF_L + APRON, axis: 'x' as const, sign: -1 },
  ];
  for (const s of sides) {
    for (let r = 0; r < rows; r++) {
      const top = 0.5 + rise * r;
      const d = s.off + rowDepth * (r + 0.5);
      const box = new THREE.Mesh(
        s.axis === 'z' ? new THREE.BoxGeometry(s.len, top, rowDepth) : new THREE.BoxGeometry(rowDepth, top, s.len),
        seatMat,
      );
      if (s.axis === 'z') box.position.set(0, top / 2, s.sign * d);
      else box.position.set(s.sign * d, top / 2, 0);
      box.receiveShadow = true;
      g.add(box);
      for (let t = -s.len / 2 + 0.4; t < s.len / 2 - 0.4; t += 0.62) {
        if (nextFloat(rng) < 0.18) continue;
        const rot = s.axis === 'z' ? (s.sign === 1 ? Math.PI : 0) : s.sign === 1 ? -Math.PI / 2 : Math.PI / 2;
        if (s.axis === 'z') spots.push({ x: t, y: top, z: s.sign * d, rot });
        else spots.push({ x: s.sign * d, y: top, z: t, rot });
      }
    }
  }
  const bodies = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.42, 0.62, 0.3),
    new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    spots.length,
  );
  const heads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    spots.length,
  );
  const shirt = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#fb8c00', '#8e24aa', '#eeeeee', '#212121', '#2e7d32', '#f2b705'];
  const skin = ['#8d5524', '#6b3e1f', '#c68642', '#e0ac69', '#f1c27d', '#4a2c16'];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  spots.forEach((sp, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sp.rot);
    m.compose(new THREE.Vector3(sp.x, sp.y + 0.31, sp.z), q, new THREE.Vector3(1, 0.9 + nextFloat(rng) * 0.25, 1));
    bodies.setMatrixAt(i, m);
    bodies.setColorAt(i, c.set(shirt[nextInt(rng, shirt.length)]));
    m.makeTranslation(sp.x, sp.y + 0.78, sp.z);
    heads.setMatrixAt(i, m);
    heads.setColorAt(i, c.set(skin[nextInt(rng, skin.length)]));
  });
  g.add(bodies, heads);
  return g;
}

export function buildArena(scene: THREE.Scene, leagueAbbr: string, paint: string): void {
  scene.background = new THREE.Color('#0b0e14');
  scene.fog = new THREE.Fog('#0b0e14', 45, 90);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT_LENGTH + APRON * 2, COURT_WIDTH + APRON * 2),
    new THREE.MeshStandardMaterial({ map: courtTexture(leagueAbbr, paint), roughness: 0.55 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  scene.add(buildHoop(1), buildHoop(-1), buildStands());

  scene.add(new THREE.HemisphereLight('#ffffff', '#3a3a48', 1.2));
  const sun = new THREE.DirectionalLight('#ffffff', 2.0);
  sun.position.set(6, 22, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -20;
  sc.right = 20;
  sc.top = 14;
  sc.bottom = -14;
  sc.near = 1;
  sc.far = 60;
  scene.add(sun);
}
