import { ARTIFACT_RULES } from './artifacts';
import { MERCHANT } from './merchant';
import { CHALLENGES, DAILY, WEEKLY } from './quests';
import { RAID_ENRAGE_EVERY, RAID_KEYS, RAID_ROWS, RAID_SQUAD } from './raids';

/**
 * The guided tour after the prologue. Steps run in order; the id of the current
 * one is saved, so a reload continues where the player was.
 *
 * `target` is a `data-tut` attribute in the UI; `alt` is pointed at instead while
 * the target is not on screen (one level up in a menu, say). `screen` says where
 * the step makes sense; it waits quietly while the player is somewhere else. A step
 * with `wait` moves on by itself when the player has done the thing; the others
 * show a Next button. Text may use {name}, {x2} and {x3} (the stages to clear for the speeds).
 */
export type TutorialScreen = 'battle' | 'summon' | 'heroes';
export type TutorialWait = 'summonOpen' | 'summoned' | 'heroesOpen' | 'squadGrown';
/** Side of the target the bubble sits on. */
export type TutorialPlace = 'right' | 'left' | 'above' | 'below';

export interface TutorialStep {
  id: string;
  screen: TutorialScreen;
  target?: string;
  place?: TutorialPlace;
  alt?: { target: string; place: TutorialPlace };
  title: string;
  text: string;
  wait?: TutorialWait;
}

export const TUTORIAL: TutorialStep[] = [
  {
    id: 'start',
    screen: 'battle',
    title: 'The march begins, {name}',
    text: 'Your company fights its way through the rift-lands on its own, wave after wave, for as long as it can stand. Your job is to make it stronger.',
  },
  {
    id: 'waves',
    screen: 'battle',
    target: 'wave-track',
    place: 'below',
    title: 'Waves and stages',
    text: 'A stage is 100 waves. Every 10th wave is led by an elite, wave 50 by a warlord and wave 100 by the stage boss. Only those two bosses drop Starstones.',
  },
  {
    id: 'squad',
    screen: 'battle',
    target: 'squad',
    place: 'above',
    title: 'Your squad',
    text: 'Health, the yellow turn meter, skills with their cooldowns, and any buffs or debuffs. Hover anything in the game to read what it does.',
  },
  {
    id: 'controls',
    screen: 'battle',
    target: 'controls',
    place: 'above',
    title: 'Pause, speed and focus',
    text: 'Pause lets the current move finish, then holds. Speed x2 unlocks when you clear Stage {x2}, x3 when you clear Stage {x3}. Click an enemy on the field to make the squad attack it first.',
  },
  {
    id: 'summon',
    screen: 'battle',
    target: 'menu-summon',
    place: 'right',
    title: 'Call your first companions',
    text: 'One champion is not a company. You carry Stone Shards, an Arcane Shard and a gift: an Event Shard that calls a Legendary. Open the Summoning Gate.',
    wait: 'summonOpen',
  },
  {
    id: 'summon-do',
    screen: 'summon',
    target: 'summon-go',
    place: 'right',
    title: 'Break the shards',
    text: 'Your Event Shard calls one Legendary champion for sure, and breaks after one use: summon with it first. Then break the Stone Shards, ten at a time. Each shard shows its chances; rarer shards call rarer champions.',
    wait: 'summoned',
  },
  {
    id: 'heroes',
    screen: 'battle',
    target: 'menu-heroes',
    place: 'right',
    title: 'Meet the company',
    text: 'New champions wait at camp until you give them a place. Champions you already own come back as Soulfire instead. Open Raiders.',
    wait: 'heroesOpen',
  },
  {
    id: 'heroes-add',
    screen: 'heroes',
    target: 'hero-squad-btn',
    place: 'right',
    alt: { target: 'heroes-pick', place: 'below' },
    title: 'Fill the squad',
    text: 'Open a champion who is not in the squad yet and press Add to squad. Up to five fight at once, and slot 1 stands in front.',
    wait: 'squadGrown',
  },
  {
    id: 'grow',
    screen: 'heroes',
    target: 'hero-ascend',
    place: 'above',
    title: 'Growing stronger',
    text: 'Champions gain levels by fighting. Stars cap the level: ascend with Starstones from the bosses of waves 50 and 100 to start the next star at level 1, already stronger. Soulfire awakens (one blue star per gold star), and tomes upgrade skills.',
  },
  {
    id: 'end',
    screen: 'battle',
    title: 'Good hunting',
    text: 'If the squad falls, it trains at camp and tries again when it is stronger. Away from the game, the camp keeps a small share of the march going. The rest is yours to discover.',
  },
];

