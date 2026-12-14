/**
 * Layout and timing of the battle presentation. Purely visual: nothing here
 * changes an outcome. Coordinates are logical pixels of the 1704x780 battlefield.
 */
export const VIEW = { w: 1704, h: 780 };

/**
 * The scene paints the whole 1920x1080 screen, under the HUD; the battlefield
 * (VIEW) sits at FIELD_AT on it, right of the side menu and above the squad cards.
 */
export const SCREEN = { w: 1920, h: 1080 };
export const FIELD_AT = { x: 216, y: 96 };

/** Where the backdrop horizon sits, and the nominal art scales at 1080p. */
export const HORIZON_Y = 330;
export const ART = { backdrop: 3, unit: 6, vfx: 4, ui: 3 };

/** Widest a banner title may be: a long boss name drops a size to stay clear of the Path tracker in the top-right corner. */
export const BANNER_MAX_W = 740;

type Pt = readonly [number, number];

/** Feet positions by squad size. Front line is nearest the centre. */
export const HERO_SLOTS: Record<number, readonly Pt[]> = {
  1: [[560, 590]],
  2: [
    [620, 500],
    [520, 690],
  ],
  3: [
    [640, 480],
    [600, 700],
    [400, 590],
  ],
  4: [
    [650, 470],
    [610, 690],
    [430, 580],
    [250, 660],
  ],
  5: [
    [650, 470],
    [610, 695],
    [440, 580],
    [270, 480],
    [230, 700],
  ],
};

const mirror = (slots: readonly Pt[]): Pt[] => slots.map(([x, y]) => [VIEW.w - x, y] as const);

export const ENEMY_SLOTS: Record<number, readonly Pt[]> = {
  1: mirror(HERO_SLOTS[1]),
  2: mirror(HERO_SLOTS[2]),
  3: mirror(HERO_SLOTS[3]),
  4: mirror(HERO_SLOTS[4]),
  5: mirror(HERO_SLOTS[5]),
};

/** Boss waves: escorts in front, the boss behind them in the middle. */
export const BOSS_SLOTS: readonly Pt[] = [
  [1064, 470],
  [1330, 640],
  [1094, 720],
];

/**
 * Raid arena: feet positions of the eight champions by row (front, middle, back)
 * and place in the row, and where the raid boss stands. Nobody travels in a raid.
 */
export const RAID_SLOTS: readonly (readonly Pt[])[] = [
  [
    [820, 515],
    [790, 690],
  ],
  [
    [590, 425],
    [560, 590],
    [590, 755],
  ],
  [
    [360, 425],
    [330, 590],
    [360, 755],
  ],
];
export const RAID_BOSS_SLOT: Pt = [1290, 690];

/** Champions in the raid arena are drawn a size smaller (5 screen pixels to the art pixel, not 6): eight fit in three rows and the boss towers over them. */
export const RAID_HERO_SCALE = 5 / 6;

/** Loot flies here: the gold counter in the treasury, top right (screen pixels). */
export const GOLD_TARGET: Pt = [1478 - FIELD_AT.x, 27 - FIELD_AT.y];

/** Floating numbers and labels: pixels risen over their life, and the minimum gap between two of them. */
export const FLOAT = { rise: 58, popRise: 46, gap: 30 };

/** Milliseconds at x1 speed. */
export const TIME = {
  travel: 950,
  travelDistance: 1100,
  enter: 700,
  turnGap: 50,
  anticipation: 80,
  dash: 150,
  strike: 60,
  stepGap: 90,
  recover: 200,
  castWindup: 220,
  projectile: 230,
  cutIn: 420,
  hurt: 220,
  death: 420,
  dotTick: 150,
  skip: 340,
  floater: 900,
  victory: 380,
  bossIntro: 1500,
  defeat: 1900,
};

export const COLORS = {
  ink: 0x0b0d1a,
  white: 0xffffff,
  dmg: 0xfff3d6,
  crit: 0xffc640,
  heal: 0x7dff7a,
  shield: 0x8fd8ff,
  weak: 0xa8b0c0,
  strong: 0xff7a3d,
  resist: 0xb8c0d0,
  gold: 0xffd24a,
  xp: 0x8fe8ff,
  buff: 0x9dff8a,
  debuff: 0xff6b6b,
  heroHp: 0x5fdc4a,
  enemyHp: 0xe9483d,
  bossHp: 0xff8a2a,
  hpBack: 0x2a1420,
  hpTrail: 0xfff0b0,
  tm: 0xf2c14e,
  tmBack: 0x1b2040,
};

/** Rarity colours, as in the UI (base.css). */
export const RARITY_COLORS = { common: 0xc9d0dc, rare: 0x6bb8ff, epic: 0xc79bff, legendary: 0xffc857, mythical: 0xff4b4b } as const;

/** The pillar of light that marks a gear drop. */
export const GEAR_BEAM = { height: 300, width: 10, ms: 1100, stagger: 160 };
