/**
 * One wave of combat. Pure and deterministic: given the same specs and seed it
 * always produces the same events. Nothing here knows about rendering or time.
 *
 * Usage:
 *   const b = new Battle({ heroes, enemies, seed });
 *   let events = b.start();
 *   while (b.outcome === 'ongoing') events = b.nextTurn();
 */
import { BALANCE, ZERO_MODS } from '@/data/balance';
import { STATUSES } from '@/data/statuses';
import type { Affinity, Effect, EnemyRank, Mods, PassiveDef, PassiveTrigger, SkillDef, Stats, StatusId, TargetRule } from '@/data/types';
import { Rng } from './rng';

export type Side = 'hero' | 'enemy';
export type Outcome = 'ongoing' | 'win' | 'lose';

/** Everything the battle needs to know about a combatant, fully resolved. */
export interface UnitSpec {
  uid: string;
  defId: string;
  name: string;
  side: Side;
  /** Formation slot, 0-based. */
  slot: number;
  /** Raids: 0 front, 1 middle, 2 back. Row-aware attacks (frontRow, backRow...) read it; unset counts as the front. */
  row?: number;
  affinity: Affinity;
  rank: EnemyRank | 'hero';
  stats: Stats;
  /** [basic, ...actives] with upgrades already applied. */
  skills: SkillDef[];
  /** The unit's own passive first, then gear set effects. */
  passives?: PassiveDef[];
  /** Resolves '$signature' statuses (enemies). */
  signature?: StatusId;
  /** How long '$signature' statuses last, when not what the skill says. */
  signatureTurns?: number;
  /** Cooldowns carried over from the previous wave, per skill index. */
  cooldowns?: number[];
  /** Passed through for the renderer. */
  view: { sprite: string; scale: number; tint?: number };
}

export interface StatusInst {
  id: StatusId;
  turns: number;
  stacks: number;
  sourceUid: string;
  sourceAtk: number;
  /** Remaining absorb for shields. */
  amount?: number;
  /** Applied during the bearer's own turn: skip the first end-of-turn tick. */
  fresh?: boolean;
}

export interface Unit extends UnitSpec {
  hp: number;
  maxHp: number;
  /** Turn meter 0..100. */
  tm: number;
  /** Remaining cooldown per skill index. */
  cooldowns: number[];
  statuses: StatusInst[];
  alive: boolean;
  triggerCounts: Record<string, number>;
  /** Turns the unit has taken (passives that fire every n-th turn). */
  turns: number;
}

export type BattleEvent =
  | { t: 'turn'; uid: string; meters: Record<string, number> }
  | { t: 'skip'; uid: string; status: StatusId }
  | { t: 'actionStart'; uid: string; skill: SkillDef; slot: number; targets: string[]; counter?: boolean }
  | { t: 'actionEnd'; uid: string; cooldowns: number[] }
  | {
      t: 'hit';
      source: string;
      target: string;
      amount: number;
      absorbed: number;
      crit: boolean;
      /** 1 advantage, -1 disadvantage, 0 neutral. */
      adv: -1 | 0 | 1;
      hpAfter: number;
      shieldAfter: number;
      /** Index within a multi-hit effect, and its length. */
      hit: number;
      hits: number;
      reflected?: boolean;
    }
  | { t: 'dot'; uid: string; status: StatusId; amount: number; hpAfter: number; /** Who laid the status. */ source: string }
  | { t: 'heal'; source: string; target: string; amount: number; hpAfter: number }
  | { t: 'shield'; source: string; target: string; amount: number; shieldAfter: number }
  | { t: 'status'; source: string; target: string; status: StatusId; result: 'applied' | 'resisted' | 'immune'; stacks: number; turns: number }
  | { t: 'statusEnd'; uid: string; status: StatusId }
  | { t: 'cleanse'; uid: string; removed: StatusId[] }
  | { t: 'tm'; uid: string; delta: number }
  | { t: 'death'; uid: string; killer?: string }
  | { t: 'revive'; uid: string; hpAfter: number }
  | { t: 'passive'; uid: string; name: string; fx?: string }
  | { t: 'extraTurn'; uid: string }
  | { t: 'end'; outcome: Outcome };

