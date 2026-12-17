import type { Snapshot } from '../data/schema';
import { RAW_KEY } from '../engine/compare';

/** Item art is loaded from Riot's Data Dragon, not copied into this repository. */
export function Icon({ id, snap, size = 28 }: { id: string; snap: Snapshot; size?: number }) {
  if (id === RAW_KEY || id === 'none') {
    return <span className="icon blank" style={{ width: size, height: size }} aria-hidden="true">{id === 'none' ? '–' : 'AD'}</span>;
  }
  return <img className="icon" width={size} height={size} alt="" src={`https://ddragon.leagueoflegends.com/cdn/${snap.meta.dataDragonVersion}/img/item/${id}.png`} />;
}
