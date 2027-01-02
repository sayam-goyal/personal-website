// Optional Playwright test that plays the newer Splendor modes through the interface, one seat on a
// desktop and one on a phone. Run it against the local PHP preview only: it edits saved rooms on
// disk to reach rare moments quickly. Set SPLENDOR_SHOTS to a folder to keep a picture of each step.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const base = `http://127.0.0.1:${Number(process.env.SPLENDOR_PORT ?? 8080)}/splendor/`;
const rooms = process.env.SPLENDOR_ROOMS ?? path.join(__dirname, '../.splendor-rooms');
const shots = process.env.SPLENDOR_SHOTS;
const only = process.argv.slice(2);
const gems = ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'];
const none = () => Object.fromEntries(gems.map((c) => [c, 0]));
let catalog;

class Table {
  constructor(name, variant) {
    Object.assign(this, { name, variant, errors: [], steps: 0 });
  }
  async open(setup = async () => {}) {
    this.browser = await chromium.launch(
      process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH }
        : process.env.CHROME_CHANNEL
          ? { channel: process.env.CHROME_CHANNEL }
          : {},
    );
    this.pages = [];
    for (const phone of [false, true]) {
      const page = await this.browser.newPage({
        viewport: phone ? { width: 390, height: 844 } : { width: 1350, height: 850 },
        isMobile: phone,
        hasTouch: phone,
        reducedMotion: 'no-preference',
      });
      page.setDefaultTimeout(12000);
      page.on('pageerror', (e) => this.errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && this.errors.push(m.text()));
      this.pages.push(page);
    }
    const [a, b] = this.pages;
    await a.goto(base);
    await a.selectOption('#variant', this.variant);
    await setup(a);
    await a.fill('#name', 'Ada');
    await a.click('form button.primary');
    await a.waitForSelector('.seat');
    this.id = new URL(a.url()).hash.slice(1);
    await b.goto(a.url());
    await b.fill('#name', 'Bo');
    await b.click('form button.primary');
    await a.locator('.seat').nth(1).waitFor();
    return this.pages;
  }
  file = () => path.join(rooms, this.id + '.json');
  room = () => JSON.parse(fs.readFileSync(this.file(), 'utf8'));
  async start() {
    await this.pages[0].click('[data-action=start]');
    await Promise.all(this.pages.map((p) => p.waitForSelector('.game')));
    await this.settle('start');
  }
  // Change the saved game, then have both seats fetch it.
  async edit(change) {
    const r = this.room();
    change(r);
    r.version++;
    fs.writeFileSync(this.file(), JSON.stringify(r));
    await this.sync();
  }
  // Wait until both pages hold the latest version, ignoring polls that were already on their way.
  async sync() {
    const { version } = this.room();
    await Promise.all(
      this.pages.map(async (p) => {
        for (let held = 0; held < version;) {
          const seen = p.waitForResponse((r) => r.url().endsWith('api.php'));
          await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
          const reply = await seen;
          const view = await reply.json();
          assert.ok(!view.error, view.error);
          held = view.version ?? reply.request().postDataJSON().version;
        }
        await p.waitForTimeout(40);
      }),
    );
  }
  // Nothing may spill sideways, throw, or show another seat's hidden cards.
  async settle(label) {
    await this.sync();
    for (const [i, p] of this.pages.entries()) {
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(wide <= 0, `${this.name}, ${label}: ${wide}px too wide on seat ${i}`);
      if (shots) {
        await p.waitForTimeout(i ? 0 : 1100);
        await p.screenshot({
          path: path.join(
            shots,
            `${this.name}-${String(this.steps).padStart(2, '0')}-${label}-${i ? 'phone' : 'desktop'}.png`,
          ),
        });
      }
    }
    this.steps++;
    assert.deepEqual(this.errors, [], `${this.name}, ${label}`);
  }
  // Click through a dialog or the bar at the bottom, then wait for the server to accept it.
  async act(seat, ...targets) {
    const p = this.pages[seat];
    const { version } = this.room();
    for (const t of targets) await p.click(t);
    for (let i = 0; i < 60 && this.room().version === version; i++) await p.waitForTimeout(50);
    assert.ok(this.room().version > version, 'No move after ' + targets.join(' '));
    await this.sync();
  }
  close = () => this.browser.close();
}
const ask = (key) => `dialog [data-do="${key}"]`;
const bar = (key) => `#selection [data-do="${key}"], #duel-options [data-do="${key}"]`;
const inMarket = (id) => `.market [data-card="${id}"]`;
const jewel = (id) => `.duel-shop [data-duel-jewel="${id}"]`;

