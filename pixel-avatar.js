(() => {
  const GRID_W = 24;
  const GRID_H = 32;

  const DEFAULT_APPEARANCE = {
    skin: 'fair',
    clothing: 'original',
    eyes: 'frown',
    eyeColor: 'brown',
    mouth: 'narrow',
    mouthColor: 'skin',
    freckles: false,
    hair: 'curly-short',
    hairColor: 'darkBrown',
  };

  const SKIN_PALETTES = {
    fair:   { light: '#ffdfc4', base: '#f5c39c', shade: '#d4946a', mouth: '#b56e52', freckle: '#c97d55' },
    medium: { light: '#dfaa7e', base: '#c48658', shade: '#965c36', mouth: '#7d4429', freckle: '#7d4827' },
    dark:   { light: '#996444', base: '#75462b', shade: '#4f2b19', mouth: '#3c1e12', freckle: '#422212' },
  };

  const CLOTHING_PALETTES = {
    original:      { light: '#f6f4ee', base: '#e2ded3', shade: '#b7b1a4', trim: '#c7c1b3', inner: '#4c4948', innerDark: '#312f30' },
    darkNavy:      { light: '#486cb5', base: '#2c4887', shade: '#1a2c59', trim: '#6389d4', inner: '#4c4948', innerDark: '#2c2b30' },
    militaryGreen: { light: '#738f5e', base: '#516942', shade: '#334529', trim: '#89a672', inner: '#494745', innerDark: '#2f2e2d' },
    woodyBrown:    { light: '#b88c62', base: '#916742', shade: '#634329', trim: '#cca277', inner: '#4e4844', innerDark: '#332e2b' },
    salmonPink:    { light: '#ffb8b5', base: '#f08e8d', shade: '#c26063', trim: '#ffd0cc', inner: '#4f4a4b', innerDark: '#343031' },
  };

  const HAIR_PALETTES = {
    darkBrown: { light: '#5c3c28', base: '#3b2417', shade: '#22130c' },
    brown:     { light: '#94623d', base: '#6e4527', shade: '#472a16' },
    blond:     { light: '#ffe88a', base: '#e8c14d', shade: '#b58b28' },
    ruivo:     { light: '#eb7a3b', base: '#c44d1e', shade: '#872b0f' },
    purple:    { light: '#b36cf2', base: '#7e3bc2', shade: '#4d1e85' },
    white:     { light: '#ffffff', base: '#dde3eb', shade: '#a4b0bf' },
    green:     { light: '#6fd468', base: '#3ca33c', shade: '#1f6925' },
    pink:      { light: '#ff96cf', base: '#e35ea6', shade: '#a63372' },
  };

  const EYE_PALETTES = {
    black:  '#1b1a24',
    brown:  '#6b3c1f',
    blue:   '#2d8cf0',
    green:  '#2ea85a',
    yellow: '#e3b324',
    pink:   '#e65c9c',
  };

  const LIP_COLORS = {
    red:  '#c7323c',
    plum: '#7a2b5e',
  };

  const ELEMENT_GEMS = {
    fire:  '#ff6b35',
    water: '#42c9ff',
    grass: '#77d353',
    tame:  '#f2dc6d',
  };

  const OUTLINE = '#1b141a';
  const GOLD_LIGHT = '#fae084';
  const GOLD_BASE = '#d9a742';
  const BELT_BASE = '#8a5d3b';
  const BELT_DARK = '#593922';
  const BOOT_LIGHT = '#876246';
  const BOOT_BASE = '#664631';
  const BOOT_DARK = '#422b1d';
  const GLOVE_BASE = '#3d3330';
  const GLOVE_DARK = '#241d1c';

  function normalizeAppearance(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      skin: SKIN_PALETTES[src.skin] ? src.skin : DEFAULT_APPEARANCE.skin,
      clothing: CLOTHING_PALETTES[src.clothing] ? src.clothing : DEFAULT_APPEARANCE.clothing,
      eyes: ['round', 'mid', 'narrow', 'frown'].includes(src.eyes) ? src.eyes : DEFAULT_APPEARANCE.eyes,
      eyeColor: EYE_PALETTES[src.eyeColor] ? src.eyeColor : DEFAULT_APPEARANCE.eyeColor,
      mouth: ['thin-smile', 'thin-straight', 'thick-smile', 'thick-straight', 'narrow'].includes(src.mouth)
        ? src.mouth
        : DEFAULT_APPEARANCE.mouth,
      mouthColor: ['skin', 'red', 'plum'].includes(src.mouthColor) ? src.mouthColor : DEFAULT_APPEARANCE.mouthColor,
      freckles: src.freckles === true,
      hair: [
        'moicano', 'curly-short', 'coil', 'militar', 'side-part', 'chanel',
        'bob', 'straight-long', 'curly-long', 'ponytail', 'dreads', 'blackpower',
      ].includes(src.hair) ? src.hair : DEFAULT_APPEARANCE.hair,
      hairColor: HAIR_PALETTES[src.hairColor] ? src.hairColor : DEFAULT_APPEARANCE.hairColor,
    };
  }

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

  function addOutline(grid) {
    const copy = grid.map(row => row.slice());
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (copy[y][x]) continue;
        let touches = false;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H && copy[ny][nx]) {
            touches = true;
            break;
          }
        }
        if (touches) grid[y][x] = OUTLINE;
      }
    }
  }

  function drawBackHair(grid, hair, pal, hx, hy, swing) {
    if (hair === 'straight-long') {
      fillRectPx(grid, hx - 3 + swing, hy + 4, 4, 14, pal.shade);
      fillRectPx(grid, hx - 2 + swing, hy + 3, 3, 13, pal.base);
      fillRectPx(grid, hx - 2 + swing, hy + 5, 1, 9, pal.light);
    } else if (hair === 'curly-long') {
      for (let row = 0; row < 14; row++) {
        const wave = (row % 3 === 0 ? -1 : 0) + swing;
        fillRectPx(grid, hx - 3 + wave, hy + 3 + row, 4, 2, row % 2 === 0 ? pal.base : pal.shade);
        if (row % 3 === 1) setPx(grid, hx - 2 + wave, hy + 3 + row, pal.light);
      }
    } else if (hair === 'ponytail') {
      const tailX = hx - 4 + swing;
      const tailY = hy + 2 + (swing < 0 ? -1 : 0);
      setPx(grid, hx - 1, hy + 3, GOLD_BASE); // hair tie
      fillRectPx(grid, tailX, tailY, 3, 4, pal.base);
      fillRectPx(grid, tailX - 1, tailY + 2, 3, 6, pal.base);
      fillRectPx(grid, tailX - 1, tailY + 5, 2, 5, pal.shade);
      setPx(grid, tailX, tailY + 1, pal.light);
      setPx(grid, tailX, tailY + 4, pal.light);
    } else if (hair === 'dreads') {
      const locs = [hx - 3, hx - 1, hx + 1];
      for (let i = 0; i < locs.length; i++) {
        const lx = locs[i] + (i === 0 ? swing : 0);
        const len = 13 + (i % 2) * 2;
        for (let r = 0; r < len; r++) {
          setPx(grid, lx, hy + 4 + r, r % 2 === 0 ? pal.base : pal.shade);
          if (i < 2) setPx(grid, lx + 1, hy + 4 + r, r % 3 === 0 ? pal.light : pal.shade);
        }
      }
    } else if (hair === 'blackpower') {
      fillRectPx(grid, hx - 3, hy - 4, 15, 11, pal.base);
      fillRectPx(grid, hx - 2, hy - 5, 13, 12, pal.base);
      fillRectPx(grid, hx - 4, hy - 2, 16, 7, pal.base);
      // Textured afro shading
      for (let y = hy - 4; y <= hy + 6; y += 2) {
        for (let x = hx - 3; x <= hx + 10; x += 3) {
          setPx(grid, x, y, y < hy ? pal.light : pal.shade);
        }
      }
    } else if (hair === 'bob') {
      fillRectPx(grid, hx - 2, hy + 2, 3, 9, pal.shade);
      fillRectPx(grid, hx - 1, hy + 2, 2, 8, pal.base);
    } else if (hair === 'chanel') {
      fillRectPx(grid, hx - 2, hy + 2, 2, 9, pal.base);
      setPx(grid, hx - 2, hy + 10, pal.shade);
    }
  }

  function drawFrontHair(grid, hair, pal, hx, hy, swing) {
    if (hair === 'moicano') {
      // Mohawk crest on top + shaved temple
      fillRectPx(grid, hx + 1, hy - 4, 6, 3, pal.base);
      fillRectPx(grid, hx + 2, hy - 5, 5, 2, pal.light);
      setPx(grid, hx + 7, hy - 3, pal.base);
      setPx(grid, hx + 8, hy - 2, pal.light);
      fillRectPx(grid, hx, hy - 1, 7, 2, pal.shade);
      fillRectPx(grid, hx - 1, hy + 1, 2, 4, pal.shade);
    } else if (hair === 'curly-short') {
      fillRectPx(grid, hx - 1, hy - 2, 10, 4, pal.base);
      fillRectPx(grid, hx, hy - 3, 8, 2, pal.light);
      setPx(grid, hx + 8, hy - 1, pal.base);
      setPx(grid, hx + 9, hy, pal.shade);
      fillRectPx(grid, hx - 1, hy + 1, 3, 4, pal.shade);
      setPx(grid, hx + 1, hy - 2, pal.shade);
      setPx(grid, hx + 4, hy - 2, pal.light);
      setPx(grid, hx + 6, hy - 1, pal.shade);
    } else if (hair === 'coil') {
      fillRectPx(grid, hx - 1, hy - 3, 10, 5, pal.base);
      fillRectPx(grid, hx - 2, hy - 1, 3, 5, pal.shade);
      for (let x = hx - 1; x <= hx + 8; x += 2) {
        setPx(grid, x, hy - 2, pal.light);
        setPx(grid, x + 1, hy - 1, pal.shade);
      }
      setPx(grid, hx + 8, hy + 1, pal.base);
    } else if (hair === 'militar') {
      fillRectPx(grid, hx, hy - 1, 9, 2, pal.base);
      fillRectPx(grid, hx + 1, hy - 2, 7, 1, pal.light);
      fillRectPx(grid, hx - 1, hy + 1, 2, 3, pal.shade);
    } else if (hair === 'side-part') {
      fillRectPx(grid, hx - 1, hy - 2, 10, 3, pal.base);
      fillRectPx(grid, hx + 1, hy - 2, 6, 1, pal.light);
      setPx(grid, hx + 6, hy + 1, pal.base);
      setPx(grid, hx + 7, hy + 1, pal.light);
      setPx(grid, hx + 8, hy + 2, pal.shade);
      fillRectPx(grid, hx - 1, hy + 1, 2, 4, pal.shade);
    } else if (hair === 'chanel') {
      fillRectPx(grid, hx - 1, hy - 2, 10, 4, pal.base);
      fillRectPx(grid, hx + 1, hy - 2, 7, 1, pal.light);
      // Neat straight front-side strand & bangs
      fillRectPx(grid, hx + 8, hy + 1, 2, 9, pal.base);
      setPx(grid, hx + 8, hy + 9, pal.shade);
      fillRectPx(grid, hx, hy + 1, 2, 8, pal.base);
    } else if (hair === 'bob') {
      fillRectPx(grid, hx - 2, hy - 2, 11, 4, pal.base);
      fillRectPx(grid, hx, hy - 3, 8, 2, pal.light);
      fillRectPx(grid, hx + 8, hy + 1, 2, 7, pal.base);
      setPx(grid, hx + 7, hy + 8, pal.shade);
      fillRectPx(grid, hx - 1, hy + 1, 2, 7, pal.base);
    } else if (hair === 'straight-long') {
      fillRectPx(grid, hx - 1, hy - 2, 10, 3, pal.base);
      fillRectPx(grid, hx + 1, hy - 2, 7, 1, pal.light);
      fillRectPx(grid, hx, hy + 1, 2, 6, pal.base);
      setPx(grid, hx + 8, hy + 1, pal.base);
      setPx(grid, hx + 8, hy + 2, pal.shade);
    } else if (hair === 'curly-long') {
      fillRectPx(grid, hx - 1, hy - 2, 10, 4, pal.base);
      fillRectPx(grid, hx, hy - 3, 8, 2, pal.light);
      setPx(grid, hx + 2, hy - 1, pal.shade);
      setPx(grid, hx + 6, hy - 1, pal.shade);
      fillRectPx(grid, hx - 1, hy + 1, 2, 7, pal.base);
      setPx(grid, hx + 8, hy + 1, pal.base);
    } else if (hair === 'ponytail') {
      fillRectPx(grid, hx - 1, hy - 2, 10, 3, pal.base);
      fillRectPx(grid, hx + 1, hy - 2, 7, 1, pal.light);
      fillRectPx(grid, hx - 1, hy + 1, 2, 4, pal.shade);
      setPx(grid, hx + 7, hy + 1, pal.base);
    } else if (hair === 'dreads') {
      fillRectPx(grid, hx - 1, hy - 2, 10, 3, pal.base);
      for (let x = hx; x <= hx + 8; x += 2) {
        setPx(grid, x, hy - 2, pal.light);
        setPx(grid, x, hy + 1, pal.shade);
      }
      fillRectPx(grid, hx - 1, hy + 1, 2, 10, pal.base);
      setPx(grid, hx - 1, hy + 4, pal.shade);
      setPx(grid, hx - 1, hy + 8, pal.shade);
    } else if (hair === 'blackpower') {
      // Crown fringe over forehead
      fillRectPx(grid, hx - 1, hy - 1, 10, 2, pal.base);
      setPx(grid, hx + 2, hy - 1, pal.light);
      setPx(grid, hx + 6, hy - 1, pal.shade);
    }
    // Slight wind flicker on bangs during sprint/jump
    if (swing !== 0 && (hair === 'side-part' || hair === 'ponytail')) {
      setPx(grid, hx + 8, hy - 1, pal.light);
    }
  }

  function buildPoseGrid(rawAppearance, anim = 'idle', frame = 0, element = 'fire') {
    const app = normalizeAppearance(rawAppearance);
    const skin = SKIN_PALETTES[app.skin];
    const cloth = CLOTHING_PALETTES[app.clothing];
    const hairPal = HAIR_PALETTES[app.hairColor];
    const iris = EYE_PALETTES[app.eyeColor];
    const gem = ELEMENT_GEMS[element] || ELEMENT_GEMS.fire;

    const grid = createGrid();

    // Animation offsets
    const f = ((frame % 4) + 4) % 4;
    let bodyY = 0;
    let headBob = 0;
    let capeBillow = 0;
    let hairSwing = 0;

    if (anim === 'idle') {
      bodyY = (f % 2 === 1) ? 1 : 0;
      headBob = bodyY;
    } else if (anim === 'run') {
      bodyY = (f === 1 || f === 3) ? -1 : 0;
      headBob = bodyY;
      capeBillow = (f === 0 || f === 2) ? -2 : -1;
      hairSwing = -1;
    } else if (anim === 'jump') {
      bodyY = -2;
      headBob = -2;
      capeBillow = -2;
      hairSwing = -1;
    } else if (anim === 'fall') {
      bodyY = -1;
      headBob = -1;
      capeBillow = -3;
      hairSwing = -1;
    } else if (anim === 'cast') {
      bodyY = 0;
      headBob = 0;
      capeBillow = -2;
      hairSwing = -1;
    } else if (anim === 'hurt') {
      bodyY = -1;
      headBob = -1;
      capeBillow = -2;
    }

    const hx = 8;
    const hy = 7 + headBob;
    const ty = 16 + bodyY;

    // 1. Back hair (behind cloak/head)
    drawBackHair(grid, app.hair, hairPal, hx, hy, hairSwing);

    // 2. Flowing back cloak cape
    const capeTop = ty + 1;
    for (let r = 0; r < 10; r++) {
      const flare = Math.round((r / 9) * capeBillow) - (r > 5 ? 1 : 0);
      const lift = anim === 'fall' && r > 5 ? -1 : 0;
      const cx = 6 + flare;
      const cy = capeTop + r + lift;
      fillRectPx(grid, cx, cy, 5, 1, r < 3 ? cloth.shade : cloth.base);
      setPx(grid, cx, cy, cloth.shade);
      if (r === 8 || r === 9) setPx(grid, cx + 1, cy, cloth.trim);
    }

    // 3. Legs & Brown Boots (Mario-style poses!)
    const drawBoot = (bx, by, stepLift = 0) => {
      fillRectPx(grid, bx, by - 2 - stepLift, 3, 2, cloth.innerDark);
      fillRectPx(grid, bx, by - stepLift, 3, 3, BOOT_BASE);
      setPx(grid, bx + 2, by + 1 - stepLift, BOOT_LIGHT);
      setPx(grid, bx + 3, by + 2 - stepLift, BOOT_BASE);
      fillRectPx(grid, bx, by + 2 - stepLift, 4, 1, BOOT_DARK);
      setPx(grid, bx + 1, by - stepLift, GOLD_BASE); // boot strap buckle
    };

    if (anim === 'run') {
      if (f === 0) {
        drawBoot(7, 28, 1);  // back leg kicked back
        drawBoot(14, 28, 0); // front leg forward
      } else if (f === 1) {
        drawBoot(9, 28, 0);
        drawBoot(13, 27, 1);
      } else if (f === 2) {
        drawBoot(13, 28, 1);
        drawBoot(8, 28, 0);
      } else {
        drawBoot(11, 28, 0);
        drawBoot(10, 27, 1);
      }
    } else if (anim === 'jump') {
      drawBoot(7, 28, 0);  // trailing leg
      drawBoot(14, 26, 1); // front knee tucked up Mario style!
    } else if (anim === 'fall') {
      drawBoot(8, 27, 0);
      drawBoot(14, 27, 0);
    } else if (anim === 'cast') {
      drawBoot(8, 28, 0);
      drawBoot(14, 28, 0);
    } else {
      // idle
      drawBoot(8, 28, 0);
      drawBoot(13, 28, 0);
    }

    // 4. Inner dark tunic + front cloak panels
    fillRectPx(grid, 9, ty + 1, 7, 9, cloth.inner);
    fillRectPx(grid, 11, ty + 2, 2, 8, cloth.innerDark);

    // Left & right open cloak lapels
    fillRectPx(grid, 7, ty + 1, 4, 9, cloth.base);
    fillRectPx(grid, 7, ty + 2, 1, 8, cloth.light);
    fillRectPx(grid, 14, ty + 2, 3, 7, cloth.base);
    setPx(grid, 15, ty + 8, cloth.trim);
    setPx(grid, 8, ty + 9, cloth.trim);

    // Draped hood collar around shoulders
    fillRectPx(grid, 6, ty, 12, 3, cloth.base);
    fillRectPx(grid, 7, ty, 10, 1, cloth.light);
    fillRectPx(grid, 6, ty + 2, 3, 2, cloth.shade);
    fillRectPx(grid, 15, ty + 2, 3, 2, cloth.shade);

    // Gold cloak clasp at collar
    fillRectPx(grid, 12, ty + 1, 2, 2, GOLD_BASE);
    setPx(grid, 12, ty + 1, GOLD_LIGHT);

    // Leather belt, gold buckle & side pouch
    fillRectPx(grid, 9, ty + 6, 7, 1, BELT_BASE);
    fillRectPx(grid, 12, ty + 6, 2, 1, GOLD_LIGHT);
    fillRectPx(grid, 8, ty + 7, 2, 2, BELT_BASE);
    setPx(grid, 8, ty + 8, BELT_DARK);

    // 5. Head & Neck
    fillRectPx(grid, 11, hy + 8, 3, 2, skin.shade); // neck
    fillRectPx(grid, hx, hy, 9, 8, skin.base);
    fillRectPx(grid, hx + 1, hy - 1, 7, 9, skin.base);
    // Shading & highlight on cheek/forehead
    fillRectPx(grid, hx, hy + 1, 1, 6, skin.shade);
    fillRectPx(grid, hx + 1, hy + 7, 6, 1, skin.shade);
    setPx(grid, hx + 6, hy + 1, skin.light);
    setPx(grid, hx + 7, hy + 2, skin.light);
    // Ear
    setPx(grid, hx - 1, hy + 4, skin.base);
    setPx(grid, hx - 1, hy + 5, skin.shade);

    // 6. Eyes (shape + iris color)
    const eyeY = hy + 3;
    const drawEye = (ex) => {
      if (app.eyes === 'round') {
        fillRectPx(grid, ex, eyeY, 2, 2, '#ffffff');
        setPx(grid, ex + 1, eyeY, iris);
        setPx(grid, ex + 1, eyeY + 1, iris);
      } else if (app.eyes === 'narrow') {
        setPx(grid, ex, eyeY + 1, '#ffffff');
        setPx(grid, ex + 1, eyeY + 1, iris);
        setPx(grid, ex, eyeY, skin.shade);
        setPx(grid, ex + 1, eyeY, OUTLINE);
      } else if (app.eyes === 'frown') {
        setPx(grid, ex, eyeY + 1, '#ffffff');
        setPx(grid, ex + 1, eyeY + 1, iris);
        // Determined brow slant
        setPx(grid, ex, eyeY, hairPal.shade);
        setPx(grid, ex + 1, eyeY, OUTLINE);
      } else {
        // mid
        setPx(grid, ex, eyeY, '#ffffff');
        setPx(grid, ex, eyeY + 1, '#ffffff');
        setPx(grid, ex + 1, eyeY, iris);
        setPx(grid, ex + 1, eyeY + 1, iris);
      }
    };
    drawEye(hx + 2);
    drawEye(hx + 6);

    // 7. Freckles
    if (app.freckles) {
      setPx(grid, hx + 1, hy + 5, skin.freckle);
      setPx(grid, hx + 4, hy + 5, skin.freckle);
      setPx(grid, hx + 8, hy + 5, skin.freckle);
    }

    // 8. Mouth (style + lip color)
    const lip = app.mouthColor === 'skin' ? skin.mouth : (LIP_COLORS[app.mouthColor] || skin.mouth);
    const my = hy + 6;
    if (app.mouth === 'thin-smile') {
      setPx(grid, hx + 4, my, lip);
      setPx(grid, hx + 5, my, lip);
      setPx(grid, hx + 6, my - 1, lip);
    } else if (app.mouth === 'thick-smile') {
      fillRectPx(grid, hx + 4, my, 3, 1, lip);
      setPx(grid, hx + 5, my + 1, lip);
      setPx(grid, hx + 6, my - 1, lip);
    } else if (app.mouth === 'thick-straight') {
      fillRectPx(grid, hx + 4, my, 3, 2, lip);
    } else if (app.mouth === 'narrow') {
      setPx(grid, hx + 5, my, lip);
      setPx(grid, hx + 6, my, lip);
    } else {
      // thin-straight
      fillRectPx(grid, hx + 4, my, 3, 1, lip);
    }

    // 9. Front hair (bangs, crown, sides)
    drawFrontHair(grid, app.hair, hairPal, hx, hy, hairSwing);

    // 10. Front Arm, Glove & Elemental Gem (animated per pose!)
    if (anim === 'cast') {
      // Extended casting arm + glowing spell gem
      fillRectPx(grid, 14, ty + 3, 4, 2, cloth.base);
      fillRectPx(grid, 18, ty + 2, 3, 3, GLOVE_BASE);
      setPx(grid, 19, ty + 3, gem);
      setPx(grid, 20, ty + 2, GOLD_LIGHT);
      // Spell spark burst on cast frame
      if (f % 2 === 0) {
        setPx(grid, 22, ty + 2, gem);
        setPx(grid, 22, ty + 4, gem);
        setPx(grid, 21, ty + 3, '#ffffff');
      } else {
        setPx(grid, 22, ty + 3, '#ffffff');
        setPx(grid, 21, ty + 1, gem);
      }
    } else if (anim === 'jump') {
      // Raised arm Mario-style!
      fillRectPx(grid, 15, ty + 1, 2, 3, cloth.base);
      fillRectPx(grid, 16, ty - 1, 3, 2, GLOVE_BASE);
      setPx(grid, 17, ty - 1, gem);
    } else if (anim === 'run') {
      const armShift = (f === 0 || f === 1) ? 1 : -1;
      fillRectPx(grid, 14 + armShift, ty + 3, 3, 2, cloth.base);
      fillRectPx(grid, 16 + armShift, ty + 4, 2, 2, GLOVE_BASE);
      setPx(grid, 17 + armShift, ty + 4, gem);
    } else {
      // Idle / fall: glove across chest with glowing gem
      fillRectPx(grid, 13, ty + 3, 3, 2, cloth.base);
      fillRectPx(grid, 14, ty + 4, 3, 2, GLOVE_BASE);
      setPx(grid, 15, ty + 4, gem);
      setPx(grid, 14, ty + 5, GLOVE_DARK);
    }

    // 11. Crisp pixel-art dark outline
    addOutline(grid);

    return grid;
  }

  // Offscreen sprite cache for blazing-fast 60fps Canvas gameplay
  const frameCache = new Map();

  function cacheKey(appearance, anim, frame, element) {
    const a = normalizeAppearance(appearance);
    return `${a.skin}|${a.clothing}|${a.eyes}|${a.eyeColor}|${a.mouth}|${a.mouthColor}|${a.freckles ? 1 : 0}|${a.hair}|${a.hairColor}|${anim}|${frame % 4}|${element}`;
  }

  function getCachedCanvas(appearance, anim, frame, element) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const key = cacheKey(appearance, anim, frame, element);
    const existing = frameCache.get(key);
    if (existing) return existing;

    if (frameCache.size > 400) frameCache.clear();

    const grid = buildPoseGrid(appearance, anim, frame, element);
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
    frameCache.set(key, off);
    return off;
  }

  function drawPixelWizard(targetCtx, appearance, opts = {}) {
    const {
      x = 0,
      y = 0,
      scale = 2,
      facing = 1,
      anim = 'idle',
      frame = 0,
      element = 'fire',
    } = opts;

    const drawW = GRID_W * scale;
    const drawH = GRID_H * scale;
    const cached = getCachedCanvas(appearance, anim, frame, element);

    targetCtx.save();
    targetCtx.imageSmoothingEnabled = false;

    if (facing < 0) {
      targetCtx.translate(Math.round(x + drawW), Math.round(y));
      targetCtx.scale(-1, 1);
    } else {
      targetCtx.translate(Math.round(x), Math.round(y));
    }

    if (cached && typeof targetCtx.drawImage === 'function') {
      targetCtx.drawImage(cached, 0, 0, drawW, drawH);
    } else {
      const grid = buildPoseGrid(appearance, anim, frame, element);
      for (let py = 0; py < GRID_H; py++) {
        for (let px = 0; px < GRID_W; px++) {
          const c = grid[py][px];
          if (c) {
            targetCtx.fillStyle = c;
            targetCtx.fillRect(px * scale, py * scale, scale, scale);
          }
        }
      }
    }

    targetCtx.restore();
  }

  const api = {
    GRID_W,
    GRID_H,
    DEFAULT_APPEARANCE,
    SKIN_PALETTES,
    CLOTHING_PALETTES,
    HAIR_PALETTES,
    EYE_PALETTES,
    normalizeAppearance,
    buildPoseGrid,
    drawPixelWizard,
    clearCache() {
      frameCache.clear();
    },
  };

  if (typeof window !== 'undefined') window.PixelWizard = api;
  if (typeof globalThis !== 'undefined') globalThis.PixelWizard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
