import type { Color, Cost, Player, Room } from './types';

// What the shared table lends to an expansion.
export interface Host {
  send(action: string, data?: Record<string, unknown>): void;
  show(title: string, body: string): void;
  propose(
    action: 'take' | 'reserve',
    data: { pieces?: Color[]; card?: number; tier?: number },
  ): void;
  // The bar at the bottom of the screen. An empty string hides it.
  tray(html: string): void;
  notify(message: string): void;
  // Open a required choice once the current animation has landed.
  soon(run: () => void): void;
}
// What an expansion adds to the shared table.
export interface Addon {
  hint(r: Room, mine: boolean): string;
  market(r: Room): string;
  // The line under a player's name, and the score they are racing toward.
  panel(r: Room, p: Player, own: boolean): string;
  goal(r: Room): string;
  // Wire up anything new and open whatever choice is waiting for this player.
  ready(r: Room, host: Host): void;
  // A tap on a card. Returns false to fall back to the standard dialog.
  tap(id: number, r: Room, host: Host): boolean;
  gallery(r: Room, p: Player): string;
  note(r: Room, p: Player): string;
  // Extra lines in the standard card dialog.
  detail?(r: Room, id: number): string;
  // Games whose cards cost or count differently from the base game.
  affordable?(r: Room, id: number): boolean;
  counts?(p: Player): Cost;
}
export const button = (label: string, key: string, off = false, cls = 'primary') =>
  `<button class="${cls}" data-do="${key}" ${off ? 'disabled' : ''}>${label}</button>`;
export function wire(root: ParentNode | null, actions: Record<string, () => void>) {
  root?.querySelectorAll<HTMLButtonElement>('[data-do]').forEach((el) => {
    const run = actions[el.dataset.do!];
    if (run) el.onclick = run;
  });
}
// A labelled minus and plus, used wherever a payment can be adjusted.
export const steps = (label: string, value: string, key: string, less: boolean, more: boolean) =>
  `<div class="step">${label}<button data-do="-${key}" aria-label="Fewer" ${less ? '' : 'disabled'}>−</button><b>${value}</b><button data-do="+${key}" aria-label="More" ${more ? '' : 'disabled'}>+</button></div>`;
