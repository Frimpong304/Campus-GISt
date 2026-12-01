import { Award, Bookmark, Lock, LogOut, MessageSquare, Moon, Sun, ThumbsUp, Trash2 } from 'lucide-react';
import { CARD_COLOR_THEMES, type Confession, type UserProfile } from '../types';
import { formatRelativeTime, getKarmaTier } from '../lib/timeUtils';
import { PWAInstallButton } from './PWAInstallButton';

interface KarmaViewProps {
  profile: UserProfile | null;
  myConfessions: Confession[];
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSignOut: () => Promise<void>;
  onSelectConfession: (confession: Confession) => void;
  onDeleteConfession: (confessionId: string) => Promise<void>;
  onOpenCompose: () => void;
}

export function KarmaView({
  profile,
  myConfessions,
  darkMode,
  onToggleDarkMode,
  onSignOut,
  onSelectConfession,
  onDeleteConfession,
  onOpenCompose,
}: KarmaViewProps) {
  const karma = profile?.karma ?? 100;
  const tier = getKarmaTier(karma);
  const progressPct = Math.min(100, Math.round((karma / tier.nextThreshold) * 100));

  const earnedUpvotes = myConfessions.reduce((acc, c) => acc + Math.max(0, c.score), 0);

  return (
    <div className="space-y-8">
      {/* Karma Summary Surface */}
      <section className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-100 dark:border-neutral-800">
          <div>
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
              Campus Standing · {tier.title}
            </p>
            <div className="flex items-baseline gap-3">
              <span className="font-mono-num text-4xl sm:text-5xl font-extrabold text-neutral-900 dark:text-white tracking-tight">
                {karma.toLocaleString()}
              </span>
              <span className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                Karma
              </span>
            </div>
          </div>

          <div className="w-full sm:w-56">
            <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
              <span>Next milestone</span>
              <span className="font-mono-num font-semibold">
                {karma} / {tier.nextThreshold}
              </span>
            </div>
            <div className="h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#D95000] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Clean 4-Column Stat Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6">
          <div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Confessions</p>
            <p className="font-mono-num text-2xl font-bold text-neutral-900 dark:text-white">
              {profile?.postCount ?? myConfessions.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Replies</p>
            <p className="font-mono-num text-2xl font-bold text-neutral-900 dark:text-white">
              {profile?.replyCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Votes Cast</p>
            <p className="font-mono-num text-2xl font-bold text-neutral-900 dark:text-white">
              {profile?.voteCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Pinned Threads</p>
            <p className="font-mono-num text-2xl font-bold text-neutral-900 dark:text-white">
              {profile?.pinnedIds.length ?? 0}
            </p>
          </div>
        </div>
      </section>

      {/* How Karma Works */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5">
          <MessageSquare className="w-4 h-4 text-orange-600 dark:text-orange-400 mb-2.5" />
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">+10 per Confession</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Share campus thoughts, questions, or polls anonymously.
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5">
          <ThumbsUp className="w-4 h-4 text-blue-600 dark:text-blue-400 mb-2.5" />
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">+5 Reply · +2 Vote</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Earn karma whenever you help moderate or join a thread.
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5">
          <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mb-2.5" />
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">Private History</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Only you can view your karma log and authored posts ({earnedUpvotes} net upvotes).
          </p>
        </div>
      </section>

      {/* My Authored Confessions */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
              Your Confessions
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Visible only to you here; completely anonymous on the campus feed
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCompose}
            className="min-h-[40px] px-4 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
          >
            New Confession
          </button>
        </div>

        {myConfessions.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-10 text-center">
            <Award className="w-8 h-8 text-neutral-300 dark:text-neutral-700 mx-auto mb-3" />
            <p className="text-sm font-semibold text-neutral-900 dark:text-white">
              You have not posted any confessions yet
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 mb-5">
              Post your first campus confession to earn +10 Karma.
            </p>
            <button
              type="button"
              onClick={onOpenCompose}
              className="min-h-[44px] px-5 rounded-xl bg-[#D95000] hover:bg-[#B84300] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Write First Confession
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {myConfessions.map((item) => {
              const theme = CARD_COLOR_THEMES[item.color] ?? CARD_COLOR_THEMES.tangerine;
              return (
                <div
                  key={item.id}
                  onClick={() => item.status === 'active' && onSelectConfession(item)}
                  className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 flex items-start justify-between gap-4 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <span className={`w-3 h-3 rounded-sm mt-1.5 shrink-0 ${theme.swatchClass}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                        Confessions
                        {item.locationName ? ` · ${item.locationName}` : ''} ·{' '}
                        {formatRelativeTime(item.createdAt)} ·{' '}
                        <span className="font-medium capitalize">{item.status}</span>
                      </p>
                      <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed break-words">
                        {item.body}
                      </p>
                      <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400 font-mono-num">
                        Score {item.score} · {item.replyCount}{' '}
                        {item.replyCount === 1 ? 'reply' : 'replies'}
                      </p>
                    </div>
                  </div>

                  {item.status !== 'removed' && (
                    <button
                      type="button"
                      aria-label="Remove confession"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDeleteConfession(item.id);
                      }}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-neutral-400 hover:text-rose-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {profile && profile.pinnedIds.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 pt-2">
          <Bookmark className="w-3.5 h-3.5" />
          <span>
            You have {profile.pinnedIds.length} pinned{' '}
            {profile.pinnedIds.length === 1 ? 'thread' : 'threads'} saved in your Pinned tab.
          </span>
        </div>
      )}

      {/* Mobile Install, Theme & Sign Out Controls */}
      <div className="lg:hidden space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
        <PWAInstallButton />
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400">
        Campus Gist · Created by{' '}
        <span className="font-semibold text-neutral-800 dark:text-neutral-200">
          Paul Kissi Frimpong
        </span>
      </div>
    </div>
  );
}
