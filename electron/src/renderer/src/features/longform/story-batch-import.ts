import { importToText } from '@shared/utils/importStory';
import { blankLongformDraft, type Draft } from './longform-session';

/** Files whose text the Stories editor reads directly (others go to /audiobook/import). */
export const STORY_TEXT_FILE = /\.(txt|md|markdown|srt|vtt)$/i;

/** One new Stories project per imported file: the file stem names it and the
 *  first `# ` heading (or the stem) titles it. Files with no text are skipped. */
export function storyDraftsFromFiles(
  files: { name: string; text: string }[],
): { name: string; draft: Draft }[] {
  return files.flatMap(({ name, text }) => {
    const body = importToText(name, text).trim();
    if (!body) return [];
    const stem = name.replace(/\.[^.]+$/, '').trim() || name;
    const heading = /^#[ \t]+(\S.*)$/m.exec(body)?.[1]?.trim();
    return [
      { name: stem, draft: { ...blankLongformDraft(), importText: body, title: heading || stem } },
    ];
  });
}
