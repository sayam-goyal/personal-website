import type { Module } from './types';

export const editions: Record<
  string,
  [name: string, seats: number, synopsis: string, brand?: string]
> = {
  classic: ['Classic', 4, 'Collect gems and attract nobles. Reach 15 prestige.'],
  sun: [
    'The Sun Never Sets',
    4,
    'Play the Orient’s special cards, and guard the ones you want with strongholds.',
    'Sun Never Sets',
  ],
  silk: [
    'The Silk Road',
    4,
    'Open trading posts for lasting powers and win the favor of a city.',
    'Silk Road',
  ],
  wilds: ['Glimmerwilds', 4, 'Befriend original creatures, then help them grow. Reach 18 points.'],
  duel: ['Duel', 2, 'Trace lines of jewels and race for prestige, crowns or a single color.'],
  forgers: [
    'Duel: The Counterfeiters',
    2,
    'Duel with purple glassware, seventeen tricksters and eight new Royals.',
    'Counterfeiters',
  ],
  marvel: [
    'Marvel',
    4,
    'Recruit heroes, assemble the Avengers and complete the Infinity Gauntlet.',
  ],
};
export const brandOf = (variant = 'classic') =>
  variant === 'classic' ? 'Splendor' : (edition(variant)[3] ?? edition(variant)[0]);
export const edition = (variant = 'classic') => editions[variant] ?? editions.classic;
export const picker = () =>
  `<label for="variant">Game</label><select id="variant" name="variant">${Object.entries(editions)
    .map(
      ([id, [name, n]]) =>
        `<option value="${id}">${name} · ${n === 2 ? '2' : '2–4'} players</option>`,
    )
    .join('')}</select><small id="synopsis">${edition()[2]}</small>`;
export const marvelGuide = `<div class="guide"><p>Complete the Gauntlet with <strong>16 points, all five bonus colors and a green Time stone</strong>.</p>
<h3>Take one action</h3><p>Take three different stones (one of each if fewer colors remain), or tap twice for a pair from a pile of four or more.</p><p>Reserve a character from the market or a deck to take a silver wild if available. Keep up to three reservations.</p><p>Recruit a character by paying the cost along the bottom. Each colored bonus discounts future recruits. Silver replaces any color.</p>
<h3>Track your team</h3><p>Your first level III recruit grants Time. It counts toward the ten-token limit and stays with you. Collect three A symbols to take Avengers Assemble for 3 points. A rival needs strictly more symbols to steal it.</p><p>Meet a location’s costs with bonuses to claim it for 3 points. Claim at most one per turn.</p>
<h3>Victory</h3><p>Finish the round, then check the Gauntlet again. Only qualifying players compete. Compare points, then Assemble ownership, then fewest recruits.</p></div>`;
export const duelGuide = `<div class="guide"><p>Win at the end of your turn with <strong>20 points, 10 crowns, or 10 points in one color</strong>.</p>
<h3>Before your action</h3><p>The second player starts with one privilege. Spend each scroll for a gem or pearl anywhere on the board. Then you may refill empty spaces from the bag. Refilling gives your rival a scroll. If all scrolls are held, take one from the other player.</p>
<h3>Choose one action</h3><p><strong>Take</strong> one to three adjacent gems or pearls in a straight line. Diagonals count. Gaps and gold break the line. Take three identical gems or two pearls and your rival gets a scroll.</p>
<p><strong>Reserve</strong> a face-up jewel or the top card of a deck by taking a gold token. Hold up to three reservations.</p>
<p><strong>Buy</strong> from the market or your hand. Each bonus reduces future costs in that color. Gold covers any color or pearl. Pair a wild bonus with a color you already own.</p>
<h3>Finish</h3><p>Resolve your jewel’s ability, then choose a Royal at your third and sixth crowns. Return excess tokens to the bag to keep ten. An extra turn starts after these steps.</p>
<small>Splendor Duel by Marc André and Bruno Cathala</small></div>`;

