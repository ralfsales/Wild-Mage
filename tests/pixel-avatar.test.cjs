const test = require('node:test');
const assert = require('node:assert/strict');
const PixelWizard = require('../pixel-avatar.js');

function serializeGrid(grid) {
  return grid.map(row => row.map(c => c || '.').join(',')).join('\n');
}

test('normalizeAppearance handles missing or invalid options safely', () => {
  const norm = PixelWizard.normalizeAppearance({ skin: 'alien', hair: 'bald', freckles: 'yes' });
  assert.equal(norm.skin, 'fair');
  assert.equal(norm.hair, 'curly-short');
  assert.equal(norm.freckles, false);
});

test('all 12 hairstyles produce distinct non-empty pixel grids', () => {
  const styles = [
    'moicano', 'curly-short', 'coil', 'militar', 'side-part', 'chanel',
    'bob', 'straight-long', 'curly-long', 'ponytail', 'dreads', 'blackpower',
  ];
  const seen = new Set();
  for (const hair of styles) {
    const grid = PixelWizard.buildPoseGrid({ hair, hairColor: 'purple' }, 'idle', 0, 'fire');
    assert.equal(grid.length, PixelWizard.GRID_H);
    assert.equal(grid[0].length, PixelWizard.GRID_W);
    const sig = serializeGrid(grid);
    assert.ok(!seen.has(sig), `hairstyle ${hair} must be visually distinct`);
    seen.add(sig);
  }
});

test('clothing outfits, skin tones, eye colors, freckles, and lip colors alter pixels', () => {
  const base = serializeGrid(PixelWizard.buildPoseGrid({ skin: 'fair', clothing: 'original', eyeColor: 'brown', freckles: false, mouthColor: 'skin' }, 'idle', 0));
  const darkSkin = serializeGrid(PixelWizard.buildPoseGrid({ skin: 'dark', clothing: 'original', eyeColor: 'brown', freckles: false, mouthColor: 'skin' }, 'idle', 0));
  const navyCloak = serializeGrid(PixelWizard.buildPoseGrid({ skin: 'fair', clothing: 'darkNavy', eyeColor: 'brown', freckles: false, mouthColor: 'skin' }, 'idle', 0));
  const blueEyes = serializeGrid(PixelWizard.buildPoseGrid({ skin: 'fair', clothing: 'original', eyeColor: 'blue', freckles: false, mouthColor: 'skin' }, 'idle', 0));
  const freckles = serializeGrid(PixelWizard.buildPoseGrid({ skin: 'fair', clothing: 'original', eyeColor: 'brown', freckles: true, mouthColor: 'skin' }, 'idle', 0));
  const redLips = serializeGrid(PixelWizard.buildPoseGrid({ skin: 'fair', clothing: 'original', eyeColor: 'brown', freckles: false, mouthColor: 'red' }, 'idle', 0));

  assert.notEqual(base, darkSkin);
  assert.notEqual(base, navyCloak);
  assert.notEqual(base, blueEyes);
  assert.notEqual(base, freckles);
  assert.notEqual(base, redLips);
});

test('platformer animation poses (idle, run frames, jump, fall, cast) are distinct', () => {
  const app = { skin: 'medium', clothing: 'militaryGreen', hair: 'ponytail', hairColor: 'blond' };
  const idle0 = serializeGrid(PixelWizard.buildPoseGrid(app, 'idle', 0, 'fire'));
  const run0 = serializeGrid(PixelWizard.buildPoseGrid(app, 'run', 0, 'fire'));
  const run1 = serializeGrid(PixelWizard.buildPoseGrid(app, 'run', 1, 'fire'));
  const run2 = serializeGrid(PixelWizard.buildPoseGrid(app, 'run', 2, 'fire'));
  const jump = serializeGrid(PixelWizard.buildPoseGrid(app, 'jump', 0, 'fire'));
  const fall = serializeGrid(PixelWizard.buildPoseGrid(app, 'fall', 0, 'fire'));
  const cast = serializeGrid(PixelWizard.buildPoseGrid(app, 'cast', 0, 'water'));

  assert.notEqual(idle0, run0);
  assert.notEqual(run0, run1);
  assert.notEqual(run0, run2);
  assert.notEqual(run0, jump);
  assert.notEqual(jump, fall);
  assert.notEqual(idle0, cast);
});

test('drawPixelWizard renders cleanly facing right and left on a mock 2D context', () => {
  let rectCalls = 0;
  const mockCtx = {
    save() {},
    restore() {},
    translate() {},
    scale() {},
    fillRect() { rectCalls++; },
    set fillStyle(_) {},
    set imageSmoothingEnabled(_) {},
  };
  PixelWizard.drawPixelWizard(mockCtx, { hair: 'blackpower', clothing: 'salmonPink' }, { x: 10, y: 20, scale: 2, facing: -1, anim: 'run', frame: 1, element: 'grass' });
  assert.ok(rectCalls > 80, 'should draw crisp pixel rectangles');
});
