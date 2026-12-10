(() => {
  const TILE = 32;
  const GROUND_ROW = 17; // y = 544 (3 rows of ground down to 640)

  function groundSegment(colStart, colEnd, row = GROUND_ROW) {
    return {
      kind: 'ground',
      solid: true,
      oneWay: false,
      x: colStart * TILE,
      y: row * TILE,
      w: (colEnd - colStart) * TILE,
      h: (20 - row) * TILE,
    };
  }

  function brick(col, row, breakable = true) {
    return {
      kind: 'brick',
      solid: true,
      oneWay: false,
      breakable,
      x: col * TILE,
      y: row * TILE,
      w: TILE,
      h: TILE,
      bumpY: 0,
      bumpVel: 0,
      broken: false,
    };
  }

  function qBlock(col, row, reward = 'coin', rewardElement = null) {
    return {
      kind: 'question',
      solid: true,
      oneWay: false,
      x: col * TILE,
      y: row * TILE,
      w: TILE,
      h: TILE,
      reward,
      rewardElement,
      used: false,
      bumpY: 0,
      bumpVel: 0,
    };
  }

  function platform(colStart, colCount, row, style = 'wood') {
    return {
      kind: 'platform',
      style,
      solid: true,
      oneWay: true,
      x: colStart * TILE,
      y: row * TILE,
      w: colCount * TILE,
      h: 16,
    };
  }

  function pipe(col, topRow) {
    const heightTiles = GROUND_ROW - topRow;
    return {
      kind: 'pipe',
      solid: true,
      oneWay: false,
      x: col * TILE,
      y: topRow * TILE,
      w: TILE * 2,
      h: heightTiles * TILE,
    };
  }

  function stoneStairs(colStart, steps, ascending = true) {
    const list = [];
    for (let i = 0; i < steps; i++) {
      const h = ascending ? i + 1 : steps - i;
      for (let r = 0; r < h; r++) {
        list.push({
          kind: 'stone',
          solid: true,
          oneWay: false,
          x: (colStart + i) * TILE,
          y: (GROUND_ROW - 1 - r) * TILE,
          w: TILE,
          h: TILE,
        });
      }
    }
    return list;
  }

  function coinLine(colStart, row, count, stepCols = 1) {
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({ x: (colStart + i * stepCols) * TILE + 8, y: row * TILE + 8 });
    }
    return list;
  }

  function coinArc(colCenter, rowBase, count = 5, arcHeight = 2.2) {
    const list = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1..1
      const col = colCenter + t * 2.2;
      const row = rowBase - (1 - t * t) * arcHeight;
      list.push({ x: Math.round(col * TILE + 8), y: Math.round(row * TILE + 8) });
    }
    return list;
  }

  function buildWorld1() {
    const blocks = [
      // Ground sections with classic Mario jump gaps
      groundSegment(0, 28),
      groundSegment(31, 56),
      groundSegment(60, 88),
      groundSegment(91, 122),

      // Intro ?-blocks and bricks (classic World 1-1 rhythm!)
      qBlock(10, 13, 'coin'),
      brick(14, 13),
      qBlock(15, 13, 'energy'),
      brick(16, 13),
      qBlock(17, 13, 'upgrade', 'fire'),
      brick(18, 13),
      qBlock(16, 9, 'coin'),

      // Tree-stump pipes
      pipe(22, 15),
      pipe(34, 14),

      // Elevated branch platform over gap 1
      platform(28, 3, 14, 'branch'),

      // Second section: platforming + magic blocks
      brick(40, 13),
      qBlock(41, 13, 'shield', 'fire'),
      brick(42, 13),
      platform(44, 5, 11, 'branch'),
      qBlock(46, 7, 'energy'),
      brick(50, 13),
      qBlock(51, 13, 'potion'),
      brick(52, 13),

      // Gap 2 with mid-air stepping platform
      platform(57, 2, 14, 'wood'),

      // Third section: multi-tier ledges & tame charm
      pipe(63, 15),
      platform(67, 4, 13, 'branch'),
      platform(72, 4, 10, 'branch'),
      qBlock(74, 6, 'charm'),
      brick(78, 13),
      qBlock(79, 13, 'energy'),
      brick(80, 13),
      qBlock(81, 13, 'union', 'water'),
      brick(82, 13),

      // Classic Mario pyramid stairs before the flagpole!
      ...stoneStairs(95, 5, true),
      brick(103, 12),
      qBlock(104, 12, 'ace'),
      brick(105, 12),
      ...stoneStairs(107, 4, true),
    ];

    const coins = [
      ...coinLine(6, 15, 3),
      ...coinArc(29.5, 13, 5, 2.0),
      ...coinLine(44.5, 9.5, 4),
      ...coinArc(58, 12.5, 5, 2.2),
      ...coinLine(67.5, 11.5, 3),
      ...coinLine(72.5, 8.5, 3),
      ...coinArc(89.5, 14, 5, 2.2),
      ...coinLine(95, 10, 4),
    ];

    const enemies = [
      { type: 'grass', x: 13 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'water', x: 20 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 27 * TILE, y: 11 * TILE },
      { type: 'grass', x: 38 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'water', x: 46 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 53 * TILE, y: 10 * TILE },
      { type: 'grass', x: 66 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'water', x: 74 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 82 * TILE, y: 10 * TILE },
      { type: 'grass', x: 93 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'water', x: 102 * TILE, y: (GROUND_ROW - 1) * TILE },
    ];

    const decor = [
      { kind: 'bush', x: 4 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 8 * TILE, y: GROUND_ROW * TILE },
      { kind: 'bush', x: 19 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 36 * TILE, y: GROUND_ROW * TILE },
      { kind: 'bush', x: 48 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 65 * TILE, y: GROUND_ROW * TILE },
      { kind: 'lodge', x: 84 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 92 * TILE, y: GROUND_ROW * TILE },
      { kind: 'shrine', x: 117 * TILE, y: GROUND_ROW * TILE },
    ];

    return {
      id: 1,
      code: '1-1',
      name: 'Sunlit Wildwood',
      subtitle: 'Jump, stomp, cast spells, and tame elemental allies on your way to the Shrine!',
      theme: 'day',
      width: 122 * TILE,
      height: 20 * TILE,
      spawn: { x: 3 * TILE, y: (GROUND_ROW - 2) * TILE },
      goalX: 114 * TILE,
      goalTopY: 8 * TILE,
      goalBottomY: GROUND_ROW * TILE,
      blocks,
      coins,
      enemies,
      decor,
    };
  }

  function buildWorld2() {
    const blocks = [
      groundSegment(0, 18),
      groundSegment(22, 42),
      groundSegment(47, 68),
      groundSegment(74, 96),
      groundSegment(101, 130),

      // Canopy bridges & upper sky route
      platform(12, 4, 13, 'branch'),
      qBlock(14, 9, 'energy'),
      platform(18, 4, 14, 'wood'),

      brick(25, 13),
      qBlock(26, 13, 'upgrade', 'water'),
      brick(27, 13),
      platform(29, 5, 10, 'branch'),
      qBlock(31, 6, 'shield', 'water'),
      pipe(36, 14),

      // Wide canopy chasm with layered branch platforms
      platform(42, 4, 14, 'branch'),
      platform(44, 4, 10, 'branch'),
      qBlock(45, 6, 'coin'),

      brick(51, 13),
      qBlock(52, 13, 'potion'),
      brick(53, 13),
      qBlock(54, 13, 'energy'),
      platform(56, 5, 12, 'wood'),
      platform(62, 4, 9, 'branch'),
      qBlock(64, 5, 'charm'),

      // Double bridge jump
      platform(69, 4, 14, 'wood'),
      platform(71, 3, 11, 'branch'),

      // Enemy gauntlet & upper bonus blocks
      pipe(77, 14),
      brick(82, 13),
      qBlock(83, 13, 'union', 'grass'),
      brick(84, 13),
      qBlock(85, 13, 'energy'),
      brick(86, 13),
      platform(88, 5, 11, 'branch'),
      qBlock(90, 7, 'ace'),

      // Final chasm crossing
      platform(97, 3, 14, 'wood'),

      // Stairs to Shrine Flagpole
      ...stoneStairs(108, 6, true),
      qBlock(116, 11, 'potion'),
      ...stoneStairs(117, 4, true),
    ];

    const coins = [
      ...coinLine(12.5, 11.5, 3),
      ...coinArc(20, 12.5, 5, 2.0),
      ...coinLine(29.5, 8.5, 4),
      ...coinArc(44.5, 8.5, 5, 1.8),
      ...coinLine(56.5, 10.5, 4),
      ...coinLine(62.5, 7.5, 3),
      ...coinArc(71, 9.5, 5, 2.0),
      ...coinLine(88.5, 9.5, 4),
      ...coinArc(98.5, 12, 5, 2.2),
    ];

    const enemies = [
      { type: 'water', x: 11 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 19 * TILE, y: 10 * TILE },
      { type: 'grass', x: 26 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'water', x: 33 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 44 * TILE, y: 8 * TILE },
      { type: 'grass', x: 52 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'water', x: 60 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 68 * TILE, y: 9 * TILE },
      { type: 'grass', x: 80 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'water', x: 87 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 94 * TILE, y: 9 * TILE },
      { type: 'grass', x: 104 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'water', x: 107 * TILE, y: (GROUND_ROW - 1) * TILE },
    ];

    const decor = [
      { kind: 'tree', x: 5 * TILE, y: GROUND_ROW * TILE },
      { kind: 'lodge', x: 28 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 40 * TILE, y: GROUND_ROW * TILE },
      { kind: 'bush', x: 50 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 65 * TILE, y: GROUND_ROW * TILE },
      { kind: 'lodge', x: 81 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 94 * TILE, y: GROUND_ROW * TILE },
      { kind: 'shrine', x: 126 * TILE, y: GROUND_ROW * TILE },
    ];

    return {
      id: 2,
      code: '1-2',
      name: 'Misty Canopy',
      subtitle: 'Leap across ancient tree bridges and master charged spells in the emerald canopy.',
      theme: 'canopy',
      width: 130 * TILE,
      height: 20 * TILE,
      spawn: { x: 3 * TILE, y: (GROUND_ROW - 2) * TILE },
      goalX: 123 * TILE,
      goalTopY: 8 * TILE,
      goalBottomY: GROUND_ROW * TILE,
      blocks,
      coins,
      enemies,
      decor,
    };
  }

  function buildWorld3() {
    const blocks = [
      groundSegment(0, 22),
      groundSegment(26, 52),
      groundSegment(57, 84),
      groundSegment(89, 138),

      // Fortress entry battlements
      brick(10, 13),
      qBlock(11, 13, 'energy'),
      brick(12, 13),
      qBlock(13, 13, 'upgrade', 'grass'),
      pipe(17, 14),
      platform(22, 4, 13, 'wood'),

      // Mid-fortress tiers
      platform(30, 5, 13, 'wood'),
      platform(36, 5, 10, 'wood'),
      qBlock(38, 6, 'shield', 'grass'),
      brick(42, 13),
      qBlock(43, 13, 'potion'),
      brick(44, 13),
      qBlock(45, 13, 'energy'),
      pipe(49, 14),

      // Chasm bridges
      platform(53, 3, 14, 'wood'),
      platform(55, 3, 11, 'wood'),

      // Village ruins & powerups
      brick(62, 13),
      qBlock(63, 13, 'charm'),
      brick(64, 13),
      platform(68, 6, 12, 'wood'),
      qBlock(70, 8, 'union', 'fire'),
      qBlock(72, 8, 'energy'),
      brick(77, 13),
      qBlock(78, 13, 'potion'),
      brick(79, 13),

      // Bridge into Boss Arena!
      platform(85, 3, 14, 'wood'),
      ...stoneStairs(92, 4, true),

      // Boss arena battle platforms (for dodging & stomping the Wildwood Guardian!)
      platform(100, 4, 13, 'wood'),
      qBlock(102, 9, 'energy'),
      platform(108, 5, 11, 'wood'),
      qBlock(110, 7, 'ace'),
      platform(116, 4, 13, 'wood'),
      qBlock(118, 9, 'potion'),

      // Final victory steps
      ...stoneStairs(125, 4, true),
    ];

    const coins = [
      ...coinLine(6, 15, 3),
      ...coinArc(24, 11.5, 5, 2.0),
      ...coinLine(30.5, 11.5, 4),
      ...coinLine(36.5, 8.5, 4),
      ...coinArc(54.5, 9.5, 5, 2.0),
      ...coinLine(68.5, 10.5, 5),
      ...coinArc(86.5, 12.5, 5, 2.0),
      ...coinLine(108.5, 9.5, 4),
    ];

    const enemies = [
      { type: 'grass', x: 14 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 21 * TILE, y: 10 * TILE },
      { type: 'water', x: 31 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'grass', x: 39 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 47 * TILE, y: 9 * TILE },
      { type: 'water', x: 60 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'grass', x: 68 * TILE, y: (GROUND_ROW - 1) * TILE },
      { type: 'fire',  x: 75 * TILE, y: 9 * TILE },
      { type: 'water', x: 82 * TILE, y: (GROUND_ROW - 1) * TILE },
      // Giant Wildwood Guardian Boss defending the final Shrine!
      { type: 'fire',  x: 112 * TILE, y: (GROUND_ROW - 2) * TILE, boss: true, name: 'Wildwood Guardian' },
    ];

    const decor = [
      { kind: 'lodge', x: 5 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 15 * TILE, y: GROUND_ROW * TILE },
      { kind: 'lodge', x: 34 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 46 * TILE, y: GROUND_ROW * TILE },
      { kind: 'lodge', x: 65 * TILE, y: GROUND_ROW * TILE },
      { kind: 'tree', x: 80 * TILE, y: GROUND_ROW * TILE },
      { kind: 'shrine', x: 134 * TILE, y: GROUND_ROW * TILE },
    ];

    return {
      id: 3,
      code: '1-3',
      name: 'Wildwood Fortress',
      subtitle: 'Brave the twilight lodges and defeat the Wildwood Guardian to claim the Grand Shrine!',
      theme: 'fortress',
      width: 138 * TILE,
      height: 20 * TILE,
      spawn: { x: 3 * TILE, y: (GROUND_ROW - 2) * TILE },
      goalX: 131 * TILE,
      goalTopY: 8 * TILE,
      goalBottomY: GROUND_ROW * TILE,
      blocks,
      coins,
      enemies,
      decor,
    };
  }

  function getLevel(levelNumber) {
    const n = Math.max(1, Math.floor(levelNumber || 1));
    if (n === 1) return buildWorld1();
    if (n === 2) return buildWorld2();
    if (n === 3) return buildWorld3();
    // World 4+: cycle themes with scaled challenge!
    const cycle = ((n - 1) % 3) + 1;
    const base = cycle === 1 ? buildWorld1() : cycle === 2 ? buildWorld2() : buildWorld3();
    base.id = n;
    base.code = `${Math.floor((n - 1) / 3) + 1}-${cycle}`;
    base.name = `${base.name} (Plus)`;
    return base;
  }

  const api = { TILE, GROUND_ROW, getLevel, buildWorld1, buildWorld2, buildWorld3 };
  if (typeof window !== 'undefined') window.WildLevels = api;
  if (typeof globalThis !== 'undefined') globalThis.WildLevels = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
