const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const finalScore = document.getElementById("finalScore");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const muteButton = document.getElementById("muteButton");
const pauseButton = document.getElementById("pauseButton");
const pauseScreen = document.getElementById("pauseScreen");
const resumeButton = document.getElementById("resumeButton");
const levelCompleteScreen = document.getElementById("levelCompleteScreen");
const nextLevelButton = document.getElementById("nextLevelButton");
const spellButtons = [...document.querySelectorAll("[data-skill]")];

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const TILE = 32;

const ELEMENTS = ["fire", "water", "grass"];
const ELEMENT_COLORS = {
  fire: "#ff6b35",
  water: "#42c9ff",
  grass: "#77d353",
  tame: "#f2dc6d",
};

const SKILLS = [
  { key: "f", name: "Fire",  element: "fire",  damage: 26, cooldown: 0.34, range: 260 },
  { key: "d", name: "Water", element: "water", damage: 26, cooldown: 0.34, range: 230 },
  { key: "s", name: "Grass", element: "grass", damage: 26, cooldown: 0.34, range: 270 },
  { key: "a", name: "Tame",  element: "tame",  damage: 0,  cooldown: 0.65, range: 170 },
];

const ENERGY_PER_CHARGE = 1;
const MAX_ENERGY = 5;
const CHARGE_HOLD_SECONDS = 0.5;
const CHARGED_RANGE_MULTIPLIER = 1.5;
const PICKUP_LIFETIME = 10;
const ITEM_DROP_CHANCE = 0.25;

// Mario-style platforming physics tuning
const GRAVITY = 1320;
const MAX_FALL_SPEED = 660;
const PLAYER_ACCEL = 1450;
const PLAYER_AIR_ACCEL = 980;
const PLAYER_FRICTION = 1650;
const PLAYER_MAX_SPEED = 248;
const JUMP_VELOCITY = -665;
const STOMP_BOUNCE_LOW = -400;
const STOMP_BOUNCE_HIGH = -600;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.12;

const keys = new Set();
const attackHolds = new Map();
let game;
let lastTime = 0;
let soundMuted = true;

const rand = (min, max) => Math.random() * (max - min) + min;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const center = (entity) => ({ x: entity.x + entity.w / 2, y: entity.y + entity.h / 2 });

function strongAgainst(attacker, defender) {
  return (
    (attacker === "water" && defender === "fire") ||
    (attacker === "fire" && defender === "grass") ||
    (attacker === "grass" && defender === "water")
  );
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function selectSkill(index) {
  if (!game?.player) return;
  game.player.selectedSkill = clamp(index, 0, SKILLS.length - 1);
  spellButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === game.player.selectedSkill)));
}

function clearInput() {
  keys.clear();
  attackHolds.clear();
}

function setPaused(paused) {
  if (!game || (game.state !== "playing" && game.state !== "paused")) return;
  game.state = paused ? "paused" : "playing";
  clearInput();
  pauseScreen?.classList.toggle("hidden", !paused);
  if (pauseButton) pauseButton.innerHTML = paused ? "Resume <kbd>Esc</kbd>" : "Pause <kbd>Esc</kbd>";
  (paused ? resumeButton : canvas)?.focus({ preventScroll: true });
}

// Approved charged-attack sprites (graceful fallback if unavailable)
const CHARGED_SPRITES = {};
if (typeof Image !== "undefined") {
  for (const [el, src] of [
    ["grass", "assets/effects/grass-charged-ring.webp"],
    ["fire", "assets/effects/fire-charged-ring.svg"],
    ["water", "assets/effects/water-charged-ring.svg"],
  ]) {
    const img = new Image();
    img.src = src;
    CHARGED_SPRITES[el] = img;
  }
}

class AudioBlips {
  constructor() {
    this.ctx = null;
  }

  play(freq, duration = 0.08, type = "square", slideTo = null) {
    if (soundMuted) return;
    const AudioCtx = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return;
    this.ctx ||= new AudioCtx();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  jump() { this.play(260, 0.12, "square", 560); }
  coin() { this.play(988, 0.06, "square"); setTimeout(() => this.play(1319, 0.14, "square"), 55); }
  bump() { this.play(160, 0.09, "triangle", 110); }
  stomp() { this.play(320, 0.09, "square", 640); }
  powerup() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.play(f, 0.09, "triangle"), i * 55));
  }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => setTimeout(() => this.play(f, 0.13, "square"), i * 95));
  }
}

class ParticleSystem {
  constructor() {
    this.items = [];
  }

  burst(pos, color, count = 10, speed = 150) {
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const mag = rand(speed * 0.25, speed);
      this.items.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 40,
        gravity: 340,
        size: rand(3, 6),
        life: rand(0.22, 0.55),
        maxLife: 0.55,
        color,
      });
    }
  }

  brickShatter(x, y) {
    const colors = ["#b85d3b", "#8c3d23", "#d98154", "#5c2716"];
    for (let i = 0; i < 8; i++) {
      this.items.push({
        x: x + (i % 2) * 14 + 4,
        y: y + Math.floor(i / 4) * 14 + 4,
        vx: (i % 2 === 0 ? -1 : 1) * rand(65, 160),
        vy: rand(-340, -180),
        gravity: 950,
        size: 8,
        life: 0.75,
        maxLife: 0.75,
        color: colors[i % colors.length],
      });
    }
  }

  update(dt) {
    for (const p of this.items) {
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.items = this.items.filter(p => p.life > 0);
  }

  draw() {
    for (const p of this.items) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.size), Math.round(p.size));
    }
    ctx.globalAlpha = 1;
  }
}

class Floater {
  constructor(x, y, text, color = "#fff6d6") {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 0.95;
  }

  update(dt) {
    this.y -= 34 * dt;
    this.life -= dt;
  }

  draw() {
    ctx.save();
    ctx.globalAlpha = clamp(this.life / 0.95, 0, 1);
    ctx.font = "bold 13px 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = "#101815";
    ctx.fillText(this.text, Math.round(this.x + 1), Math.round(this.y + 1));
    ctx.fillStyle = this.color;
    ctx.fillText(this.text, Math.round(this.x), Math.round(this.y));
    ctx.restore();
  }
}

class Coin {
  constructor(x, y, value = 1, ephemeral = false) {
    this.x = x;
    this.y = y;
    this.w = 16;
    this.h = 16;
    this.value = value;
    this.ephemeral = ephemeral;
    this.life = ephemeral ? PICKUP_LIFETIME : Infinity;
    this.vx = ephemeral ? rand(-75, 75) : 0;
    this.vy = ephemeral ? rand(-240, -160) : 0;
    this.dead = false;
    this.bobOffset = rand(0, Math.PI * 2);
  }

  update(dt) {
    if (this.ephemeral) {
      this.life -= dt;
      if (this.life <= 0) { this.dead = true; return; }
      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * 0.7 * dt);
      movePickupBody(this, dt);
    }
    if (rectsOverlap(this, game.player)) {
      this.dead = true;
      game.player.coins += this.value;
      game.particles.burst(center(this), "#f8dc6c", 6, 90);
      game.audio.coin();
    }
  }

  draw() {
    if (this.ephemeral && this.life < 2.2 && Math.floor(this.life * 10) % 2 === 0) return;
    const t = game.simTime * 5 + this.bobOffset;
    const spin = Math.max(0.25, Math.abs(Math.cos(t)));
    const cx = Math.round(this.x + this.w / 2);
    const cy = Math.round(this.y + this.h / 2 + (this.ephemeral ? 0 : Math.sin(t * 0.6) * 2.5));
    const rx = Math.max(2, Math.round(6 * spin));
    ctx.save();
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(cx - rx - 1, cy - 7, rx * 2 + 2, 14);
    ctx.fillStyle = "#f2c138";
    ctx.fillRect(cx - rx, cy - 6, rx * 2, 12);
    if (rx >= 3) {
      ctx.fillStyle = "#fff1a8";
      ctx.fillRect(cx - rx + 1, cy - 5, Math.max(1, rx - 1), 10);
      ctx.fillStyle = "#c48418";
      ctx.fillRect(cx, cy - 3, 1, 6);
    }
    ctx.restore();
  }
}

class EnergyOrb {
  constructor(x, y, ephemeral = true) {
    this.x = x;
    this.y = y;
    this.w = 18;
    this.h = 18;
    this.ephemeral = ephemeral;
    this.life = ephemeral ? PICKUP_LIFETIME : Infinity;
    this.vx = 0;
    this.vy = -210;
    this.dead = false;
  }

  update(dt) {
    if (this.ephemeral) {
      this.life -= dt;
      if (this.life <= 0) { this.dead = true; return; }
    }
    this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * 0.65 * dt);
    movePickupBody(this, dt);
    if (rectsOverlap(this, game.player) && game.energy < MAX_ENERGY) {
      this.dead = true;
      game.energy = Math.min(MAX_ENERGY, game.energy + 1);
      game.floaters.push(new Floater(this.x - 10, this.y - 8, "+1 Energy Orb", "#d8b4ff"));
      game.particles.burst(center(this), "#c084fc", 10, 120);
      game.audio.powerup();
    }
  }

  draw() {
    if (this.ephemeral && this.life < 2.2 && Math.floor(this.life * 10) % 2 === 0) return;
    const c = center(this);
    const pulse = Math.sin(game.simTime * 7) * 1.5;
    ctx.save();
    ctx.fillStyle = "rgba(182, 118, 255, 0.32)";
    ctx.beginPath();
    ctx.arc(c.x, c.y, 11 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(Math.round(c.x - 6), Math.round(c.y - 6), 12, 12);
    ctx.fillStyle = "#a855f7";
    ctx.fillRect(Math.round(c.x - 5), Math.round(c.y - 5), 10, 10);
    ctx.fillStyle = "#f3d9ff";
    ctx.fillRect(Math.round(c.x - 3), Math.round(c.y - 3), 4, 4);
    ctx.restore();
  }
}

class TameSlotItem {
  constructor(x, y, ephemeral = false) {
    this.x = x;
    this.y = y;
    this.w = 24;
    this.h = 24;
    this.ephemeral = ephemeral;
    this.life = ephemeral ? PICKUP_LIFETIME : Infinity;
    this.vx = 0;
    this.vy = -220;
    this.dead = false;
  }

  update(dt) {
    if (this.ephemeral) {
      this.life -= dt;
      if (this.life <= 0) { this.dead = true; return; }
    }
    this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * 0.65 * dt);
    movePickupBody(this, dt);
    if (rectsOverlap(this, game.player)) {
      this.dead = true;
      if (game.tameSlots < game.maxTameSlots) {
        game.tameSlots += 1;
        game.floaters.push(new Floater(this.x - 20, this.y - 10, "+1 Tame Slot!", "#88d4ff"));
      } else {
        game.player.coins += 10;
        game.floaters.push(new Floater(this.x - 10, this.y - 10, "+10 Coins", "#f8dc6c"));
      }
      game.particles.burst(center(this), "#73bfff", 14, 140);
      game.audio.powerup();
    }
  }

  draw() {
    const c = center(this);
    const bob = Math.sin(game.simTime * 5) * 2;
    ctx.save();
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(Math.round(c.x - 8), Math.round(c.y - 8 + bob), 16, 16);
    ctx.fillStyle = "#69c4ff";
    ctx.fillRect(Math.round(c.x - 7), Math.round(c.y - 7 + bob), 14, 14);
    ctx.fillStyle = "#fff4bd";
    ctx.fillRect(Math.round(c.x - 3), Math.round(c.y - 3 + bob), 6, 6);
    ctx.restore();
  }
}

class Pickup {
  constructor(x, y, kind, element = "fire", ephemeral = true) {
    this.x = x;
    this.y = y;
    this.w = 22;
    this.h = 22;
    this.kind = kind; // 'potion' | 'shield' | 'upgrade' | 'union' | 'ace'
    this.element = element || "fire";
    this.ephemeral = ephemeral;
    this.life = ephemeral ? PICKUP_LIFETIME : Infinity;
    this.vx = kind === "potion" ? 0 : 48;
    this.vy = -240;
    this.dead = false;
  }

