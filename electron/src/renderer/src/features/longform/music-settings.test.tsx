import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { MusicSettings } from './music-settings';
import { restoreMusic } from './book-options';

const apiJson = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', () => ({ apiJson, describeError: (e: Error) => e.message }));

it('uploads a music file and keeps the default settings', async () => {
  apiJson.mockResolvedValueOnce({ path: '/out/story_music/0123456789ab.mp3' });
  const onChange = vi.fn();
  render(<MusicSettings music={null} disabled={false} onChange={onChange} onBusy={() => {}} />);
  const file = new File(['ID3'], 'Calm.mp3', { type: 'audio/mpeg' });
  fireEvent.change(screen.getByTestId('music-file'), { target: { files: [file] } });
  await waitFor(() => expect(onChange).toHaveBeenCalled());
  expect(apiJson.mock.calls[0][0]).toBe('/stories/music');
  expect((apiJson.mock.calls[0][1].body as FormData).get('music')).toBe(file);
  expect(onChange).toHaveBeenCalledWith({
    path: '/out/story_music/0123456789ab.mp3',
    name: 'Calm.mp3',
    gainDb: -18,
    duck: true,
    introS: 4,
    outroS: 5,
  });
});

it('edits and removes the chosen music', () => {
  const onChange = vi.fn();
  const music = restoreMusic({ path: 'p', name: 'Calm.mp3' });
  render(<MusicSettings music={music} disabled={false} onChange={onChange} onBusy={() => {}} />);
  fireEvent.change(screen.getByLabelText(i18n.t('audiobook.music_intro')), {
    target: { value: '2' },
  });
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ introS: 2 }));
  fireEvent.click(screen.getByText(i18n.t('audiobook.music_remove')));
  expect(onChange).toHaveBeenLastCalledWith(null);
});

it('shows the upload error', async () => {
  apiJson.mockRejectedValueOnce(new Error('music must be mp3, wav, m4a, ogg or flac'));
  render(<MusicSettings music={null} disabled={false} onChange={() => {}} onBusy={() => {}} />);
  fireEvent.change(screen.getByTestId('music-file'), {
    target: { files: [new File(['x'], 'a.exe')] },
  });
  expect(await screen.findByText(/music must be mp3/)).toBeInTheDocument();
});
