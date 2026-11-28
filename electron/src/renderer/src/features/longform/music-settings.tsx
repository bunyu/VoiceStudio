import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MusicIcon } from 'lucide-react';
import { SettingsSection } from './settings-section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { PipelineFailure } from '@/components/pipeline-failure';
import { apiJson, describeError } from '@/lib/api/client';
import { MUSIC_DEFAULTS, restoreMusic, type MusicOption } from './book-options';

/** Music bed under the narration: one file, volume, ducking, intro and outro. */
export function MusicSettings({
  music,
  disabled,
  onChange,
  onBusy,
}: {
  music: MusicOption | null;
  disabled: boolean;
  onChange: (music: MusicOption | null) => void;
  onBusy: (busy: boolean) => void;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const upload = async (file: File) => {
    if (disabled || controller.current) return;
    const current = new AbortController();
    controller.current = current;
    onBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set('music', file);
      const result = await apiJson<{ path: string }>('/stories/music', {
        method: 'POST',
        body,
        signal: current.signal,
      });
      if (!current.signal.aborted)
        onChange(restoreMusic({ ...MUSIC_DEFAULTS, ...music, path: result.path, name: file.name }));
    } catch (cause) {
      if (!current.signal.aborted) setError(describeError(cause));
    } finally {
      if (controller.current === current) {
        controller.current = null;
        onBusy(false);
      }
    }
  };
  const update = (value: Partial<MusicOption>) =>
    music && onChange(restoreMusic({ ...music, ...value }));
  const seconds = (key: 'introS' | 'outroS', label: string) => (
    <label className="block space-y-1 text-xs text-muted-foreground">
      {label}
      <Input
        type="number"
        min={0}
        max={30}
        step={0.5}
        aria-label={label}
        disabled={disabled}
        value={music?.[key] ?? MUSIC_DEFAULTS[key]}
        onChange={(e) => update({ [key]: Number(e.target.value) })}
      />
    </label>
  );
  return (
    <SettingsSection
      title={t('audiobook.music')}
      icon={MusicIcon}
      meta={music?.name ?? t('audiobook.music_none')}
    >
      <p className="text-xs text-muted-foreground">{t('audiobook.music_help')}</p>
      <input
        ref={input}
        type="file"
        className="hidden"
        data-testid="music-file"
        accept=".mp3,.wav,.m4a,.ogg,.flac,audio/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void upload(file);
        }}
      />
      {music && <p className="break-all text-xs text-muted-foreground">{music.name}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          <MusicIcon />
          {t(music ? 'audiobook.music_replace' : 'audiobook.music_add')}
        </Button>
        {music && (
          <Button variant="ghost" size="sm" disabled={disabled} onClick={() => onChange(null)}>
            {t('audiobook.music_remove')}
          </Button>
        )}
      </div>
      {music && (
        <div className="space-y-2">
          <label className="block space-y-1 text-xs text-muted-foreground">
            {t('audiobook.music_volume', { db: music.gainDb })}
            <input
              type="range"
              min={-40}
              max={0}
              step={1}
              aria-label={t('audiobook.music_volume', { db: music.gainDb })}
              disabled={disabled}
              value={music.gainDb}
              className="w-full"
              onChange={(e) => update({ gainDb: Number(e.target.value) })}
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            {t('audiobook.music_duck')}
            <Switch
              aria-label={t('audiobook.music_duck')}
              checked={music.duck}
              disabled={disabled}
              onCheckedChange={(duck) => update({ duck })}
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {seconds('introS', t('audiobook.music_intro'))}
            {seconds('outroS', t('audiobook.music_outro'))}
          </div>
        </div>
      )}
      {error && <PipelineFailure fallback={error} onDismiss={() => setError(null)} />}
    </SettingsSection>
  );
}
