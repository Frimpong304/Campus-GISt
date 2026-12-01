import { useEffect, useState } from 'react';
import { BarChart3, Clock, MapPin, Plus, Trash2, X } from 'lucide-react';
import {
  CARD_COLORS,
  CARD_COLOR_THEMES,
  VALIDATION_LIMITS,
  type CardColor,
} from '../types';
import { extractHashtags } from '../lib/timeUtils';
import type { DailyPrompt } from '../lib/dailyPrompts';

interface ComposeModalProps {
  isOpen: boolean;
  locationLabel: string;
  activePrompt?: DailyPrompt | null;
  onClose: () => void;
  onSubmit: (data: {
    body: string;
    color: CardColor;
    pollOptions: string[];
    isEphemeral: boolean;
  }) => Promise<void>;
}

export function ComposeModal({
  isOpen,
  locationLabel,
  activePrompt,
  onClose,
  onSubmit,
}: ComposeModalProps) {
  const [body, setBody] = useState('');
  const [color, setColor] = useState<CardColor>('tangerine');
  const [isEphemeral, setIsEphemeral] = useState(false);
  const [enablePoll, setEnablePoll] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (activePrompt) {
      setBody((prev) => (prev.trim().length === 0 ? `${activePrompt.hashtag} ` : prev));
    }
  }, [isOpen, activePrompt]);

  if (!isOpen) return null;

  const theme = CARD_COLOR_THEMES[color];
  const remaining = VALIDATION_LIMITS.CONFESSION_MAX_LENGTH - body.length;
  const detectedTags = extractHashtags(body, VALIDATION_LIMITS.MAX_HASHTAGS);

  const handleAddOption = () => {
    if (pollOptions.length < VALIDATION_LIMITS.MAX_POLL_OPTIONS) {
      setPollOptions([...pollOptions, '']);
    }
  };

  const handleRemoveOption = (index: number) => {
    if (pollOptions.length > VALIDATION_LIMITS.MIN_POLL_OPTIONS) {
      setPollOptions(pollOptions.filter((_, i) => i !== index));
    }
  };

  const handleOptionChange = (index: number, value: string) => {
    const next = [...pollOptions];
    next[index] = value.slice(0, VALIDATION_LIMITS.POLL_OPTION_MAX_LENGTH);
    setPollOptions(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = body.trim();
    if (trimmed.length < VALIDATION_LIMITS.CONFESSION_MIN_LENGTH) {
      setError('Write at least 3 characters before posting.');
      return;
    }

    const cleanedPoll = enablePoll
      ? pollOptions.map((o) => o.trim()).filter((o) => o.length > 0)
      : [];

    if (enablePoll && cleanedPoll.length < VALIDATION_LIMITS.MIN_POLL_OPTIONS) {
      setError('Enter at least 2 poll options, or toggle the poll off.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        body: trimmed,
        color,
        pollOptions: cleanedPoll,
        isEphemeral,
      });
      setBody('');
      setEnablePoll(false);
      setIsEphemeral(false);
      setPollOptions(['', '']);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish confession.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1.5 bg-neutral-300 dark:bg-neutral-700 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
              {activePrompt ? 'Answer Question of the Day' : 'New Anonymous Confession'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Posted as OJ · Your account identity stays hidden
            </p>
          </div>
          <button
            type="button"
            aria-label="Close composer"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {activePrompt && (
            <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 px-4 py-3">
              <p className="text-xs font-semibold text-orange-700 dark:text-orange-400 mb-1">
                Today&apos;s Campus Prompt
              </p>
              <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                {activePrompt.question}
              </p>
            </div>
          )}

          {/* Live Jodel Color Preview Textarea */}
          <div
            className={`rounded-2xl ${theme.bgClass} p-5 text-white transition-colors duration-150`}
          >
            <div className="flex items-center justify-between gap-2 text-xs text-white/85 mb-3">
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  Confessions · {locationLabel}
                  {isEphemeral ? ' · Expires in 24h' : ''}
                </span>
              </span>
              <span className="font-mono-num font-semibold shrink-0">{remaining}</span>
            </div>
            <textarea
              value={body}
              onChange={(e) =>
                setBody(e.target.value.slice(0, VALIDATION_LIMITS.CONFESSION_MAX_LENGTH))
              }
              rows={4}
              placeholder="What is really happening around you right now? Add #hashtags so people can find it..."
              className="w-full bg-transparent text-white placeholder:text-white/65 text-base sm:text-lg font-medium leading-relaxed resize-none focus:outline-none"
              autoFocus
            />
            {detectedTags.length > 0 && (
              <p className="mt-2 pt-2 border-t border-white/15 text-xs text-white/85">
                Tags: {detectedTags.join(' · ')}
              </p>
            )}
          </div>

          {/* 6-Color Jodel Palette Selector */}
          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-2">
              Card Color
            </label>
            <div className="flex items-center gap-2.5 flex-wrap">
              {CARD_COLORS.map((c) => {
                const item = CARD_COLOR_THEMES[c];
                const active = color === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={item.label}
                    aria-pressed={active}
                    onClick={() => setColor(c)}
                    className={`min-w-[44px] min-h-[44px] rounded-xl ${item.swatchClass} transition-transform cursor-pointer flex items-center justify-center ${
                      active
                        ? 'ring-2 ring-neutral-900 dark:ring-white ring-offset-2 ring-offset-white dark:ring-offset-neutral-900 scale-105'
                        : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {active && <span className="w-2.5 h-2.5 rounded-full bg-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ephemeral 24-Hour Late Night Mode Toggle */}
          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4">
            <div className="flex items-start gap-2.5 min-w-0">
              <Clock className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                  Late Night 24h Auto-Expire
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Automatically disappears from the live campus feed after 24 hours
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isEphemeral}
              aria-label="Toggle 24-hour auto-expiring post"
              onClick={() => setIsEphemeral((prev) => !prev)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                isEphemeral ? 'bg-[#D95000]' : 'bg-neutral-300 dark:bg-neutral-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${
                  isEphemeral ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Optional Anonymous Poll Builder */}
          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setEnablePoll((prev) => !prev)}
                className="inline-flex items-center gap-2 min-h-[40px] text-sm font-semibold text-neutral-700 dark:text-neutral-200 hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
                <span>{enablePoll ? 'Remove Anonymous Poll' : 'Attach Anonymous Poll'}</span>
              </button>
              {enablePoll && pollOptions.length < VALIDATION_LIMITS.MAX_POLL_OPTIONS && (
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-orange-700 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Option
                </button>
              )}
            </div>

            {enablePoll && (
              <div className="mt-3 space-y-2.5">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => handleOptionChange(idx, e.target.value)}
                      placeholder={`Option ${idx + 1}`}
                      maxLength={VALIDATION_LIMITS.POLL_OPTION_MAX_LENGTH}
                      className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                    {pollOptions.length > VALIDATION_LIMITS.MIN_POLL_OPTIONS && (
                      <button
                        type="button"
                        aria-label={`Remove option ${idx + 1}`}
                        onClick={() => handleRemoveOption(idx)}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-neutral-400 hover:text-rose-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || body.trim().length < VALIDATION_LIMITS.CONFESSION_MIN_LENGTH}
              className="min-h-[44px] px-6 rounded-xl bg-[#D95000] hover:bg-[#B84300] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {submitting ? 'Publishing...' : 'Post Anonymously (+10 Karma)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
