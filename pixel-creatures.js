(() => {
  const GRID_W = 22;
  const GRID_H = 22;
  const OUTLINE = '#1b141a';

  function createGrid() {
    return Array.from({ length: GRID_H }, () => new Array(GRID_W).fill(null));
  }

  function setPx(grid, x, y, color) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 0 && ix < GRID_W && iy >= 0 && iy < GRID_H) {
      grid[iy][ix] = color;
    }
  }

  function fillRectPx(grid, x, y, w, h, color) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        setPx(grid, x + dx, y + dy, color);
      }
    }
  }

  function fillEllipsePx(grid, cx, cy, rx, ry, color) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1) setPx(grid, x, y, color);
      }
    }
  }

  function addOutline(grid, outlineColor = OUTLINE) {
    const copy = grid.map(row => row.slice());
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (copy[y][x]) continue;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H && copy[ny][nx]) {
            grid[y][x] = outlineColor;
            break;
          }
        }
      }
    }
  }

  // 1. GRASS MONSTER: Little bush of layered leaves with cute root feet & peeking eyes
  function buildGrassBushGrid(frame = 0) {
    const grid = createGrid();
    const f = ((frame % 4) + 4) % 4;
    const bounce = (f === 1 || f === 3) ? -1 : 0;
    const stepL = f === 0 ? -1 : f === 2 ? 1 : 0;
    const stepR = -stepL;

    const DARK = '#1b5428';
    const MID = '#2f8a3e';
    const BRIGHT = '#5fd154';
    const TIP = '#b4f266';
    const SHADOW = '#12291a';
    const ROOT = '#754c29';
    const ROOT_LIGHT = '#a36e41';
    const FLOWER = '#ffd43b';
    const FLOWER_C = '#ff922b';

    // Cute scurrying root feet
    fillRectPx(grid, 6, 17 + stepL, 3, 3, ROOT);
    setPx(grid, 7, 17 + stepL, ROOT_LIGHT);
    setPx(grid, 5, 19 + stepL, ROOT);

    fillRectPx(grid, 13, 17 + stepR, 3, 3, ROOT);
    setPx(grid, 14, 17 + stepR, ROOT_LIGHT);
    setPx(grid, 16, 19 + stepR, ROOT);

    // Layered scalloped leafy bush body (clusters of leaves!)
    fillEllipsePx(grid, 11, 13 + bounce, 7.2, 5.2, DARK);
    fillEllipsePx(grid, 7, 12 + bounce, 4.2, 4.0, MID);
    fillEllipsePx(grid, 15, 12 + bounce, 4.2, 4.0, MID);
    fillEllipsePx(grid, 11, 9 + bounce, 5.5, 4.4, MID);
    fillEllipsePx(grid, 11, 12 + bounce, 6.2, 4.2, MID);

    // Bright upper leaf clusters & leafy tufts sticking out
    fillEllipsePx(grid, 8, 9 + bounce, 3.0, 2.6, BRIGHT);
    fillEllipsePx(grid, 13, 9 + bounce, 3.2, 2.5, BRIGHT);
    fillEllipsePx(grid, 11, 7 + bounce, 3.0, 2.2, BRIGHT);
    fillEllipsePx(grid, 5, 12 + bounce, 2.1, 2.0, BRIGHT);
    fillEllipsePx(grid, 16, 11 + bounce, 2.1, 2.0, BRIGHT);

    // Individual sunlit leaf tips & top sprout
    setPx(grid, 10, 4 + bounce, BRIGHT);
    setPx(grid, 11, 3 + bounce, TIP);
    setPx(grid, 12, 4 + bounce, BRIGHT);
    setPx(grid, 7, 6 + bounce, TIP);
    setPx(grid, 8, 7 + bounce, TIP);
    setPx(grid, 14, 7 + bounce, TIP);
    setPx(grid, 16, 9 + bounce, TIP);
    setPx(grid, 4, 11 + bounce, TIP);
    setPx(grid, 18, 12 + bounce, BRIGHT);

    // Tiny wildwood blossom tucked in the leaves!
    setPx(grid, 15, 6 + bounce, FLOWER);
    setPx(grid, 16, 7 + bounce, FLOWER);
    setPx(grid, 15, 8 + bounce, FLOWER);
    setPx(grid, 14, 7 + bounce, FLOWER);
    setPx(grid, 15, 7 + bounce, FLOWER_C);

    // Leaf texture shadows along lower rim
    for (const [lx, ly] of [[5, 15], [8, 16], [11, 16], [14, 16], [17, 15], [7, 11], [15, 11]]) {
      setPx(grid, lx, ly + bounce, DARK);
    }

    // Shadowy hollow face peeking out of the foliage (facing right)
    fillRectPx(grid, 8, 11 + bounce, 9, 4, SHADOW);
    setPx(grid, 9, 10 + bounce, DARK);
    setPx(grid, 15, 10 + bounce, DARK);

    // Glowing cute bush-spirit eyes
    fillRectPx(grid, 10, 12 + bounce, 2, 2, '#fff3bf');
    setPx(grid, 11, 12 + bounce, '#ffffff');
    fillRectPx(grid, 14, 12 + bounce, 2, 2, '#fff3bf');
    setPx(grid, 15, 12 + bounce, '#ffffff');

    addOutline(grid);
    return grid;
  }

  // 2. FIRE MONSTER: Glowing red bat with flapping flame-tipped wings & fangs
  function buildFireBatGrid(frame = 0, dashing = false) {
    const grid = createGrid();
    const f = ((frame % 4) + 4) % 4;
    const bodyY = f === 1 ? -1 : f === 3 ? 1 : 0;

    const DEEP = '#7a0c18';
    const CRIMSON = '#d91e2a';
    const GLOW_RED = '#ff3b30';
    const EMBER = '#ff8533';
    const CORE = '#ffe066';
    const WING_DARK = '#991122';
    const WING_MID = '#e02431';
    const WING_TIP = '#ff6b35';

    if (dashing) {
      // Blazing red fireball bat comet!
      fillEllipsePx(grid, 12, 11, 6.5, 5.5, GLOW_RED);
      fillEllipsePx(grid, 13, 11, 4.8, 4.0, EMBER);
      fillEllipsePx(grid, 14, 11, 2.8, 2.4, CORE);
      // Trailing red-orange flame tongues behind
      fillRectPx(grid, 2, 9, 6, 4, CRIMSON);
      fillRectPx(grid, 4, 8, 5, 6, GLOW_RED);
      setPx(grid, 1, 10, EMBER);
      setPx(grid, 3, 7, CORE);
      setPx(grid, 2, 13, EMBER);
      // Fierce eyes
      fillRectPx(grid, 13, 9, 2, 2, '#ffffff');
      fillRectPx(grid, 16, 9, 2, 2, '#ffffff');
      addOutline(grid, '#4a060e');
      return grid;
    }

    // Animated flapping bat wings (4 frames: high -> mid -> low -> mid)
    const wingPos = f === 0 ? -3 : f === 2 ? 3 : 0;

    // Back / left wing
    const drawWing = (dir) => {
      const baseX = dir < 0 ? 8 : 13;
      for (let i = 1; i <= 7; i++) {
        const wx = baseX + dir * i;
        const arch = Math.round(wingPos * (i / 6));
        const topY = 9 + bodyY + arch - (i <= 4 ? 1 : 0);
        const thickness = i <= 2 ? 4 : i <= 5 ? 5 : 3;
        for (let t = 0; t < thickness; t++) {
          const wy = topY + t;
          // Scalloped bat wing bottom edge
          if (t === thickness - 1 && (i === 2 || i === 4 || i === 6)) continue;
          const col = t === 0 ? WING_TIP : (t === thickness - 1 ? WING_DARK : WING_MID);
          setPx(grid, wx, wy, col);
        }
        // Glowing ember edge along top ridge
        if (i === 5 || i === 7) setPx(grid, wx, topY, EMBER);
      }
    };
    drawWing(-1);
    drawWing(1);

    // Pointed bat ears
    setPx(grid, 8, 5 + bodyY, CRIMSON);
    setPx(grid, 8, 6 + bodyY, GLOW_RED);
    setPx(grid, 9, 6 + bodyY, EMBER);

    setPx(grid, 14, 5 + bodyY, CRIMSON);
    setPx(grid, 14, 6 + bodyY, GLOW_RED);
    setPx(grid, 13, 6 + bodyY, EMBER);

    // Glowing red bat body
    fillEllipsePx(grid, 11, 11 + bodyY, 3.8, 4.4, CRIMSON);
    fillEllipsePx(grid, 11, 10 + bodyY, 2.8, 3.2, GLOW_RED);
    // Warm glowing chest core
    fillRectPx(grid, 10, 12 + bodyY, 3, 2, EMBER);
    setPx(grid, 11, 12 + bodyY, CORE);

    // Little bat feet/tail
    setPx(grid, 9, 15 + bodyY, DEEP);
    setPx(grid, 13, 15 + bodyY, DEEP);

    // Glowing yellow eyes (facing slightly right)
    fillRectPx(grid, 9, 9 + bodyY, 2, 2, CORE);
    setPx(grid, 10, 9 + bodyY, '#ffffff');
    fillRectPx(grid, 13, 9 + bodyY, 2, 2, CORE);
    setPx(grid, 14, 9 + bodyY, '#ffffff');

    // Cute little mouth & twin white vampire fangs!
    fillRectPx(grid, 10, 11 + bodyY, 4, 1, DEEP);
    setPx(grid, 10, 12 + bodyY, '#ffffff');
    setPx(grid, 13, 12 + bodyY, '#ffffff');

    addOutline(grid, '#380710');
    return grid;
  }

  // 3. WATER MONSTER: Shining crystal water droplet with sea-foam crest & bubbles
  function buildWaterDropletGrid(frame = 0) {
    const grid = createGrid();
    const f = ((frame % 4) + 4) % 4;
    // Gentle droplet wobble & foam fizz
    const stretch = f === 1 ? -1 : f === 3 ? 1 : 0;

    const DEEP = '#0d5ea6';
    const WATER = '#1e96fc';
    const AQUA = '#56ccf2';
    const SHINE = '#ccf5ff';
    const WHITE = '#ffffff';
    const FOAM = '#e6fbff';
    const FOAM_SHADE = '#9ae2fa';

    // Pointed teardrop tip at top (curving slightly)
    setPx(grid, 11, 2 + stretch, AQUA);
    fillRectPx(grid, 10, 3 + stretch, 2, 2, WATER);
    setPx(grid, 10, 3 + stretch, SHINE);
    fillRectPx(grid, 9, 5 + stretch, 4, 2, WATER);
    fillRectPx(grid, 8, 7 + stretch, 6, 2, WATER);

    // Plump shimmering water droplet body
    fillEllipsePx(grid, 11, 13, 6.4 - stretch * 0.4, 5.6 + stretch * 0.3, DEEP);
    fillEllipsePx(grid, 11, 12, 5.6 - stretch * 0.4, 5.0 + stretch * 0.3, WATER);
    fillEllipsePx(grid, 10, 11, 4.2, 3.8, AQUA);

    // Curved crystal specular shine along upper-left curve!
    setPx(grid, 9, 6 + stretch, SHINE);
    setPx(grid, 8, 8 + stretch, WHITE);
    setPx(grid, 7, 9, WHITE);
    setPx(grid, 7, 10, WHITE);
    setPx(grid, 7, 11, SHINE);
    setPx(grid, 8, 12, SHINE);
    // Tiny secondary sparkle glint
    setPx(grid, 14, 9, SHINE);

    // Cute shining eyes (facing right)
    fillRectPx(grid, 9, 11, 2, 3, '#0b2545');
    setPx(grid, 10, 11, WHITE);
    fillRectPx(grid, 13, 11, 2, 3, '#0b2545');
    setPx(grid, 14, 11, WHITE);
    // Cute tiny droplet smile
    setPx(grid, 11, 14, '#0b3b6e');
    setPx(grid, 12, 14, '#0b3b6e');

    // Fluffy sea-foam base collar & animated bubbles!
    const foamPts = [
      [5, 16], [6, 15], [7, 16], [8, 17], [9, 16], [10, 17],
      [11, 16], [12, 17], [13, 16], [14, 17], [15, 16], [16, 15], [17, 16],
    ];
    for (const [fx, fy] of foamPts) {
      setPx(grid, fx, fy, FOAM_SHADE);
      setPx(grid, fx, fy - 1, FOAM);
    }
    // Bright white foam crests
    for (const [fx, fy] of [[5, 15], [7, 15], [9, 15], [11, 15], [13, 15], [15, 15], [17, 15], [6, 17], [10, 18], [14, 18]]) {
      setPx(grid, fx, fy, WHITE);
    }

    // Little bobbing foam bubbles drifting around the droplet
    const bShift = f % 2;
    setPx(grid, 4, 12 - bShift, WHITE);
    setPx(grid, 18, 13 + bShift, FOAM);
    if (f === 0 || f === 2) {
      setPx(grid, 16, 6, WHITE);
    }

    addOutline(grid, '#0a2540');
    return grid;
  }

  function buildCreatureGrid(type, frame = 0, dashing = false) {
    if (type === 'fire') return buildFireBatGrid(frame, dashing);
    if (type === 'water') return buildWaterDropletGrid(frame);
    return buildGrassBushGrid(frame);
  }

  const cache = new Map();

  function getCached(type, frame, dashing) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const f = ((frame % 4) + 4) % 4;
    const key = `${type}|${f}|${dashing ? 1 : 0}`;
    if (cache.has(key)) return cache.get(key);

    const grid = buildCreatureGrid(type, f, dashing);
    const off = document.createElement('canvas');
    off.width = GRID_W;
    off.height = GRID_H;
    const octx = off.getContext('2d');
    if (!octx) return null;
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        const c = grid[y][x];
        if (c) {
          octx.fillStyle = c;
          octx.fillRect(x, y, 1, 1);
        }
      }
    }
    cache.set(key, off);
    return off;
  }

  function drawPixelCreature(targetCtx, type, opts = {}) {
    const {
      x = 0,
      y = 0,
      w = 28,
      h = 28,
      facing = 1,
      time = 0,
      hurt = false,
      dashing = false,
      windup = false,
      boss = false,
      ally = false,
    } = opts;

    const cx = x + w / 2;
    const cy = y + h / 2;
    const speed = type === 'fire' ? 10 : type === 'water' ? 6 : 7;
    const frame = Math.floor(time * speed) % 4;
    const scale = opts.scale || (boss ? 3.1 : (ally ? 1.55 : 1.85));
    const drawW = Math.round(GRID_W * scale);
    const drawH = Math.round(GRID_H * scale);
    const drawX = Math.round(cx - drawW / 2);
    const drawY = Math.round(y + h - drawH + (type === 'fire' ? 4 : 2));

    targetCtx.save();

    // Ally golden halo under feet
    if (ally) {
      targetCtx.strokeStyle = '#ffe066';
      targetCtx.lineWidth = 2;
      targetCtx.globalAlpha = 0.78;
      targetCtx.beginPath();
      targetCtx.ellipse(cx, y + h, w * 0.5, 4, 0, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.globalAlpha = 1;
    }

    // Soft glowing red aura behind the Fire Bat!
    if (type === 'fire') {
      const pulse = 1 + Math.sin(time * 10) * 0.14;
      const glowR = (boss ? 42 : (dashing ? 26 : 20)) * pulse;
      const grad = targetCtx.createRadialGradient(cx, cy, 3, cx, cy, glowR);
      grad.addColorStop(0, dashing ? 'rgba(255, 224, 102, 0.72)' : 'rgba(255, 59, 48, 0.55)');
      grad.addColorStop(0.55, 'rgba(235, 36, 49, 0.25)');
      grad.addColorStop(1, 'rgba(235, 36, 49, 0)');
      targetCtx.fillStyle = grad;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, glowR, 0, Math.PI * 2);
      targetCtx.fill();
    }

    // Subtle shining water shimmer behind Water Droplet!
    if (type === 'water') {
      const pulse = 1 + Math.sin(time * 7) * 0.1;
      const glowR = (boss ? 38 : 19) * pulse;
      const grad = targetCtx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
      grad.addColorStop(0, 'rgba(180, 245, 255, 0.45)');
      grad.addColorStop(0.6, 'rgba(66, 201, 255, 0.18)');
      grad.addColorStop(1, 'rgba(66, 201, 255, 0)');
      targetCtx.fillStyle = grad;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, glowR, 0, Math.PI * 2);
      targetCtx.fill();
    }

    if (hurt) targetCtx.filter = 'brightness(2.1)';

    const cached = getCached(type, frame, dashing);
    targetCtx.imageSmoothingEnabled = false;

    targetCtx.save();
    if (facing < 0) {
      targetCtx.translate(drawX + drawW, drawY);
      targetCtx.scale(-1, 1);
    } else {
      targetCtx.translate(drawX, drawY);
    }

    if (cached && typeof targetCtx.drawImage === 'function') {
      targetCtx.drawImage(cached, 0, 0, drawW, drawH);
    } else {
      const grid = buildCreatureGrid(type, frame, dashing);
      const pxS = scale;
      for (let py = 0; py < GRID_H; py++) {
        for (let px = 0; px < GRID_W; px++) {
          const c = grid[py][px];
          if (c) {
            targetCtx.fillStyle = c;
            targetCtx.fillRect(px * pxS, py * pxS, Math.ceil(pxS), Math.ceil(pxS));
          }
        }
      }
    }
    targetCtx.restore();

    if (windup) {
      targetCtx.fillStyle = '#ffe066';
      targetCtx.font = 'bold 18px monospace';
      targetCtx.fillText('!', cx - 4, drawY - 4);
    }

    if (boss) {
      // Golden Boss Crown floating neatly above the giant pixel creature
      const crownY = drawY - 8;
      targetCtx.fillStyle = '#1b141a';
      targetCtx.fillRect(cx - 14, crownY - 6, 28, 12);
      targetCtx.fillStyle = '#ffd43b';
      targetCtx.fillRect(cx - 12, crownY - 1, 24, 6);
      targetCtx.fillRect(cx - 12, crownY - 5, 5, 5);
      targetCtx.fillRect(cx - 2, crownY - 6, 5, 6);
      targetCtx.fillRect(cx + 7, crownY - 5, 5, 5);
      targetCtx.fillStyle = '#fff9db';
      targetCtx.fillRect(cx - 1, crownY - 4, 2, 3);
    }

    targetCtx.restore();
  }

  const api = {
    GRID_W,
    GRID_H,
    buildGrassBushGrid,
    buildFireBatGrid,
    buildWaterDropletGrid,
    buildCreatureGrid,
    drawPixelCreature,
    clearCache() { cache.clear(); },
  };

  if (typeof window !== 'undefined') window.PixelCreatures = api;
  if (typeof globalThis !== 'undefined') globalThis.PixelCreatures = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
