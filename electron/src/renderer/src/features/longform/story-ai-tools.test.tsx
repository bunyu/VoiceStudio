import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { StoryAiTools } from './story-ai-tools';
import { blankLongformDraft } from './longform-session';

const apiJson = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', async (real) => ({
  ...(await real<typeof import('@/lib/api/client')>()),
  apiJson,
}));

const draft = (importText = '') => ({ ...blankLongformDraft(), importText });

it('writes a story from an idea and puts it in the editor', async () => {
  apiJson.mockResolvedValueOnce({
    title: 'Le dragon',
    script: '[Narrator] Il était une fois.',
    characters: [],
  });
  const onChange = vi.fn();
  render(<StoryAiTools draft={draft()} disabled={false} onChange={onChange} onBusy={() => {}} />);
  fireEvent.click(screen.getByText(i18n.t('stories.ai_write')));
  fireEvent.change(screen.getByLabelText(i18n.t('stories.ai_idea')), {
    target: { value: ' un dragon qui a peur du noir ' },
  });
  fireEvent.change(screen.getByLabelText(i18n.t('stories.ai_language')), {
    target: { value: 'fr' },
  });
  fireEvent.click(screen.getByText(i18n.t('stories.ai_write_go')));
  await waitFor(() => expect(onChange).toHaveBeenCalled());
  expect(apiJson.mock.calls[0][0]).toBe('/stories/write');
  expect(JSON.parse(apiJson.mock.calls[0][1].body)).toEqual({
    idea: 'un dragon qui a peur du noir',
    language: 'fr',
    minutes: 5,
    listener_age: 8,
    tone: '',
  });
  expect(onChange).toHaveBeenCalledWith({
    importText: '[Narrator] Il était une fois.',
    title: 'Le dragon',
  });
});

it('explains how to turn the AI on when no provider is set', async () => {
  const { ApiError } = await import('@/lib/api/client');
  apiJson.mockRejectedValueOnce(new ApiError(503, 'story_writer_unavailable'));
  render(
    <StoryAiTools
      draft={draft('Some text')}
      disabled={false}
      onChange={() => {}}
      onBusy={() => {}}
    />,
  );
  fireEvent.click(screen.getByText(i18n.t('stories.ai_cast')));
  expect(await screen.findByText(i18n.t('stories.ai_unavailable'))).toBeInTheDocument();
});

it('casts the current text and reports kept chunks', async () => {
  apiJson.mockResolvedValueOnce({ script: '[Narrator] Hi.', rejected_chunks: 1 });
  const onChange = vi.fn();
  render(
    <StoryAiTools draft={draft('Hi.')} disabled={false} onChange={onChange} onBusy={() => {}} />,
  );
  fireEvent.click(screen.getByText(i18n.t('stories.ai_cast')));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith({ importText: '[Narrator] Hi.' }));
  expect(await screen.findByText(i18n.t('stories.ai_cast_kept', { count: 1 }))).toBeInTheDocument();
});

it('cannot cast an empty editor', () => {
  render(<StoryAiTools draft={draft()} disabled={false} onChange={() => {}} onBusy={() => {}} />);
  expect(screen.getByText(i18n.t('stories.ai_cast')).closest('button')).toBeDisabled();
});
