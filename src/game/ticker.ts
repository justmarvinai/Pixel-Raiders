import { FEATURES, featureOpen } from '@/data/features';
import { TIPS, TUTORIAL_DONE } from '@/data/tutorial';
import { accountEvent, challengesReady } from '@/engine/quests';
import { hud } from './hud';
import { accountOf, useGame } from './store';
import { t } from './text';

/**
 * Keep the daily systems on the clock while the game runs: a new day, week,
 * event or Merchant shelf starts on time, and rewards that were ready when
 * theirs ended are paid out and shown. Returns a stop function.
 */
export function startTicker(intervalMs = 5000): () => void {
  tickOnce();
  const timer = setInterval(tickOnce, intervalMs);
  return () => clearInterval(timer);
}

/** One beat of the ticker (also right after the testing tools move the calendar). */
export function tickOnce() {
  const g = useGame.getState();
  if (!g.flags.started) return;
  const res = g.tick();
  if (Object.keys(res.drops).length > 0) {
    hud.toast('chest', t('Unclaimed rewards collected'), 'level');
    hud.loot(res.drops);
  }
  const acc = accountOf(useGame.getState());
  const event = accountEvent(acc);
  if (res.event && event) hud.toast(event.icon, t('{name} has begun', { name: t(event.name) }), 'level');
  if (g.flags.tutorial !== TUTORIAL_DONE) return;
  if (featureOpen('challenges', g.player.level) && challengesReady(acc) > 0) hud.tip('challenges', g.seeTip('challenges'));
  // A save older than a feature never saw it unlock with a level: explain it once.
  for (const f of FEATURES) if (f.level && f.id in TIPS && featureOpen(f.id, g.player.level)) hud.tip(f.id, g.seeTip(f.id));
}
