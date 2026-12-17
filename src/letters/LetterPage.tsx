import { isValidElement, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Disclaimer } from '../components/Disclaimer';
import { Nav } from '../components/Nav';
import { loadSnapshot } from '../data/loader';
import { forMode, MODE_NAME } from '../data/modes';
import type { Snapshot } from '../data/schema';
import { anchor } from './anchor';
import riot from './art/riot.webp';
import riotStill from './art/riot-still.webp';
import { Context, useLetter } from './context';
import * as experiments from './experiments';
import { FACTS } from './facts';
import type { FactName } from './facts';
import { LETTERS } from './list';
import type { Letter } from './list';
import { DEFAULT_YOU } from './model';
import type { You } from './model';

const REPO = __REPO__ && `https://github.com/${__REPO__}`;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

const plain = (node: ReactNode): string =>
  typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(plain).join('') : isValidElement<{ children?: ReactNode }>(node) ? plain(node.props.children) : '';

function Heading({ children }: { children?: ReactNode }) {
  const id = anchor(plain(children));
  return <h2 id={id}><a href={`#${id}`}>{children}</a></h2>;
}

function Fact({ name }: { name: FactName }) {
  const { snap } = useLetter();
  const read = FACTS[name];
  if (!read) throw new Error(`There is no fact called "${name}"`);
  return <>{read(snap)}</>;
}

const Note = ({ title, children }: { title: string; children: ReactNode }) => <details className="aside"><summary>{title}</summary>{children}</details>;
const Source = ({ children }: { children: ReactNode }) => (REPO ? <a href={REPO}>{children}</a> : <>{children}</>);

/** Stands in for the company's name in a sentence, and is read out as it. */
const Riot = () => (
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcSet={riotStill} />
    <img className="riot" src={riot} width="96" height="96" alt="Riot Games" />
  </picture>
);

/** Everything a letter can use without importing it. */
const PARTS = { ...experiments, h2: Heading, Fact, Note, Riot, Source };

/** One letter on its patch. Kept free of loading, so tests can render every letter. */
export function LetterView({ letter, stored }: { letter: Letter; stored: Snapshot }) {
  const { meta, Body, slug } = letter;
  const [you, setYou] = useState<You>(DEFAULT_YOU);
  const snap = forMode(stored, meta.mode);
  const others = LETTERS.filter((l) => l.slug !== slug);
  return (
    <Context.Provider value={{ meta, snap, you, setYou }}>
      <article>
        <h1>{meta.title}</h1>
        <Body components={PARTS} />
        <footer className="colophon">
          <p>
            {day(meta.date)}{meta.updated && `, updated ${day(meta.updated)}`}. Every number is calculated on this page from patch {meta.patch}, {MODE_NAME[meta.mode]}.
            {REPO && <> <a href={`${REPO}/commits/main/letters/${slug}.mdx`}>Every change to this letter</a>.</>}
          </p>
          {others.length > 0 && (
            <nav aria-label="Other letters">
              <h2>Other letters</h2>
              <LetterList letters={others} />
            </nav>
          )}
        </footer>
      </article>
    </Context.Provider>
  );
}

const LetterList = ({ letters }: { letters: Letter[] }) => (
  <ul className="letters">
    {letters.map((l) => <li key={l.slug}><a href={`?letter=${l.slug}`}>{l.meta.title}</a><small>{day(l.meta.date)}. {l.meta.summary}</small></li>)}
  </ul>
);

/** `wanted` is the slug in the address. Empty opens the newest letter. */
export default function LetterPage({ wanted }: { wanted: string }) {
  const letter = wanted === '' ? LETTERS[0] : LETTERS.find((l) => l.slug === wanted);
  const [stored, setStored] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!letter) return;
    document.title = letter.meta.title;
    // "The newest letter" would be a different letter later on, so the address always names one.
    if (wanted === '') window.history.replaceState(null, '', `?letter=${letter.slug}${window.location.hash}`);
    loadSnapshot(letter.meta.patch).then(setStored, (e: Error) => setError(e.message));
  }, [letter, wanted]);
  useEffect(() => {
    // The browser looked for the linked section before the letter was on the page.
    if (stored && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [stored]);

  return (
    <div className="letter">
      <header className="top"><Nav page="letters" /></header>
      <main>
        {!letter ? (
          <>
            <h1>There is no such letter</h1>
            <p>These ones exist:</p>
            <LetterList letters={LETTERS} />
          </>
        ) : error ? (
          <p>The patch data did not load. {error}. Reload the page to try again.</p>
        ) : (
          stored && <LetterView letter={letter} stored={stored} />
        )}
      </main>
      <Disclaimer />
    </div>
  );
}