  update(dt) {
    if (this.ephemeral) {
      this.life -= dt;
      if (this.life <= 0) { this.dead = true; return; }
    }
    this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * 0.65 * dt);
    const hitWall = movePickupBody(this, dt);
    if (hitWall) this.vx = -this.vx;

    if (!rectsOverlap(this, game.player)) return;

    if (this.kind === "potion") {
      if (game.player.health >= game.player.maxHealth) return;
      game.player.health = Math.min(game.player.maxHealth, game.player.health + 35);
      game.floaters.push(new Floater(this.x - 10, this.y - 10, "+35 HP", "#ff8787"));
    } else if (this.kind === "shield") {
      game.buffs[this.element] = 20;
      game.floaters.push(new Floater(this.x - 20, this.y - 10, `${this.element.toUpperCase()} SHIELD!`, ELEMENT_COLORS[this.element]));
    } else if (this.kind === "upgrade") {
      game.buffs.upgrade = 1;
      game.buffs.upgradeMode = Math.random() < 0.5 ? "spread" : "explode";
      const label = game.buffs.upgradeMode === "spread" ? "3-WAY SPREAD!" : "EXPLOSIVE SPELLS!";
      game.floaters.push(new Floater(this.x - 26, this.y - 10, label, "#ffe066"));
    } else if (this.kind === "union") {
      game.spawnRareUnion(this.element);
      game.floaters.push(new Floater(this.x - 24, this.y - 10, `RARE UNION (${this.element})!`, ELEMENT_COLORS[this.element]));
    } else if (this.kind === "ace") {
      game.buffs.ace = 20;
      game.floaters.push(new Floater(this.x - 16, this.y - 10, "ACE STAR MODE!", "#fff07c"));
    }

    this.dead = true;
    game.particles.burst(center(this), "#fff09c", 14, 150);
    game.audio.powerup();
  }

  draw() {
    if (this.ephemeral && this.life < 2.2 && Math.floor(this.life * 10) % 2 === 0) return;
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    ctx.save();
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(x, y, this.w, this.h);

    if (this.kind === "potion") {
      ctx.fillStyle = "#e03131";
      ctx.fillRect(x + 3, y + 6, 16, 13);
      ctx.fillStyle = "#ff8787";
      ctx.fillRect(x + 5, y + 8, 5, 6);
      ctx.fillStyle = "#d9c3a3";
      ctx.fillRect(x + 7, y + 2, 8, 4);
    } else if (this.kind === "shield") {
      const col = ELEMENT_COLORS[this.element] || "#66d9e8";
      ctx.fillStyle = col;
      ctx.fillRect(x + 3, y + 3, 16, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 7, y + 6, 8, 10);
      ctx.fillStyle = col;
      ctx.fillRect(x + 9, y + 8, 4, 6);
    } else if (this.kind === "upgrade") {
      ctx.fillStyle = "#ff922b";
      ctx.fillRect(x + 2, y + 2, 18, 18);
      ctx.fillStyle = "#fff3bf";
      ctx.fillRect(x + 9, y + 4, 4, 14);
      ctx.fillRect(x + 4, y + 9, 14, 4);
    } else if (this.kind === "union") {
      ctx.fillStyle = ELEMENT_COLORS[this.element] || "#74c0fc";
      ctx.fillRect(x + 2, y + 2, 18, 18);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px monospace";
      ctx.fillText("5", x + 7, y + 16);
    } else if (this.kind === "ace") {
      ctx.fillStyle = "#ffd43b";
      ctx.fillRect(x + 2, y + 2, 18, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 9, y + 4, 4, 14);
      ctx.fillRect(x + 5, y + 8, 12, 6);
    }
    ctx.restore();
  }
}

function movePickupBody(body, dt) {
  let hitWall = false;
  body.x += (body.vx || 0) * dt;
  for (const b of game.solidBlocks()) {
    if (b.oneWay) continue;
    if (rectsOverlap(body, b)) {
      if (body.vx > 0) body.x = b.x - body.w;
      else if (body.vx < 0) body.x = b.x + b.w;
      hitWall = true;
    }
  }
  const prevBottom = body.y + body.h;
  body.y += (body.vy || 0) * dt;
  for (const b of game.solidBlocks()) {
    if (!rectsOverlap(body, b)) continue;
    if (b.oneWay) {
      if (body.vy >= 0 && prevBottom <= b.y + 8) {
        body.y = b.y - body.h;
        body.vy = 0;
      }
    } else {
      if (body.vy >= 0) {
        body.y = b.y - body.h;
        body.vy = 0;
      } else {
        body.y = b.y + b.h;
        body.vy = 0;
      }
    }
  }
  return hitWall;
}

class Spell {
  constructor(x, y, vx, vy, element, damage, range, owner = "player", ace = false, explosive = false) {
    this.x = x;
    this.y = y;
    this.w = 14;
    this.h = 14;
    this.vx = vx;
    this.vy = vy;
    this.element = element;
    this.damage = damage;
    this.range = range;
    this.traveled = 0;
    this.owner = owner;
    this.ace = ace;
    this.explosive = explosive;
    this.dead = false;
  }

  update(dt) {
    const stepX = this.vx * dt;
    const stepY = this.vy * dt;
    this.x += stepX;
    this.y += stepY;
    this.traveled += Math.hypot(stepX, stepY);

    if (this.traveled >= this.range || this.x < -30 || this.x > game.levelWidth + 30 || this.y < -40 || this.y > HEIGHT + 40) {
      this.dead = true;
      return;
    }

    // Solid block collision
    for (const b of game.solidBlocks()) {
      if (b.oneWay) continue;
      if (rectsOverlap(this, b)) {
        if (b.kind === "brick" && b.breakable && (this.element === "fire" || this.ace || this.explosive)) {
          game.shatterBrick(b);
        }
        if (this.explosive) this.triggerExplosion();
        else game.particles.burst(center(this), ELEMENT_COLORS[this.element], 6, 95);
        this.dead = true;
        return;
      }
    }

    // Monster collision
    for (const monster of game.monsters) {
      if (monster.dead || !rectsOverlap(this, monster)) continue;
      if (this.element === "tame") {
        if (this.owner === "player") game.attemptTame(monster);
        this.dead = true;
        return;
      }
      if (!monster.canBeHit(this.element, this.ace)) continue;

      monster.takeDamage(this.damage, this.element, this.ace);
      if (this.explosive) this.triggerExplosion();
      this.dead = true;
      return;
    }
  }

  triggerExplosion() {
    const boom = new AreaAttack(center(this), this.element, 78, Math.round(this.damage * 0.9), true);
    boom.ace = this.ace;
    game.areaAttacks.push(boom);
  }

  draw() {
    const c = center(this);
    const col = this.ace ? "#ffe066" : (ELEMENT_COLORS[this.element] || "#ffffff");
    ctx.save();
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(Math.round(c.x - 6), Math.round(c.y - 6), 12, 12);
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(c.x - 5), Math.round(c.y - 5), 10, 10);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(Math.round(c.x - 2), Math.round(c.y - 2), 4, 4);
    ctx.restore();
  }
}

class AreaAttack {
  constructor(origin, element, maxRadius, damage, explosiveUpgrade = false) {
    this.x = origin.x;
    this.y = origin.y;
    this.element = element;
    this.maxRadius = maxRadius;
    this.damage = damage;
    this.explosiveUpgrade = explosiveUpgrade;
    this.charged = !explosiveUpgrade;
    this.ace = false;
    this.age = 0;
    this.life = explosiveUpgrade ? 0.34 : 0.56;
    this.hitTargets = new Set();
    this.dead = false;
  }

  update(dt) {
    this.age += dt;
    const progress = clamp(this.age / this.life, 0, 1);
    const radius = this.maxRadius * progress;

    // Shatter nearby breakable bricks on charged blast!
    if (this.charged) {
      for (const b of game.blocks) {
        if (b.kind === "brick" && b.breakable && !b.broken) {
          const bc = center(b);
          if (Math.hypot(bc.x - this.x, bc.y - this.y) <= radius) {
            game.shatterBrick(b);
          }
        }
      }
    }

    for (const monster of game.monsters) {
      if (monster.dead || this.hitTargets.has(monster)) continue;
      const mc = center(monster);
      if (Math.hypot(mc.x - this.x, mc.y - this.y) <= radius + monster.w * 0.45) {
        if (!monster.canBeHit(this.element, this.ace)) continue;
        this.hitTargets.add(monster);
        monster.takeDamage(this.damage, this.element, this.ace);
      }
    }

    if (this.age >= this.life) this.dead = true;
  }

  draw() {
    const progress = clamp(this.age / this.life, 0, 1);
    const radius = Math.max(8, this.maxRadius * progress);
    const col = this.ace ? "#ffe066" : (ELEMENT_COLORS[this.element] || "#ffffff");
    const sprite = CHARGED_SPRITES[this.element];

    ctx.save();
    if (sprite && sprite.complete && sprite.naturalWidth) {
      ctx.translate(this.x, this.y);
      ctx.rotate(this.age * (this.element === "grass" ? -0.45 : 0.7));
      ctx.globalAlpha = 0.94 - progress * 0.25;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(sprite, -radius, -radius, radius * 2, radius * 2);
      ctx.restore();
      return;
    }

    ctx.globalAlpha = 0.85 * (1 - progress * 0.65);
    ctx.strokeStyle = col;
    ctx.lineWidth = this.charged ? 8 : 5;
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.16 * (1 - progress);
    ctx.fill();
    ctx.restore();
  }
}

