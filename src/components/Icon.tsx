import type { Snapshot } from '../data/schema';
import { RAW_KEY } from '../engine/compare';
import { CUSTOM } from '../scenarios/scenario';

interface Props {
  id: string;
  snap: Snapshot;
  size?: number;
}

/** Art is loaded from Riot's Data Dragon, not copied into this repository. */
function art(kind: 'item' | 'champion', { id, snap, size = 28 }: Props) {
  return <img className="icon" width={size} height={size} alt="" loading="lazy" src={`https://ddragon.leagueoflegends.com/cdn/${snap.meta.dataDragonVersion}/img/${kind}/${id}.png`} />;
}
function blank(text: string, size = 28) {
  return <span className="icon blank" style={{ width: size, height: size }} aria-hidden="true">{text}</span>;
}

export const Icon = (p: Props) => (p.id === RAW_KEY ? blank('AD', p.size) : art('item', p));
export const ChampionIcon = (p: Props) => (p.id === CUSTOM ? blank('?', p.size) : art('champion', p));