// Put a card in one market slot, swapping it with whatever was there.
function place(r, row, col, id) {
  const old = r.market[row][col];
  if (old === id) return;
  for (const line of r.market)
    if (line.includes(id)) return void ([line[line.indexOf(id)], r.market[row][col]] = [old, id]);
  for (const deck of r.decks) if (deck.includes(id)) deck[deck.indexOf(id)] = old;
  r.market[row][col] = id;
}
// Hand over cards as though they had been bought.
function give(r, seat, cards) {
  const p = r.players[seat];
  for (const c of cards) {
    for (const row of r.market)
      if (row.includes(c.id))
        row[row.indexOf(c.id)] = r.decks[c.orient ? c.tier + 2 : c.tier - 1].pop();
    for (const deck of r.decks) if (deck.includes(c.id)) deck.splice(deck.indexOf(c.id), 1);
    p.cards.push(c.id);
    p.score += c.points;
    if (gems.includes(c.bonus)) p.bonuses[c.bonus] += c.quantity ?? 1;
  }
}
// Skip ahead to the start of somebody's turn, with nothing left over from the last one.
const turnTo = (r, who) => Object.assign(r, { turn: who, phase: 'play' }, r.steps && { steps: [] });
const rich = (p, n = 7) => gems.forEach((c) => (p.bonuses[c] = n));