class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.w = 24;
    this.h = 44;
    this.vx = 0;
    this.vy = 0;
    this.facingDir = 1; // 1 = right, -1 = left
    this.facing = { x: 1, y: 0 };
    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.maxHealth = 120;
    this.health = this.maxHealth;
    this.coins = 0;
    this.selectedSkill = 0;
    this.cooldown = 0;
    this.invulnerable = 0;
    this.castAnimTimer = 0;
    this.hurtAnimTimer = 0;
    this.walkTime = 0;
    this.lastSafePos = { x, y };
  }

  requestJump() {
    this.jumpBuffer = JUMP_BUFFER_TIME;
    this.jumpHeld = true;
  }

  releaseJump() {
    this.jumpHeld = false;
    if (this.vy < -170) {
      this.vy *= 0.52;
    }
  }

  update(dt) {
    // Horizontal movement (Mario-style acceleration & friction)
    const left = keys.has("arrowleft");
    const right = keys.has("arrowright");
    const accel = this.onGround ? PLAYER_ACCEL : PLAYER_AIR_ACCEL;

    if (left && !right) {
      this.vx = Math.max(-PLAYER_MAX_SPEED, this.vx - accel * dt);
      this.facingDir = -1;
    } else if (right && !left) {
      this.vx = Math.min(PLAYER_MAX_SPEED, this.vx + accel * dt);
      this.facingDir = 1;
    } else {
      const decel = (this.onGround ? PLAYER_FRICTION : PLAYER_AIR_ACCEL * 0.45) * dt;
      if (Math.abs(this.vx) <= decel) this.vx = 0;
      else this.vx -= Math.sign(this.vx) * decel;
    }
    this.facing = { x: this.facingDir, y: 0 };

    // Coyote time & jump buffer
    if (this.onGround) this.coyoteTimer = COYOTE_TIME;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
      this.vy = JUMP_VELOCITY;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      game.particles.burst({ x: this.x + this.w / 2, y: this.y + this.h }, "#e8f5c8", 5, 75);
      game.audio.jump();
    }

    // Gravity
    this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * dt);

    // Move horizontally & resolve solid blocks
    this.x += this.vx * dt;
    this.x = clamp(this.x, 0, game.levelWidth - this.w);
    for (const b of game.solidBlocks()) {
      if (b.oneWay) continue;
      if (rectsOverlap(this, b)) {
        if (this.vx > 0) this.x = b.x - this.w;
        else if (this.vx < 0) this.x = b.x + b.w;
        this.vx = 0;
      }
    }

    // Move vertically & resolve platforms / head-bumps
    const prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    this.onGround = false;

    for (const b of game.solidBlocks()) {
      if (!rectsOverlap(this, b)) continue;
      if (b.oneWay) {
        if (this.vy >= 0 && prevBottom <= b.y + 10) {
          this.y = b.y - this.h;
          this.vy = 0;
          this.onGround = true;
        }
      } else if (this.vy >= 0) {
        this.y = b.y - this.h;
        this.vy = 0;
        this.onGround = true;
        if (b.kind === "ground" || b.kind === "stone" || b.kind === "pipe") {
          this.lastSafePos = { x: clamp(this.x, b.x + 4, b.x + b.w - this.w - 4), y: b.y - this.h };
        }
      } else if (this.vy < 0) {
        this.y = b.y + b.h;
        this.vy = 45;
        game.bumpBlock(b);
      }
    }

    // Pit fall recovery
    if (this.y > HEIGHT + 44) {
      this.takeDamage(25, "pit", true);
      if (game.state === "playing") {
        this.x = this.lastSafePos.x;
        this.y = this.lastSafePos.y - 6;
        this.vx = 0;
        this.vy = 0;
        this.invulnerable = Math.max(this.invulnerable, 1.2);
        game.floaters.push(new Floater(this.x - 10, this.y - 12, "Saved from pit!", "#ffe08a"));
      }
    }

    // Timers & walk cycle
    if (this.onGround && Math.abs(this.vx) > 18) {
      this.walkTime += dt * (Math.abs(this.vx) / 28);
    } else if (!this.onGround) {
      this.walkTime += dt * 4;
    } else {
      this.walkTime += dt * 2.2;
    }
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.castAnimTimer = Math.max(0, this.castAnimTimer - dt);
    this.hurtAnimTimer = Math.max(0, this.hurtAnimTimer - dt);
  }

  getAnimationState() {
    if (this.hurtAnimTimer > 0) return { anim: "hurt", frame: 0 };
    if (this.castAnimTimer > 0) return { anim: "cast", frame: this.castAnimTimer > 0.1 ? 0 : 1 };
    if (!this.onGround) return { anim: this.vy < 0 ? "jump" : "fall", frame: 0 };
    if (Math.abs(this.vx) > 18) return { anim: "run", frame: Math.floor(this.walkTime) % 4 };
    return { anim: "idle", frame: Math.floor(this.walkTime) % 2 };
  }

  takeDamage(amount, element, ignoreBuffs = false) {
    if (!ignoreBuffs && (game.buffs.ace > 0 || game.buffs[element] > 0)) return;
    if (this.invulnerable > 0 || game.state !== "playing") return;
    this.health = Math.max(0, this.health - amount);
    this.invulnerable = 0.85;
    this.hurtAnimTimer = 0.28;
    this.vy = -240;
    this.vx = -this.facingDir * 140;
    game.floaters.push(new Floater(this.x, this.y - 10, `-${amount}`, "#ff7373"));
    game.particles.burst(center(this), "#ff7373", 10, 140);
    game.audio.play(110, 0.14, "sawtooth", 70);
    if (this.health <= 0) game.end();
  }

  draw() {
    const blinking = this.invulnerable > 0 && Math.floor(game.simTime * 16) % 2 === 0;
    ctx.save();
    if (blinking) ctx.globalAlpha = 0.42;

    const c = center(this);
    const activeElement = SKILLS[this.selectedSkill]?.element || "fire";

    // Ace golden star aura
    if (game.buffs.ace > 0) {
      const pulse = 1 + Math.sin(game.simTime * 10) * 0.1;
      ctx.save();
      ctx.fillStyle = "rgba(255, 224, 102, 0.25)";
      ctx.beginPath();
      ctx.arc(c.x, c.y, 32 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffe066";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Element shield bubble
    for (const el of ELEMENTS) {
      if (game.buffs[el] > 0) {
        ctx.save();
        ctx.strokeStyle = ELEMENT_COLORS[el];
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = ELEMENT_COLORS[el];
        ctx.globalAlpha = 0.14;
        ctx.fill();
        ctx.restore();
      }
    }

    // Subtle ground contact shadow
    if (this.onGround) {
      ctx.fillStyle = "rgba(10, 22, 16, 0.35)";
      ctx.beginPath();
      ctx.ellipse(c.x, this.y + this.h, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated Pixel-Art Wizard Sprite!
    const { anim, frame } = this.getAnimationState();
    const scale = 2;
    const drawW = (window.PixelWizard?.GRID_W || 24) * scale; // 48
    const drawH = (window.PixelWizard?.GRID_H || 32) * scale; // 64
    const drawX = Math.round(this.x + this.w / 2 - drawW / 2);
    const drawY = Math.round(this.y + this.h - drawH);

    if (window.PixelWizard) {
      window.PixelWizard.drawPixelWizard(ctx, window.MageAvatar?.appearance, {
        x: drawX,
        y: drawY,
        scale,
        facing: this.facingDir,
        anim,
        frame,
        element: activeElement,
      });
    } else {
      ctx.fillStyle = "#8a5cf6";
      ctx.fillRect(Math.round(this.x), Math.round(this.y), this.w, this.h);
    }
    ctx.restore();
  }
}

class Monster {
  constructor(x, y, type, opts = {}) {
    this.type = type;
    this.boss = opts.boss === true;
    this.name = opts.name || `${type} foe`;
    this.w = this.boss ? 56 : 28;
    this.h = this.boss ? 54 : 28;
    this.x = x;
    this.y = y - (this.boss ? 26 : 0);
    this.vx = this.boss ? -68 : (type === "fire" ? -62 : -52);
    this.vy = 0;
    this.facingDir = -1;
    this.onGround = false;
    this.homeY = this.y;

    this.maxHealth = this.boss ? 340 : 75;
    this.health = this.maxHealth;
    this.damage = this.boss ? 22 : (type === "fire" ? 15 : 10);
    this.dead = false;
    this.animTime = rand(0, 6);
    this.hurtFlash = 0;
    this.stompCooldown = 0;

    // Grass burrow state
    this.burrowState = "surface";
    this.burrowTimer = rand(3.5, 5.5);

    // Fire dash state
    this.dashState = "ready";
    this.dashTimer = rand(2.4, 4.2);
    this.dashDir = { x: -1, y: 0 };

    // Water slime hop & rain state
    this.hopTimer = rand(0.9, 1.8);
    this.rainState = "ready";
    this.rainTimer = rand(4.5, 7.0);
    this.rainTarget = null;
  }

  get underground() {
    return this.burrowState === "underground" || this.burrowState === "warning";
  }

  canBeHit(element, ace = false) {
    if (ace) return true;
    if (this.rainState === "vanished" || this.rainState === "falling") return false;
    if (this.underground) return element === "grass";
    if (this.dashState === "dashing") return element === "water";
    return true;
  }

  canBeStomped(ace = false) {
    if (this.dead) return false;
    if (this.underground) return false;
    if (this.rainState === "vanished" || this.rainState === "falling") return false;
    if (this.dashState === "dashing" && !ace && game.buffs.fire <= 0) return false;
    return true;
  }

  takeDamage(amount, element, ace = false) {
    if (this.dead) return;
    let finalDmg = amount;
    let bonus = false;
    if (strongAgainst(element, this.type)) {
      finalDmg = Math.round(finalDmg * 1.6);
      bonus = true;
    }
    if (ace) finalDmg = Math.round(finalDmg * 1.25);

    this.health -= finalDmg;
    this.hurtFlash = 0.16;

    // Quench dashing fire bird when hit by water
    if (this.type === "fire" && this.dashState === "dashing" && (element === "water" || ace)) {
      this.dashState = "recovery";
      this.dashTimer = 1.4;
      this.vx = 0;
      game.floaters.push(new Floater(this.x - 10, this.y - 18, "Quenched!", "#a5f3fc"));
    }

    game.floaters.push(new Floater(this.x + 2, this.y - 8, `-${finalDmg}${bonus ? "!" : ""}`, bonus ? "#ffe066" : "#ffffff"));
    game.particles.burst(center(this), ELEMENT_COLORS[element] || "#ffffff", 8, 120);
    game.audio.play(bonus ? 420 : 280, 0.07, "square");

    if (this.health <= 0) this.defeat();
  }

  defeat() {
    if (this.dead) return;
    this.dead = true;
    const pos = center(this);
    game.particles.burst(pos, ELEMENT_COLORS[this.type], this.boss ? 34 : 16, this.boss ? 240 : 150);

    // Coin drops
    const coinCount = this.boss ? 14 : Math.floor(rand(2, 5));
    for (let i = 0; i < coinCount; i++) {
      game.coins.push(new Coin(pos.x - 8, pos.y - 8, 1, true));
    }

    // Boss drops guaranteed energy orb + Ace or celebration
    if (this.boss) {
      game.energyDrops.push(new EnergyOrb(pos.x, pos.y - 10, false));
      game.floaters.push(new Floater(pos.x - 50, pos.y - 26, "GUARDIAN DEFEATED!", "#ffe066"));
      game.audio.fanfare();
      return;
    }

    // Bonus item drop roll
    if (Math.random() < ITEM_DROP_CHANCE) {
      const roll = Math.random();
      if (roll < 0.42) {
        game.energyDrops.push(new EnergyOrb(pos.x - 9, pos.y - 9, true));
      } else if (roll < 0.6) {
        game.pickups.push(new Pickup(pos.x - 10, pos.y - 10, "shield", this.type, true));
      } else if (roll < 0.76) {
        game.pickups.push(new Pickup(pos.x - 10, pos.y - 10, "upgrade", this.type, true));
      } else if (roll < 0.88) {
        game.pickups.push(new Pickup(pos.x - 10, pos.y - 10, "union", this.type, true));
      } else {
        game.pickups.push(new Pickup(pos.x - 10, pos.y - 10, "ace", this.type, true));
      }
    }
  }

  hasGroundAhead(dir) {
    const probeX = dir > 0 ? this.x + this.w + 4 : this.x - 4;
    const probeY = this.y + this.h + 4;
    for (const b of game.solidBlocks()) {
      if (probeX >= b.x && probeX <= b.x + b.w && probeY >= b.y && probeY <= b.y + b.h + 8) {
        return true;
      }
    }
    return false;
  }

  update(dt) {
    if (this.dead) return;
    this.animTime += dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.stompCooldown = Math.max(0, this.stompCooldown - dt);

    // Only activate monsters within ~1.4 screens of the camera (classic Mario activation!)
    if (Math.abs(this.x - game.player.x) > WIDTH * 1.15 && !this.boss) return;

    const pCenter = center(game.player);
    const mCenter = center(this);
    const dxToPlayer = pCenter.x - mCenter.x;
    const distToPlayer = Math.hypot(dxToPlayer, pCenter.y - mCenter.y);

    if (this.boss) {
      this.updateBoss(dt, dxToPlayer, distToPlayer);
    } else if (this.type === "fire") {
      this.updateFireBird(dt, dxToPlayer, pCenter, mCenter, distToPlayer);
    } else if (this.type === "grass") {
      this.updateGrassBush(dt, dxToPlayer, distToPlayer);
    } else {
      this.updateWaterSlime(dt, dxToPlayer, pCenter, distToPlayer);
    }

    // Player contact & Mario Stomp check!
    if (!this.dead && this.rainState !== "vanished" && this.rainState !== "falling" && rectsOverlap(this, game.player)) {
      const playerBottomPrev = game.player.y + game.player.h - game.player.vy * dt;
      const isStomping =
        game.player.vy > 30 &&
        playerBottomPrev <= this.y + this.h * 0.55 &&
        this.canBeStomped(game.buffs.ace > 0);

      if (isStomping) {
        if (this.stompCooldown <= 0) {
          this.stompCooldown = 0.2;
          game.player.y = this.y - game.player.h;
          game.player.vy = game.player.jumpHeld ? STOMP_BOUNCE_HIGH : STOMP_BOUNCE_LOW;
          game.audio.stomp();
          game.particles.burst({ x: mCenter.x, y: this.y }, "#fff3bf", 10, 140);
          this.takeDamage(this.boss ? 42 : 45, "stomp", game.buffs.ace > 0);
        }
      } else if (!this.underground) {
        game.player.takeDamage(this.damage, this.type);
      }
    }
  }

  updateBoss(dt, dxToPlayer, distToPlayer) {
    // Elemental Guardian cycles elements periodically & hops/charges!
    const cycle = Math.floor(this.animTime / 7) % 3;
    this.type = ELEMENTS[cycle];
    this.facingDir = dxToPlayer >= 0 ? 1 : -1;

    if (distToPlayer < 460) {
      this.vx = this.facingDir * 82;
      this.hopTimer -= dt;
      if (this.hopTimer <= 0 && this.onGround) {
        this.vy = -440;
        this.hopTimer = rand(1.8, 3.0);
        game.audio.bump();
      }
    } else {
      this.vx = 0;
    }

    this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * dt);
    this.movePlatformBody(dt, false);
  }

  updateFireBird(dt, dxToPlayer, pCenter, mCenter, distToPlayer) {
    if (this.dashState === "ready") {
      // Hover & patrol horizontally
      this.x += this.vx * dt;
      this.y = this.homeY + Math.sin(this.animTime * 3.8) * 18;
      this.facingDir = this.vx >= 0 ? 1 : -1;
      for (const b of game.solidBlocks()) {
        if (!b.oneWay && rectsOverlap(this, b)) {
          this.vx = -this.vx;
          this.x += this.vx * dt * 2;
        }
      }
      if (distToPlayer < 330) {
        this.dashTimer -= dt;
        if (this.dashTimer <= 0) {
          const len = Math.max(1, Math.hypot(pCenter.x - mCenter.x, pCenter.y - mCenter.y));
          this.dashDir = { x: (pCenter.x - mCenter.x) / len, y: (pCenter.y - mCenter.y) / len };
          this.facingDir = this.dashDir.x >= 0 ? 1 : -1;
          this.dashState = "windup";
          this.dashTimer = 0.65;
        }
      }
    } else if (this.dashState === "windup") {
      this.dashTimer -= dt;
      if (this.dashTimer <= 0) {
        this.dashState = "dashing";
        this.dashTimer = 0.6;
        game.particles.burst(center(this), "#ffd43b", 12, 130);
      }
    } else if (this.dashState === "dashing") {
      this.x += this.dashDir.x * 360 * dt;
      this.y += this.dashDir.y * 360 * dt;
      this.dashTimer -= dt;
      let hitSolid = this.x < 0 || this.x > game.levelWidth - this.w || this.y < 0 || this.y > HEIGHT - this.h;
      for (const b of game.solidBlocks()) {
        if (!b.oneWay && rectsOverlap(this, b)) { hitSolid = true; break; }
      }
      if (hitSolid || this.dashTimer <= 0) {
        this.dashState = "recovery";
        this.dashTimer = 0.9;
        this.homeY = clamp(this.y, 120, 420);
      }
    } else {
      this.dashTimer -= dt;
      if (this.dashTimer <= 0) {
        this.dashState = "ready";
        this.dashTimer = rand(2.6, 4.2);
      }
    }
  }

  updateGrassBush(dt, dxToPlayer, distToPlayer) {
    if (this.burrowState === "surface") {
      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * dt);
      const turned = this.movePlatformBody(dt, true);
      if (turned) this.vx = -this.vx;
      this.facingDir = this.vx >= 0 ? 1 : -1;

      if (this.onGround && distToPlayer < 260) {
        this.burrowTimer -= dt;
        if (this.burrowTimer <= 0) {
          this.burrowState = "underground";
          this.burrowTimer = 1.6;
          game.particles.burst({ x: this.x + this.w / 2, y: this.y + this.h }, "#8c6239", 10, 100);
        }
      }
    } else if (this.burrowState === "underground") {
      // Crawl underground along the platform toward the player
      const step = Math.sign(dxToPlayer || 1) * 76;
      if (this.hasGroundAhead(Math.sign(step))) {
        this.x += step * dt;
      }
      this.burrowTimer -= dt;
      if (this.burrowTimer <= 0 || Math.abs(dxToPlayer) < 26) {
        this.burrowState = "warning";
        this.burrowTimer = 0.7;
      }
    } else if (this.burrowState === "warning") {
      this.burrowTimer -= dt;
      if (this.burrowTimer <= 0) {
        this.burrowState = "surface";
        this.burrowTimer = rand(4.0, 6.0);
        this.vy = -260;
        game.particles.burst(center(this), "#77d353", 14, 150);
        if (Math.hypot(center(this).x - center(game.player).x, center(this).y - center(game.player).y) < 52) {
          game.player.takeDamage(14, "grass");
        }
      }
    }
  }

  updateWaterSlime(dt, dxToPlayer, pCenter, distToPlayer) {
    if (this.rainState === "ready") {
      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * dt);
      this.hopTimer -= dt;
      if (this.onGround && this.hopTimer <= 0) {
        this.vy = -340;
        this.vx = (Math.abs(dxToPlayer) < 300 ? Math.sign(dxToPlayer || 1) : (this.vx >= 0 ? 1 : -1)) * 78;
        this.hopTimer = rand(1.0, 1.8);
      }
      const turned = this.movePlatformBody(dt, true);
      if (turned) this.vx = -this.vx;
      this.facingDir = this.vx >= 0 ? 1 : -1;

      if (this.onGround && distToPlayer < 290) {
        this.rainTimer -= dt;
        if (this.rainTimer <= 0) {
          this.rainState = "vanished";
          this.rainTimer = 0.75;
          this.rainTarget = { x: pCenter.x, y: pCenter.y };
          game.particles.burst(center(this), "#74c0fc", 10, 110);
        }
      }
    } else if (this.rainState === "vanished") {
      this.rainTimer -= dt;
      if (this.rainTimer <= 0) {
        this.rainState = "falling";
        this.rainTimer = 0.45;
      }
    } else if (this.rainState === "falling") {
      this.rainTimer -= dt;
      if (this.rainTimer <= 0) {
        // Splash impact!
        if (this.rainTarget) {
          const d = Math.hypot(center(game.player).x - this.rainTarget.x, center(game.player).y - this.rainTarget.y);
          if (d < 54) game.player.takeDamage(16, "water");
          game.particles.burst(this.rainTarget, "#42c9ff", 16, 150);
          // Reform near landing spot if solid ground exists
          this.x = clamp(this.rainTarget.x - this.w / 2, 16, game.levelWidth - this.w - 16);
          this.y = Math.max(40, this.rainTarget.y - 24);
          this.vy = 0;
        }
        this.rainState = "ready";
        this.rainTimer = rand(5.0, 7.5);
      }
    }
  }

  movePlatformBody(dt, turnAtEdges = true) {
    let turned = false;
    if (turnAtEdges && this.onGround && !this.hasGroundAhead(Math.sign(this.vx || 1))) {
      turned = true;
    }

    this.x += this.vx * dt;
    this.x = clamp(this.x, 0, game.levelWidth - this.w);
    for (const b of game.solidBlocks()) {
      if (b.oneWay) continue;
      if (rectsOverlap(this, b)) {
        if (this.vx > 0) this.x = b.x - this.w;
        else if (this.vx < 0) this.x = b.x + b.w;
        turned = true;
      }
    }

    const prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    this.onGround = false;
    for (const b of game.solidBlocks()) {
      if (!rectsOverlap(this, b)) continue;
      if (b.oneWay) {
        if (this.vy >= 0 && prevBottom <= b.y + 10) {
          this.y = b.y - this.h;
          this.vy = 0;
          this.onGround = true;
        }
      } else if (this.vy >= 0) {
        this.y = b.y - this.h;
        this.vy = 0;
        this.onGround = true;
      } else {
        this.y = b.y + b.h;
        this.vy = 0;
      }
    }
    if (this.y > HEIGHT + 60) this.dead = true;
    return turned;
  }

  draw() {
    if (this.dead) return;
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    const c = center(this);

    // Water slime vanished / falling rain ripples
    if (this.rainState === "vanished" || this.rainState === "falling") {
      if (this.rainTarget) {
        ctx.save();
        ctx.strokeStyle = "#74d8ff";
        ctx.lineWidth = 2;
        const r = 18 + Math.sin(game.simTime * 14) * 6;
        ctx.beginPath();
        ctx.ellipse(this.rainTarget.x, this.rainTarget.y + 16, r, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (this.rainState === "falling") {
          ctx.fillStyle = "#42c9ff";
          for (let i = -2; i <= 2; i++) {
            ctx.fillRect(Math.round(this.rainTarget.x + i * 10), Math.round(this.rainTarget.y - 60 + ((game.simTime * 280 + i * 17) % 72)), 3, 12);
          }
        }
        ctx.restore();
      }
      return;
    }

    // Burrowed grass bush dirt mound & gold eruption warning
    if (this.underground) {
      ctx.save();
      ctx.fillStyle = "#5c3d24";
      ctx.fillRect(x + 2, y + this.h - 8, this.w - 4, 8);
      ctx.fillStyle = "#8a5f3b";
      ctx.fillRect(x + 6, y + this.h - 11, this.w - 12, 4);
      if (this.burrowState === "warning") {
        ctx.strokeStyle = "#ffd43b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(c.x, y + this.h - 2, 26, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    drawCreatureSprite(this.type, x, y, this.w, this.h, this.facingDir, this.animTime, {
      hurt: this.hurtFlash > 0,
      dashing: this.dashState === "dashing",
      windup: this.dashState === "windup",
      boss: this.boss,
      ally: false,
    });

    // Mini health bar above damaged enemies (non-boss; boss has top HUD bar)
    if (!this.boss && this.health < this.maxHealth) {
      const bw = 28;
      ctx.fillStyle = "#1b141a";
      ctx.fillRect(x, y - 8, bw, 5);
      ctx.fillStyle = ELEMENT_COLORS[this.type];
      ctx.fillRect(x + 1, y - 7, Math.round((bw - 2) * clamp(this.health / this.maxHealth, 0, 1)), 3);
    }
  }
}

class Ally {
  constructor(sourceMonster, summonLife = undefined) {
    this.type = sourceMonster.type;
    this.w = 24;
    this.h = 24;
    this.x = sourceMonster.x;
    this.y = sourceMonster.y;
    this.vx = 0;
    this.vy = 0;
    this.facingDir = 1;
    this.onGround = false;
    this.maxHealth = 95;
    this.health = this.maxHealth;
    this.dead = false;
    this.animTime = rand(0, 6);
    this.attackCooldown = 0.2;
    this.summonLife = summonLife;
  }

  takeDamage(amount, element) {
    if (this.dead) return;
    if (strongAgainst(this.type, element)) return; // Immune to weaker element!
    this.health -= amount;
    game.particles.burst(center(this), "#ff9e9e", 6, 90);
    if (this.health <= 0) this.dead = true;
  }

  update(dt) {
    if (this.dead) return;
    this.animTime += dt;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    if (this.summonLife !== undefined) {
      this.summonLife -= dt;
      if (this.summonLife <= 0) { this.dead = true; return; }
    }

    // Warp gently to mage if left far behind
    const pCenter = center(game.player);
    const aCenter = center(this);
    if (Math.hypot(pCenter.x - aCenter.x, pCenter.y - aCenter.y) > 520) {
      this.x = game.player.x - game.player.facingDir * 34;
      this.y = game.player.y;
      this.vx = 0;
      this.vy = 0;
      game.particles.burst(center(this), ELEMENT_COLORS[this.type], 8, 90);
    }

    // Find nearest targetable monster within 320px
    let target = null;
    let bestDist = 320;
    for (const m of game.monsters) {
      if (m.dead || !m.canBeHit(this.type, false)) continue;
      const d = Math.hypot(center(m).x - aCenter.x, center(m).y - aCenter.y);
      if (d < bestDist) { bestDist = d; target = m; }
    }

    const goal = target
      ? center(target)
      : { x: pCenter.x - game.player.facingDir * 44, y: pCenter.y - (this.type === "fire" ? 24 : 0) };

    const dx = goal.x - aCenter.x;
    const dy = goal.y - aCenter.y;
    this.facingDir = dx >= 0 ? 1 : -1;

    if (this.type === "fire") {
      // Flying firebird ally smoothly swoops alongside the mage
      const len = Math.max(1, Math.hypot(dx, dy));
      const speed = target ? 195 : 175;
      if (len > (target ? 16 : 24)) {
        this.x += (dx / len) * speed * dt;
        this.y += (dy / len) * speed * dt;
      } else {
        this.y += Math.sin(this.animTime * 5) * 14 * dt;
      }
    } else {
      // Ground platformer ally hops & follows!
      if (Math.abs(dx) > (target ? 14 : 26)) {
        this.vx = Math.sign(dx) * (target ? 170 : 190);
      } else {
        this.vx *= 0.7;
      }
      if (this.onGround && (dy < -36 || (!this.hasGroundAhead(Math.sign(this.vx || 1)) && Math.abs(this.vx) > 20))) {
        this.vy = -585;
      }
      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * dt);
      this.moveBody(dt);
    }

    // Attack nearby hostile monster
    if (target && this.attackCooldown <= 0) {
      if (rectsOverlap(this, target) || bestDist < 36) {
        target.takeDamage(20, this.type, false);
        this.attackCooldown = 0.72;
      } else if (bestDist < 190) {
        const len = Math.max(1, Math.hypot(dx, dy));
        game.spells.push(new Spell(aCenter.x - 7, aCenter.y - 7, (dx / len) * 340, (dy / len) * 340, this.type, 16, 210, "ally", false, false));
        this.attackCooldown = 1.05;
      }
    }
  }

  hasGroundAhead(dir) {
    const probeX = dir > 0 ? this.x + this.w + 8 : this.x - 8;
    const probeY = this.y + this.h + 6;
    for (const b of game.solidBlocks()) {
      if (probeX >= b.x && probeX <= b.x + b.w && probeY >= b.y && probeY <= b.y + b.h + 8) return true;
    }
    return false;
  }

  moveBody(dt) {
    this.x = clamp(this.x + this.vx * dt, 0, game.levelWidth - this.w);
    for (const b of game.solidBlocks()) {
      if (b.oneWay) continue;
      if (rectsOverlap(this, b)) {
        if (this.vx > 0) this.x = b.x - this.w;
        else if (this.vx < 0) this.x = b.x + b.w;
        if (this.onGround) this.vy = -560; // hop over obstacle!
      }
    }
    const prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    this.onGround = false;
    for (const b of game.solidBlocks()) {
      if (!rectsOverlap(this, b)) continue;
      if (b.oneWay) {
        if (this.vy >= 0 && prevBottom <= b.y + 10) {
          this.y = b.y - this.h;
          this.vy = 0;
          this.onGround = true;
        }
      } else if (this.vy >= 0) {
        this.y = b.y - this.h;
        this.vy = 0;
        this.onGround = true;
      } else {
        this.y = b.y + b.h;
        this.vy = 0;
      }
    }
    if (this.y > HEIGHT + 40) {
      this.x = game.player.x;
      this.y = game.player.y - 10;
      this.vy = 0;
    }
  }

  draw() {
    if (this.dead) return;
    drawCreatureSprite(this.type, Math.round(this.x), Math.round(this.y), this.w, this.h, this.facingDir, this.animTime, {
      ally: true,
    });
  }
}

