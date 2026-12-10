# Wild Mage

Wild Mage is a Mario-inspired 2D side-scrolling pixel-art platformer built with HTML, CSS, JavaScript, and HTML Canvas.

Customize your wizard, watch them transform into an animated pixel-art adventurer, leap across scrolling Wildwood worlds, stomp monsters, bump magic `?` blocks, cast Fire/Water/Grass spells, and tame elemental allies to fight beside you on your way to the Shrine Flagpole!

## Play Online

https://ralfsales.github.io/Wild-Mage/

## Features

- **Mario-style 2D Side-Scrolling Platforming**: Responsive running, variable-height jumping, coyote time, jump buffering, enemy stomping, head-bumping `?` blocks, breakable bricks, coin arcs, one-way branch platforms, pipes, and Shrine Flagpole stage clears
- **Customizable Animated Pixel-Art Wizard**: Customize skin tone, 12 hairstyles × 8 hair colors, 4 eye shapes × 6 iris colors, 5 mouth styles × 3 lip colors, freckles, and 5 hooded cloak outfits in `wizard-creator/` — previewed live as an animated pixel sprite and rendered in-game with `idle`, `run`, `jump`, `fall`, `cast`, and `hurt` animations
- **Three Handcrafted Worlds**:
  - **World 1-1 · Sunlit Wildwood** — Bright sky, rolling hills, `?` blocks, coin arcs, elemental creatures, and Shrine Flagpole
  - **World 1-2 · Misty Canopy** — Emerald twilight forest, elevated branch bridges, upper bonus paths, and tougher gaps
  - **World 1-3 · Wildwood Fortress** — Twilight ruins, wooden lodges, multi-tier platforms, and the **Wildwood Guardian** boss guarding the Grand Shrine
- **Elemental Combat & Taming**: Water > Fire > Grass > Water, soft forward aim-assist, charged area moves powered by violet energy orbs (up to 5 stored), and tamed allies that run, jump, or fly beside you
- **Power-Ups & Pickups**: Coins, Health Potions (+35 HP), Violet Energy Orbs, Element Shields (20s), Attack Upgrades (3-way spread or explosive spells + brick smashing), Rare Union (5 temporary helpers), Ace Star Mode (20s invulnerability + universal damage boost), and Tame Slot Charms

## Controls

| Action | Key |
| --- | --- |
| Move Left / Right | `←` / `→` |
| Jump (hold for higher jump) | `↑` or `Space` |
| Fire Spell (tap normal / hold 0.5s charged) | `F` |
| Water Spell (tap normal / hold 0.5s charged) | `D` |
| Grass Spell (tap normal / hold 0.5s charged) | `S` |
| Tame Spell / Hold for Ally Specials | `A` |
| Aimed Cast | Click anywhere on the game field |
| Pause / Resume | `Esc` |
| Restart after Game Over | `R` |

## Project Files

```text
Wild-Mage/
  index.html
  style.css
  pixel-avatar.js     # Customizable 24x32 animated pixel-art wizard renderer
  pixel-creatures.js  # Animated pixel-art creatures (leafy bush, glowing red bat, foamy droplet)
  levels.js           # Handcrafted World 1-1, 1-2, 1-3 side-scrolling stages
  game.js             # Mario-style 2D platformer engine, physics, combat & HUD
  wizard-player.js    # Wizard Creator integration & localStorage persistence
  wizard-creator/     # Character customizer with live animated pixel preview
  assets/             # Approved charged attack sprites
  tests/              # Automated Node tests (pixel-avatar, platformer, integration, wizard)
```

## Running Tests

```bash
node --test tests/pixel-avatar.test.cjs tests/platformer.test.cjs tests/integration.test.cjs tests/wizard.test.cjs
```