interface ActionCtx {
  actor: Unit;
  skill?: SkillDef;
  /** Primary single target, chosen once per action. */
  primary?: Unit;
  hitTargets: Unit[];
  killed: Unit[];
  crit: boolean;
  totalDamage: number;
  /** Units that took damage from an enemy action, for onDamaged / counter. */
  damaged: Set<Unit>;
  /** Passive context: the unit that caused the trigger. */
  source?: Unit;
  /** Damage multiplier for the whole action (counterattacks). */
  scale: number;
  /** True while resolving a passive or counter: do not chain further triggers. */
  nested: boolean;
  usedDamage: boolean;
}

const C = BALANCE.combat;

/** Elites, bosses and raid bosses: boss-damage bonuses apply, damage over time is capped. */
export const isBig = (rank: EnemyRank | 'hero') => rank === 'elite' || rank === 'midboss' || rank === 'boss' || rank === 'raid';

/** The foremost (lowest row number) or rearmost row among `units`; units without a row stand in front. */
function inRow(units: Unit[], which: 'front' | 'back'): Unit[] {
  if (units.length === 0) return units;
  const rows = units.map((u) => u.row ?? 0);
  const row = which === 'front' ? Math.min(...rows) : Math.max(...rows);
  return units.filter((u) => (u.row ?? 0) === row);
}

/**
 * Own turns a skill still has to wait. Cooldowns count down at the start of the
 * unit's turn, so a skill with 1 left is cast on the next one: it is ready.
 */
export const turnsToReady = (cooldown: number) => Math.max(0, cooldown - 1);

export class Battle {
  readonly units: Unit[];
  outcome: Outcome = 'ongoing';
  turnCount = 0;
  /** uid of the enemy the player marked, if any. */
  marked: string | null = null;
  /** Heroes cast their skills on their own. Off, a hero's skill waits until the player arms it. */
  autoSkills: boolean;
  /** Skills the player armed, by hero uid: the slot cast on that hero's first turn it is ready. */
  armed: Record<string, number>;

  private rng: Rng;
  private events: BattleEvent[] = [];
  private extraTurn: Unit | null = null;
  private extraChain = 0;
  private started = false;
  /** The fight is lost once this many turns have passed. */
  private maxTurns: number;

  constructor(opts: { heroes: UnitSpec[]; enemies: UnitSpec[]; seed: number; marked?: string | null; autoSkills?: boolean; armed?: Record<string, number>; maxTurns?: number }) {
    this.rng = new Rng(opts.seed);
    this.maxTurns = opts.maxTurns ?? C.maxTurns;
    this.marked = opts.marked ?? null;
    this.autoSkills = opts.autoSkills ?? true;
    this.armed = { ...opts.armed };
    this.units = [...opts.heroes, ...opts.enemies].map((spec) => ({
      ...spec,
      hp: spec.stats.hp,
      maxHp: spec.stats.hp,
      tm: spec.stats.spd > 0 ? this.rng.range(0, C.startMeterJitter) : 0,
      cooldowns: spec.skills.map((_, i) => spec.cooldowns?.[i] ?? 0),
      statuses: [],
      alive: true,
      triggerCounts: {},
      turns: 0,
    }));
    // Auras that change max HP apply once, at spawn.
    for (const u of this.units) {
      const hpPct = this.mods(u).hpPct;
      if (hpPct !== 0) {
        u.maxHp = Math.round(u.maxHp * (1 + hpPct));
        u.hp = u.maxHp;
      }
    }
  }

  /** Share of the enemy pack's total HP that is still standing (0 = all dead). */
  enemyHpLeft(): number {
    let hp = 0;
    let max = 0;
    for (const u of this.units) {
      if (u.side !== 'enemy') continue;
      hp += u.alive ? u.hp : 0;
      max += u.maxHp;
    }
    return max > 0 ? hp / max : 0;
  }

  /**
   * Arm a hero's skill (slot 1 or higher): with auto skills off, the hero casts
   * it on its first turn the skill is ready. `null` takes it back. Works between
   * waves too (pass `armed` to the next battle).
   */
  arm(uid: string, slot: number | null): boolean {
    if (slot === null) {
      delete this.armed[uid];
      return true;
    }
    const u = this.units.find((x) => x.uid === uid);
    if (!u || u.side !== 'hero' || slot < 1 || slot >= u.skills.length) return false;
    this.armed[uid] = slot;
    return true;
  }

  unit(uid: string): Unit {
    const u = this.units.find((x) => x.uid === uid);
    if (!u) throw new Error(`Battle: unknown unit ${uid}`);
    return u;
  }

  living(side: Side): Unit[] {
    return this.units.filter((u) => u.side === side && u.alive);
  }

  // ------------------------------------------------------------ public flow

