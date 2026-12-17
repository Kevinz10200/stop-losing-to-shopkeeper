import { lazy, Suspense } from 'react';
import { App } from './App';

const Letters = lazy(() => import('../letters/LetterPage'));

/** `?letter=<slug>` opens a letter. Comparator links never carry it, so they keep working as before. */
export function Root() {
  const letter = new URLSearchParams(window.location.search).get('letter');
  return letter === null ? <App /> : <Suspense><Letters wanted={letter} /></Suspense>;
}
