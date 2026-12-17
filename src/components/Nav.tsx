const KEY = 'comparator';

/** Keeps the last comparator setup, so coming back from a letter does not lose it. Only for this browser tab. */
export function rememberComparator(query: string) {
  try {
    sessionStorage.setItem(KEY, query);
  } catch {
    // Storage can be blocked. The tab then opens the default setup.
  }
}
function lastComparator(): string {
  try {
    return sessionStorage.getItem(KEY) ?? './';
  } catch {
    return './';
  }
}

export function Nav({ page }: { page: 'comparator' | 'letters' }) {
  return (
    <div className="site">
      <p className="brand">Stop Losing to Shopkeeper</p>
      <nav aria-label="Pages">
        <a href={page === 'comparator' ? '' : lastComparator()} aria-current={page === 'comparator' ? 'page' : undefined}>Comparator</a>
        <a href="?letter" aria-current={page === 'letters' ? 'page' : undefined}>Letters</a>
      </nav>
    </div>
  );
}
