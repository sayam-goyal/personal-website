import type { Module } from './types';

// Lobby switches for the two base-game expansions. Each box opens with both modules on, and
// the other box can be mixed in.
const about: Record<Module, [name: string, note: string]> = {
  orient: ['The Orient', 'Thirty cards with special powers'],
  strongholds: ['Strongholds', 'Guard a card, then conquer it'],
  cities: ['Cities', 'Win a city’s favor. Replaces nobles'],
  posts: ['Trading posts', 'Earn lasting powers'],
};
const boxes: Record<string, { name: string; list: Module[]; other: string }> = {
  sun: { name: 'The Sun Never Sets', list: ['orient', 'strongholds'], other: 'silk' },
  silk: { name: 'The Silk Road', list: ['cities', 'posts'], other: 'sun' },
};
export const hasModules = (variant?: string) => !!variant && variant in boxes;

const toggle = (m: Module, on: boolean) =>
  `<label class="module"><span>${about[m][0]}<small>${about[m][1]}</small></span>
   <input type="checkbox" role="switch" data-module="${m}" ${on ? 'checked' : ''}></label>`;

export function moduleFields(variant: string, chosen: Module[] = boxes[variant]?.list ?? []) {
  const box = boxes[variant];
  if (!box) return '';
  const extra = boxes[box.other];
  const mixed = extra.list.some((m) => chosen.includes(m));
  return `<fieldset class="modules"><legend>Modules</legend>
    ${box.list.map((m) => toggle(m, chosen.includes(m))).join('')}
    <details ${mixed ? 'open' : ''}><summary>Mix in ${extra.name}</summary>${extra.list.map((m) => toggle(m, chosen.includes(m))).join('')}</details></fieldset>`;
}
export const moduleSummary = (chosen: Module[] = []) =>
  chosen.length
    ? `<span class="module-summary">${chosen.map((m) => about[m][0]).join(' · ')}</span>`
    : '';

// Reads the switches. The last module of the chosen box cannot be turned off.
export function moduleInput(variant: string, changed?: HTMLInputElement): Module[] | undefined {
  if (!boxes[variant]) return;
  const read = () =>
    Array.from(
      document.querySelectorAll<HTMLInputElement>('[data-module]:checked'),
      (el) => el.dataset.module as Module,
    );
  if (changed && !boxes[variant].list.some((m) => read().includes(m))) changed.checked = true;
  return read();
}