function drawCreatureSprite(type, x, y, w, h, facing, t, flags = {}) {
  ctx.save();
  const cx = x + w / 2;
  const cy = y + h / 2;

  if (flags.ally) {
    ctx.strokeStyle = "#ffe066";
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.ellipse(cx, y + h, w * 0.45, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (flags.hurt) ctx.filter = "brightness(2)";

  if (type === "fire") {
    // Pixel-art Flame Bird (or fiery Guardian boss)
    const wing = Math.sin(t * 14) * (flags.boss ? 8 : 5);
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = flags.dashing ? "#fff3bf" : "#e8590c";
    ctx.fillRect(x + 2, y + 4, w - 4, h - 6);
    ctx.fillStyle = "#ff922b";
    ctx.fillRect(x + 4, y + 6, w - 8, h - 10);
    ctx.fillStyle = "#ffd43b";
    ctx.fillRect(x + Math.round(w * 0.25), y + 1, Math.round(w * 0.5), 6); // flame crest
    // Flapping wings
    ctx.fillStyle = "#ff6b35";
    ctx.fillRect(x - 4, Math.round(cy - 4 + wing), 6, 8);
    ctx.fillRect(x + w - 2, Math.round(cy - 4 - wing), 6, 8);
    // Beak & eyes
    const eyeX = facing > 0 ? x + w - 10 : x + 4;
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(eyeX, y + Math.round(h * 0.36), 4, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(eyeX + 1, y + Math.round(h * 0.36), 2, 2);
    ctx.fillStyle = "#ffd43b";
    ctx.fillRect(facing > 0 ? x + w - 3 : x - 3, y + Math.round(h * 0.46), 6, 4);

    if (flags.windup) {
      ctx.fillStyle = "#ffe066";
      ctx.font = "bold 18px monospace";
      ctx.fillText("!", cx - 4, y - 8);
    }
  } else if (type === "water") {
    // Bouncy pixel Water Slime
    const squish = Math.sin(t * 7) * 2;
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(x + 1, y + 3 + squish, w - 2, h - 3 - squish);
    ctx.fillStyle = "#1c7ed6";
    ctx.fillRect(x + 2, y + 4 + squish, w - 4, h - 5 - squish);
    ctx.fillStyle = "#4dabf7";
    ctx.fillRect(x + 4, y + 5 + squish, w - 8, Math.round((h - 8) * 0.65));
    ctx.fillStyle = "#d0ebff";
    ctx.fillRect(x + 6, y + 7 + squish, 5, 4);
    // Eyes
    const ex = facing > 0 ? x + Math.round(w * 0.45) : x + 5;
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(ex, y + Math.round(h * 0.48), 4, 5);
    ctx.fillRect(ex + 7, y + Math.round(h * 0.48), 4, 5);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(ex + 1, y + Math.round(h * 0.48) + 1, 2, 2);
    ctx.fillRect(ex + 8, y + Math.round(h * 0.48) + 1, 2, 2);
  } else {
    // Walking Pixel Grass Bush
    const step = Math.round(Math.sin(t * 10) * 2);
    // Root feet
    ctx.fillStyle = "#5c3d24";
    ctx.fillRect(x + 5, y + h - 5 + step, 5, 5);
    ctx.fillRect(x + w - 10, y + h - 5 - step, 5, 5);
    // Leafy body
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(x + 1, y + 1, w - 2, h - 5);
    ctx.fillStyle = "#2b8a3e";
    ctx.fillRect(x + 2, y + 2, w - 4, h - 7);
    ctx.fillStyle = "#51cf66";
    ctx.fillRect(x + 4, y + 3, w - 8, Math.round((h - 10) * 0.6));
    ctx.fillStyle = "#a9e34b";
    ctx.fillRect(x + 6, y + 4, 6, 4);
    // Eyes
    const ex = facing > 0 ? x + Math.round(w * 0.45) : x + 5;
    ctx.fillStyle = "#fff3bf";
    ctx.fillRect(ex, y + Math.round(h * 0.42), 4, 4);
    ctx.fillRect(ex + 7, y + Math.round(h * 0.42), 4, 4);
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(ex + 1, y + Math.round(h * 0.42) + 1, 2, 2);
    ctx.fillRect(ex + 8, y + Math.round(h * 0.42) + 1, 2, 2);
  }

  if (flags.boss) {
    // Crown on the Wildwood Guardian Boss!
    ctx.fillStyle = "#ffd43b";
    ctx.fillRect(cx - 12, y - 9, 24, 7);
    ctx.fillRect(cx - 12, y - 13, 5, 5);
    ctx.fillRect(cx - 2, y - 14, 5, 6);
    ctx.fillRect(cx + 7, y - 13, 5, 5);
  }

  ctx.restore();
}

class Game {
  constructor() {
    this.audio = new AudioBlips();
    this.state = "start";
    this.level = 1;
    this.simTime = 0;
    this.reset();
  }

  reset() {
    this.level = 1;
    this.simTime = 0;
    this.energy = 1; // Start with 1 violet orb so players can test charged magic right away!
    this.tameSlots = 3;
    this.maxTameSlots = 5;
    this.allies = [];
    this.buffs = { fire: 0, water: 0, grass: 0, ace: 0, upgrade: 0, upgradeMode: "spread" };
    this.player = new Player(96, 460);
    this.loadLevel(1, true);
    this.state = "start";
    this.updateGuideUI();
  }

  loadLevel(levelNumber, resetCoins = false) {
    const prevCoins = resetCoins ? 0 : (this.player?.coins || 0);
    const prevSkill = this.player?.selectedSkill || 0;
    const data = window.WildLevels.getLevel(levelNumber);

    this.level = levelNumber;
    this.levelData = data;
    this.levelWidth = data.width;
    this.theme = data.theme;
    this.blocks = data.blocks.map(b => ({ ...b }));
    this.decor = data.decor.map(d => ({ ...d }));
    this.coins = data.coins.map(c => new Coin(c.x, c.y, 1, false));
    this.monsters = data.enemies.map(e => new Monster(e.x, e.y, e.type, e));
    this.spells = [];
    this.areaAttacks = [];
    this.pickups = [];
    this.energyDrops = [];
    this.tameSlotItems = [];
    this.floaters = [];
    this.particles = new ParticleSystem();
    this.camX = 0;
    this.shakeTimer = 0;
    this.stageClearTimer = 0;
    this.flagProgress = 0;

    this.player = new Player(data.spawn.x, data.spawn.y);
    this.player.coins = prevCoins;
    this.player.selectedSkill = prevSkill;

    // Bring surviving permanent allies along into the next stage!
    this.allies = this.allies.filter(a => !a.dead && a.summonLife === undefined);
    this.allies.forEach((ally, idx) => {
      ally.health = ally.maxHealth;
      ally.x = Math.max(16, data.spawn.x - 32 - idx * 24);
      ally.y = data.spawn.y;
      ally.vx = 0;
      ally.vy = 0;
    });

    this.updateGuideUI();
  }

  solidBlocks() {
    return this.blocks.filter(b => b.solid && !b.broken);
  }

  start() {
    this.reset();
    this.state = "playing";
    startScreen?.classList.add("hidden");
    gameOverScreen?.classList.add("hidden");
    pauseScreen?.classList.add("hidden");
    levelCompleteScreen?.classList.add("hidden");
    if (pauseButton) {
      pauseButton.disabled = false;
      pauseButton.innerHTML = "Pause <kbd>Esc</kbd>";
    }
    selectSkill(this.player.selectedSkill);
    canvas?.focus({ preventScroll: true });
  }

  end() {
    this.state = "gameover";
    clearInput();
    if (pauseButton) pauseButton.disabled = true;
    if (finalScore) finalScore.textContent = `World ${this.levelData.code} · Final coins: ${this.player.coins}`;
    gameOverScreen?.classList.remove("hidden");
    restartButton?.focus({ preventScroll: true });
  }

  nextLevel() {
    if (this.state !== "levelcomplete") return;
    this.loadLevel(this.level + 1, false);
    this.state = "playing";
    clearInput();
    levelCompleteScreen?.classList.add("hidden");
    if (pauseButton) {
      pauseButton.disabled = false;
      pauseButton.innerHTML = "Pause <kbd>Esc</kbd>";
    }
    canvas?.focus({ preventScroll: true });
  }

  bumpBlock(b) {
    if (b.kind !== "question" && b.kind !== "brick") return;

    b.bumpVel = -165;
    this.audio.bump();

    // Mario classic: stun/damage any enemy standing directly on top of a bumped block!
    const topZone = { x: b.x - 4, y: b.y - 16, w: b.w + 8, h: 16 };
    for (const m of this.monsters) {
      if (!m.dead && rectsOverlap(topZone, m)) {
        m.vy = -320;
        m.takeDamage(45, "fire", true);
      }
    }

    if (b.kind === "brick" && b.breakable) {
      if (this.buffs.upgrade > 0 || this.buffs.ace > 0) {
        this.shatterBrick(b);
      }
      return;
    }

    if (b.kind === "question" && !b.used) {
      b.used = true;
      const sx = b.x + 5;
      const sy = b.y - 24;
      if (b.reward === "coin") {
        this.player.coins += 3;
        this.floaters.push(new Floater(b.x, b.y - 14, "+3 Coins", "#ffe066"));
        this.particles.burst({ x: b.x + 16, y: b.y }, "#ffe066", 10, 120);
        this.audio.coin();
      } else if (b.reward === "energy") {
        this.energyDrops.push(new EnergyOrb(sx, sy, false));
      } else if (b.reward === "charm") {
        this.tameSlotItems.push(new TameSlotItem(sx, sy, false));
      } else {
        this.pickups.push(new Pickup(sx, sy, b.reward, b.rewardElement || "fire", false));
      }
    }
  }

  shatterBrick(b) {
    if (b.broken) return;
    b.broken = true;
    this.particles.brickShatter(b.x, b.y);
    this.audio.play(135, 0.11, "sawtooth", 60);
  }

  attemptTame(monster) {
    if (monster.boss) {
      this.floaters.push(new Floater(monster.x, monster.y - 14, "Boss cannot be tamed!", "#ff8787"));
      return;
    }
    const permanentAllies = this.allies.filter(a => !a.dead && a.summonLife === undefined);
    if (permanentAllies.length >= this.tameSlots) {
      this.floaters.push(new Floater(this.player.x - 20, this.player.y - 14, "Tame slots full!", "#ffe08a"));
      return;
    }
    if (Math.random() <= 0.75) {
      monster.dead = true;
      const ally = new Ally(monster);
      this.allies.push(ally);
      this.floaters.push(new Floater(monster.x - 10, monster.y - 14, "Tamed!", "#f2dc6d"));
      this.particles.burst(center(monster), "#f2dc6d", 16, 150);
      this.audio.powerup();
    } else {
      this.floaters.push(new Floater(monster.x - 10, monster.y - 14, "Resisted!", "#ffb4a2"));
      this.audio.play(180, 0.08, "triangle");
    }
  }

  spawnRareUnion(element) {
    const p = center(this.player);
    for (let i = 0; i < 5; i++) {
      const helper = new Ally({ type: element, x: p.x - 50 + i * 24, y: this.player.y - 16 }, 15);
      this.allies.push(helper);
    }
  }

  findAssistedAim(skill) {
    const origin = center(this.player);
    const dir = { x: this.player.facingDir, y: 0 };
    let best = null;
    for (const m of this.monsters) {
      if (m.dead) continue;
      if (skill.element === "tame" ? (m.boss || !m.canBeHit("tame")) : !m.canBeHit(skill.element, this.buffs.ace > 0)) continue;
      const mc = center(m);
      const dx = mc.x - origin.x;
      const dy = mc.y - origin.y;
      const d = Math.hypot(dx, dy);
      if (!d || d > skill.range + 40) continue;
      const ndx = dx / d;
      const ndy = dy / d;
      const dot = ndx * dir.x + ndy * dir.y;
      if (dot < 0.65) continue; // ~50 degree forward cone
      const score = d * (1 + (1 - dot) * 0.6);
      if (!best || score < best.score) best = { x: ndx, y: ndy, score };
    }
    return best ? { x: best.x, y: best.y } : dir;
  }

  cast(worldTargetX, worldTargetY) {
    if (this.state !== "playing" || this.player.cooldown > 0) return false;
    const skill = SKILLS[this.player.selectedSkill];
    const origin = center(this.player);
    let aim;

    if (worldTargetX !== undefined && worldTargetY !== undefined) {
      const dx = worldTargetX - origin.x;
      const dy = worldTargetY - origin.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      aim = { x: dx / len, y: dy / len };
      if (Math.abs(dx) > 4) this.player.facingDir = dx >= 0 ? 1 : -1;
    } else {
      aim = this.findAssistedAim(skill);
    }

    const speed = 460;
    const ace = this.buffs.ace > 0;
    const upgraded = this.buffs.upgrade > 0 && skill.element !== "tame";
    const explosive = upgraded && this.buffs.upgradeMode === "explode";
    const angles = upgraded && this.buffs.upgradeMode === "spread" ? [-0.22, 0, 0.22] : [0];
    const baseAngle = Math.atan2(aim.y, aim.x);

    for (const offset of angles) {
      const a = baseAngle + offset;
      this.spells.push(
        new Spell(
          origin.x - 7 + Math.cos(a) * 14,
          origin.y - 7 + Math.sin(a) * 10,
          Math.cos(a) * speed,
          Math.sin(a) * speed,
          skill.element,
          skill.damage,
          skill.range,
          "player",
          ace,
          explosive
        )
      );
    }

    this.player.cooldown = skill.cooldown;
    this.player.castAnimTimer = 0.2;
    this.audio.play(skill.element === "tame" ? 560 : 440, 0.06, "triangle", 320);
    return true;
  }

  castCharged() {
    if (this.state !== "playing" || this.player.cooldown > 0) return false;
    const skill = SKILLS[this.player.selectedSkill];

    if (this.energy < ENERGY_PER_CHARGE) {
      this.floaters.push(new Floater(this.player.x - 24, this.player.y - 18, "Need 1 Energy Orb", "#d8b4ff"));
      return false;
    }

    if (skill.element === "tame") {
      const ready = this.allies.filter(a => !a.dead);
      if (!ready.length) {
        this.floaters.push(new Floater(this.player.x - 24, this.player.y - 18, "No allies ready", "#ffe08a"));
        return false;
      }
      for (const ally of ready) {
        const pulse = new AreaAttack(center(ally), ally.type, 165, 48, false);
        pulse.ace = this.buffs.ace > 0;
        this.areaAttacks.push(pulse);
        this.particles.burst(center(ally), ELEMENT_COLORS[ally.type], 14, 150);
      }
    } else {
      const radius = Math.round(135 * CHARGED_RANGE_MULTIPLIER);
      const pulse = new AreaAttack(center(this.player), skill.element, radius, 54, false);
      pulse.ace = this.buffs.ace > 0;
      this.areaAttacks.push(pulse);
    }

    this.energy -= ENERGY_PER_CHARGE;
    this.player.cooldown = 0.55;
    this.player.castAnimTimer = 0.28;
    this.shakeTimer = 0.22;
    this.audio.play(640, 0.16, "triangle", 220);
    return true;
  }

  checkGoalFlagpole(dt) {
    const goalX = this.levelData.goalX;
    if (this.player.x + this.player.w < goalX) return;

    // In World 1-3, check if the Wildwood Guardian boss is still alive
    const livingBoss = this.monsters.find(m => m.boss && !m.dead);
    if (livingBoss) {
      this.player.x = goalX - this.player.w - 2;
      this.player.vx = -120;
      this.floaters.push(new Floater(goalX - 80, this.player.y - 20, "Defeat the Guardian first!", "#ff8787"));
      return;
    }

    // Trigger Mario Flagpole Stage Clear!
    this.state = "stageclear";
    clearInput();
    if (pauseButton) pauseButton.disabled = true;

    const grabHeightRatio = clamp(
      (this.levelData.goalBottomY - (this.player.y + this.player.h)) /
      Math.max(1, this.levelData.goalBottomY - this.levelData.goalTopY),
      0,
      1
    );
    const bonusCoins = Math.round(10 + grabHeightRatio * 40);
    this.player.coins += bonusCoins;
    this.flagBonus = bonusCoins;
    this.stageClearTimer = 1.45;
    this.flagProgress = 0;

    this.floaters.push(new Floater(goalX - 30, this.player.y - 24, `STAGE CLEAR! +${bonusCoins} Coins`, "#ffe066"));
    this.particles.burst({ x: goalX, y: this.player.y }, "#ffe066", 28, 220);
    this.audio.fanfare();
  }

  showLevelCompleteScreen() {
    this.state = "levelcomplete";
    const screen = levelCompleteScreen;
    if (screen) {
      const eyebrow = screen.querySelector(".eyebrow");
      const title = screen.querySelector("h2");
      const body = screen.querySelector(".panel > p:not(.eyebrow)");
      if (eyebrow) eyebrow.textContent = `WORLD ${this.levelData.code} CLEARED`;
      if (title) title.innerHTML = `${this.levelData.name}<br><em>Complete!</em>`;
      if (body) body.textContent = `Flagpole bonus: +${this.flagBonus || 0} coins · Total coins: ${this.player.coins}. Your health is restored for the next world!`;
      if (nextLevelButton) nextLevelButton.textContent = `Enter World ${window.WildLevels.getLevel(this.level + 1).code} →`;
      screen.classList.remove("hidden");
      nextLevelButton?.focus({ preventScroll: true });
    }
  }

  updateGuideUI() {
    const progress = document.getElementById("lessonProgress");
    const activeBuffs = document.getElementById("activeBuffs");
    if (progress && this.levelData) {
      const permAllies = this.allies.filter(a => !a.dead && a.summonLife === undefined).length;
      progress.textContent = `WORLD ${this.levelData.code} · ${this.levelData.name} · Coins: ${this.player.coins} · Allies: ${permAllies}/${this.tameSlots} · Orbs: ${this.energy}/${MAX_ENERGY}`;
    }
    if (activeBuffs) {
      const parts = [];
      if (this.buffs.ace > 0) parts.push(`★ Ace ${Math.ceil(this.buffs.ace)}s`);
      for (const el of ELEMENTS) {
        if (this.buffs[el] > 0) parts.push(`◇ ${el} shield ${Math.ceil(this.buffs[el])}s`);
      }
      if (this.buffs.upgrade > 0) {
        parts.push(`↗ ${this.buffs.upgradeMode === "spread" ? "3-Way Spread" : "Explosive Spells"}`);
      }
      activeBuffs.textContent = parts.length
        ? `Active powers: ${parts.join(" · ")}`
        : "Jump on foes or cast F/D/S spells · Bump ? blocks from underneath · Reach the Shrine Flagpole!";
    }
  }

  update(dt) {
    if (this.state === "stageclear") {
      this.simTime += dt;
      this.flagProgress = Math.min(1, this.flagProgress + dt * 1.1);
      this.stageClearTimer -= dt;
      this.particles.update(dt);
      this.floaters.forEach(f => f.update(dt));
      this.floaters = this.floaters.filter(f => f.life > 0);
      if (this.stageClearTimer <= 0) this.showLevelCompleteScreen();
      return;
    }

    if (this.state !== "playing") return;

    this.simTime += dt;
    this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Update held spell charges
    for (const hold of attackHolds.values()) {
      if (hold.triggered) continue;
      hold.elapsed += dt;
      if (hold.elapsed >= CHARGE_HOLD_SECONDS) {
        hold.triggered = true;
        selectSkill(hold.index);
        this.castCharged();
      }
    }

    // Update buff timers
    for (const k of ["fire", "water", "grass", "ace"]) {
      if (this.buffs[k] > 0) this.buffs[k] = Math.max(0, this.buffs[k] - dt);
    }

    // Update block bounce animations
    for (const b of this.blocks) {
      if (b.bumpVel || b.bumpY) {
        b.bumpY = (b.bumpY || 0) + (b.bumpVel || 0) * dt;
        b.bumpVel = (b.bumpVel || 0) + 1200 * dt;
        if (b.bumpY >= 0) { b.bumpY = 0; b.bumpVel = 0; }
      }
    }

    // Update player
    this.player.update(dt);
    if (this.state !== "playing") return;

    // Update monsters (and bail out if player died mid-frame!)
    for (const m of this.monsters) {
      m.update(dt);
      if (this.state !== "playing") return;
    }
    this.monsters = this.monsters.filter(m => !m.dead);

    // Update allies, spells, area attacks, pickups, coins
    for (const ally of this.allies) ally.update(dt);
    this.allies = this.allies.filter(a => !a.dead);

    for (const spell of this.spells) spell.update(dt);
    this.spells = this.spells.filter(s => !s.dead);

    for (const atk of this.areaAttacks) atk.update(dt);
    this.areaAttacks = this.areaAttacks.filter(a => !a.dead);

    for (const c of this.coins) c.update(dt);
    this.coins = this.coins.filter(c => !c.dead);

    for (const o of this.energyDrops) o.update(dt);
    this.energyDrops = this.energyDrops.filter(o => !o.dead);

    for (const p of this.pickups) p.update(dt);
    this.pickups = this.pickups.filter(p => !p.dead);

    for (const item of this.tameSlotItems) item.update(dt);
    this.tameSlotItems = this.tameSlotItems.filter(i => !i.dead);

    this.particles.update(dt);
    for (const f of this.floaters) f.update(dt);
    this.floaters = this.floaters.filter(f => f.life > 0);

    // Smooth Mario-style scrolling camera with look-ahead
    const targetCamX = clamp(
      this.player.x - WIDTH * 0.38 + this.player.facingDir * 48,
      0,
      Math.max(0, this.levelWidth - WIDTH)
    );
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 7.5);

    this.checkGoalFlagpole(dt);
    this.updateGuideUI();
  }

  drawBackground() {
    const theme = this.theme || "day";
    const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    if (theme === "day") {
      grad.addColorStop(0, "#4ea8de");
      grad.addColorStop(0.65, "#8ecae6");
      grad.addColorStop(1, "#c9f0d4");
    } else if (theme === "canopy") {
      grad.addColorStop(0, "#12352c");
      grad.addColorStop(0.6, "#1f5946");
      grad.addColorStop(1, "#357a5b");
    } else {
      grad.addColorStop(0, "#121629");
      grad.addColorStop(0.6, "#232946");
      grad.addColorStop(1, "#2d3b38");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Sun / Moon
    if (theme === "day") {
      ctx.fillStyle = "#fff3bf";
      ctx.fillRect(780, 62, 44, 44);
      ctx.fillStyle = "#ffd43b";
      ctx.fillRect(786, 68, 32, 32);
    } else if (theme === "fortress") {
      ctx.fillStyle = "#f4f1de";
      ctx.fillRect(760, 68, 38, 38);
      ctx.fillStyle = "#232946";
      ctx.fillRect(774, 72, 24, 24);
    }

    // Parallax clouds or fireflies
    if (theme === "day") {
      for (let i = 0; i < 8; i++) {
        const cx = ((i * 210 - this.camX * 0.18 + this.simTime * 10) % (WIDTH + 180) + (WIDTH + 180)) % (WIDTH + 180) - 90;
        const cy = 76 + (i % 3) * 44;
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        ctx.fillRect(Math.round(cx), cy, 64, 20);
        ctx.fillRect(Math.round(cx + 12), cy - 12, 38, 14);
        ctx.fillStyle = "#d8effa";
        ctx.fillRect(Math.round(cx + 4), cy + 16, 56, 4);
      }
    } else {
      ctx.fillStyle = theme === "canopy" ? "#d8f5a2" : "#ffe066";
      for (let i = 0; i < 18; i++) {
        const fx = ((i * 97 - this.camX * 0.25 + Math.sin(this.simTime + i) * 18) % WIDTH + WIDTH) % WIDTH;
        const fy = 80 + ((i * 71) % 360) + Math.cos(this.simTime * 2 + i) * 8;
        ctx.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(this.simTime * 2.5 + i));
        ctx.fillRect(Math.round(fx), Math.round(fy), 4, 4);
      }
      ctx.globalAlpha = 1;
    }

    // Parallax far hills (Mario-style rounded pixel hills!)
    const hillColorFar = theme === "day" ? "#5fa86c" : theme === "canopy" ? "#164233" : "#1d263b";
    const hillColorNear = theme === "day" ? "#438a52" : theme === "canopy" ? "#1f543d" : "#263834";

    for (let i = -1; i < 7; i++) {
      const hx = Math.round(i * 240 - (this.camX * 0.25) % 240);
      ctx.fillStyle = hillColorFar;
      ctx.fillRect(hx + 24, 420, 170, 140);
      ctx.fillRect(hx + 48, 390, 122, 32);
      ctx.fillRect(hx + 76, 370, 66, 22);
    }

    for (let i = -1; i < 8; i++) {
      const hx = Math.round(i * 190 - (this.camX * 0.45) % 190);
      ctx.fillStyle = hillColorNear;
      ctx.fillRect(hx + 16, 468, 136, 92);
      ctx.fillRect(hx + 36, 444, 96, 26);
    }
  }

  drawDecor(d) {
    const x = Math.round(d.x);
    const y = Math.round(d.y);
    if (d.kind === "bush") {
      ctx.fillStyle = "#1b4332";
      ctx.fillRect(x, y - 22, 54, 22);
      ctx.fillStyle = "#40916c";
      ctx.fillRect(x + 4, y - 28, 46, 24);
      ctx.fillStyle = "#74c69d";
      ctx.fillRect(x + 12, y - 24, 16, 8);
    } else if (d.kind === "tree") {
      ctx.fillStyle = "#5c3d24";
      ctx.fillRect(x + 18, y - 62, 18, 62);
      ctx.fillStyle = "#1b4332";
      ctx.fillRect(x - 6, y - 108, 66, 52);
      ctx.fillStyle = "#2d6a4f";
      ctx.fillRect(x, y - 122, 54, 52);
      ctx.fillStyle = "#52b788";
      ctx.fillRect(x + 10, y - 114, 24, 16);
    } else if (d.kind === "lodge") {
      // Wildwood rustic lodge (from Level 3!)
      ctx.fillStyle = "#3d291c";
      ctx.fillRect(x, y - 64, 96, 64);
      ctx.fillStyle = "#7f5539";
      ctx.fillRect(x + 6, y - 58, 84, 58);
      // Roof
      ctx.fillStyle = "#4a3222";
      ctx.fillRect(x - 8, y - 78, 112, 18);
      ctx.fillStyle = "#9c6644";
      ctx.fillRect(x + 6, y - 92, 84, 16);
      // Door & warm glowing windows
      ctx.fillStyle = "#2b1d14";
      ctx.fillRect(x + 38, y - 34, 20, 34);
      ctx.fillStyle = "#ffe066";
      ctx.fillRect(x + 14, y - 44, 16, 14);
      ctx.fillRect(x + 66, y - 44, 16, 14);
    } else if (d.kind === "shrine") {
      // Mario Castle / Wildwood Goal Shrine!
      ctx.fillStyle = "#2b2d42";
      ctx.fillRect(x, y - 104, 112, 104);
      ctx.fillStyle = "#5c677d";
      ctx.fillRect(x + 6, y - 98, 100, 98);
      // Battlements
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = "#8d99ae";
        ctx.fillRect(x + 4 + i * 22, y - 114, 14, 16);
      }
      // Glowing magical archway
      ctx.fillStyle = "#ffd43b";
      ctx.fillRect(x + 34, y - 58, 44, 58);
      ctx.fillStyle = "#16213e";
      ctx.fillRect(x + 40, y - 52, 32, 52);
      ctx.fillStyle = "#72efdd";
      ctx.fillRect(x + 48, y - 40, 16, 26);
    }
  }

  drawBlock(b) {
    if (b.broken) return;
    const x = Math.round(b.x);
    const y = Math.round(b.y + (b.bumpY || 0));
    const w = Math.round(b.w);
    const h = Math.round(b.h);

    if (b.kind === "ground") {
      const dirt = this.theme === "fortress" ? "#4a3b36" : "#7f5539";
      const dirtDark = this.theme === "fortress" ? "#332824" : "#5e3d28";
      const grassTop = this.theme === "fortress" ? "#3b6e52" : "#52b788";
      const grassBright = this.theme === "fortress" ? "#57946f" : "#80ed99";

      ctx.fillStyle = dirt;
      ctx.fillRect(x, y, w, h);
      // Dirt pixel pebbles
      ctx.fillStyle = dirtDark;
      for (let gx = x; gx < x + w; gx += TILE) {
        ctx.fillRect(gx + 6, y + 18, 6, 4);
        ctx.fillRect(gx + 20, y + 36, 8, 5);
        ctx.fillRect(gx + 10, y + 58, 7, 5);
      }
      // Lush pixel grass cap
      ctx.fillStyle = "#1b141a";
      ctx.fillRect(x, y, w, 12);
      ctx.fillStyle = grassTop;
      ctx.fillRect(x, y + 2, w, 9);
      ctx.fillStyle = grassBright;
      ctx.fillRect(x, y + 2, w, 4);
    } else if (b.kind === "brick") {
      ctx.fillStyle = "#1b141a";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = this.theme === "fortress" ? "#6c757d" : "#b85d3b";
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = this.theme === "fortress" ? "#adb5bd" : "#d98154";
      ctx.fillRect(x + 2, y + 2, 12, 6);
      ctx.fillRect(x + 18, y + 2, 11, 6);
      ctx.fillRect(x + 2, y + 18, 8, 6);
      ctx.fillRect(x + 14, y + 18, 15, 6);
      // Mortar lines
      ctx.fillStyle = "#1b141a";
      ctx.fillRect(x, y + 15, w, 2);
      ctx.fillRect(x + 15, y, 2, 15);
      ctx.fillRect(x + 11, y + 15, 2, 17);
    } else if (b.kind === "question") {
      ctx.fillStyle = "#1b141a";
      ctx.fillRect(x, y, w, h);
      if (b.used) {
        ctx.fillStyle = "#6c584c";
        ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
        ctx.fillStyle = "#4a3b32";
        ctx.fillRect(x + 4, y + 4, 3, 3);
        ctx.fillRect(x + w - 7, y + 4, 3, 3);
        ctx.fillRect(x + 4, y + h - 7, 3, 3);
        ctx.fillRect(x + w - 7, y + h - 7, 3, 3);
      } else {
        const pulse = Math.sin(this.simTime * 6) > 0;
        ctx.fillStyle = pulse ? "#f59f00" : "#e67700";
        ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(x + 3, y + 3, w - 6, 4);
        // Pixel "?" mark
        ctx.fillStyle = "#1b141a";
        ctx.font = "bold 20px monospace";
        ctx.fillText("?", x + 11, y + 24);
        ctx.fillStyle = "#fff9db";
        ctx.fillText("?", x + 10, y + 23);
      }
    } else if (b.kind === "platform") {
      ctx.fillStyle = "#1b141a";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = b.style === "branch" ? "#3b7a44" : "#8d5b34";
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = b.style === "branch" ? "#74c69d" : "#c48d5a";
      ctx.fillRect(x + 2, y + 2, w - 4, 4);
    } else if (b.kind === "pipe") {
      // Classic Mario pipe styled as enchanted mossy emerald pipe!
      ctx.fillStyle = "#1b141a";
      ctx.fillRect(x - 4, y, w + 8, 22);
      ctx.fillRect(x + 2, y + 20, w - 4, h - 20);
      ctx.fillStyle = "#2b8a3e";
      ctx.fillRect(x - 2, y + 2, w + 4, 18);
      ctx.fillRect(x + 4, y + 22, w - 8, h - 22);
      ctx.fillStyle = "#69db7c";
      ctx.fillRect(x + 4, y + 3, 10, 16);
      ctx.fillRect(x + 8, y + 22, 8, h - 22);
      ctx.fillStyle = "#1b5e2b";
      ctx.fillRect(x + w - 12, y + 3, 10, 16);
      ctx.fillRect(x + w - 14, y + 22, 8, h - 22);
    } else if (b.kind === "stone") {
      ctx.fillStyle = "#1b141a";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#7b8978";
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = "#a3b18a";
      ctx.fillRect(x + 3, y + 3, w - 6, 5);
    }
  }

  drawGoalFlagpole() {
    const gx = Math.round(this.levelData.goalX);
    const topY = this.levelData.goalTopY;
    const botY = this.levelData.goalBottomY;
    const livingBoss = this.monsters.find(m => m.boss && !m.dead);

    // Pole & base
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(gx - 4, topY, 10, botY - topY);
    ctx.fillStyle = "#e9ecef";
    ctx.fillRect(gx - 2, topY + 2, 6, botY - topY - 2);
    // Golden orb on top
    ctx.fillStyle = "#ffd43b";
    ctx.fillRect(gx - 7, topY - 12, 16, 14);
    ctx.fillStyle = "#fff9db";
    ctx.fillRect(gx - 4, topY - 9, 6, 6);

    // Banner flag (rises smoothly when stage cleared!)
    const flagY = this.state === "stageclear"
      ? Math.round(botY - 64 - (botY - topY - 82) * this.flagProgress)
      : topY + 18;
    ctx.fillStyle = "#1b141a";
    ctx.fillRect(gx + 4, flagY, 46, 28);
    ctx.fillStyle = livingBoss ? "#e03131" : "#51cf66";
    ctx.fillRect(gx + 6, flagY + 2, 42, 24);
    ctx.fillStyle = "#ffe066";
    ctx.fillRect(gx + 20, flagY + 8, 12, 12);

    if (livingBoss) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 107, 107, 0.75)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(gx - 12, topY);
      ctx.lineTo(gx - 12, botY);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawHUD() {
    ctx.save();
    // Crisp dark translucent top Mario HUD bar
    ctx.fillStyle = "rgba(11, 22, 18, 0.84)";
    ctx.fillRect(12, 10, WIDTH - 24, 48);
    ctx.strokeStyle = "#486b56";
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 10, WIDTH - 24, 48);

    // Mini Pixel Wizard Avatar badge on HUD!
    ctx.fillStyle = "#162d24";
    ctx.fillRect(20, 15, 38, 38);
    ctx.strokeStyle = "#dfc38b";
    ctx.lineWidth = 1;
    ctx.strokeRect(20, 15, 38, 38);
    if (window.PixelWizard) {
      window.PixelWizard.drawPixelWizard(ctx, window.MageAvatar?.appearance, {
        x: 27,
        y: 18,
        scale: 1,
        facing: 1,
        anim: "idle",
        frame: 0,
        element: SKILLS[this.player.selectedSkill]?.element || "fire",
      });
    }

    // HP Bar
    ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = "#dfc38b";
    ctx.fillText("HP", 68, 26);
    ctx.fillStyle = "#2b1d21";
    ctx.fillRect(68, 31, 130, 14);
    const hpRatio = clamp(this.player.health / this.player.maxHealth, 0, 1);
    ctx.fillStyle = hpRatio > 0.35 ? "#51cf66" : "#ff6b6b";
    ctx.fillRect(70, 33, Math.round(126 * hpRatio), 10);
    ctx.font = "bold 10px monospace";
    const hpText = `${Math.ceil(this.player.health)}/${this.player.maxHealth}`;
    ctx.fillStyle = "#0e1412";
    ctx.fillText(hpText, 111, 42);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(hpText, 110, 41);

    // Coins
    ctx.fillStyle = "#ffd43b";
    ctx.fillRect(216, 28, 12, 14);
    ctx.fillStyle = "#fff9db";
    ctx.fillRect(218, 30, 4, 10);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px monospace";
    ctx.fillText(`×${this.player.coins}`, 234, 40);

    // Energy Orbs (5 violet pips)
    ctx.fillStyle = "#d8b4ff";
    ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ORBS", 312, 26);
    for (let i = 0; i < MAX_ENERGY; i++) {
      const ox = 312 + i * 18;
      ctx.fillStyle = "#241933";
      ctx.fillRect(ox, 31, 14, 14);
      if (i < this.energy) {
        ctx.fillStyle = "#a855f7";
        ctx.fillRect(ox + 2, 33, 10, 10);
        ctx.fillStyle = "#f3d9ff";
        ctx.fillRect(ox + 4, 35, 4, 4);
      }
    }

    // Allies counter
    const permAllies = this.allies.filter(a => !a.dead && a.summonLife === undefined).length;
    ctx.fillStyle = "#a9e34b";
    ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ALLIES", 422, 26);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px monospace";
    ctx.fillText(`${permAllies}/${this.tameSlots}`, 422, 43);

    // Active Spell indicator
    const sk = SKILLS[this.player.selectedSkill];
    ctx.fillStyle = ELEMENT_COLORS[sk.element];
    ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("SPELL", 500, 26);
    ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`${sk.name} [${sk.key.toUpperCase()}]`, 500, 43);

    // World Name & Progress bar
    ctx.textAlign = "right";
    ctx.fillStyle = "#dfc38b";
    ctx.font = "bold 12px monospace";
    ctx.fillText(`WORLD ${this.levelData.code} · ${this.levelData.name.toUpperCase()}`, WIDTH - 26, 27);
    const prog = clamp(this.player.x / Math.max(1, this.levelData.goalX), 0, 1);
    ctx.fillStyle = "#1c3329";
    ctx.fillRect(WIDTH - 196, 34, 170, 10);
    ctx.fillStyle = "#74c69d";
    ctx.fillRect(WIDTH - 194, 36, Math.round(166 * prog), 6);
    ctx.fillStyle = "#ffd43b";
    ctx.fillRect(WIDTH - 30, 33, 4, 12);
    ctx.textAlign = "left";

    // Boss HP Bar when close to Wildwood Guardian
    const boss = this.monsters.find(m => m.boss && !m.dead);
    if (boss && Math.abs(boss.x - this.player.x) < WIDTH * 0.9) {
      const bw = 360;
      const bx = Math.round((WIDTH - bw) / 2);
      ctx.fillStyle = "rgba(15, 12, 22, 0.88)";
      ctx.fillRect(bx - 8, 66, bw + 16, 30);
      ctx.strokeStyle = "#ffd43b";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx - 8, 66, bw + 16, 30);
      ctx.fillStyle = "#ffe066";
      ctx.font = "bold 11px monospace";
      ctx.fillText(`WILDWOOD GUARDIAN (${boss.type.toUpperCase()})`, bx, 78);
      ctx.fillStyle = "#331a1a";
      ctx.fillRect(bx, 82, bw, 9);
      ctx.fillStyle = ELEMENT_COLORS[boss.type];
      ctx.fillRect(bx + 1, 83, Math.round((bw - 2) * clamp(boss.health / boss.maxHealth, 0, 1)), 7);
    }

    ctx.restore();
  }

  draw() {
    this.drawBackground();

    ctx.save();
    const shakeX = this.shakeTimer > 0 ? rand(-4, 4) : 0;
    const shakeY = this.shakeTimer > 0 ? rand(-4, 4) : 0;
    ctx.translate(Math.round(-this.camX + shakeX), Math.round(shakeY));

    // Background decor
    for (const d of this.decor) {
      if (d.x + 140 < this.camX || d.x - 40 > this.camX + WIDTH) continue;
      this.drawDecor(d);
    }

    // Blocks & platforms
    for (const b of this.blocks) {
      if (b.broken || b.x + b.w < this.camX - 32 || b.x > this.camX + WIDTH + 32) continue;
      this.drawBlock(b);
    }

    this.drawGoalFlagpole();

    for (const c of this.coins) c.draw();
    for (const o of this.energyDrops) o.draw();
    for (const p of this.pickups) p.draw();
    for (const item of this.tameSlotItems) item.draw();
    for (const ally of this.allies) ally.draw();
    for (const m of this.monsters) m.draw();

    this.player.draw();

    for (const s of this.spells) s.draw();
    for (const a of this.areaAttacks) a.draw();
    this.particles.draw();
    for (const f of this.floaters) f.draw();

    // Charge hold ring around mage
    for (const hold of attackHolds.values()) {
      if (hold.triggered) continue;
      const p = center(this.player);
      ctx.strokeStyle = this.energy >= ENERGY_PER_CHARGE
        ? ELEMENT_COLORS[SKILLS[hold.index].element]
        : "#85768f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, hold.elapsed / CHARGE_HOLD_SECONDS));
      ctx.stroke();
    }

    ctx.restore();

    this.drawHUD();
  }
}

