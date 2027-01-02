import type { DuelEffect } from './duelData';

// Small line icons for every jewel, Royal and scroll ability, drawn on one 24 x 24 grid.
const paths: Record<Exclude<DuelEffect, ''> | 'crown' | 'scroll' | 'hand' | 'guild', string> = {
  extra: '<path d="M19 12a7 7 0 1 1-2.200-5.100M19 3v5h-5"/>',
  match: '<circle cx="12" cy="12" r="8.500"/><path d="M12 8v8M8 12h8"/>',
  steal: '<path d="M4 9h14l-4-4M20 15H6l4 4"/>',
  privilege:
    '<path d="M7 5h11a2 2 0 0 1 0 4h-2v9a2.500 2.500 0 0 1-2.500 2.500H6A2.500 2.500 0 0 0 8.500 18V6.500A1.700 1.700 0 0 0 5 6.500V9h3.500M11.500 11h2M11.500 14.500h2"/>',
  draft:
    '<path d="M4 8.500l8-2.500 3.500 11-8 2.500zM14 5h6v11h-3.200"/><path d="M9.700 10.500v4.500M7.500 13.300l4.400-1"/>',
  recruit:
    '<path d="M4 9.500q8-4 16 0q1 6-4 7q-3 0-4-2.500q-1 2.500-4 2.500q-5-1-4-7z"/><path d="M7.500 11.500q1.500-1 3 .5M16.500 11.500q-1.500-1-3 .5M7 7.500l3-4M17 7.500l-3-4"/>',
  gild: '<path d="M12 3l2.600 5.700 6.200.700-4.600 4.200 1.300 6.100L12 16.600l-5.500 3.100 1.300-6.100L3.200 9.400l6.200-.700z" fill="currentColor" fill-opacity=".3"/>',
  bag: '<path d="M9 4h6l-1.500 4q5.500 3 5.500 8t-7 4.500-7-4.500 5.500-8zM9.500 8h5"/><path d="M9.500 15l1.700 1.700 3.300-3.700"/>',
  set: '<path d="M7.500 3.500l4 4-4 4-4-4zM16.500 3.500l4 4-4 4-4-4zM7.500 12.500l4 4-4 4-4-4zM16.500 12.500l4 4-4 4-4-4z"/>',
  haul: '<path d="M6.500 4l3.500 3.500L6.500 11 3 7.500z"/><circle cx="17" cy="7.500" r="3.500"/><path d="M8.500 14h7l2.500 6H6z"/>',
  color9:
    '<path d="M6.500 2.500h11l4.500 7L12 22 2 9.500z"/><text x="12" y="14.700" text-anchor="middle" font-size="11" font-weight="800" font-family="system-ui" fill="currentColor" stroke="none">9</text>',
  crowns9:
    '<path d="M2.500 21V6.500L7 9l5-6.500L17 9l4.500-2.500V21z"/><text x="12" y="19" text-anchor="middle" font-size="11" font-weight="800" font-family="system-ui" fill="currentColor" stroke="none">9</text>',
  crown:
    '<path d="M3.500 18.500V8l4.500 3.500L12 5l4 6.500L20.500 8v10.500z" fill="currentColor" fill-opacity=".35"/>',
  scroll:
    '<path d="M7 5h11a2 2 0 0 1 0 4h-2v9a2.500 2.500 0 0 1-2.500 2.500H6A2.500 2.500 0 0 0 8.500 18V6.500A1.700 1.700 0 0 0 5 6.500V9h3.500"/>',
  hand: '<rect x="9" y="4" width="10" height="14" rx="1.700"/><path d="M6.500 7v11.500A1.500 1.500 0 0 0 8 20h8"/>',
  guild:
    '<path d="M4 9.500q8-4 16 0q1 6-4 7q-3 0-4-2.500q-1 2.500-4 2.500q-5-1-4-7z"/><path d="M7.500 11.500q1.500-1 3 .5M16.500 11.500q-1.500-1-3 .5"/>',
};
export const icon = (name: keyof typeof paths, label = '') =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${paths[name]}</svg>`;
