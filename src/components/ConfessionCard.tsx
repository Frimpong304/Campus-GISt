import { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  EyeOff,
  Flag,
  MessageCircle,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  CARD_COLOR_THEMES,
  REACTION_OPTIONS,
  REPORT_REASONS,
  VALIDATION_LIMITS,
  type Confession,
  type ReactionKey,
  type ReportReason,
} from '../types';
import { formatRelativeTime, formatTimeRemaining } from '../lib/timeUtils';
import { exportConfessionCardPng } from '../lib/cardImageExport';

interface ConfessionCardProps {
  confession: Confession;
  currentUid: string;
  isAdmin: boolean;
  isSelected: boolean;
  isPinned: boolean;
  userVote: -1 | 0 | 1;
  userReaction: ReactionKey | null;
  userPollChoice: number | null;
  onSelect: (confession: Confession) => void;
  onVote: (confession: Confession, value: 1 | -1) => Promise<void>;
  onReact: (confession: Confession, reaction: ReactionKey) => Promise<void>;
  onPollVote: (confession: Confession, optionIndex: number) => Promise<void>;
  onTogglePin: (confessionId: string) => Promise<void>;
  onReport: (confession: Confession, reason: ReportReason) => Promise<void>;
  onDelete: (confessionId: string) => Promise<void>;
  onHashtagClick: (hashtag: string) => void;
}