  /** Fires wave-start passives. Call once before the first turn. */
  start(): BattleEvent[] {
    this.events = [];
    if (this.started) return this.events;
    this.started = true;
    for (const u of this.units) if (u.alive) this.fire(u, 'waveStart');
    return this.events;
  }

  nextTurn(): BattleEvent[] {
    this.events = [];
    if (!this.started) this.start();
    if (this.outcome !== 'ongoing') return this.events;

    const actor = this.pickActor();
    if (!actor) {
      // Nobody can ever act (e.g. only dummies left alive on both sides).
      this.finish('lose');
      return this.events;
    }

    this.turnCount++;
    actor.turns++;
    this.events.push({ t: 'turn', uid: actor.uid, meters: Object.fromEntries(this.units.map((u) => [u.uid, Math.round(u.tm)])) });

    this.fire(actor, 'turnStart');
    this.tickStatuses(actor);

    if (actor.alive && !this.checkEnd()) {
      const blocker = this.turnBlocker(actor);
      if (blocker) {
        this.events.push({ t: 'skip', uid: actor.uid, status: blocker });
      } else {
        this.act(actor);
      }
      this.endTurn(actor);
    }

    this.checkEnd();
    if (this.outcome === 'ongoing' && this.turnCount >= this.maxTurns) this.finish('lose');
    return this.events;
  }

  // ---------------------------------------------------------------- stats

  /** Sum of all modifiers on a unit: its statuses plus living allies' auras. */
  mods(u: Unit): Mods {
    const m = { ...ZERO_MODS };
    const add = (src: Partial<Mods> | undefined, k = 1) => {
      if (!src) return;
      for (const key in src) m[key as keyof Mods] += (src[key as keyof Mods] ?? 0) * k;
    };
    for (const s of u.statuses) add(STATUSES[s.id].mods, s.stacks);
    for (const ally of this.units) {
      if (!ally.alive || ally.side !== u.side) continue;
      for (const p of ally.passives ?? []) if (p.aura && (p.aura.scope === 'allies' || ally === u)) add(p.aura.mods);
    }
    return m;
  }

  /** Effective stat after modifiers. */
  stat(u: Unit, key: 'atk' | 'def' | 'spd' | 'critRate' | 'critDmg' | 'acc' | 'res'): number {
    const m = this.mods(u);
    switch (key) {
      case 'atk':
        return u.stats.atk * Math.max(0.1, 1 + m.atkPct);
      case 'def':
        return u.stats.def * Math.max(0.1, 1 + m.defPct);
      case 'spd':
        return u.stats.spd * Math.max(0.1, 1 + m.spdPct);
      default:
        return u.stats[key] + m[key];
    }
  }

  shieldOf(u: Unit): number {
    return u.statuses.find((s) => s.id === 'shield')?.amount ?? 0;
  }

  // ------------------------------------------------------------ turn order

  private pickActor(): Unit | null {
    if (this.extraTurn?.alive) {
      const u = this.extraTurn;
      this.extraTurn = null;
      this.extraChain++;
      return u;
    }
    this.extraTurn = null;
    this.extraChain = 0;

    const movers = this.units.filter((u) => u.alive && this.stat(u, 'spd') > 0);
    if (movers.length === 0) return null;
    let best = Infinity;
    for (const u of movers) best = Math.min(best, Math.max(0, 100 - u.tm) / this.stat(u, 'spd'));
    for (const u of movers) u.tm += this.stat(u, 'spd') * best;
    let actor = movers[0];
    for (const u of movers) if (u.tm > actor.tm + 1e-6 || (Math.abs(u.tm - actor.tm) <= 1e-6 && u.stats.spd > actor.stats.spd)) actor = u;
    actor.tm = 0;
    return actor;
  }

  private turnBlocker(u: Unit): StatusId | null {
    for (const s of u.statuses) {
      const def = STATUSES[s.id];
      if (def.skipTurn) return s.id;
      if (def.skipChance && this.rng.chance(def.skipChance)) return s.id;
    }
    return null;
  }

