import { expect, it } from 'vitest';
import { restoreBookOptions, lexiconMap, musicRequest, restoreMusic } from './book-options';
it('restores older drafts with backend-default book options', () => {
  expect(restoreBookOptions(null)).toEqual({
    metadata: {},
    loudness: 'off',
    cover: null,
    lexicon: [],
    music: null,
  });
});
it('keeps supported metadata and rejects conflicting pronunciation rows', () => {
  expect(
    restoreBookOptions({
      metadata: { author: 'Author' },
      cover: { path: '/cover.png', name: 'Cover' },
    }),
  ).toMatchObject({ metadata: { author: 'Author' }, cover: { name: 'Cover' } });
  expect(() =>
    lexiconMap([
      { word: 'SQL', pronunciation: 'sequel' },
      { word: ' sql ', pronunciation: 'letters' },
    ]),
  ).toThrow();
});
it('restores music with defaults and clamps out-of-range values', () => {
  expect(restoreMusic({ path: '/m/a.mp3', name: 'a.mp3' })).toEqual({
    path: '/m/a.mp3',
    name: 'a.mp3',
    gainDb: -18,
    duck: true,
    introS: 4,
    outroS: 5,
  });
  expect(
    restoreMusic({ path: 'p', name: 'n', gainDb: 9, introS: 99, outroS: -1, duck: false }),
  ).toMatchObject({ gainDb: 0, introS: 30, outroS: 0, duck: false });
  expect(restoreMusic({ name: 'no path' })).toBeNull();
});
it('sends music fields only when music is chosen', () => {
  expect(musicRequest(null)).toEqual({});
  expect(musicRequest(restoreMusic({ path: 'p', name: 'n' }))).toEqual({
    music_path: 'p',
    music_gain_db: -18,
    music_duck: true,
    music_intro_s: 4,
    music_outro_s: 5,
  });
});