export const TUTORIAL_DONE = 'done';

/** The id under which a menu's first-visit guide is remembered as read (in the save's list of tips). */
export const GUIDE_SEEN = (menu: string) => `guide:${menu}`;

/** One bubble of a menu's first-visit guide. `target` and `place` work as in the tour. */
export interface GuideStep {
  target?: string;
  place?: TutorialPlace;
  title: string;
  text: string;
}

/**
 * First-visit guides for the menus the tour does not show: a few bubbles over the menu's parts,
 * the first time it opens after the tour. The side menu marks the menu New until then.
 */
export const GUIDES: Record<string, GuideStep[]> = {
  inventory: [
    { target: 'inv-grid', place: 'right', title: 'The armoury', text: 'Every piece the waves dropped. Click one to upgrade, enhance or lock it, and hover it for its stats and set. The filters above narrow the bag down.' },
    { target: 'inv-foot', place: 'above', title: 'A tidy bag', text: 'Mass Sell and Mass Salvage clear out what you do not need, by rules you set once. Salvaging leaves Star Ore to enhance gear with. Auto-equip squad dresses the whole squad in its strongest pieces.' },
    { target: 'inv-tab-artifacts', place: 'below', title: 'Artifacts', text: `Raid bosses and the Path of the Raider give artifacts: one per champion, from ${ARTIFACT_RULES.awaken} blue stars on. Each is a strong bonus with a catch.` },
  ],
  quests: [
    {
      target: 'quests-tabs',
      place: 'below',
      title: 'Goals with rewards',
      text: `The Path of the Raider is a road of steps, with a big reward at the end of each chapter; the step you are on also shows on the battle screen. ${DAILY.quests.length} daily quests reset at midnight and ${WEEKLY.quests.length} weekly ones on Monday: claim ${DAILY.need} of a day, or all of a week, to open its chest.`,
    },
  ],
  challenges: [
    { target: 'cz-chapters', place: 'right', title: 'Long-term goals', text: `${CHALLENGES.length} chapters of goals, from the ${CHALLENGES[0].name} to ${CHALLENGES[CHALLENGES.length - 1].name}. A number on a chapter counts the tiers ready to claim.` },
    { target: 'cz-tiers', place: 'left', title: 'Tiers', text: 'Each tier of a chapter pays out once its goal is reached: Gems, often a Skill Point or a shard. Claim them here.' },
  ],
  merchant: [
    { target: 'shop-tabs', place: 'below', title: 'Three shelves', text: `The wave shelf restocks every ${MERCHANT.wave.everyWaves} waves you clear, the hourly shelf every hour and the daily shelf at midnight, German time. Every offer sells once, for Gems or Gold.` },
    { target: 'shop-camp', place: 'left', title: 'Camp upgrades', text: 'While the game is closed, the camp keeps a share of the march going. These upgrades make that time pay more, and for longer. They last for good.' },
  ],
  events: [
    { target: 'ev-now', place: 'below', title: 'One event at a time', text: 'Events follow a four-week calendar. While one runs it may change a rule, like double gold, and it pays points for what it names.' },
    { target: 'ev-track', place: 'below', title: 'The reward track', text: 'Points open the rewards along the track; claim them here. Coming up shows the next events, so you can save shards or Gold for them.' },
  ],
  skilltree: [
    { target: 'tree-points', place: 'left', title: 'Skill Points', text: 'One for every Commander level, and more from challenges. Each rank of a star costs one.' },
    { title: 'A constellation of bonuses', text: 'Start at the star in the middle and grow outwards into six branches. Click a star to learn a rank, Shift+click for every rank. Drag the sky to move it and use the wheel to zoom.' },
    { target: 'tree-foot', place: 'left', title: 'Changed your mind?', text: 'Right-click a star to take one rank back for Gold, or reset the whole tree for Gems. Every point comes back.' },
  ],
  raids: [
    { target: 'raid-bosses', place: 'right', title: 'Raid bosses', text: `Each boss has its own abilities and an affinity that changes every day. It grows angrier every ${RAID_ENRAGE_EVERY} of its turns, so every try ends. The more damage a try does, the better its chest; a kill pays the Mythic Hoard.` },
    {
      target: 'raid-form',
      place: 'left',
      title: 'The formation',
      text: `Up to ${RAID_SQUAD} champions in three rows. ${RAID_ROWS.map((r) => `${r.name}: ${r.desc.split('. ')[0].replace(/\.$/, '')}.`).join(' ')} Click champions below to place them, or drag them.`,
    },
    { target: 'raid-fight', place: 'above', title: 'Raid Keys', text: `Each try costs a Raid Key. Keys come back by themselves, one every ${RAID_KEYS.everyMs / 3_600_000} hours up to ${RAID_KEYS.max}, so spend them before they are all back. The march waits while you are here.` },
  ],
};