game = new Game();

// Keyboard & Pointer controls
document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "spacebar"].includes(key)) {
    event.preventDefault();
  }

  if (key === "escape" && !window.MageAvatar?.editing) {
    if (game.state === "playing") setPaused(true);
    else if (game.state === "paused") setPaused(false);
    return;
  }

  if (key === "r" && game.state === "gameover") {
    game.start();
    return;
  }

  if (game.state !== "playing") return;

  if (key === "arrowup" || key === " " || key === "spacebar") {
    if (!keys.has("jump")) {
      keys.add("jump");
      game.player.requestJump();
    }
    return;
  }

  keys.add(key);

  const skillIndex = SKILLS.findIndex(s => s.key === key);
  if (skillIndex !== -1 && !attackHolds.has(key)) {
    selectSkill(skillIndex);
    attackHolds.set(key, { index: skillIndex, elapsed: 0, triggered: false });
  }
});

document.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === "arrowup" || key === " " || key === "spacebar") {
    keys.delete("jump");
    game.player.releaseJump();
    return;
  }

  keys.delete(key);

  const hold = attackHolds.get(key);
  if (hold) {
    attackHolds.delete(key);
    if (!hold.triggered && game.state === "playing") {
      selectSkill(hold.index);
      game.cast();
    }
  }
});