  private tickStatuses(u: Unit) {
    for (const s of [...u.statuses]) {
      if (!u.alive) return;
      const def = STATUSES[s.id];
      if (def.hot) this.heal(u, u, u.maxHp * def.hot.pctMaxHp);
      if (def.dot) {
        let dmg = 0;
        if (def.dot.pctMaxHp) {
          dmg = u.maxHp * def.dot.pctMaxHp * s.stacks;
          if (isBig(u.rank)) dmg = Math.min(dmg, s.sourceAtk * C.dotCapAtkMult * s.stacks);
        }
        if (def.dot.atkMult) dmg += s.sourceAtk * def.dot.atkMult * s.stacks;
        dmg = Math.max(1, Math.round(dmg * (1 + this.mods(u).dmgTakenPct)));
        const { dealt } = this.loseHp(u, dmg);
        this.events.push({ t: 'dot', uid: u.uid, status: s.id, amount: dealt, hpAfter: u.hp, source: s.sourceUid });
        if (u.hp <= 0) this.die(u, this.units.find((x) => x.uid === s.sourceUid));
        else this.checkHpTriggers(u);
      }
    }
  }

  private endTurn(u: Unit) {
    for (const s of [...u.statuses]) {
      if (STATUSES[s.id].permanent) continue;
      if (s.fresh) {
        s.fresh = false;
        continue;
      }
      if (--s.turns <= 0) {
        u.statuses.splice(u.statuses.indexOf(s), 1);
        this.events.push({ t: 'statusEnd', uid: u.uid, status: s.id });
      }
    }
  }

  // ---------------------------------------------------------------- acting

  private act(actor: Unit) {
    for (let i = 0; i < actor.cooldowns.length; i++) if (actor.cooldowns[i] > 0) actor.cooldowns[i]--;
    const silenced = actor.statuses.some((s) => STATUSES[s.id].silence);
    let slot = 0;
    if (silenced) {
      // Basic attack only; an armed skill waits.
    } else if (actor.side === 'hero' && !this.autoSkills) {
      // The player's call: the armed skill as soon as it is ready, whatever the AI would think of it.
      const want = this.armed[actor.uid];
      if (want != null && actor.cooldowns[want] === 0) {
        slot = want;
        delete this.armed[actor.uid];
      }
    } else {
      for (let i = actor.skills.length - 1; i >= 1; i--) {
        if (actor.cooldowns[i] === 0 && this.canUse(actor, actor.skills[i])) {
          slot = i;
          break;
        }
      }
    }
    const skill = actor.skills[slot];
    actor.cooldowns[slot] = skill.cooldown;
    const ctx = this.runAction(actor, skill, slot, 1, false);
    if (this.living(this.foe(actor.side)).length > 0) this.fire(actor, 'afterAction', { hit: ctx.hitTargets });
  }

  private canUse(actor: Unit, skill: SkillDef): boolean {
    const w = skill.useWhen;
    if (!w) return true;
    if (w.allyBelowHp != null && !this.living(actor.side).some((a) => a.hp / a.maxHp < w.allyBelowHp!)) return false;
    if (w.enemiesAtLeast != null && this.living(this.foe(actor.side)).length < w.enemiesAtLeast) return false;
    return true;
  }

  private runAction(actor: Unit, skill: SkillDef, slot: number, scale: number, counter: boolean, forcedTarget?: Unit): ActionCtx {
    const ctx: ActionCtx = { actor, skill, hitTargets: [], killed: [], crit: false, totalDamage: 0, damaged: new Set(), scale, nested: counter, usedDamage: false };
    ctx.primary = forcedTarget ?? this.pickPrimary(actor, skill.target);
    const aim = this.resolve(skill.target, ctx, true);
    this.events.push({ t: 'actionStart', uid: actor.uid, skill, slot, targets: aim.map((u) => u.uid), ...(counter ? { counter: true } : {}) });

    for (const e of skill.effects) this.runEffect(e, ctx);
    const lifesteal = this.mods(actor).lifesteal;
    if (lifesteal > 0 && ctx.totalDamage > 0) this.heal(actor, actor, ctx.totalDamage * lifesteal);

    if (!ctx.nested) {
      if (ctx.crit) {
        this.fire(actor, 'onCrit', { source: ctx.hitTargets.find((u) => u.alive) ?? ctx.hitTargets[0] });
        for (const ally of this.living(actor.side)) this.fire(ally, 'onAllyCrit', { source: actor });
      }
      if (ctx.killed.length) this.fire(actor, 'onKill', { source: ctx.killed[0] });
      for (const victim of ctx.damaged) {
        if (!victim.alive) continue;
        this.fire(victim, 'onDamaged', { source: actor });
        const counterChance = Math.max(this.mods(victim).counter, ...victim.statuses.map((s) => STATUSES[s.id].counterChance ?? 0));
        if (actor.alive && victim.alive && counterChance > 0 && this.rng.chance(counterChance)) this.runAction(victim, victim.skills[0], 0, C.counterDamage, true, actor);
      }
    }
    this.events.push({ t: 'actionEnd', uid: actor.uid, cooldowns: [...actor.cooldowns] });
    return ctx;
  }

