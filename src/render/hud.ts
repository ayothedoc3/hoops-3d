import { formatClock, periodLabel } from '../sim/rules';
import { METER_MAX, PERFECT_RELEASE, releaseLabel } from '../sim/shooting';
import type { GameEvent, GameState } from '../sim/types';

function el(tag: string, cls: string, text = ''): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

export class Hud {
  private score: [HTMLElement, HTMLElement];
  private period: HTMLElement;
  private clock: HTMLElement;
  private shot: HTMLElement;
  private meter: HTMLElement;
  private meterFill: HTMLElement;
  private message: HTMLElement;
  private controlled: HTMLElement;
  private messageUntil = 0;

  constructor(root: HTMLElement, s: GameState) {
    const board = el('div', 'scoreboard');
    const teamBox = (i: 0 | 1) => {
      const t = s.teams[i];
      const box = el('div', 'sb-team');
      const sw = el('div', 'sb-swatch');
      sw.style.background = t.colors.primary;
      const sc = el('div', 'sb-score', '0');
      if (i === 0) box.append(sw, el('div', 'sb-abbr', t.abbr), sc);
      else box.append(sc, el('div', 'sb-abbr', t.abbr), sw);
      return { box, sc };
    };
    const home = teamBox(0);
    const away = teamBox(1);
    const mid = el('div', 'sb-mid');
    this.period = el('div', 'sb-period', 'Q1');
    this.clock = el('div', 'sb-clock', '');
    this.shot = el('div', 'sb-shot', '24');
    mid.append(this.period, this.clock, this.shot);
    board.append(home.box, mid, away.box);
    this.score = [home.sc, away.sc];

    this.meter = el('div', 'meter');
    this.meterFill = el('div', 'meter-fill');
    const mark = el('div', 'meter-mark');
    mark.style.left = (PERFECT_RELEASE / METER_MAX) * 100 + '%';
    this.meter.append(this.meterFill, mark);

    this.message = el('div', 'message');
    this.controlled = el('div', 'controlled');
    const help = el('div', 'help');
    help.innerHTML =
      '<b>WASD</b> move &middot; <b>Shift</b> sprint &middot; hold <b>Space</b>/<b>J</b> to shoot, release on the white mark' +
      '<br><b>K</b>/<b>E</b> pass (aim with WASD) &middot; <b>Q</b> switch defender &middot; <b>?cpu=1</b> CPU vs CPU';
    root.append(board, this.meter, this.message, this.controlled, help);
  }

  update(s: GameState, now: number): void {
    this.score[0].textContent = String(s.score[0]);
    this.score[1].textContent = String(s.score[1]);
    this.period.textContent = s.clock.final ? 'FINAL' : periodLabel(s.clock.quarter, s.config.clock);
    this.clock.textContent = formatClock(s.clock.gameTime);
    const sc = Math.ceil(s.clock.shotClock);
    this.shot.textContent = String(sc);
    this.shot.classList.toggle('low', sc <= 5);
    this.meter.style.display = s.shotMeter >= 0 ? 'block' : 'none';
    if (s.shotMeter >= 0) this.meterFill.style.width = Math.min(1, s.shotMeter / METER_MAX) * 100 + '%';
    const c = s.controlled >= 0 ? s.players[s.controlled] : null;
    this.controlled.textContent = c ? '#' + c.data.number + ' ' + c.data.name + ' (' + c.data.position + ')' : 'CPU vs CPU';
    if (now > this.messageUntil) this.message.classList.remove('show');
  }

  handle(events: GameEvent[], s: GameState, now: number): void {
    for (const e of events) {
      let text = '';
      if (e.type === 'score') {
        const who = e.shooter >= 0 ? s.players[e.shooter].data.name : s.teams[e.team].abbr;
        text = '+' + e.points + '  ' + who;
      } else if (e.type === 'shot' && e.shooter === s.controlled) text = releaseLabel(e.meter) + ' release';
      else if (e.type === 'turnover') text = e.reason === 'shot clock' ? 'Shot clock violation' : 'Out of bounds';
      else if (e.type === 'possession' && e.reason === 'steal') text = 'Stolen!';
      else if (e.type === 'quarterEnd') text = 'End of ' + periodLabel(e.quarter, s.config.clock);
      else if (e.type === 'gameEnd') text = 'Final  ' + e.score[0] + ' - ' + e.score[1];
      if (text) this.show(text, now);
    }
  }

  private show(text: string, now: number): void {
    this.message.textContent = text;
    this.message.classList.add('show');
    this.messageUntil = now + 1600;
  }
}
