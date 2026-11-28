import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SparklesIcon, UsersIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ApiError, apiJson, describeError } from '@/lib/api/client';
import type { Draft } from './longform-session';

export interface StoryWriteRequest {
  idea: string;
  language: 'en' | 'fr';
  minutes: number;
  listener_age: number;
  tone: string;
}
interface StoryWriteResult {
  title: string;
  script: string;
  characters: { name: string; description: string; suggested_voice: string }[];
}

/** A failure the user can act on: no AI configured → where to add a key. */
function aiError(t: (key: string) => string, cause: unknown): string {
  if (cause instanceof ApiError && cause.status === 503) return t('stories.ai_unavailable');
  return describeError(cause);
}

/** Stories header tools: write a story from an idea, or tag who speaks in the
 *  current text. Text leaves the computer only on these clicks. */
export function StoryAiTools({
  draft,
  disabled,
  onChange,
  onBusy,
}: {
  draft: Draft;
  disabled: boolean;
  onChange: (value: Partial<Draft>) => void;
  onBusy: (busy: boolean) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<StoryWriteRequest>({
    idea: '',
    language: 'en',
    minutes: 5,
    listener_age: 8,
    tone: '',
  });
  const pending = useRef(false);
  const run = async (work: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setRunning(true);
    onBusy(true);
    setError(null);
    setNotice(null);
    try {
      await work();
    } catch (cause) {
      setError(aiError(t, cause));
    } finally {
      pending.current = false;
      setRunning(false);
      onBusy(false);
    }
  };
  const write = () =>
    run(async () => {
      const result = await apiJson<StoryWriteResult>('/stories/write', {
        method: 'POST',
        body: JSON.stringify({ ...form, idea: form.idea.trim(), tone: form.tone.trim() }),
      });
      onChange({ importText: result.script, title: result.title });
      setOpen(false);
    });
  const cast = () =>
    run(async () => {
      const result = await apiJson<{ script: string; rejected_chunks: number }>('/stories/cast', {
        method: 'POST',
        body: JSON.stringify({ text: draft.importText, language: form.language }),
      });
      onChange({ importText: result.script });
      if (result.rejected_chunks)
        setNotice(t('stories.ai_cast_kept', { count: result.rejected_chunks }));
    });
  const field = 'block space-y-1 text-xs text-muted-foreground';
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled || running}
        onClick={() => setOpen(true)}
      >
        <SparklesIcon />
        {t('stories.ai_write')}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        title={t('stories.ai_cast_hint')}
        disabled={disabled || running || !draft.importText.trim()}
        onClick={() => void cast()}
      >
        <UsersIcon />
        {t('stories.ai_cast')}
      </Button>
      {!open && error && <p className="text-xs text-destructive">{error}</p>}
      {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
      <Dialog open={open} onOpenChange={(next) => !running && setOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('stories.ai_write')}</DialogTitle>
            <DialogDescription>{t('stories.ai_write_help')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className={field}>
              {t('stories.ai_idea')}
              <Textarea
                aria-label={t('stories.ai_idea')}
                value={form.idea}
                maxLength={2000}
                placeholder={t('stories.ai_idea_placeholder')}
                onChange={(e) => setForm({ ...form, idea: e.target.value })}
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className={field}>
                {t('stories.ai_language')}
                <select
                  aria-label={t('stories.ai_language')}
                  className="h-8 w-full rounded-md border bg-transparent px-2 text-sm text-foreground"
                  value={form.language}
                  onChange={(e) => setForm({ ...form, language: e.target.value as 'en' | 'fr' })}
                >
                  <option value="en">English</option>
                  <option value="fr">Français</option>
                </select>
              </label>
              <label className={field}>
                {t('stories.ai_minutes')}
                <Input
                  type="number"
                  min={1}
                  max={15}
                  aria-label={t('stories.ai_minutes')}
                  value={form.minutes}
                  onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })}
                />
              </label>
              <label className={field}>
                {t('stories.ai_age')}
                <Input
                  type="number"
                  min={2}
                  max={16}
                  aria-label={t('stories.ai_age')}
                  value={form.listener_age}
                  onChange={(e) => setForm({ ...form, listener_age: Number(e.target.value) })}
                />
              </label>
            </div>
            <label className={field}>
              {t('stories.ai_tone')}
              <Input
                aria-label={t('stories.ai_tone')}
                value={form.tone}
                maxLength={200}
                onChange={(e) => setForm({ ...form, tone: e.target.value })}
              />
            </label>
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={running} onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              disabled={running || !form.idea.trim() || form.minutes < 1 || form.minutes > 15}
              onClick={() => void write()}
            >
              <SparklesIcon />
              {running ? t('stories.ai_writing') : t('stories.ai_write_go')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