  private runEffect(e: Effect, ctx: ActionCtx) {
    if (e.when === 'onKill' && ctx.killed.length === 0) return;
    if (e.when === 'onCrit' && !ctx.crit) return;
    const { actor } = ctx;

    switch (e.type) {
      case 'damage': {
        ctx.usedDamage = true;
        const rule = e.target ?? ctx.skill?.target ?? 'enemy';
        const hits = e.hits ?? 1;
        if (rule === 'randomEnemies') {
          const n = e.count ?? 1;
          for (let i = 0; i < n; i++) {
            const pool = this.living(this.foe(actor.side));
            if (pool.length === 0) break;
            this.hit(ctx, this.rng.pick(pool), e, i, n);
          }
        } else {
          const targets = this.resolve(rule, ctx);
          for (let h = 0; h < hits; h++) for (const t of targets) if (t.alive) this.hit(ctx, t, e, h, hits);
        }
        break;
      }
      case 'heal': {
        const targets = this.resolve(e.target ?? 'self', ctx).filter((t) => t.alive);
        for (const t of targets) {
          if (e.chance != null && !this.rng.chance(e.chance)) continue;
          const amount = (e.pctMaxHp ?? 0) * t.maxHp + (e.atkMult ?? 0) * this.stat(actor, 'atk') + ((e.ofDamage ?? 0) * ctx.totalDamage) / targets.length;
          this.heal(actor, t, amount * Math.max(0, 1 + this.mods(actor).healDonePct));
        }
        break;
      }
      case 'status': {
        const id = e.status === '$signature' ? actor.signature : e.status;
        if (!id) break;
        const turns = (e.status === '$signature' && actor.signatureTurns) || e.turns;
        for (const t of this.resolve(e.target ?? (ctx.usedDamage ? 'hitTargets' : 'self'), ctx)) {
          if (t.alive) this.applyStatus(actor, t, id, turns, e.stacks ?? 1, e.chance ?? 1);
        }
        break;
      }
      case 'shield': {
        for (const t of this.resolve(e.target ?? 'self', ctx)) {
          if (!t.alive) continue;
          const amount = Math.round(actor.maxHp * e.pctMaxHp * Math.max(0, 1 + this.mods(actor).healDonePct));
          const existing = t.statuses.find((s) => s.id === 'shield');
          if (existing) {
            existing.amount = Math.max(existing.amount ?? 0, amount);
            existing.turns = Math.max(existing.turns, e.turns);
          } else {
            t.statuses.push({ id: 'shield', turns: e.turns, stacks: 1, sourceUid: actor.uid, sourceAtk: 0, amount, fresh: t === actor });
          }
          this.events.push({ t: 'shield', source: actor.uid, target: t.uid, amount, shieldAfter: this.shieldOf(t) });
        }
        break;
      }
      case 'turnMeter': {
        for (const t of this.resolve(e.target ?? 'self', ctx)) {
          if (!t.alive) continue;
          if (e.amount < 0 && t.passives?.some((p) => p.immuneTm)) continue;
          const before = t.tm;
          t.tm = Math.max(0, Math.min(100, t.tm + e.amount));
          if (t.tm !== before) this.events.push({ t: 'tm', uid: t.uid, delta: Math.round(t.tm - before) });
        }
        break;
      }
      case 'cleanse': {
        for (const t of this.resolve(e.target ?? 'self', ctx)) {
          if (!t.alive) continue;
          const removable = t.statuses.filter((s) => STATUSES[s.id].kind === 'debuff' && !STATUSES[s.id].permanent).slice(0, e.count);
          if (removable.length === 0) continue;
          t.statuses = t.statuses.filter((s) => !removable.includes(s));
          this.events.push({ t: 'cleanse', uid: t.uid, removed: removable.map((s) => s.id) });
        }
        break;
      }
      case 'revive': {
        for (const t of this.resolve(e.target ?? 'source', ctx)) {
          if (t.alive) continue;
          t.alive = true;
          t.hp = Math.max(1, Math.round(t.maxHp * e.pctHp));
          t.statuses = [];
          t.tm = 0;
          this.events.push({ t: 'revive', uid: t.uid, hpAfter: t.hp });
        }
        break;
      }
      case 'extraTurn': {
        if (actor.alive && this.extraChain < 1 && this.extraTurn !== actor) {
          this.extraTurn = actor;
          this.events.push({ t: 'extraTurn', uid: actor.uid });
        }
        break;
      }
    }
  }