const has = (modules: Module[] | undefined, m: Module) => !modules || modules.includes(m);
// Only explain the modules on this table.
export const expansionGuide = (variant: string, modules?: Module[]) => {
  const sun = variant === 'sun';
  const show = (m: Module, box: boolean) => (modules ? has(modules, m) : box);
  const cities = show('cities', !sun);
  return `<div class="guide"><p>The base game stays the same: take three different gems or a pair, reserve, or buy. ${
    cities
      ? 'A city ends the game instead of 15 prestige.'
      : 'Reach <strong>15 prestige</strong> to start the last round.'
  }</p>
${
  show('orient', sun)
    ? `<h3>The Orient</h3><p>Two extra cards per level sit beside the market, drawn from their own decks.</p>
<ul><li><strong>Lantern Market</strong> has no color. Give it up while buying another card to spend two extra wilds.</li>
<li><strong>Silk Fan</strong> copies the color of a card you own, for good.</li>
<li><strong>Twin Koi</strong> gives a double discount but counts as one card for tiles.</li>
<li><strong>Treasure Ship</strong> copies a color, then brings a free level I card.</li>
<li><strong>Crane Terrace</strong> brings a free level II card, with its powers.</li>
<li><strong>Pearl Dragon</strong> costs two of your own cards of one color. Copied colors go first.</li></ul>`
    : ''
}
${
  show('strongholds', sun)
    ? `<h3>Strongholds</h3><p>After every purchase, place or move one of your three strongholds, or remove a rival’s that stands alone. Only you can buy, reserve or claim a card you hold.</p>
<p><strong>Conquest:</strong> with all three on one card, you may also buy it right after your normal action, at its usual price.</p>`
    : ''
}
${
  cities
    ? `<h3>Cities</h3><p>Three cities replace the nobles. Reach a city’s prestige and cards to trigger the last round. “= 4” means four more cards of any one other color. Only players who satisfy a city can win. Most prestige wins, then fewest cards.</p>`
    : ''
}
${
  show('posts', !sun)
    ? `<h3>Trading posts</h3><p>At the end of your turn, open one post whose cards you own. Every player can open each post once, and you keep it even if you later give up the cards.</p>`
    : ''
}
<small>Splendor by Marc André · Space Cowboys</small></div>`;
};
export const wildsGuide = `<div class="guide"><p>Reach <strong>18 points</strong> to start the last round. Highest score wins, then most creatures grown, then most friends.</p>
<h3>Take one action</h3><p>Gather three different charms, or two of a kind from a pile of four or more. Or reserve a creature and take a moon charm, which stands in for any other. Or befriend a creature by paying its charms. Each friend makes later ones cheaper. Hold up to ten charms and three reservations.</p>
<h3>Help one grow</h3><p>At the end of your turn, one creature may grow for free. You need the bonuses shown by its ▲, and its next stage must be on the table or in your hand. Charms do not count, only bonuses. The younger creature is tucked away and stops scoring.</p>
<h3>Rare and legendary friends</h3><p>They need a real moon charm and cannot be reserved. Each gives a double bonus and counts as two when helping others grow.</p>
<small>An original creature set. Rules adapted from Splendor by Marc André.</small></div>`;
export const forgersGuide = `<div class="guide"><p>Everything from Duel still applies. Win with <strong>20 points, 10 crowns, or 10 points in one color</strong>. Two Royals lower the crown or color goal to 9.</p>
<h3>Glassware</h3><p>Four purple glass tokens join the bag. Take them in a line or with a privilege, like gems. Three glass in one line gives your rival a privilege. Gold can stand in for glass.</p>
<h3>Hire a counterfeiter</h3><p>A new main action: pay glass and gems for one of the three on show. Your jewel bonuses lower the gem part of the price. They cannot be reserved. Each one works once per turn.</p>
<h3>End-of-turn tricks</h3><p>Some counterfeiters offer a deal after your main action, before the ten-token limit: another turn, a theft, a Royal, or a look at three hidden cards.</p>
<h3>Royals</h3><p>Four of twelve attend the court. Crowns still attract one at three and one at six. A Royal you bribe is replaced, and does not use up either visit.</p>
<small>Splendor Duel by Marc André and Bruno Cathala</small></div>`;
