import { NO_INPUT, type InputFrame } from './sim/types';

/** Keyboard state -> InputFrame. Edge-triggered buttons are reported once and then cleared. */
export class Keyboard {
  private held = new Set<string>();
  private edges = new Set<string>();

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (!e.repeat) this.edges.add(e.code);
      this.held.add(e.code);
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    target.addEventListener('blur', () => this.held.clear());
  }

  private down(...codes: string[]): boolean {
    return codes.some((c) => this.held.has(c));
  }

  private pressed(...codes: string[]): boolean {
    return codes.some((c) => this.edges.has(c));
  }

  /** Screen-relative: with the broadcast camera, right = +x and up = -z. */
  frame(): InputFrame {
    const f: InputFrame = {
      ...NO_INPUT,
      moveX: (this.down('KeyD', 'ArrowRight') ? 1 : 0) - (this.down('KeyA', 'ArrowLeft') ? 1 : 0),
      moveZ: (this.down('KeyS', 'ArrowDown') ? 1 : 0) - (this.down('KeyW', 'ArrowUp') ? 1 : 0),
      sprint: this.down('ShiftLeft', 'ShiftRight'),
      shoot: this.down('Space', 'KeyJ'),
      pass: this.pressed('KeyK', 'KeyE'),
      switchPlayer: this.pressed('KeyQ'),
    };
    this.edges.clear();
    return f;
  }
}
