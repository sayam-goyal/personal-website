import type { Room } from './types';
import './clocks.css';

export interface Clock {
  seconds: number;
  stopwatch: boolean;
  started?: number;
  totals?: number[];
}

const options = [
  [0, 'Off'],
  [30, '30 seconds'],
  [60, '1 minute'],
  [120, '2 minutes'],
  [180, '3 minutes'],
  [300, '5 minutes'],
  [600, '10 minutes'],
] as const;

export function clockFields() {
  return `<details class="clock-fields"><summary>Time controls</summary>
    <label class="preference">Turn timer
      <select id="turn-seconds">${options.map(([s, label]) => `<option value="${s}">${label}</option>`).join('')}</select>
    </label>
    <small>When time runs out, the turn passes automatically.</small>
    <label class="preference">Player stopwatches
      <input id="seat-watch" role="switch" type="checkbox">
    </label>
    <small>Show each player’s total thinking time.</small>
  </details>`;
}

export function clockInput() {
  return {
    seconds: Number(document.querySelector<HTMLSelectElement>('#turn-seconds')?.value || 0),
    stopwatch: !!document.querySelector<HTMLInputElement>('#seat-watch')?.checked,
  };
}

export function clockSummary({ clock }: Room) {
  const text = [
    clock?.seconds && `${formatTime(clock.seconds)} per turn`,
    clock?.stopwatch && 'Player stopwatches',
  ]
    .filter(Boolean)
    .join(' · ');
  return text ? `<span class="clock-summary">${text}</span>` : '';
}

function formatTime(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

// Use the server's turn origin so client clocks can disagree, even by hours.
let offset = 0;
let interval: number | undefined;
function elapsed(clock: Clock) {
  if (!clock.started) return 0;
  const ms = Math.max(0, Date.now() + offset - clock.started);
  return clock.seconds ? Math.min(ms, clock.seconds * 1000) : ms;
}
function remaining(clock: Clock) {
  return clock.seconds - Math.floor(elapsed(clock) / 1000);
}
function totalTime(r: Room, i: number) {
  const clock = r.clock!;
  const ms = (clock.totals?.[i] || 0) + (i === r.turn ? elapsed(clock) : 0);
  return formatTime(Math.floor(ms / 1000));
}

export function turnClock(r: Room) {
  if (!r.clock?.seconds || r.phase === 'over') return '';
  return ` <time class="turn-clock" title="Time left this turn" role="timer">${formatTime(remaining(r.clock))}</time>`;
}
export function seatClock(r: Room, i: number) {
  if (!r.clock?.stopwatch) return '';
  return `<time class="seat-clock" data-watch="${i}" title="Total thinking time">${totalTime(r, i)}</time>`;
}

export function syncClock(r: Room, refresh?: () => void) {
  window.clearInterval(interval);
  const clock = r.clock;
  if (!clock?.started || r.phase === 'over' || r.phase === 'lobby') return;
  offset = (r.serverNow ?? Date.now()) - Date.now();
  interval = window.setInterval(() => {
    if (clock.stopwatch) {
      const value = totalTime(r, r.turn);
      document.querySelectorAll(`[data-watch="${r.turn}"]`).forEach((el) => {
        if (el.textContent !== value) el.textContent = value;
      });
    }
    if (clock.seconds) {
      const left = remaining(clock);
      const value = formatTime(left);
      document.querySelectorAll('.turn-clock').forEach((el) => {
        if (el.textContent !== value) el.textContent = value;
        el.classList.toggle('urgent', left <= 10);
      });
      if (!left) {
        window.clearInterval(interval);
        refresh?.();
      }
    }
  }, 200);
}
