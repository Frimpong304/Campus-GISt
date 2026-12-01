import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  Flag,
  MessageSquarePlus,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { CARD_COLOR_THEMES, VALIDATION_LIMITS, type Confession } from '../types';
import {
  clearCustomDailyPrompt,
  moderateConfessionStatus,
  permanentlyDeleteConfession,
  permanentlyDeleteConfessionsBatch,
  saveCustomDailyPrompt,
  subscribeModerationConfessions,
  type CustomDailyPromptData,
} from '../lib/confessionService';
import type { DailyPrompt } from '../lib/dailyPrompts';
import { formatRelativeTime } from '../lib/timeUtils';

interface ModerationViewProps {
  customPrompt: CustomDailyPromptData | null;
  defaultPrompt: DailyPrompt;
  onError: (err: Error) => void;
}

export function ModerationView({
  customPrompt,
  defaultPrompt,
  onError,
}: ModerationViewProps) {
  const [items, setItems] = useState<Confession[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'flagged' | 'hidden'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Admin Question of the Day Editor State
  const [promptInput, setPromptInput] = useState(customPrompt?.question ?? '');
  const [hashtagInput, setHashtagInput] = useState(customPrompt?.hashtag ?? '#qotd');
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [promptFeedback, setPromptFeedback] = useState<string | null>(null);
  const [promptError, setPromptError] = useState<string | null>(null);

  // Bulk Test-Post Cleanup State
  const [confirmBulkClear, setConfirmBulkClear] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    setPromptInput(customPrompt?.question ?? '');
    setHashtagInput(customPrompt?.hashtag ?? '#qotd');
  }, [customPrompt]);

  useEffect(() => {
    const unsub = subscribeModerationConfessions(
      (data) => {
        setItems(data);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        onError(err);
      }
    );
    return () => unsub();
  }, [onError]);

  const filtered = items.filter((item) => {
    if (filter === 'flagged') return item.reportCount > 0;
    if (filter === 'hidden') return item.status !== 'active';
    return true;
  });

  const handleSavePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromptError(null);
    setPromptFeedback(null);
    const trimmed = promptInput.trim();
    if (trimmed.length < VALIDATION_LIMITS.DAILY_PROMPT_MIN_LENGTH) {
      setPromptError('Write at least 8 characters for Today’s Question of the Day.');
      return;
    }

    setSavingPrompt(true);
    try {
      await saveCustomDailyPrompt(trimmed, hashtagInput || '#qotd');
      setPromptFeedback('Live Question of the Day updated for all students.');
    } catch (err) {
      setPromptError(err instanceof Error ? err.message : 'Unable to save prompt.');
    } finally {
      setSavingPrompt(false);
    }
  };

  const handleResetPrompt = async () => {
    setPromptError(null);
    setPromptFeedback(null);
    setSavingPrompt(true);
    try {
      await clearCustomDailyPrompt();
      setPromptFeedback('Reverted to automatic daily prompt rotation.');
    } catch (err) {
      setPromptError(err instanceof Error ? err.message : 'Unable to reset prompt.');
    } finally {
      setSavingPrompt(false);
    }
  };

  const handleStatusChange = async (id: string, status: 'active' | 'hidden') => {
    setBusyId(id);
    try {
      await moderateConfessionStatus(id, status);
    } catch (err) {
      if (err instanceof Error) onError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (id: string) => {
    setBusyId(id);
    try {
      await permanentlyDeleteConfession(id);
      setConfirmDeleteId(null);
    } catch (err) {
      if (err instanceof Error) onError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkClearShown = async () => {
    if (filtered.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      await permanentlyDeleteConfessionsBatch(filtered.map((item) => item.id));
      setConfirmBulkClear(false);
    } catch (err) {
      if (err instanceof Error) onError(err);
    } finally {
      setBulkBusy(false);
    }
  };

  const bulkLabel =
    filter === 'all'
      ? `Delete All ${filtered.length} Posts`
      : filter === 'flagged'
        ? `Delete ${filtered.length} Flagged`
        : `Delete ${filtered.length} Hidden`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-neutral-900 dark:text-white">
          Admin Moderation
        </h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Set today&apos;s campus question, clean up test posts, or remove misleading confessions
        </p>
      </div>

      {/* Admin Custom Question of the Day Editor */}
      <section className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              <span>Question of the Day</span>
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {customPrompt
                ? 'Custom admin prompt is live for everyone on the feed.'
                : `Auto-rotation active: "${defaultPrompt.question}"`}
            </p>
          </div>
          {customPrompt && (
            <button
              type="button"
              disabled={savingPrompt}
              onClick={() => void handleResetPrompt()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Use Auto-Rotation</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSavePrompt} className="space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
              <label htmlFor="admin-qotd-input" className="font-medium">
                Custom campus question
              </label>
              <span className="font-mono-num">
                {promptInput.length}/{VALIDATION_LIMITS.DAILY_PROMPT_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="admin-qotd-input"
              rows={2}
              value={promptInput}
              onChange={(e) =>
                setPromptInput(e.target.value.slice(0, VALIDATION_LIMITS.DAILY_PROMPT_MAX_LENGTH))
              }
              placeholder="e.g., What is one unspoken rule every student learns in their first week on campus?"
              className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-black border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <input
              type="text"
              value={hashtagInput}
              onChange={(e) => setHashtagInput(e.target.value.slice(0, 24))}
              placeholder="#qotd"
              aria-label="Prompt hashtag"
              className="sm:w-44 min-h-[42px] px-3.5 rounded-xl bg-neutral-50 dark:bg-black border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <button
              type="submit"
              disabled={savingPrompt || promptInput.trim().length < VALIDATION_LIMITS.DAILY_PROMPT_MIN_LENGTH}
              className="min-h-[42px] px-5 rounded-xl bg-[#D95000] hover:bg-[#B84300] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {savingPrompt ? 'Publishing...' : 'Publish Question of the Day'}
            </button>
          </div>

          {promptError && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {promptError}
            </p>
          )}
          {promptFeedback && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {promptFeedback}
            </p>
          )}
        </form>
      </section>

      {/* Queue Filters & Safe Bulk Cleanup */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 self-start">
          {(
            [
              { id: 'all', label: `All Posts (${items.length})` },
              { id: 'flagged', label: 'Flagged' },
              { id: 'hidden', label: 'Hidden' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilter(tab.id);
                setConfirmBulkClear(false);
              }}
              className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filtered.length > 0 && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {!confirmBulkClear ? (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setConfirmBulkClear(true)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{bulkLabel}</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulkClearShown()}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {bulkBusy ? 'Clearing...' : `Confirm Delete (${filtered.length})`}
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => setConfirmBulkClear(false)}
                  className="min-h-[38px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-10 text-center">
          <ShieldAlert className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-3" />
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">
            Moderation queue is clear
          </p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            No confessions match this moderation filter right now.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const theme = CARD_COLOR_THEMES[item.color] ?? CARD_COLOR_THEMES.tangerine;
            const busy = busyId === item.id;
            const confirming = confirmDeleteId === item.id;

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-xs ${theme.swatchClass}`} />
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                      Confessions
                    </span>
                    {item.locationName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{item.locationName}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(item.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono-num">
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                      <Flag className="w-3.5 h-3.5" />
                      {item.reportCount} flags
                    </span>
                    <span>Score {item.score}</span>
                    <span className="capitalize font-semibold text-neutral-700 dark:text-neutral-300">
                      {item.status}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-neutral-900 dark:text-neutral-100 leading-relaxed mb-4 break-words">
                  {item.body}
                </p>

                <div className="flex items-center gap-2 flex-wrap">
                  {item.status !== 'active' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleStatusChange(item.id, 'active')}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Restore Active
                    </button>
                  )}
                  {item.status !== 'hidden' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleStatusChange(item.id, 'hidden')}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      Hide from Feed
                    </button>
                  )}

                  {!confirming ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Permanently
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handlePermanentDelete(item.id)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-rose-800 hover:bg-rose-900 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {busy ? 'Deleting...' : 'Confirm Permanent Delete'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