/** One-off notes shown the first time something happens. `when` is checked by the game. */
export interface TipDef {
  id: string;
  title: string;
  text: string;
  /** The side-menu feature its button opens. */
  open?: string;
}

export const TIPS: Record<string, TipDef> = {
  training: { id: 'training', title: 'Back at camp', text: 'The squad was beaten, so it trains here for a trickle of gold and XP. It heads out again by itself once it is stronger, or press Retry. Summon, level, ascend, gear up and spend Skill Points to break through.' },
  starstones: { id: 'starstones', open: 'heroes', title: 'Starstones', text: 'The bosses of waves 50 and 100 drop Starstones, and raid chests hold more. A champion at its level cap can ascend in the Raiders menu: one more star, better stats and a higher cap, starting again at level 1.' },
  gear: { id: 'gear', open: 'inventory', title: 'Gear', text: 'Your first piece of gear dropped. Each champion wears six pieces; matching pieces of a set add a bonus. Open the Inventory to look after it, or open a champion in Raiders and their Gear tab to dress them (Auto-equip picks the strongest).' },
  quests: {
    id: 'quests',
    open: 'quests',
    title: 'Quests',
    text: `${DAILY.quests.length} daily quests reset at midnight and ${WEEKLY.quests.length} weekly ones on Monday. Each pays Gems and materials; claim ${DAILY.need} of a day, or all of a week, to open its chest. The Path of the Raider is in the Quests menu too.`,
  },
  challenges: {
    id: 'challenges',
    open: 'challenges',
    title: 'Challenges',
    text: `A challenge is ready to claim. Challenges are long-term goals in ${CHALLENGES.length} chapters, from the ${CHALLENGES[0].name} to ${CHALLENGES[CHALLENGES.length - 1].name}, and each tier pays out. Open them from the side menu.`,
  },
  merchant: { id: 'merchant', open: 'merchant', title: 'The Merchant', text: `The Merchant has come to camp. One shelf restocks every ${MERCHANT.wave.everyWaves} waves you clear, one every hour and one at midnight German time, and each offer sells once. The camp upgrades make time away pay more, and for longer.` },
  events: { id: 'events', open: 'events', title: 'Events', text: 'One event runs at a time on a four-week calendar. Each changes a rule while it runs, like double gold, and pays out along a reward track for points.' },
  manualSkills: {
    id: 'manualSkills',
    title: 'Skills by hand',
    text: 'Auto skills are off. Click a skill on a raider card to arm it: it glows, and the raider casts it on their next turn it is ready. Save area skills for a full wave. Click it again to take it back; turn Auto skills on to let the squad decide again.',
  },
  skilltree: {
    id: 'skilltree',
    open: 'skilltree',
    title: 'The Skill Tree',
    text: 'Every Commander level gives a Skill Point, and challenges give more; the levels you already have count too. Spend them in the Skill Tree: start next to the star in the middle and grow outwards into six branches of bonuses for battle, loot, summoning and the camp.',
  },
  raids: {
    id: 'raids',
    open: 'raids',
    title: 'Raids',
    text: `The Raids are open. A raid boss is fought by a formation of up to ${RAID_SQUAD} champions in three rows, and it grows angrier every ${RAID_ENRAGE_EVERY} of its turns until the squad falls. Every try pays a chest for the damage it did, and only that try counts. Raid Keys come back over time: one every ${RAID_KEYS.everyMs / 3_600_000} hours, up to ${RAID_KEYS.max}.`,
  },
  affinity: { id: 'affinity', title: 'Affinities', text: 'The enemies of this stage have an affinity. Might beats Guile, Guile beats Arcana, Arcana beats Might; Rift is neutral. The stronger side deals 25% more damage and crits more often.' },
};
