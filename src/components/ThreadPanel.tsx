import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crown,
  MessageCircle,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  CARD_COLOR_THEMES,
  VALIDATION_LIMITS,
  type Confession,
  type Reply,
  type UserProfile,
} from '../types';
import {
  computeAnonHandleForUser,
  createReply,
  fetchUserReplyVotes,
  permanentlyDeleteReply,
  removeReply,
  subscribeReplies,
  voteOnReply,
} from '../lib/confessionService';
import { formatRelativeTime } from '../lib/timeUtils';

interface ThreadPanelProps {
  confession: Confession;
  currentUid: string;
  isAdmin: boolean;
  profile: UserProfile | null;
  onClose: () => void;
  onError: (err: Error) => void;
}

export function ThreadPanel({
  confession,
  currentUid,
  isAdmin,
  profile,
  onClose,
  onError,
}: ThreadPanelProps) {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyVotes, setReplyVotes] = useState<Record<string, -1 | 0 | 1>>({});
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const theme = CARD_COLOR_THEMES[confession.color] ?? CARD_COLOR_THEMES.tangerine;

  useEffect(() => {
    setLoading(true);
    setReplies([]);
    setReplyVotes({});
    const unsub = subscribeReplies(
      confession.id,
      (items) => {
        setReplies(items);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        onError(err);
      }
    );
    return () => unsub();
  }, [confession.id, onError]);

  useEffect(() => {
    if (replies.length === 0) return;
    let active = true;
    void fetchUserReplyVotes(confession.id, replies, currentUid)
      .then((map) => {
        if (active) setReplyVotes(map);
      })
      .catch(() => {
        // Non-blocking vote lookup
      });
    return () => {
      active = false;
    };
  }, [confession.id, replies, currentUid]);

  const myNextHandle = useMemo(
    () => computeAnonHandleForUser(confession.authorUid, replies, currentUid),
    [confession.authorUid, replies, currentUid]
  );

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSending(true);
    try {
      await createReply(confession, replies, currentUid, trimmed, profile);
      setDraft('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setSending(false);
    }
  };

  const handleReplyVote = async (reply: Reply, val: 1 | -1) => {
    const prev = replyVotes[reply.id] ?? 0;
    try {
      const next = await voteOnReply(confession.id, reply, currentUid, val, prev);
      setReplyVotes((state) => ({ ...state, [reply.id]: next }));
    } catch (err) {
      if (err instanceof Error) setLocalError(err.message);
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    try {
      if (isAdmin) {
        await permanentlyDeleteReply(confession.id, replyId);
      } else {
        await removeReply(confession.id, replyId);
      }
    } catch (err) {
      if (err instanceof Error) setLocalError(err.message);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-neutral-950">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
        <div>
          <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
            Confession Thread
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Confessions{confession.locationName ? ` · ${confession.locationName}` : ''}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close thread"
          onClick={onClose}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Thread Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Original Confession Recap */}
        <div className={`rounded-2xl ${theme.bgClass} p-5 text-white`}>
          <p className="text-xs text-white/80 mb-2">
            OJ · {formatRelativeTime(confession.createdAt)}
          </p>
          <p className="text-base font-medium leading-relaxed whitespace-pre-wrap break-words">
            {confession.body}
          </p>
          <p className="mt-3 pt-2.5 border-t border-white/15 text-xs text-white/85 font-mono-num">
            Score {confession.score} · {replies.length}{' '}
            {replies.length === 1 ? 'reply' : 'replies'}
          </p>
        </div>

        {/* Replies List */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Anonymous Replies
            </h3>
            <span className="text-xs text-neutral-400 dark:text-neutral-500">
              Handles reset per thread
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-xl bg-neutral-100 dark:bg-neutral-900 animate-pulse"
                />
              ))}
            </div>
          ) : replies.length === 0 ? (
            <div className="py-10 text-center">
              <MessageCircle className="w-8 h-8 text-neutral-300 dark:text-neutral-700 mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                No replies yet
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Start the conversation anonymously below.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {replies.map((reply) => {
                const vote = replyVotes[reply.id] ?? 0;
                const isOwn = reply.authorUid === currentUid;
                const canDelete = isOwn || isAdmin;

                return (
                  <li key={reply.id} className="py-3.5 first:pt-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs mb-1">
                          <span
                            className={`inline-flex items-center gap-1 font-mono-num font-bold ${
                              reply.isOJ
                                ? 'text-orange-700 dark:text-orange-400'
                                : 'text-neutral-900 dark:text-neutral-100'
                            }`}
                          >
                            {reply.isOJ && <Crown className="w-3.5 h-3.5" />}
                            {reply.anonHandle}
                          </span>
                          <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                            ·
                          </span>
                          <span className="text-neutral-500 dark:text-neutral-400">
                            {formatRelativeTime(reply.createdAt)}
                          </span>
                          {isOwn && (
                            <>
                              <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                                ·
                              </span>
                              <span className="text-neutral-500 dark:text-neutral-400">You</span>
                            </>
                          )}
                        </div>
                        <p className="text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed whitespace-pre-wrap break-words">
                          {reply.body}
                        </p>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteReply(reply.id)}
                            className="mt-1.5 inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col items-center shrink-0">
                        <button
                          type="button"
                          aria-label="Upvote reply"
                          onClick={() => void handleReplyVote(reply, 1)}
                          className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                            vote === 1
                              ? 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40'
                              : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                          }`}
                        >
                          <ChevronUp className="w-4 h-4 stroke-[2.5]" />
                        </button>
                        <span className="font-mono-num text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                          {reply.score}
                        </span>
                        <button
                          type="button"
                          aria-label="Downvote reply"
                          onClick={() => void handleReplyVote(reply, -1)}
                          className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                            vote === -1
                              ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
                              : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                          }`}
                        >
                          <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Sticky Anonymous Reply Composer */}
      <form
        onSubmit={handleSendReply}
        className="p-4 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-black shrink-0"
      >
        <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 mb-2">
          <span>
            Replying as{' '}
            <strong className="font-mono-num text-neutral-900 dark:text-white">
              {myNextHandle.anonHandle}
            </strong>
          </span>
          <span className="font-mono-num">
            {draft.length}/{VALIDATION_LIMITS.REPLY_MAX_LENGTH}
          </span>
        </div>

        {localError && (
          <p className="text-xs text-rose-600 dark:text-rose-400 mb-2">{localError}</p>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) =>
              setDraft(e.target.value.slice(0, VALIDATION_LIMITS.REPLY_MAX_LENGTH))
            }
            placeholder="Write an anonymous reply..."
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <button
            type="submit"
            aria-label="Send reply"
            disabled={sending || draft.trim().length === 0}
            className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-[#D95000] hover:bg-[#B84300] text-white inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
