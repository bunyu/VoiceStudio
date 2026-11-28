import { expect, it } from 'vitest';
import { storyDraftsFromFiles } from './story-batch-import';

it('makes one Stories draft per file, named by the file and titled by its heading', () => {
  const drafts = storyDraftsFromFiles([
    { name: 'dragon.md', text: '# The **Brave** Dragon\n\n[Narrator] Once upon a time.' },
    { name: 'foret.txt', text: 'Il était une fois.' },
  ]);
  expect(drafts.map((d) => d.name)).toEqual(['dragon', 'foret']);
  expect(drafts[0].draft.title).toBe('The Brave Dragon');
  expect(drafts[0].draft.importText).toBe('# The Brave Dragon\n\n[Narrator] Once upon a time.');
  expect(drafts[1].draft.title).toBe('foret');
  expect(drafts[1].draft.lines).toEqual([]);
});

it('skips empty files', () => {
  expect(storyDraftsFromFiles([{ name: 'empty.md', text: '---\ntitle: x\n---\n\n' }])).toEqual([]);
});
