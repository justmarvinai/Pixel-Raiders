import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { stageAt } from '@/data/stages';
import { useGame } from '@/game/store';
import { Button, asset } from './kit';
import { useUi } from './uiStore';

const LAYERS = ['sky', 'far', 'mid', 'near', 'ground', 'fore'];

export function TitleScreen({ ready }: { ready: boolean }) {
  const run = useGame((s) => s.run);
  const returning = useGame((s) => s.stats.waves > 0 || s.stats.playSeconds > 0);

  const start = () => {
    audio.ui('open');
    const g = useGame.getState();
    const away = (Date.now() - g.lastSeen) / 1000;
    if (returning && away >= BALANCE.offline.minSeconds) g.applyAway(away);
    useUi.setState({ screen: 'game' });
  };

  return (
    <div className="title">
      <div className="title-sky">
        {LAYERS.map((l, i) => (
          <div key={l} className={`title-layer title-layer-${i}`} style={{ backgroundImage: `url(${asset(`backdrops/plains/${l}.png`)})` }} />
        ))}
      </div>
      <div className="title-shade" />
      <img className="px title-logo" src={asset('ui/sprites/logo.png')} width={220 * 4} height={80 * 4} alt="Pixel Raiders" draggable={false} />
      <div className="title-menu">
        <Button className="title-start" onClick={start} disabled={!ready}>
          {!ready ? 'Loading...' : returning ? 'Continue' : 'Start'}
        </Button>
        {returning && (
          <div className="title-save">
            {stageAt(run.stage).def.name} · Stage {run.stage} · Wave {run.wave}
          </div>
        )}
      </div>
      <div className="title-foot">Milestone 1 · The Battlefield · v0.0.1</div>
    </div>
  );
}
