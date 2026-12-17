import { useState } from 'react';
import type { ReactNode } from 'react';

const SHIELD = 'M8 1.2 13.9 3.3v4.3c0 3.4-2.4 6-5.9 7.2-3.5-1.2-5.9-3.8-5.9-7.2V3.3z';

/** Original drawings, shown when the game's own icon cannot load. Each uses its own color from styles.css. */
const SHAPES = {
  health: <path d="M8 14.2 2.1 8.4a3.8 3.8 0 0 1 5.3-5.5l.6.6.6-.6a3.8 3.8 0 0 1 5.3 5.5z" />,
  armor: <path d={SHIELD} />,
  pen: (
    <>
      <path d={SHIELD} />
      <path d="M10.4.6 6.6 7h3L6 15.4" fill="none" stroke="var(--panel)" strokeWidth="1.7" />
    </>
  ),
  ad: <path d="m14.8 1.2-.5 3.6-6.8 6.8-3.1-3.1 6.8-6.8zM3.3 8.3l4.4 4.4-1.2 1.2-1.6-1.6-2.5 2.5-1.2-1.2 2.5-2.5-1.6-1.6z" />,
  speed: <path d="M9.8.8 2.9 9.2h4.2L5.9 15.2l7.2-8.6H8.7z" />,
  crit: <path d="m8 .6 1.6 4.2 4-2.4-2.4 4L15.4 8l-4.2 1.6 2.4 4-4-2.4L8 15.4l-1.6-4.2-4 2.4 2.4-4L.6 8l4.2-1.6-2.4-4 4 2.4z" />,
  onHit: <path d="M8 .9c2.6 3.4 4.8 6 4.8 8.9a4.8 4.8 0 0 1-9.6 0C3.2 6.9 5.4 4.3 8 .9z" />,
  giantSlayer: <path d="m8 1 5.6 5.6-1.6 1.6L8 4.2l-4 4-1.6-1.6zm0 6 5.6 5.6-1.6 1.6-4-4-4 4-1.6-1.6z" />,
  gold: (
    <>
      <circle cx="8" cy="8" r="6.8" />
      <circle cx="8" cy="8" r="4" fill="none" stroke="var(--panel)" strokeWidth="1.3" />
    </>
  ),
};

/**
 * The icons League uses in its own tooltips. Loaded from CommunityDragon, not copied into this repository.
 * Pinned to one patch so a later change there cannot break them.
 */
const ART = 'https://raw.communitydragon.org/16.24/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol';
const FILES: Record<keyof typeof SHAPES, string> = {
  health: 'statsicon/scalehealth',
  armor: 'statsicon/scalearmor',
  pen: 'statsicon/scaleapen',
  ad: 'statsicon/scalead',
  speed: 'statsicon/scaleas',
  crit: 'statsicon/scalecrit',
  onHit: 'statsicon/onhit',
  giantSlayer: 'statsicon/scaleda',
  gold: 'gameplay/goldcoins',
};

export type StatKind = keyof typeof SHAPES | 'level';

export function StatIcon({ kind }: { kind: StatKind }) {
  const [failed, setFailed] = useState(false);
  if (kind === 'level') return <span className="stat-icon level" aria-hidden="true">Lv</span>;
  if (!failed) return <img className={`stat-icon ${kind}`} src={`${ART}/${FILES[kind]}.png`} alt="" onError={() => setFailed(true)} />;
  return <svg className={`stat-icon ${kind}`} viewBox="0 0 16 16" aria-hidden="true">{SHAPES[kind]}</svg>;
}

/** An icon with its value. The name shows on hover and is read out by screen readers. */
export function Stat({ kind, name, children }: { kind: StatKind; name: string; children: ReactNode }) {
  return (
    <span className="stat" title={name}>
      <StatIcon kind={kind} />
      <span className="hidden">{name}: </span>
      <span>{children}</span>
    </span>
  );
}
