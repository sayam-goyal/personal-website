export const editions: Record<string, [string, number, string]> = {
  classic: ['Classic', 4, 'Collect gems and attract nobles. Reach 15 prestige.'],
  duel: ['Duel', 2, 'Trace lines of jewels and race for prestige, crowns or a single color.'],
  marvel: [
    'Marvel',
    4,
    'Recruit heroes, assemble the Avengers and complete the Infinity Gauntlet.',
  ],
};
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
