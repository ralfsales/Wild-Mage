const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createPlatformerWorld() {
  const elements = {};
  const context = new Proxy({}, {
    get: (o, k) => o[k] || (String(k).includes('Gradient') ? () => ({ addColorStop() {} }) : () => {}),
    set: (o, k, v) => (o[k] = v, true),
  });
  const element = id => elements[id] ||= {
    width: 960,
    height: 640,
    events: {},
    contentWindow: { postMessage() {} },
    getContext: () => context,
    querySelector: () => ({ textContent: '', innerHTML: '' }),
    getAttribute(k) { return this[k]; },
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(k, fn) { (this.events[k] ||= []).push(fn); },
    setAttribute() {},
    focus() {},
    showModal() {},
    close() {},
  };

  const sandbox = {
    console,
    Math,
    document: { getElementById: element, querySelectorAll: () => [], addEventListener() {} },
    window: { addEventListener() {} },
    location: { origin: 'http://localhost' },
    localStorage: { getItem: () => null, setItem() {} },
    Image: class {},
    setTimeout() {},
    requestAnimationFrame() {},
    performance: { now: () => 0 },
  };
  vm.createContext(sandbox);
  for (const file of ['pixel-avatar.js', 'pixel-creatures.js', 'levels.js', 'game.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox, { filename: file });
  }
  vm.runInContext('this.api = { game, Player, Monster, Ally, Pickup, Coin, EnergyOrb, Spell, AreaAttack, keys, attackHolds, selectSkill };', sandbox);
  sandbox.api.game.start();
  return { ...sandbox.api, sandbox, elements };
}

test('gravity lands the player on solid ground and jump launches upward with variable height', () => {
  const { game } = createPlatformerWorld();
  const p = game.player;
  p.y = 400;
  p.vy = 0;
  for (let i = 0; i < 60; i++) game.update(1 / 60);
  assert.equal(p.onGround, true);
  const groundY = p.y;

  p.requestJump();
  game.update(1 / 60);
  assert.equal(p.onGround, false);
  assert.ok(p.vy < -400);
  const vyFull = p.vy;
  p.releaseJump();
  assert.ok(p.vy > vyFull, 'early jump release cuts upward velocity for short hop');

  for (let i = 0; i < 90; i++) game.update(1 / 60);
  assert.equal(p.onGround, true);
  assert.equal(p.y, groundY);
});

test('full jump reaches at least 5 tiles high so player can land on tall row-13 blocks from ground', () => {
  const { game } = createPlatformerWorld();
  const p = game.player;
  for (let i = 0; i < 60; i++) game.update(1 / 60);
  assert.equal(p.onGround, true);
  const startY = p.y;
  let minY = startY;

  p.requestJump();
  for (let i = 0; i < 90; i++) {
    game.update(1 / 60);
    if (p.y < minY) minY = p.y;
  }

  const jumpHeight = startY - minY;
  assert.ok(jumpHeight >= 155, `jump height (${jumpHeight.toFixed(1)}px) must comfortably clear 4-tile (128px) tall blocks`);
});

test('head-bumping a ? block awards coins or spawns power-ups and marks block used', () => {
  const { game } = createPlatformerWorld();
  const q = game.blocks.find(b => b.kind === 'question' && b.reward === 'coin');
  assert.ok(q);
  const coinsBefore = game.player.coins;

  game.player.x = q.x + 4;
  game.player.y = q.y + q.h + 2;
  game.player.vy = -300;
  game.update(1 / 60);

  assert.equal(q.used, true);
  assert.ok(game.player.coins > coinsBefore);

  const energyQ = game.blocks.find(b => b.kind === 'question' && b.reward === 'energy');
  assert.ok(energyQ);
  const dropsBefore = game.energyDrops.length;
  game.bumpBlock(energyQ);
  assert.equal(energyQ.used, true);
  assert.equal(game.energyDrops.length, dropsBefore + 1);
});

test('Mario stomping bounces the player upward and damages surface enemies', () => {
  const { game, Monster } = createPlatformerWorld();
  const foe = new Monster(game.player.x, 516, 'water');
  game.monsters = [foe];
  game.player.y = foe.y - game.player.h - 4;
  game.player.vy = 260;

  game.update(1 / 60);

  assert.ok(foe.health < foe.maxHealth, 'stomp should damage the enemy');
  assert.ok(game.player.vy < -250, 'stomp should bounce player upward');
});

test('underground grass bush rejects fire/water and accepts grass; water quenches dashing fire bird', () => {
  const { Monster } = createPlatformerWorld();
  const bush = new Monster(200, 500, 'grass');
  bush.burrowState = 'underground';
  assert.equal(bush.canBeHit('fire'), false);
  assert.equal(bush.canBeHit('water'), false);
  assert.equal(bush.canBeHit('grass'), true);
  assert.equal(bush.canBeStomped(), false);

  const bird = new Monster(300, 300, 'fire');
  bird.dashState = 'dashing';
  assert.equal(bird.canBeHit('grass'), false);
  assert.equal(bird.canBeHit('water'), true);
  assert.equal(bird.canBeStomped(), false);
  bird.takeDamage(20, 'water');
  assert.equal(bird.dashState, 'recovery');
});

test('falling into a pit damages the mage and safely recovers to last solid ground', () => {
  const { game } = createPlatformerWorld();
  const p = game.player;
  for (let i = 0; i < 40; i++) game.update(1 / 60);
  const safeX = p.lastSafePos.x;
  const hpBefore = p.health;

  p.y = 700;
  game.update(1 / 60);

  assert.equal(p.health, hpBefore - 25);
  assert.equal(p.x, safeX);
  assert.ok(p.invulnerable > 0.5);
});

test('reaching the flagpole clears World 1-1 and advances to World 1-2, while World 1-3 waits for Guardian defeat', () => {
  const { game } = createPlatformerWorld();
  game.player.x = game.levelData.goalX + 4;
  game.player.y = game.levelData.goalTopY + 10;
  game.update(1 / 60);
  assert.equal(game.state, 'stageclear');

  for (let i = 0; i < 120; i++) game.update(1 / 60);
  assert.equal(game.state, 'levelcomplete');
  game.nextLevel();
  assert.equal(game.level, 2);
  assert.equal(game.state, 'playing');

  // Jump straight to World 1-3 to check boss gate
  game.loadLevel(3, false);
  game.state = 'playing';
  const boss = game.monsters.find(m => m.boss);
  assert.ok(boss, 'World 1-3 must include the Wildwood Guardian boss');

  game.player.x = game.levelData.goalX + 4;
  game.update(1 / 60);
  assert.equal(game.state, 'playing', 'flagpole stays sealed while Guardian is alive');

  boss.defeat();
  game.player.x = game.levelData.goalX + 4;
  game.update(1 / 60);
  assert.equal(game.state, 'stageclear', 'flagpole unlocks after Guardian is defeated');
});

test('PixelCreatures builds distinct animated grids for leafy bush, glowing red bat, and foamy water droplet', () => {
  const PixelCreatures = require('../pixel-creatures.js');
  const serialize = g => g.map(r => r.map(c => c || '.').join(',')).join('\n');

  const grass0 = serialize(PixelCreatures.buildCreatureGrid('grass', 0));
  const grass1 = serialize(PixelCreatures.buildCreatureGrid('grass', 1));
  const bat0 = serialize(PixelCreatures.buildCreatureGrid('fire', 0, false));
  const bat2 = serialize(PixelCreatures.buildCreatureGrid('fire', 2, false));
  const batDash = serialize(PixelCreatures.buildCreatureGrid('fire', 0, true));
  const water0 = serialize(PixelCreatures.buildCreatureGrid('water', 0));
  const water1 = serialize(PixelCreatures.buildCreatureGrid('water', 1));

  assert.notEqual(grass0, grass1, 'leafy bush animates across frames');
  assert.notEqual(bat0, bat2, 'glowing red bat flaps wings across frames');
  assert.notEqual(bat0, batDash, 'dashing bat switches to fireball comet');
  assert.notEqual(water0, water1, 'foamy water droplet wobbles and bubbles');
  assert.notEqual(grass0, bat0);
  assert.notEqual(grass0, water0);
  assert.notEqual(bat0, water0);
});
