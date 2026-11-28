export const metadataFields = ['author', 'narrator', 'year', 'genre', 'description'] as const;
export interface BookOptions {
  metadata: Partial<Record<(typeof metadataFields)[number], string>>;
  loudness: 'off' | 'acx' | 'podcast';
  cover: { path: string; name: string } | null;
  lexicon: { word: string; pronunciation: string }[];
  music: MusicOption | null;
}
/** A music bed under the narration (uploaded via /stories/music). */
export interface MusicOption {
  path: string;
  name: string;
  gainDb: number;
  duck: boolean;
  introS: number;
  outroS: number;
}
export const MUSIC_DEFAULTS = { gainDb: -18, duck: true, introS: 4, outroS: 5 } as const;
const clamp = (value: unknown, lo: number, hi: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(hi, Math.max(lo, value))
    : fallback;
export function restoreMusic(value: Partial<MusicOption> | null | undefined): MusicOption | null {
  if (typeof value?.path !== 'string' || typeof value.name !== 'string') return null;
  return {
    path: value.path,
    name: value.name,
    gainDb: clamp(value.gainDb, -40, 0, MUSIC_DEFAULTS.gainDb),
    duck: typeof value.duck === 'boolean' ? value.duck : MUSIC_DEFAULTS.duck,
    introS: clamp(value.introS, 0, 30, MUSIC_DEFAULTS.introS),
    outroS: clamp(value.outroS, 0, 30, MUSIC_DEFAULTS.outroS),
  };
}
/** The render request fields for a music bed; none when no music is chosen. */
export function musicRequest(music: MusicOption | null) {
  if (!music) return {};
  return {
    music_path: music.path,
    music_gain_db: music.gainDb,
    music_duck: music.duck,
    music_intro_s: music.introS,
    music_outro_s: music.outroS,
  };
}
export function restoreBookOptions(value: Partial<BookOptions> | null | undefined): BookOptions {
  const metadata = Object.fromEntries(
    metadataFields.flatMap((key) =>
      typeof value?.metadata?.[key] === 'string' ? [[key, value.metadata[key]]] : [],
    ),
  );
  return {
    metadata,
    loudness: value?.loudness === 'acx' || value?.loudness === 'podcast' ? value.loudness : 'off',
    cover:
      typeof value?.cover?.path === 'string' && typeof value.cover.name === 'string'
        ? value.cover
        : null,
    lexicon: Array.isArray(value?.lexicon)
      ? value.lexicon.filter(
          (row) => row && typeof row.word === 'string' && typeof row.pronunciation === 'string',
        )
      : [],
    music: restoreMusic(value?.music),
  };
}
export function duplicateWords(rows: BookOptions['lexicon']): boolean {
  const keys = rows.map((row) => row.word.trim().toLowerCase()).filter(Boolean);
  return new Set(keys).size !== keys.length;
}
export function lexiconMap(rows: BookOptions['lexicon']) {
  if (duplicateWords(rows)) throw new Error('Duplicate pronunciation words');
  return Object.fromEntries(
    rows
      .filter((row) => row.word.trim() && row.pronunciation.trim())
      .map((row) => [row.word.trim(), row.pronunciation.trim()]),
  );
}
