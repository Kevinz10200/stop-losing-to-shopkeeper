import { createContext, useContext } from 'react';
import type { Snapshot } from '../data/schema';
import type { LetterMeta } from './list';
import type { You } from './model';

interface LetterContext {
  meta: LetterMeta;
  /** The letter's patch, as its mode plays it. */
  snap: Snapshot;
  you: You;
  setYou: (you: You) => void;
}

export const Context = createContext<LetterContext | null>(null);

export function useLetter(): LetterContext {
  const value = useContext(Context);
  if (!value) throw new Error('Letter parts only work inside a letter');
  return value;
}
