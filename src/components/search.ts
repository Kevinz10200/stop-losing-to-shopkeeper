/** Common player shorthand, by champion or item id. */
const NICKNAMES: Record<string, string> = {
  '3036': 'ldr',
  '3033': 'mr',
  '3153': 'botrk bork',
  '3031': 'ie',
  '3046': 'pd',
  '3072': 'bt',
  '3094': 'rfc',
  '3508': 'er',
  '3026': 'ga',
  '3071': 'bc',
  '3078': 'tf triforce',
  '3139': 'qss merc',
  '3124': 'grb',
  '3085': 'hurricane',
  '3032': 'yuntal',
  '3006': 'zerkers boots',
  '3172': 'boots',
  '3142': 'yomuus',
  '1038': 'bf',
  Aatrox: 'aa',
  AurelionSol: 'asol',
  Blitzcrank: 'blitz',
  Caitlyn: 'cait',
  Cassiopeia: 'cass',
  DrMundo: 'mundo',
  Ezreal: 'ez',
  Gangplank: 'gp',
  Heimerdinger: 'heimer donger',
  JarvanIV: 'j4',
  Katarina: 'kat',
  Leblanc: 'lb',
  Malphite: 'malph',
  MasterYi: 'yi',
  MissFortune: 'mf',
  MonkeyKing: 'monkey king',
  Nidalee: 'nid',
  Tristana: 'trist',
  TwistedFate: 'tf',
  Vladimir: 'vlad',
  Volibear: 'voli',
  XinZhao: 'xz',
};

/** Lower case, without accents, spaces or punctuation: "Kha'Zix" becomes "khazix". */
const plain = (s: string) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
const words = (s: string) => s.split(/[\s-]+/).map(plain).filter(Boolean);

/** Matching options, best first: nickname, start of name, start of a later word, anywhere in the name. */
export function search<T extends { value: string; label: string }>(options: T[], query: string): T[] {
  const q = plain(query);
  if (!q) return options;
  const rank = (o: T): number => {
    const name = plain(o.label);
    if (words(NICKNAMES[o.value] ?? '').includes(q)) return 0;
    if (name.startsWith(q)) return 1;
    if (words(o.label).some((w) => w.startsWith(q))) return 2;
    if (name.includes(q) || words(NICKNAMES[o.value] ?? '').some((w) => w.startsWith(q))) return 3;
    return -1;
  };
  return options
    .map((o) => ({ o, r: rank(o) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r)
    .map((x) => x.o);
}