  // -------------------------------------------------------------- targeting

  private foe(side: Side): Side {
    return side === 'hero' ? 'enemy' : 'hero';
  }

  /** Units a single-target attack may choose from. */
  private targetable(side: Side): Unit[] {
    const all = this.living(side);
    const open = all.filter((u) => !u.statuses.some((s) => STATUSES[s.id].veil));
    return open.length ? open : all;
  }

  private pickPrimary(actor: Unit, rule: TargetRule): Unit | undefined {
    const foes = this.targetable(this.foe(actor.side));
    if (foes.length === 0) return undefined;
    const provoke = actor.statuses.find((s) => STATUSES[s.id].provoke);
    if (provoke) {
      const p = foes.find((u) => u.uid === provoke.sourceUid);
      if (p) return p;
    }
    if (actor.side === 'hero' && this.marked) {
      const m = foes.find((u) => u.uid === this.marked);
      if (m) return m;
    }
    switch (rule) {
      case 'enemyFront':
      case 'frontRow':
        return this.rng.pick(inRow(foes, 'front'));
      case 'backRow':
        return this.rng.pick(inRow(foes, 'back'));
      case 'enemyLowestHp':
        return foes.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a));
      case 'enemyHighestAtk':
        return foes.reduce((a, b) => (this.stat(b, 'atk') > this.stat(a, 'atk') ? b : a));
      default:
        return this.rng.pick(foes);
    }
  }

  private resolve(rule: TargetRule, ctx: ActionCtx, forAim = false): Unit[] {
    const { actor } = ctx;
    const allies = this.living(actor.side);
    const foes = this.living(this.foe(actor.side));
    switch (rule) {
      case 'enemy':
      case 'enemyLowestHp':
      case 'enemyHighestAtk':
      case 'enemyFront':
        return ctx.primary ? [ctx.primary] : [];
      case 'allEnemies':
        return foes;
      case 'frontRow':
        return inRow(foes, 'front');
      case 'backRow':
        return inRow(foes, 'back');
      case 'randomEnemies':
        return forAim ? foes : [...new Set(ctx.hitTargets)];
      case 'otherEnemy': {
        const others = foes.filter((u) => u !== ctx.primary);
        return others.length ? [this.rng.pick(others)] : [];
      }
      case 'self':
        return [actor];
      case 'allAllies':
        return allies;
      case 'allyLowestHp':
        return allies.length ? [allies.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a))] : [];
      case 'hitTargets':
        return [...new Set(ctx.hitTargets)];
      case 'source':
        return ctx.source ? [ctx.source] : [];
    }
  }

  // ----------------------------------------------------------------- damage

  private affinityAdv(a: Affinity, b: Affinity): -1 | 0 | 1 {
    const beats = BALANCE.affinity.beats;
    if (beats[a] === b) return 1;
    if (beats[b] === a) return -1;
    return 0;
  }

  private hit(ctx: ActionCtx, target: Unit, e: Extract<Effect, { type: 'damage' }>, index: number, count: number) {
    const { actor } = ctx;
    const stat = e.stat ?? 'atk';
    const statValue = stat === 'hp' ? actor.maxHp : this.stat(actor, stat);
    const S = Math.max(1, statValue * C.statAsAtk[stat]);
    const def = this.stat(target, 'def') * (1 - (e.ignoreDef ?? 0));
    const adv = this.affinityAdv(actor.affinity, target.affinity);
    const critChance = Math.min(C.critRateCap, this.stat(actor, 'critRate') + (adv > 0 ? BALANCE.affinity.advantageCrit : 0));
    const crit = this.rng.chance(critChance / 100);

    let dmg = S * e.mult * (S / (S + def * C.defWeight));
    if (crit) dmg *= 1 + this.stat(actor, 'critDmg') / 100;
    dmg *= adv > 0 ? BALANCE.affinity.advantageDmg : adv < 0 ? BALANCE.affinity.disadvantageDmg : 1;
    const am = this.mods(actor);
    const big = isBig(target.rank);
    const bonus = am.dmgDealtPct + (adv > 0 ? am.advDmgPct : 0) + (big ? am.bossDmgPct : 0) + (target.hp / target.maxHp < C.executeBelow ? am.executeDmgPct : 0);
    dmg *= Math.max(0.1, 1 + bonus) * Math.max(0.1, 1 + this.mods(target).dmgTakenPct);
    for (const p of target.passives ?? []) if (p.guard && actor.statuses.some((s) => s.id === p.guard!.status)) dmg *= Math.max(0, 1 + p.guard.dmgTakenPct);
    if (e.execute && target.hp / target.maxHp < e.execute.below) dmg *= e.execute.mult;
    for (const s of actor.statuses) {
      const m = STATUSES[s.id].dmgMult;
      if (m) dmg *= m ** s.stacks;
    }
    if (actor.rank === 'boss' || actor.rank === 'midboss') dmg *= 1 + Math.max(0, this.turnCount - C.enrageAfterTurns) * C.enragePerTurn;
    dmg *= ctx.scale * this.rng.range(1 - C.variance, 1 + C.variance);
    const amount = Math.max(1, Math.round(dmg));

    const { dealt, absorbed } = this.loseHp(target, amount);
    ctx.totalDamage += dealt;
    ctx.crit ||= crit;
    ctx.hitTargets.push(target);
    if (target.side !== actor.side) ctx.damaged.add(target);
    this.events.push({ t: 'hit', source: actor.uid, target: target.uid, amount: dealt, absorbed, crit, adv, hpAfter: target.hp, shieldAfter: this.shieldOf(target), hit: index, hits: count });

    const reflect = Math.max(0, ...target.statuses.map((s) => STATUSES[s.id].reflectPct ?? 0));
    if (reflect > 0 && dealt > 0 && actor.alive) {
      const back = this.loseHp(actor, Math.max(1, Math.round(dealt * reflect)));
      this.events.push({ t: 'hit', source: target.uid, target: actor.uid, amount: back.dealt, absorbed: back.absorbed, crit: false, adv: 0, hpAfter: actor.hp, shieldAfter: this.shieldOf(actor), hit: 0, hits: 1, reflected: true });
      if (actor.hp <= 0) this.die(actor, target);
    }

    if (target.hp <= 0) {
      this.die(target, actor);
      if (!target.alive) ctx.killed.push(target);
    } else {
      this.checkHpTriggers(target);
    }
  }

  /** Remove HP through shields, honouring Fortify. Does not handle death. */
  private loseHp(u: Unit, amount: number): { dealt: number; absorbed: number } {
    let absorbed = 0;
    const shield = u.statuses.find((s) => s.id === 'shield');
    if (shield?.amount) {
      absorbed = Math.min(shield.amount, amount);
      shield.amount -= absorbed;
      if (shield.amount <= 0) {
        u.statuses.splice(u.statuses.indexOf(shield), 1);
        this.events.push({ t: 'statusEnd', uid: u.uid, status: 'shield' });
      }
    }
    let dealt = amount - absorbed;
    if (dealt >= u.hp && u.statuses.some((s) => STATUSES[s.id].fortify)) dealt = Math.max(0, u.hp - 1);
    u.hp = Math.max(0, u.hp - dealt);
    return { dealt, absorbed };
  }

  private heal(source: Unit, target: Unit, raw: number) {
    if (!target.alive || raw <= 0) return;
    const amount = Math.min(target.maxHp - target.hp, Math.round(raw * Math.max(0, 1 + this.mods(target).healReceivedPct)));
    if (amount <= 0) return;
    target.hp += amount;
    this.events.push({ t: 'heal', source: source.uid, target: target.uid, amount, hpAfter: target.hp });
  }

  private applyStatus(source: Unit, target: Unit, id: StatusId, turns: number, stacks: number, chance: number) {
    const def = STATUSES[id];
    if (!this.rng.chance(chance)) return;
    if (def.kind === 'debuff') {
      const immune = target.passives?.some((p) => p.immune?.includes(id)) || target.statuses.some((s) => STATUSES[s.id].immunity);
      if (immune) {
        this.events.push({ t: 'status', source: source.uid, target: target.uid, status: id, result: 'immune', stacks: 0, turns: 0 });
        return;
      }
      const r = BALANCE.resist;
      const resist = Math.max(r.min, Math.min(r.max, r.base + (this.stat(target, 'res') - this.stat(source, 'acc')) * r.perPoint));
      if (this.rng.chance(resist)) {
        this.events.push({ t: 'status', source: source.uid, target: target.uid, status: id, result: 'resisted', stacks: 0, turns: 0 });
        return;
      }
    }
    const max = def.maxStacks ?? 1;
    let inst = target.statuses.find((s) => s.id === id);
    if (inst) {
      inst.stacks = Math.min(max, inst.stacks + stacks);
      inst.turns = Math.max(inst.turns, turns);
      inst.sourceAtk = Math.max(inst.sourceAtk, this.stat(source, 'atk'));
    } else {
      inst = { id, turns, stacks: Math.min(max, stacks), sourceUid: source.uid, sourceAtk: this.stat(source, 'atk'), fresh: target === this.current };
      target.statuses.push(inst);
    }
    this.events.push({ t: 'status', source: source.uid, target: target.uid, status: id, result: 'applied', stacks: inst.stacks, turns: inst.turns });
  }

  /** The unit whose turn is being resolved. */
  private get current(): Unit | undefined {
    for (let i = this.events.length - 1; i >= 0; i--) {
      const e = this.events[i];
      if (e.t === 'turn') return this.unit(e.uid);
    }
    return undefined;
  }

  // ------------------------------------------------------- death & passives

  private die(u: Unit, killer?: Unit) {
    if (!u.alive) return;
    u.alive = false;
    u.hp = 0;
    u.tm = 0;
    const had = u.statuses.map((s) => s.id);
    this.events.push({ t: 'death', uid: u.uid, ...(killer ? { killer: killer.uid } : {}) });
    if (this.marked === u.uid) this.marked = null;

    for (const ally of this.living(u.side)) {
      this.fire(ally, 'onAllyDeath', { source: u });
      if (u.alive) return; // revived
    }
    u.statuses = [];
    for (const foe of this.living(this.foe(u.side))) this.fire(foe, 'onEnemyDeath', { source: u, deadHad: had });
  }

  private checkHpTriggers(u: Unit) {
    const below = (u.passives ?? []).some((p) => p.triggers?.some((t) => t.on === 'onHpBelow' && t.hpBelow != null && u.hp / u.maxHp < t.hpBelow));
    if (below) this.fire(u, 'onHpBelow');
  }

  private depth = 0;

  /**
   * Run the owner's passive triggers for `on`. `source` is the unit that caused it
   * (attacker, dead unit, crit ally...), `hit` the units the owner's action hit.
   */
  private fire(owner: Unit, on: PassiveTrigger, opts: { source?: Unit; deadHad?: StatusId[]; hit?: Unit[] } = {}) {
    if (!owner.alive || this.depth >= 2) return;
    const { source, deadHad, hit } = opts;
    for (const passive of owner.passives ?? []) {
      (passive.triggers ?? []).forEach((trig, i) => {
        if (trig.on !== on || !owner.alive) return;
        if (trig.deadHad && !deadHad?.includes(trig.deadHad)) return;
        if (on === 'onHpBelow' && !(trig.hpBelow != null && owner.hp / owner.maxHp < trig.hpBelow)) return;
        if (trig.every && owner.turns % trig.every !== 0) return;
        const key = `${passive.id}:${i}`;
        const limit = trig.perWave ?? (on === 'onHpBelow' ? 1 : Infinity);
        if ((owner.triggerCounts[key] ?? 0) >= limit) return;
        if (trig.chance != null && !this.rng.chance(trig.chance)) return;
        owner.triggerCounts[key] = (owner.triggerCounts[key] ?? 0) + 1;

        if (!trig.quiet) this.events.push({ t: 'passive', uid: owner.uid, name: passive.name, ...(trig.fx ? { fx: trig.fx } : {}) });
        const ctx: ActionCtx = { actor: owner, hitTargets: [...(hit ?? [])], killed: [], crit: false, totalDamage: 0, damaged: new Set(), source, scale: 1, nested: true, usedDamage: false };
        ctx.primary = source && source.side !== owner.side ? source : undefined;
        this.depth++;
        for (const e of trig.effects) this.runEffect(e, ctx);
        this.depth--;
      });
    }
  }

  // ------------------------------------------------------------------- end

  private checkEnd(): boolean {
    if (this.outcome !== 'ongoing') return true;
    if (this.living('enemy').length === 0) this.finish('win');
    else if (this.living('hero').length === 0) this.finish('lose');
    return this.outcome !== 'ongoing';
  }

  private finish(outcome: Outcome) {
    if (this.outcome !== 'ongoing') return;
    this.outcome = outcome;
    this.events.push({ t: 'end', outcome });
  }
}
