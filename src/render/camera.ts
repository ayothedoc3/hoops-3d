import * as THREE from 'three';
import type { Vec3 } from '../sim/types';

/** Sideline broadcast camera that pans with the ball. */
export class BroadcastCamera {
  readonly camera: THREE.PerspectiveCamera;
  private focus = new THREE.Vector3(0, 1, 0);
  private target = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 200);
    this.camera.position.set(0, 10.5, 21);
    this.camera.lookAt(this.focus);
  }

  update(ball: Vec3, dt: number): void {
    this.target.set(Math.max(-9, Math.min(9, ball.x * 0.8)), 1, ball.z * 0.3);
    this.focus.lerp(this.target, 1 - Math.exp(-dt * 3));
    this.camera.position.set(this.focus.x, 10.5, 21);
    this.camera.lookAt(this.focus);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