window.addEventListener("blur", () => {
  if (game.state === "playing") setPaused(true);
  else clearInput();
});

canvas?.addEventListener("click", (event) => {
  if (game.state !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = WIDTH / Math.max(1, rect.width);
  const scaleY = HEIGHT / Math.max(1, rect.height);
  const worldX = (event.clientX - rect.left) * scaleX + game.camX;
  const worldY = (event.clientY - rect.top) * scaleY;
  game.cast(worldX, worldY);
  canvas.focus({ preventScroll: true });
});

spellButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectSkill(Number(button.dataset.skill));
    canvas?.focus({ preventScroll: true });
  });
});

startButton?.addEventListener("click", () => {
  if (typeof window.beginWithMage === "function") window.beginWithMage();
  else game.start();
});
restartButton?.addEventListener("click", () => game.start());
pauseButton?.addEventListener("click", () => setPaused(game.state !== "paused"));
resumeButton?.addEventListener("click", () => setPaused(false));
nextLevelButton?.addEventListener("click", () => game.nextLevel());

muteButton?.addEventListener("click", () => {
  soundMuted = !soundMuted;
  muteButton.setAttribute("aria-pressed", String(soundMuted));
  muteButton.setAttribute("aria-label", soundMuted ? "Sound muted. Enable sound" : "Sound enabled. Mute sound");
  muteButton.textContent = soundMuted ? "Sound off" : "Sound on";
});

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  game.update(dt);
  game.draw();
  requestAnimationFrame(loop);
}

requestAnimationFrame((now) => {
  lastTime = now;
  loop(now);
});
