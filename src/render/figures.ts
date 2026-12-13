import * as THREE from 'three';
import type { PlayerState } from '../sim/types';

const SKIN = ['#8d5524', '#6b3e1f', '#c68642', '#e0ac69', '#4a2c16', '#a1665e'];

function limb(radius: number, length: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.85, length, 10), mat);
  m.position.y = -length / 2;
  m.castShadow = true;
  g.add(m);
  return g;
}

function numberTexture(n: number, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = color;
    g.font = 'bold 44px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), 32, 34);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Stylised procedural player built from primitives, scaled to the player's height. Faces +x at rotation 0. */
export class PlayerFigure {
  readonly group = new THREE.Group();
  private legL: THREE.Group;
  private legR: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;

  constructor(p: PlayerState, primary: string, secondary: string) {
    const skin = new THREE.MeshStandardMaterial({ color: SKIN[(p.idx * 7 + p.data.number) % SKIN.length], roughness: 0.7 });
    const jersey = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.6 });
    const trim = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.6 });
    const shoe = new THREE.MeshStandardMaterial({ color: '#f5f5f5', roughness: 0.5 });

    const body = new THREE.Group();
    body.scale.setScalar(p.data.heightM / 2.0);
    this.group.add(body);

    this.legL = limb(0.085, 0.92, skin);
    this.legR = limb(0.085, 0.92, skin);
    for (const [leg, z] of [[this.legL, 0.12], [this.legR, -0.12]] as const) {
      leg.position.set(0, 0.97, z);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.13), shoe);
      s.position.set(0.05, -0.9, 0);
      s.castShadow = true;
      leg.add(s);
      body.add(leg);
    }
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.34, 14), trim);
    shorts.position.y = 0.92;
    shorts.castShadow = true;
    body.add(shorts);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.42, 6, 14), jersey);
    torso.scale.set(0.72, 1, 1);
    torso.position.y = 1.38;
    torso.castShadow = true;
    body.add(torso);
    const num = new THREE.Mesh(
      new THREE.PlaneGeometry(0.26, 0.26),
      new THREE.MeshBasicMaterial({ map: numberTexture(p.data.number, secondary), transparent: true }),
    );
    num.position.set(-0.175, 1.42, 0);
    num.rotation.y = -Math.PI / 2;
    body.add(num);
    this.armL = limb(0.06, 0.72, skin);
    this.armR = limb(0.06, 0.72, skin);
    this.armL.position.set(0, 1.62, 0.31);
    this.armR.position.set(0, 1.62, -0.31);
    body.add(this.armL, this.armR);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), skin);
    head.position.y = 1.87;
    head.castShadow = true;
    body.add(head);
  }

  update(p: PlayerState, time: number, shooting: boolean): void {
    this.group.position.set(p.pos.x, 0, p.pos.z);
    this.group.rotation.y = -p.facing;
    const speed = Math.hypot(p.vel.x, p.vel.z);
    const amp = Math.min(1, speed / 6) * 0.8;
    const sw = Math.sin(time * (5 + speed * 1.5)) * amp;
    this.legL.rotation.z = sw;
    this.legR.rotation.z = -sw;
    if (shooting) {
      this.armL.rotation.z = 2.8;
      this.armR.rotation.z = 2.8;
    } else {
      this.armL.rotation.z = -sw * 0.8;
      this.armR.rotation.z = sw * 0.8;
    }
  }
}

export function ballTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#d4622a';
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 4;
    for (const x of [0, 64, 128, 192, 256]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 128);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(256, 64);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
