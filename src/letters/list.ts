import type { MDXContent } from 'mdx/types';
import { MODES } from '../data/modes';
import type { Mode } from '../data/modes';

/** Every letter starts with `export const meta = {...}` holding these. */
export interface LetterMeta {
  title: string;
  /** For the list of letters. */
  summary: string;
  /** Publication day, YYYY-MM-DD. Letters are ordered by it. */
  date: string;
  /** Set when a published letter is changed in a way readers should know about. */
  updated?: string;
  /** The stored patch its numbers come from. A letter stays on it, so its text keeps matching its numbers. */
  patch: string;
  mode: Mode;
}

export interface Letter {
  /** File name without the extension. Part of the address, so renaming the file breaks shared links. */
  slug: string;
  meta: LetterMeta;
  Body: MDXContent;
}

const files = import.meta.glob<{ default: MDXContent; meta?: LetterMeta }>('../../letters/*.mdx', { eager: true });
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Why this letter cannot be published, or null. */
export function metaProblem(m: Partial<LetterMeta> | undefined): string | null {
  if (!m) return 'has no `export const meta`';
  for (const k of ['title', 'summary', 'patch'] as const) if (!m[k]) return `is missing meta.${k}`;
  if (!DAY.test(m.date ?? '')) return 'needs meta.date as YYYY-MM-DD';
  if (m.updated !== undefined && !DAY.test(m.updated)) return 'needs meta.updated as YYYY-MM-DD';
  if (!MODES.some((x) => x === m.mode)) return `needs meta.mode to be one of ${MODES.join(', ')}`;
  return null;
}

/** Newest first. */
export const LETTERS: Letter[] = Object.entries(files)
  .map(([path, file]) => {
    const problem = metaProblem(file.meta);
    if (problem) throw new Error(`${path} ${problem}`);
    return { slug: path.split('/').at(-1)!.replace(/\.mdx$/, ''), meta: file.meta!, Body: file.default };
  })
  .sort((a, b) => b.meta.date.localeCompare(a.meta.date) || a.slug.localeCompare(b.slug));