const scripts = {
  async sun(t) {
    const { cards } = catalog.variants.expansions;
    const find = (name, test = () => true) => cards.find((c) => c.name === name && test(c));
    const plain = (tier, bonus) =>
      cards.filter((c) => !c.orient && c.tier === tier && c.bonus === bonus);
    const [a, b] = await t.open(async (p) => {
      // Both modules start on, and at least one of them has to stay on.
      assert.ok(await p.isChecked('[data-module=orient]'));
      assert.ok(await p.isChecked('[data-module=strongholds]'));
      await p.click('[data-module=orient]');
      await p.click('[data-module=strongholds]');
      assert.ok(await p.isChecked('[data-module=strongholds]'));
    });
    assert.deepEqual(t.room().modules, ['strongholds']);
    await t.act(0, '[data-module=orient]');
    assert.deepEqual(t.room().modules, ['orient', 'strongholds']);
    await b.waitForSelector('.module-summary >> text=The Orient');
    await t.settle('lobby');
    await t.start();
    assert.equal(await a.locator('.tier.orient .card').count(), 6);

    for (const c of ['ruby', 'ruby']) await a.click(`[data-take=${c}]`);
    await t.act(0, '[data-action=take]');
    await t.act(1, '[data-tier="5"]', '[data-action=blind]');
    const secret = t.room().players[1].reserved[0];
    assert.ok(cards[secret].orient && cards[secret].tier === 2);
    assert.ok(!(await a.content()).includes(`data-card="${secret}"`), 'A private card leaked');
    await t.settle('reserved');

    // A Treasure Ship copies a color, brings a free card, and earns a stronghold.
    const ship = find('Treasure Ship');
    const gift = plain(1, 'emerald')[0];
    await t.edit((r) => {
      turnTo(r, 0);
      place(r, 1, 4, ship.id);
      place(r, 0, 1, gift.id);
      give(r, 0, [...plain(1, 'ruby').slice(0, 3), ...plain(1, 'onyx').slice(0, 2)]);
      r.players[0].tokens = { ...none(), gold: 5 };
      for (const c of gems) r.players[0].bonuses[c] += 4;
    });
    await a.click(inMarket(ship.id));
    await a.click(ask('pairruby'));
    await t.settle('ship');
    await t.act(0, ask('buy'));
    assert.equal(t.room().phase, 'claim1');
    await a.click(inMarket(gift.id));
    await t.settle('claim');
    await t.act(0, ask('claim'));
    assert.equal(t.room().phase, 'fort');
    const wanted = t.room().market[2][0];
    await a.click(inMarket(wanted));
    await t.settle('stronghold');
    await t.act(0, bar('confirm'));
    assert.deepEqual(t.room().forts[wanted], [0, 1]);
    assert.equal(t.room().players[0].pairs[ship.id], 'ruby');

    // The rival cannot touch a held card, but can send a lone stronghold home after buying.
    const cheap = plain(1, 'sapphire')[1];
    await t.edit((r) => {
      place(r, 0, 0, cheap.id);
      rich(r.players[1]);
    });
    await b.click(inMarket(wanted));
    assert.equal(await b.locator(ask('buy')).count(), 0);
    await b.click('[data-action=close]');
    await t.act(1, inMarket(cheap.id), ask('buy'));
    await b.click(inMarket(wanted));
    await t.settle('remove');
    await t.act(1, bar('confirm'));
    assert.equal(t.room().forts[wanted], undefined);
    assert.equal(t.room().players[0].forts, 3);

    // Lantern Markets pay for a card. Two of them are worth four wilds.
    const lanterns = cards.filter((c) => c.name === 'Lantern Market').slice(0, 2);
    const dear = plain(1, 'diamond').find(
      (c) => Object.values(c.cost).filter(Boolean).length === 4,
    );
    await t.edit((r) => {
      turnTo(r, 0);
      give(r, 0, lanterns);
      place(r, 0, 2, dear.id);
      r.players[0].bonuses = none();
      r.players[0].tokens = { ...none(), gold: 5 };
    });
    await a.click(inMarket(dear.id));
    await a.click(ask('+give'));
    await a.click(ask('+give'));
    await t.settle('lanterns');
    await t.act(0, ask('buy'));
    assert.ok(lanterns.every((c) => !t.room().players[0].cards.includes(c.id)));
    // Move instead of build, using the switch in the bar.
    const [x, y] = [t.room().market[2][1], t.room().market[2][2]];
    await t.edit((r) => {
      r.forts = { [x]: [0, 2], [y]: [0, 1] };
      r.players[0].forts = 0;
    });
    await a.click(inMarket(y));
    await a.click(inMarket(x));
    await t.settle('move');
    await t.act(0, bar('confirm'));
    assert.deepEqual(t.room().forts[x], [0, 3]);

    // Three strongholds allow a second purchase after the normal action.
    await t.edit((r) => {
      turnTo(r, 0);
      rich(r.players[0]);
      r.nobles = [];
    });
    for (const c of ['diamond', 'sapphire', 'emerald']) await a.click(`[data-take=${c}]`);
    await t.act(0, '[data-action=take]');
    assert.equal(t.room().phase, 'conquest');
    await a.waitForSelector(ask('buy'));
    await t.settle('conquest');
    await t.act(0, ask('buy'));
    assert.ok(t.room().players[0].cards.includes(x));
    await t.settle('conquered');

    // A Pearl Dragon eats two cards of one color, copied ones first.
    const dragon = find('Pearl Dragon', (c) => c.toll === 'ruby');
    const reds = plain(1, 'ruby').slice(3, 6);
    await t.edit((r) => {
      turnTo(r, 0);
      r.forts = {};
      r.players[0].forts = 3;
      place(r, 2, 5, dragon.id);
      give(r, 0, reds);
      r.players[0].score = 8;
    });
    await a.click(inMarket(dragon.id));
    await a.click(ask('give' + reds[0].id));
    await t.settle('dragon');
    await t.act(0, ask('buy'));
    assert.ok(!t.room().players[0].cards.includes(ship.id), 'The copied color goes first');

    // The last round, then the final standings.
    await t.edit((r) => {
      turnTo(r, 1);
      r.players[0].score = 16;
      r.final = true;
      r.first = 0;
    });
    for (const c of ['ruby', 'sapphire', 'emerald']) await b.click(`[data-take=${c}]`);
    await t.act(1, '[data-action=take]');
    if (t.room().phase === 'noble') await t.act(1, 'dialog [data-noble]');
    assert.equal(t.room().phase, 'over');
    await a.waitForSelector('dialog >> text=Ada wins!');
    await t.settle('over');
    await t.act(0, '[data-action=rematch]');
    assert.deepEqual(t.room().modules, ['orient', 'strongholds']);
  },

  async silk(t) {
    const { cards, cities } = catalog.variants.expansions;
    const plain = (bonus) => cards.filter((c) => !c.orient && c.tier === 1 && c.bonus === bonus);
    const worth = (need) => gems.flatMap((c) => plain(c).slice(0, need[c]));
    const [a, b] = await t.open();
    assert.deepEqual(t.room().modules, ['cities', 'posts']);
    await t.settle('lobby');
    await t.start();
    await a.locator('[data-city]').first().click();
    await t.settle('city');
    await a.click('[data-action=close]');
    await a.locator('.posts [data-post]').nth(2).click();
    await t.settle('post');
    await a.click('[data-action=close]');

    // Meeting two posts at once asks which to open. Only one opens per turn.
    await t.edit((r) => {
      give(r, 0, [...plain('diamond').slice(0, 3), ...plain('ruby').slice(0, 3)]);
      r.cities = cities
        .filter((c) => c.points > 13)
        .slice(0, 3)
        .map((c) => c.id);
    });
    for (const c of ['diamond', 'sapphire', 'emerald']) await a.click(`[data-take=${c}]`);
    await t.act(0, '[data-action=take]');
    assert.equal(t.room().phase, 'post');
    await a.waitForSelector(ask('post0'));
    await t.settle('choose');
    await t.act(0, ask('post0'));
    assert.deepEqual(t.room().players[0].posts, [0]);
    await t.act(1, '[data-tier="1"]', '[data-action=blind]');

    // Balkh turns a pair into a pair and one more color.
    await a.click('[data-take=onyx]');
    await a.click('[data-take=onyx]');
    assert.ok(await a.isDisabled('[data-action=take]'));
    await a.click('[data-take=ruby]');
    await t.settle('balkh');
    await t.act(0, '[data-action=take]');
    assert.equal(t.room().players[0].tokens.onyx, 2);
    assert.ok(t.room().players[0].posts.includes(1));

    // Alexandria hands out a gem after a purchase, and Lhasa stretches each wild.
    const buy = plain('sapphire').find(
      (c) => String(Object.values(c.cost).filter(Boolean)) === '3',
    );
    await t.edit((r) => {
      turnTo(r, 0);
      r.players[0].posts = [0, 1, 2, 3];
      r.players[0].bonuses = none();
      r.players[0].tokens = { ...none(), gold: 2 };
      place(r, 0, 0, buy.id);
    });
    await a.click(inMarket(buy.id));
    await t.settle('lhasa');
    await t.act(0, ask('buy'));
    assert.equal(t.room().phase, 'gift');
    await a.click('[data-take=emerald]');
    await t.settle('gift');
    await t.act(0, '[data-action=take]');
    assert.equal(t.room().players[0].tokens.emerald, 1);

    // Merv looks at two cards and keeps one.
    await t.edit((r) => {
      turnTo(r, 0);
    });
    await t.act(0, '[data-tier="2"]', '[data-action=blind]');
    assert.equal(t.room().phase, 'peek');
    const pair = t.room().decks[1].slice(-2);
    await a.waitForSelector(ask('keep' + pair[0]));
    assert.ok(!(await b.content()).includes(`data-card="${pair[1]}"`));
    await t.settle('scout');
    await t.act(0, ask('keep' + pair[0]));
    assert.ok(t.room().players[0].reserved.includes(pair[0]));

    // Reaching a city calls the last round, and only players with a city can win.
    const city = cities.find((c) => !c.any && gems.some((g) => c.requirement[g]));
    await t.edit((r) => {
      turnTo(r, 0);
      r.cities[0] = city.id;
      r.players[0].cards = [];
      // Prestige is always recounted from the cards, so this seat needs real points.
      const grand = ['diamond', 'ruby', 'onyx'].map((g) =>
        cards.find((c) => c.points === 5 && c.bonus === g),
      );
      give(r, 0, [...grand, ...worth(city.requirement)]);
      r.players[1].score = city.points + 3;
    });
    await t.act(
      0,
      '[data-take=ruby]',
      '[data-take=sapphire]',
      '[data-take=emerald]',
      '[data-action=take]',
    );
    while (t.room().turn === 0 && t.room().phase === 'post') {
      await a.waitForSelector('dialog .post-list button');
      await t.act(0, 'dialog .post-list button');
    }
    assert.equal(t.room().final, true);
    await t.settle('final');
    await t.act(1, '[data-tier="1"]', '[data-action=blind]');
    assert.equal(t.room().phase, 'over');
    await a.waitForSelector('dialog >> text=Ada wins!');
    await t.settle('over');
  },

  async wilds(t) {
    const { cards } = catalog.variants.wilds;
    const [a] = await t.open();
    await t.settle('lobby');
    await t.start();
    await a.click('[data-journal]');
    await t.settle('journal');
    await a.click('[data-action=close]');

    const young = cards.find((c) => c.tier === 1 && c.grows);
    const next = cards.find((c) => c.creature === young.grows.into);
    const last = cards.find((c) => c.creature === next.grows.into);
    const easy = cards.find(
      (c) => c.tier === 1 && c.bonus !== young.grows.color && c.creature !== young.creature,
    );
    await t.edit((r) => {
      place(r, 1, 0, next.id);
      place(r, 2, 0, last.id);
      place(r, 0, 1, easy.id);
      give(r, 0, [young]);
      rich(r.players[0], 6);
    });
    await a.click(inMarket(easy.id));
    await t.settle('befriend');
    await t.act(0, '[data-action=buy]');
    assert.equal(t.room().phase, 'grow');
    await a.waitForSelector('dialog .growth button');
    await t.settle('grow');
    await t.act(0, `dialog [data-do="grow${young.id}-${next.id}"]`);
    assert.ok(t.room().players[0].cards.includes(next.id));
    assert.deepEqual(t.room().players[0].grown, [young.id]);
    await t.settle('grown');

    // A rare friend needs a moon charm even with every bonus, and cannot be reserved.
    const rare = t.room().market[3][0];
    await t.edit((r) => {
      turnTo(r, 0);
      r.players[0].tokens = { ...none(), gold: 0 };
    });
    await a.click(inMarket(rare));
    assert.ok(await a.isDisabled('[data-action=buy]'));
    assert.equal(await a.locator('[data-action=reserve]').count(), 0);
    await a.click('[data-action=close]');
    await t.edit((r) => {
      r.players[0].tokens.gold = 1;
      r.players[0].bonuses[cards[last.id].bonus] = 9;
      r.players[0].score = 17;
    });
    await a.click(inMarket(rare));
    await t.settle('rare');
    await t.act(0, '[data-action=buy]');
    assert.equal(t.room().players[0].tokens.gold, 0);
    if (t.room().phase === 'grow') {
      await a.waitForSelector(ask('pass'));
      await t.act(0, ask('pass'));
    }
    await t.edit((r) => {
      turnTo(r, 1);
      r.final = true;
      r.players[0].score = 19;
    });
    await t.act(1, '[data-tier="1"]', '[data-action=blind]');
    assert.equal(t.room().phase, 'over');
    await a.waitForSelector('dialog >> text=Ada wins!');
    await t.settle('over');
  },

  async forgers(t) {
    const { cards, forgers, royals } = catalog.variants.forgers;
    const named = (name) => forgers.find((f) => f.name.startsWith(name)).id;
    const royal = (effect) => royals.find((r) => r.effect === effect).id;
    const [a, b] = await t.open();
    await t.start();
    const tile = (i) => `[data-duel-tile="${i}"]`;
    const board = () => t.room().board;
    const where = (c, skip = 0) => board().flatMap((x, i) => (x === c ? [i] : []))[skip];
    // Every forger, Royal and token is somewhere, so move them instead of inventing new ones.
    const seatForger = (r, who, id) => {
      for (const p of r.players) p.forgers = p.forgers.filter((x) => x !== id);
      r.forgerDeck = r.forgerDeck.filter((x) => x !== id);
      r.forgers = r.forgers.map((x) => (x === id ? r.forgerDeck.pop() : x));
      r.players[who].forgers.push(id);
    };
    const faceUp = (r, id) => {
      if (r.forgers.includes(id)) return;
      r.forgerDeck[r.forgerDeck.indexOf(id)] = r.forgers[0];
      r.forgers[0] = id;
    };
    const attend = (r, id) => {
      if (r.royals.includes(id)) return;
      r.royalDeck[r.royalDeck.indexOf(id)] = r.royals[0];
      r.royals[0] = id;
    };
    const draw = (r, who, want) => {
      for (const [c, n] of Object.entries(want))
        for (let i = 0; i < n; i++) {
          const at = r.board.indexOf(c);
          if (at >= 0) r.board[at] = null;
          else r.bag.splice(r.bag.indexOf(c), 1);
          r.players[who].tokens[c]++;
        }
    };
    const mine = (r, phase = 'play') => {
      r.turn = 0;
      r.phase = phase;
      r.used = [];
      r.extra = r.replenished = false;
      for (const p of r.players) {
        for (const [c, n] of Object.entries(p.tokens)) r.bag.push(...Array(n).fill(c));
        for (const c of Object.keys(p.tokens)) p.tokens[c] = 0;
      }
      const loose = [...r.board.filter(Boolean), ...r.bag].sort();
      r.board = Array.from({ length: 25 }, (_, i) => loose[(i * 7) % loose.length] ?? null);
      for (const c of r.board) if (c) loose.splice(loose.indexOf(c), 1);
      r.bag = loose;
    };

    // Hire with glass and gems.
    const dye = named('Red Dye');
    await t.edit((r) => {
      mine(r);
      faceUp(r, dye);
      draw(r, 0, { ruby: 2, glass: 1 });
    });
    await a.click(`[data-forger="${dye}"]`);
    await t.settle('hire');
    await t.act(0, ask('hire'));
    assert.deepEqual(t.room().players[0].forgers, [dye]);
    await t.settle('hired');

    // Two glass now pay for up to four red.
    const jewelry = cards.find((c) => c.tier === 2 && c.cost.ruby === 5 && c.quantity === 2);
    await t.edit((r) => {
      mine(r);
      place(r, 1, 0, jewelry.id);
      draw(r, 0, { glass: 2, ruby: 1, onyx: 2 });
    });
    await a.click(jewel(jewelry.id));
    await t.settle('convert');
    await t.act(0, ask('buy'));
    assert.ok(t.room().players[0].cards.includes(jewelry.id));

    // The seal takes two tokens for the first scroll.
    await t.edit((r) => {
      mine(r);
      seatForger(r, 0, named('Forged Seal'));
      r.players[0].privileges = 2;
      r.players[1].privileges = 1;
    });
    await a.click(bar('scroll'));
    await a.click(tile(where('pearl')));
    await a.click(tile(where('pearl', 1)));
    await t.settle('scroll');
    await t.act(0, bar('take'));
    assert.equal(t.room().players[0].tokens.pearl, 2);
    assert.equal(t.room().players[0].privileges, 1);
    assert.equal(t.room().players[1].privileges, 1, 'Scrolls never reward the rival');

    // Two jewels for one gold.
    await t.edit((r) => {
      mine(r);
      seatForger(r, 0, named('Smuggler'));
      r.players[0].reserved = [];
    });
    const first = t.room().market[0][0];
    await a.click(tile(where('gold')));
    await t.act(0, jewel(first), ask('reserve'));
    assert.equal(t.room().phase, 'second');
    await t.settle('second');
    await t.act(0, '[data-duel-deck="2"]', ask('confirm'));
    assert.equal(t.room().players[0].reserved.length, 2);
    const hidden = t.room().players[0].reserved[1];
    assert.ok(!(await b.content()).includes(`data-duel-jewel="${hidden}"`));

    // A mirrored match takes any one token.
    const match = cards.find((c) => c.tier === 1 && c.effect === 'match' && c.bonus === 'emerald');
    await t.edit((r) => {
      mine(r);
      seatForger(r, 0, named('Trick Mirror'));
      r.players[0].bonuses = none();
      r.players[0].reserved = [];
      place(r, 0, 0, match.id);
      draw(r, 0, { diamond: 2, sapphire: 2 });
    });
    await t.act(0, jewel(match.id), ask('buy'));
    assert.equal(t.room().phase, 'match');
    await a.click(tile(where('glass')));
    await t.settle('mirror');
    await t.act(0, bar('take'));
    assert.equal(t.room().players[0].tokens.glass, 1);

    // End of turn offers: another turn, a theft, a bribe and a scouting trip.
    const tricks = async (id, tokens, ...choices) => {
      await t.edit((r) => {
        mine(r);
        r.players[0].forgers = [];
        seatForger(r, 0, id);
        draw(r, 0, tokens);
        r.players[0].privileges = 2;
        r.players[0].reserved = [];
        Object.assign(r.players[0], { royals: [], bribes: 0, crowns: 0 });
      });
      await t.act(0, tile(where('sapphire')), bar('take'));
      assert.equal(t.room().phase, 'tricks');
      await a.waitForSelector(ask('use' + id));
      await t.settle('offer-' + id);
      await a.click(ask('use' + id));
      for (const c of choices) await a.click(ask(typeof c === 'function' ? c() : c));
      await t.settle('trick-' + id);
      await t.act(0, ask('go'));
    };
    await tricks(named('Stopped Clock'), { glass: 1 });
    assert.equal(t.room().turn, 0);
    assert.equal(t.room().phase, 'play');
    await t.edit((r) => mine(r));
    await tricks(named('Court Painter'), { glass: 1 }, () => 'pick' + t.room().royals[1]);
    assert.equal(t.room().players[0].royals.length, 1);
    assert.equal(t.room().royals.length, 4, 'A bribed Royal is replaced');
    await tricks(named('Spyglass'), { glass: 2 }, 'pick2');
    assert.equal(t.room().phase, 'peek');
    await a.waitForSelector('dialog .scouted button');
    await t.settle('peek');
    await t.act(0, 'dialog .scouted button >> nth=1');
    assert.equal(t.room().players[0].reserved.length, 1);
    await t.edit((r) => {
      mine(r);
      r.players[0].forgers = [];
      seatForger(r, 0, named('Magpie'));
      draw(r, 0, { glass: 1 });
      draw(r, 1, { pearl: 1 });
      r.players[0].privileges = 1;
    });
    await t.act(0, tile(where('onyx')), bar('take'));
    await a.waitForSelector(ask('use' + named('Magpie')));
    await a.click(ask('use' + named('Magpie')));
    await t.act(0, ask('go'));
    assert.equal(t.room().phase, 'steal');
    await a.waitForSelector(ask('pearl'));
    await t.act(0, ask('pearl'));
    assert.equal(t.room().players[0].tokens.pearl, 1);

    // The new Royals, each claimed at three crowns.
    const claim = async (effect, finish) => {
      const crowned = cards.find((c) => c.tier === 1 && c.crowns === 1 && c.bonus === 'sapphire');
      await t.edit((r) => {
        mine(r);
        Object.assign(r.players[0], {
          forgers: [],
          royals: [],
          bribes: 0,
          crowns: 2,
          reserved: [],
          score: 3,
          bonuses: none(),
        });
        r.players[0].cards = [];
        r.royals = [];
        r.royalDeck = royals.map((x) => x.id);
        r.royals = r.royalDeck.splice(0, 4);
        attend(r, royal(effect));
        place(r, 0, 1, crowned.id);
        draw(r, 0, { emerald: 3 });
      });
      await t.act(0, jewel(crowned.id), ask('buy'));
      assert.equal(t.room().phase, 'royal');
      await t.act(0, `.duel-shop [data-duel-royal="${royal(effect)}"]`, ask('claim'));
      if (finish) {
        assert.equal(t.room().phase, effect);
        await finish();
      }
      assert.equal(t.room().turn, 1, effect + ' did not finish the turn');
      await t.settle('royal-' + effect);
    };
    await claim('draft', () => t.act(0, jewel(t.room().market[0][2]), ask('reserve')));
    assert.equal(t.room().players[0].tokens.gold, 0);
    await claim('recruit', async () => {
      await t.settle('recruit');
      await t.act(0, `[data-forger="${t.room().forgers[1]}"]`, ask('recruit'));
    });
    assert.equal(t.room().players[0].forgers.length, 1);
    await claim('gild', () => t.act(0, tile(where('gold'))));
    assert.equal(t.room().players[0].tokens.gold, 1);
    await claim('bag', () => t.act(0, bar('draw2')));
    await claim('set', async () => {
      await a.click(tile(where('ruby')));
      await a.click(tile(where('ruby', 1)));
      assert.ok(await a.isDisabled(tile(where('onyx'))));
      await t.act(0, bar('take'));
    });
    assert.equal(t.room().players[0].tokens.ruby, 2);
    await claim('haul', async () => {
      for (const c of ['ruby', 'glass', 'pearl']) await a.click(tile(where(c)));
      await t.act(0, bar('take'));
    });
    assert.equal(t.room().players[0].tokens.glass, 1);

    // Nine crowns are enough with the right Royal.
    await t.edit((r) => {
      mine(r);
      r.players[0].royals = [royal('crowns9')];
      r.players[0].crowns = 9;
      r.players[0].bribes = 0;
      r.players[0].forgers = [];
      r.royals = r.royals.filter((x) => x !== royal('crowns9'));
    });
    await t.act(0, tile(where('sapphire')), bar('take'));
    if (t.room().phase === 'royal') {
      const plainRoyal =
        t.room().royals.find((x) => ['', 'bag', 'color9'].includes(royals[x].effect)) ??
        t.room().royals[0];
      await t.act(0, `.duel-shop [data-duel-royal="${plainRoyal}"]`, ask('claim'));
    }
    for (let i = 0; i < 4 && t.room().phase !== 'over'; i++) {
      const { phase } = t.room();
      if (phase === 'steal') await t.act(0, 'dialog .choices button');
      else if (['set', 'haul'].includes(phase)) await t.act(0, bar('skip'));
      else if (phase === 'bag') await t.act(0, bar('draw0'));
      else if (phase === 'gild') await t.act(0, tile(where('gold')));
      else if (phase === 'recruit') await t.act(0, '[data-guild-deck]', ask('go'));
      else if (phase === 'draft') await t.act(0, '[data-duel-deck="1"]', ask('confirm'));
    }
    assert.equal(t.room().phase, 'over');
    await a.waitForSelector('dialog >> text=Ada wins!');
    await t.settle('over');
  },

  // The original modes share this interface, so make sure each still plays.
  async originals(t) {
    for (const variant of ['classic', 'marvel', 'duel']) {
      const table = new Table(variant, variant);
      try {
        const [a, b] = await table.open();
        assert.equal(await a.locator('.module').count(), 0);
        await table.start();
        if (variant === 'duel') {
          await table.act(0, '[data-duel-tile="12"]', bar('take'));
          const gold = table.room().board.indexOf('gold');
          await b.click(`[data-duel-tile="${gold}"]`);
          await table.act(1, '[data-duel-deck="1"]', ask('confirm'));
          assert.equal(table.room().players[1].reserved.length, 1);
        } else {
          for (const c of ['ruby', 'sapphire', 'emerald']) await a.click(`[data-take=${c}]`);
          await table.act(0, '[data-action=take]');
          await table.act(1, '[data-tier="1"]', '[data-action=blind]');
          await table.edit((r) => rich(r.players[0], 7));
          await table.act(0, '.market .card >> nth=5', '[data-action=buy]');
          assert.equal(table.room().players[0].cards.length, 1);
        }
        await table.settle('played');
      } finally {
        await table.close();
      }
    }
    // A device that slept through a rematch wakes up at a different game and carries on.
    const table = new Table('asleep', 'classic');
    try {
      const [, b] = await table.open();
      await table.start();
      await b.route('**/api.php', (route) => route.abort());
      const call = (action, data = {}) =>
        table.pages[0].evaluate(
          async ([id, version, action, data]) => {
            const token = localStorage.getItem('seat:' + id);
            const r = await fetch('./api.php', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id, token, version, action, ...data }),
            });
            return r.status;
          },
          [table.id, table.room().version, action, data],
        );
      const r = table.room();
      r.phase = 'over';
      fs.writeFileSync(table.file(), JSON.stringify(r));
      assert.equal(await call('rematch'), 200);
      assert.equal(await call('switch', { variant: 'forgers' }), 200);
      assert.equal(await call('start', { first: 0 }), 200);
      assert.equal(
        await call('take', { indices: [table.room().board.findIndex((c) => c !== 'gold')] }),
        200,
      );
      await b.unroute('**/api.php');
      await b.waitForSelector('.duel-layout');
      await b.waitForFunction(() =>
        document.querySelector('.turn').textContent.includes('Your turn'),
      );
    } finally {
      await table.close();
    }
    t.errors.length = 0;
  },
};

(async () => {
  catalog = await (await fetch(base + 'catalog.json')).json();
  for (const [name, play] of Object.entries(scripts)) {
    if (only.length && !only.includes(name)) continue;
    const t = new Table(name, name);
    try {
      await play(t);
      console.log('PASS', name);
    } catch (e) {
      console.error('FAIL', name, e.stack);
      if (t.pages)
        console.error(
          t.room().phase,
          t.room().turn,
          await Promise.all(
            t.pages.map((p) =>
              p.evaluate(() =>
                (
                  document.querySelector('.turn')?.textContent +
                  ' | ' +
                  document.querySelector('dialog')?.textContent?.slice(0, 200)
                ).replace(/\s+/g, ' '),
              ),
            ),
          ),
        );
      if (shots && t.pages)
        await t.pages[0].screenshot({ path: path.join(shots, name + '-failed.png') });
      process.exitCode = 1;
    } finally {
      await t.browser?.close();
    }
  }
})();