export function ConfessionCard({
  confession,
  currentUid,
  isAdmin,
  isSelected,
  isPinned,
  userVote,
  userReaction,
  userPollChoice,
  onSelect,
  onVote,
  onReact,
  onPollVote,
  onTogglePin,
  onReport,
  onDelete,
  onHashtagClick,
}: ConfessionCardProps) {
  const theme = CARD_COLOR_THEMES[confession.color] ?? CARD_COLOR_THEMES.tangerine;
  const [voting, setVoting] = useState(false);
  const [reacting, setReacting] = useState(false);
  const [pollBusy, setPollBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [showReportMenu, setShowReportMenu] = useState(false);
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const isAuthor = confession.authorUid === currentUid;
  const canDelete = isAuthor || isAdmin;
  const isFlaggedVeil =
    confession.reportCount >= VALIDATION_LIMITS.BLUR_REPORT_THRESHOLD && !revealed;
  const timeRemaining = confession.isEphemeral
    ? formatTimeRemaining(confession.expiresAt)
    : null;

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(t);
  }, [copied]);

  useEffect(() => {
    if (!exported) return;
    const t = window.setTimeout(() => setExported(false), 2000);
    return () => window.clearTimeout(t);
  }, [exported]);

  const totalPollVotes = confession.pollCounts.reduce((acc, n) => acc + n, 0);

  const handleVoteClick = async (e: React.MouseEvent, value: 1 | -1) => {
    e.stopPropagation();
    if (voting) return;
    setVoting(true);
    try {
      await onVote(confession, value);
    } finally {
      setVoting(false);
    }
  };

  const handleReactionClick = async (e: React.MouseEvent, key: ReactionKey) => {
    e.stopPropagation();
    if (reacting) return;
    setReacting(true);
    try {
      await onReact(confession, key);
    } finally {
      setReacting(false);
    }
  };

  const handlePollClick = async (e: React.MouseEvent, optionIndex: number) => {
    e.stopPropagation();
    if (pollBusy || userPollChoice !== null) return;
    setPollBusy(true);
    try {
      await onPollVote(confession, optionIndex);
    } finally {
      setPollBusy(false);
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const shareText = `"${confession.body}" — via Campus Gist${
      confession.locationName ? ` (${confession.locationName})` : ''
    }`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
    } catch {
      setCopied(true);
    }
  };

  const handleExportImage = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (exporting) return;
    setExporting(true);
    try {
      await exportConfessionCardPng(confession);
      setExported(true);
    } catch {
      setReportStatus('Could not export card image.');
    } finally {
      setExporting(false);
    }
  };

  const handleReportSubmit = async (e: React.MouseEvent, reason: ReportReason) => {
    e.stopPropagation();
    try {
      await onReport(confession, reason);
      setReportStatus('Flagged for community review');
      setShowReportMenu(false);
    } catch (err) {
      setReportStatus(err instanceof Error ? err.message : 'Unable to flag');
      setShowReportMenu(false);
    }
  };

  const renderBodyWithHashtags = (text: string) => {
    const parts = text.split(/(#[a-zA-Z0-9_]{2,24})/g);
    return parts.map((part, idx) => {
      if (/^#[a-zA-Z0-9_]{2,24}$/.test(part)) {
        return (
          <button
            key={`${part}-${idx}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onHashtagClick(part.toLowerCase());
            }}
            className="font-semibold underline decoration-white/50 underline-offset-2 hover:decoration-white transition-colors cursor-pointer"
          >
            {part}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  return (
    <article
      onClick={() => onSelect(confession)}
      className={`group relative rounded-2xl ${theme.bgClass} text-white transition-transform duration-150 cursor-pointer ${
        isSelected
          ? 'ring-2 ring-neutral-900 dark:ring-white ring-offset-2 ring-offset-neutral-50 dark:ring-offset-black'
          : ''
      }`}
    >
      <div className="p-5 sm:p-6">
        {/* Clean Unboxed Top Metadata Line (Zero-Pill Discipline) */}
        <div className="flex items-center justify-between gap-3 mb-3 text-xs text-white/85">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 min-w-0">
            <span className="font-semibold text-white whitespace-nowrap">Confessions</span>
            {confession.locationName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{confession.locationName}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{formatRelativeTime(confession.createdAt)}</span>
            {timeRemaining && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-white whitespace-nowrap">
                  <Clock className="w-3 h-3" />
                  {timeRemaining}
                </span>
              </>
            )}
            {isAuthor && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-white whitespace-nowrap">Your post (OJ)</span>
              </>
            )}
          </div>
        </div>

        {/* Main Content + Right Vertical Jodel Vote Column */}
        <div className="flex items-start gap-4">
          <div className="flex-1 min-w-0">
            {isFlaggedVeil ? (
              <div className="rounded-xl bg-black/25 p-4 my-1">
                <div className="flex items-center gap-2 text-sm font-semibold mb-1.5">
                  <EyeOff className="w-4 h-4 shrink-0" />
                  <span>Hidden due to community flags</span>
                </div>
                <p className="text-xs text-white/80 mb-3">
                  Multiple students flagged this confession. You can choose to view it anyway.
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRevealed(true);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Reveal Confession
                </button>
              </div>
            ) : (
              <>
                <p className="text-[17px] sm:text-[18px] leading-[1.52] font-medium text-white whitespace-pre-wrap break-words">
                  {renderBodyWithHashtags(confession.body)}
                </p>

                {/* Optional Anonymous Poll */}
                {confession.hasPoll && confession.pollOptions.length >= 2 && (
                  <div className="mt-4 space-y-2" onClick={(e) => e.stopPropagation()}>
                    {confession.pollOptions.map((option, idx) => {
                      const count = confession.pollCounts[idx] ?? 0;
                      const pct =
                        totalPollVotes > 0 ? Math.round((count / totalPollVotes) * 100) : 0;
                      const isChosen = userPollChoice === idx;
                      const hasVoted = userPollChoice !== null;

                      return (
                        <button
                          key={`${confession.id}-poll-${idx}`}
                          type="button"
                          disabled={hasVoted || pollBusy}
                          onClick={(e) => handlePollClick(e, idx)}
                          className={`relative w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-left overflow-hidden transition-colors border ${
                            isChosen
                              ? 'border-white bg-black/25'
                              : 'border-white/20 bg-black/15 hover:bg-black/25'
                          } ${hasVoted ? 'cursor-default' : 'cursor-pointer'}`}
                        >
                          {hasVoted && (
                            <div
                              className="absolute inset-y-0 left-0 bg-white/20 transition-transform duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          )}
                          <div className="relative flex items-center justify-between gap-3 text-sm">
                            <span className="font-medium text-white flex items-center gap-2 min-w-0">
                              {isChosen && <Check className="w-4 h-4 shrink-0" />}
                              <span className="truncate">{option}</span>
                            </span>
                            {hasVoted && (
                              <span className="font-mono-num text-xs font-semibold text-white shrink-0">
                                {pct}%
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                    <p className="text-xs text-white/80 font-mono-num pt-0.5">
                      {totalPollVotes} {totalPollVotes === 1 ? 'vote' : 'votes'}
                      {userPollChoice === null
                        ? ' · Tap an option to vote'
                        : ' · Poll vote recorded'}
                    </p>
                  </div>
                )}

                {/* Emoji Reactions Bar */}
                <div
                  className="mt-4 flex items-center flex-wrap gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {REACTION_OPTIONS.map((item) => {
                    const count = confession.reactions?.[item.key] ?? 0;
                    const active = userReaction === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={reacting}
                        aria-label={`React ${item.label}`}
                        aria-pressed={active}
                        onClick={(e) => void handleReactionClick(e, item.key)}
                        className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white text-neutral-900 font-semibold'
                            : 'bg-black/15 text-white/95 hover:bg-black/25'
                        }`}
                      >
                        <span aria-hidden="true">{item.emoji}</span>
                        <span className="font-mono-num">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Signature Jodel Vertical Upvote / Score / Downvote Control */}
          <div className="flex flex-col items-center shrink-0 -mt-1">
            <button
              type="button"
              aria-label="Upvote confession"
              aria-pressed={userVote === 1}
              disabled={voting}
              onClick={(e) => handleVoteClick(e, 1)}
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                userVote === 1
                  ? 'bg-white text-neutral-900'
                  : 'text-white/85 hover:bg-white/15 hover:text-white'
              }`}
            >
              <ChevronUp className="w-6 h-6 stroke-[2.5]" />
            </button>

            <span
              className="font-mono-num text-base font-bold leading-none py-1 text-white"
              aria-label={`Score ${confession.score}`}
            >
              {confession.score}
            </span>

            <button
              type="button"
              aria-label="Downvote confession"
              aria-pressed={userVote === -1}
              disabled={voting}
              onClick={(e) => handleVoteClick(e, -1)}
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                userVote === -1
                  ? 'bg-black/80 text-white'
                  : 'text-white/85 hover:bg-white/15 hover:text-white'
              }`}
            >
              <ChevronDown className="w-6 h-6 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between gap-2 text-xs text-white/90">
          <div className="flex items-center gap-0.5 sm:gap-1 flex-wrap">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(confession);
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span className="font-mono-num font-semibold">{confession.replyCount}</span>
              <span className="hidden sm:inline">
                {confession.replyCount === 1 ? 'Reply' : 'Replies'}
              </span>
            </button>

            <button
              type="button"
              aria-label={isPinned ? 'Unpin confession' : 'Pin confession'}
              aria-pressed={isPinned}
              onClick={(e) => {
                e.stopPropagation();
                void onTogglePin(confession.id);
              }}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                isPinned ? 'bg-white/20 font-semibold text-white' : 'hover:bg-white/15'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isPinned ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">{isPinned ? 'Pinned' : 'Pin'}</span>
            </button>

            <button
              type="button"
              aria-label="Save shareable card image"
              disabled={exporting}
              onClick={(e) => void handleExportImage(e)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {exported ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              <span className="hidden sm:inline">
                {exported ? 'Saved PNG' : exporting ? 'Saving...' : 'Save Card'}
              </span>
            </button>

            <button
              type="button"
              aria-label="Copy confession text"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1 relative shrink-0">
            {!isAuthor && (
              <button
                type="button"
                aria-label="Flag confession"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowReportMenu((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 min-h-[40px] px-2.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Flag</span>
              </button>
            )}

            {canDelete && !confirmDelete && (
              <button
                type="button"
                aria-label={isAdmin && !isAuthor ? 'Admin delete post' : 'Delete confession'}
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmDelete(true);
                }}
                className="inline-flex items-center gap-1 min-h-[40px] px-2.5 rounded-lg hover:bg-black/25 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {isAdmin && !isAuthor ? 'Admin Delete' : 'Delete'}
                </span>
              </button>
            )}

            {canDelete && confirmDelete && (
              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => void onDelete(confession.id)}
                  className="min-h-[36px] px-3 rounded-lg bg-black text-white text-xs font-semibold hover:bg-neutral-900 cursor-pointer whitespace-nowrap"
                >
                  {isAdmin ? 'Delete Permanently' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-white/15 text-white text-xs font-medium hover:bg-white/25 cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}

            {showReportMenu && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 bottom-12 z-30 w-56 rounded-xl bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xl border border-neutral-200 dark:border-neutral-800 p-2"
              >
                <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 px-2.5 py-1.5">
                  Flag reason
                </p>
                {REPORT_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={(e) => void handleReportSubmit(e, reason)}
                    className="w-full text-left min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                  >
                    {reason}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {reportStatus && (
          <p className="mt-2 text-xs text-white/90 font-medium">{reportStatus}</p>
        )}
      </div>
    </article>
  );
}
