import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Award,
  BarChart3,
  Bookmark,
  Clock,
  Flame,
  GraduationCap,
  Hash,
  Home,
  LocateFixed,
  LogOut,
  MapPin,
  MessageCircle,
  Moon,
  PenSquare,
  Plus,
  Search,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  castPollVote,
  createConfession,
  ensureUserProfile,
  fetchUserPollVote,
  fetchUserReactionForConfession,
  fetchUserVoteForConfession,
  permanentlyDeleteConfession,
  removeConfession,
  reportConfession,
  seedStarterConfessions,
  subscribeActiveConfessions,
  subscribeCustomDailyPrompt,
  subscribeMyConfessions,
  subscribeUserProfile,
  togglePinConfession,
  toggleReactionOnConfession,
  updateUserLocationName,
  voteOnConfession,
  type CustomDailyPromptData,
} from './lib/confessionService';
import {
  detectDeviceLocation,
  readCachedDeviceLocation,
  type DeviceLocationState,
} from './lib/locationService';
import {
  ADMIN_EMAIL,
  type CardColor,
  type Confession,
  type FeedSort,
  type NavSection,
  type ReactionKey,
  type ReportReason,
  type UserProfile,
} from './types';
import { getKarmaTier, isConfessionExpired } from './lib/timeUtils';
import { getTodaysPrompt, type DailyPrompt } from './lib/dailyPrompts';
import { AuthLanding } from './components/AuthLanding';
import { ConfessionCard } from './components/ConfessionCard';
import { ComposeModal } from './components/ComposeModal';
import { ThreadPanel } from './components/ThreadPanel';
import { KarmaView } from './components/KarmaView';
import { ModerationView } from './components/ModerationView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [confessions, setConfessions] = useState<Confession[]>([]);
  const [myConfessions, setMyConfessions] = useState<Confession[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [userVotes, setUserVotes] = useState<Record<string, -1 | 0 | 1>>({});
  const [userReactions, setUserReactions] = useState<Record<string, ReactionKey | null>>({});
  const [userPollChoices, setUserPollChoices] = useState<Record<string, number | null>>({});

  // UI Navigation & Filter State
  const [activeNav, setActiveNav] = useState<NavSection>('feed');
  const [sortBy, setSortBy] = useState<FeedSort>('newest');
  const [pollsOnly, setPollsOnly] = useState(false);
  const [ephemeralOnly, setEphemeralOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeHashtag, setActiveHashtag] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Automatic Device Geolocation State
  const [deviceLocation, setDeviceLocation] = useState<DeviceLocationState>(() => {
    const cached = readCachedDeviceLocation();
    return (
      cached ?? {
        status: 'detecting',
        label: 'Local Area',
        latitude: null,
        longitude: null,
      }
    );
  });

  const [selectedConfessionId, setSelectedConfessionId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composePrompt, setComposePrompt] = useState<DailyPrompt | null>(null);
  const [customPrompt, setCustomPrompt] = useState<CustomDailyPromptData | null>(null);
  const [seeding, setSeeding] = useState(false);

  const todaysPrompt = useMemo(() => getTodaysPrompt(), []);
  const activePrompt = useMemo<DailyPrompt>(
    () =>
      customPrompt
        ? {
            id: 'custom-qotd',
            question: customPrompt.question,
            channel: 'Confessions',
            hashtag: customPrompt.hashtag,
          }
        : todaysPrompt,
    [customPrompt, todaysPrompt]
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  // Dual-Theme Persistence + PWA theme-color sync
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = window.localStorage.getItem('hushyard-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    const root = document.documentElement;
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('hushyard-theme', 'dark');
      if (themeMeta) themeMeta.content = '#000000';
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('hushyard-theme', 'light');
      if (themeMeta) themeMeta.content = '#fafafa';
    }
  }, [darkMode]);

  // Rethrow async Firestore errors to React ErrorBoundary
  if (fatalError) {
    throw fatalError;
  }

  const handleAsyncError = useCallback((err: Error) => {
    setFatalError(err);
  }, []);

  // Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setConfessions([]);
        setMyConfessions([]);
        setSelectedConfessionId(null);
      }
    });
    return () => unsub();
  }, []);

  // Attach Firestore Listeners ONLY after auth is ready and user is signed in
  useEffect(() => {
    if (!authReady || !user) return;

    let cancelled = false;
    setFeedLoading(true);

    void ensureUserProfile(user.uid).catch((err) => {
      if (!cancelled && err instanceof Error) handleAsyncError(err);
    });

    const unsubProfile = subscribeUserProfile(
      user.uid,
      (p) => {
        if (!cancelled) setProfile(p);
      },
      handleAsyncError
    );

    const unsubFeed = subscribeActiveConfessions(
      (items) => {
        if (!cancelled) {
          setConfessions(items);
          setFeedLoading(false);
        }
      },
      handleAsyncError
    );

    const unsubMine = subscribeMyConfessions(
      user.uid,
      (items) => {
        if (!cancelled) setMyConfessions(items);
      },
      handleAsyncError
    );

    const unsubDailyPrompt = subscribeCustomDailyPrompt(
      (prompt) => {
        if (!cancelled) setCustomPrompt(prompt);
      },
      () => {
        // Non-blocking fallback to rotating daily prompts
      }
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubFeed();
      unsubMine();
      unsubDailyPrompt();
    };
  }, [authReady, user, handleAsyncError]);

  // Automatically detect the user's device location by default when signed in
  const refreshDeviceLocation = useCallback(async () => {
    setDeviceLocation((prev) => ({ ...prev, status: 'detecting' }));
    const next = await detectDeviceLocation();
    setDeviceLocation(next);
    if (user && next.status === 'ready' && next.label) {
      void updateUserLocationName(user.uid, next.label).catch(() => {
        // Non-blocking profile location sync
      });
    }
  }, [user]);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    void detectDeviceLocation().then((next) => {
      if (!active) return;
      setDeviceLocation(next);
      if (next.status === 'ready' && next.label) {
        void updateUserLocationName(user.uid, next.label).catch(() => {
          // Non-blocking profile location sync
        });
      }
    });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  // Hydrate current user's vote, reaction, & poll choices for visible confessions
  useEffect(() => {
    if (!user || confessions.length === 0) return;
    let active = true;

    const missingVotes = confessions.filter((c) => userVotes[c.id] === undefined);
    const missingReactions = confessions.filter((c) => userReactions[c.id] === undefined);
    const missingPolls = confessions.filter(
      (c) => c.hasPoll && userPollChoices[c.id] === undefined
    );

    if (missingVotes.length > 0) {
      void Promise.all(
        missingVotes.map(async (c) => ({
          id: c.id,
          val: await fetchUserVoteForConfession(c.id, user.uid),
        }))
      )
        .then((rows) => {
          if (!active) return;
          setUserVotes((prev) => {
            const next = { ...prev };
            for (const r of rows) next[r.id] = r.val;
            return next;
          });
        })
        .catch(() => {
          // Ignore transient lookup errors
        });
    }

    if (missingReactions.length > 0) {
      void Promise.all(
        missingReactions.map(async (c) => ({
          id: c.id,
          reaction: await fetchUserReactionForConfession(c.id, user.uid),
        }))
      )
        .then((rows) => {
          if (!active) return;
          setUserReactions((prev) => {
            const next = { ...prev };
            for (const r of rows) next[r.id] = r.reaction;
            return next;
          });
        })
        .catch(() => {
          // Ignore transient lookup errors
        });
    }

    if (missingPolls.length > 0) {
      void Promise.all(
        missingPolls.map(async (c) => ({
          id: c.id,
          choice: await fetchUserPollVote(c.id, user.uid),
        }))
      )
        .then((rows) => {
          if (!active) return;
          setUserPollChoices((prev) => {
            const next = { ...prev };
            for (const r of rows) next[r.id] = r.choice;
            return next;
          });
        })
        .catch(() => {
          // Ignore transient lookup errors
        });
    }

    return () => {
      active = false;
    };
  }, [user, confessions, userVotes, userReactions, userPollChoices]);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const activeLocationLabel =
    deviceLocation.status === 'ready'
      ? deviceLocation.label
      : profile?.locationName || deviceLocation.label || 'Local Area';

  const handleCreateConfession = async (data: {
    body: string;
    color: CardColor;
    pollOptions: string[];
    isEphemeral: boolean;
  }) => {
    if (!user) return;
    await createConfession({
      authorUid: user.uid,
      body: data.body,
      color: data.color,
      locationName: activeLocationLabel,
      pollOptions: data.pollOptions,
      isEphemeral: data.isEphemeral,
      profile,
    });
    setComposePrompt(null);
    setActiveNav('feed');
    setSortBy('newest');
  };

  const handleVote = async (confession: Confession, value: 1 | -1) => {
    if (!user) return;
    const prev = userVotes[confession.id] ?? 0;
    const next = await voteOnConfession(confession, user.uid, value, prev, profile);
    setUserVotes((state) => ({ ...state, [confession.id]: next }));
  };

  const handleReact = async (confession: Confession, reaction: ReactionKey) => {
    if (!user) return;
    const prev = userReactions[confession.id] ?? null;
    const next = await toggleReactionOnConfession(confession, user.uid, reaction, prev);
    setUserReactions((state) => ({ ...state, [confession.id]: next }));
  };

  const handlePollVote = async (confession: Confession, optionIndex: number) => {
    if (!user) return;
    await castPollVote(confession, user.uid, optionIndex, profile);
    setUserPollChoices((state) => ({ ...state, [confession.id]: optionIndex }));
  };

  const handleTogglePin = async (confessionId: string) => {
    if (!user || !profile) return;
    await togglePinConfession(user.uid, profile, confessionId);
  };

  const handleReport = async (confession: Confession, reason: ReportReason) => {
    if (!user) return;
    await reportConfession(confession, user.uid, reason);
  };

  const handleDeleteConfession = async (confessionId: string) => {
    if (isAdmin) {
      await permanentlyDeleteConfession(confessionId);
    } else {
      await removeConfession(confessionId);
    }
    if (selectedConfessionId === confessionId) {
      setSelectedConfessionId(null);
    }
  };

  const handleSeedSamples = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    try {
      await seedStarterConfessions(user.uid, activeLocationLabel);
    } catch (err) {
      if (err instanceof Error) handleAsyncError(err);
    } finally {
      setSeeding(false);
    }
  };

  const selectedConfession = useMemo(
    () =>
      confessions.find((c) => c.id === selectedConfessionId) ??
      myConfessions.find((c) => c.id === selectedConfessionId) ??
      null,
    [confessions, myConfessions, selectedConfessionId]
  );

  // Live non-expired confessions
  const liveConfessions = useMemo(() => {
    void nowTick;
    return confessions.filter((c) => !isConfessionExpired(c.isEphemeral, c.expiresAt));
  }, [confessions, nowTick]);

  // Count answers to today's QOTD prompt
  const qotdAnswerCount = useMemo(
    () => liveConfessions.filter((c) => c.hashtags.includes(activePrompt.hashtag)).length,
    [liveConfessions, activePrompt.hashtag]
  );

  // Trending Hashtags derived strictly from real live confessions
  const trendingHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of liveConfessions) {
      for (const tag of c.hashtags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [liveConfessions]);

  // Filtered & sorted feed
  const displayedConfessions = useMemo(() => {
    const pinnedSet = new Set(profile?.pinnedIds ?? []);
    const q = searchQuery.trim().toLowerCase();

    let list = liveConfessions.filter((c) => {
      if (activeNav === 'pinned' && !pinnedSet.has(c.id)) return false;
      if (pollsOnly && !c.hasPoll) return false;
      if (ephemeralOnly && !c.isEphemeral) return false;
      if (activeHashtag && !c.hashtags.includes(activeHashtag)) return false;
      if (q) {
        const hay = `${c.body} ${c.locationName ?? ''} ${c.hashtags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'loudest') {
        if (b.score !== a.score) return b.score - a.score;
      } else if (sortBy === 'most_commented') {
        if (b.replyCount !== a.replyCount) return b.replyCount - a.replyCount;
      }
      const ta = a.createdAt?.toMillis() ?? Date.now();
      const tb = b.createdAt?.toMillis() ?? Date.now();
      return tb - ta;
    });

    return list;
  }, [
    liveConfessions,
    profile?.pinnedIds,
    activeNav,
    pollsOnly,
    ephemeralOnly,
    activeHashtag,
    searchQuery,
    sortBy,
  ]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-neutral-50 dark:bg-black flex items-center justify-center">
        <div className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
          Loading Campus Gist...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <OfflineIndicator />
        <AuthLanding onSignIn={handleSignIn} authError={authError} />
      </>
    );
  }

  const karma = profile?.karma ?? 100;
  const karmaTier = getKarmaTier(karma);

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-black text-neutral-900 dark:text-neutral-100 flex flex-col">
      <OfflineIndicator />

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 border-b border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-black/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-8">
          {/* Zone 1: Single Text Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveNav('feed');
              setActiveHashtag(null);
            }}
            className="font-display text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Campus Gist
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                { id: 'feed', label: 'Confessions' },
                { id: 'pinned', label: 'Pinned' },
                { id: 'karma', label: 'My Karma' },
                ...(isAdmin ? [{ id: 'moderation' as const, label: 'Moderation' }] : []),
              ] as const
            ).map((item) => {
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-orange-700 dark:text-orange-400 font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#D95000] hover:bg-[#B84300] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Confession</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Column 1440px Desktop Workspace */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 pb-24 md:pb-10 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT SIDEBAR: Automatic Device Location, Confessions Channel, PWA Install, Theme & Account */}
          <aside className="hidden lg:flex lg:col-span-3 flex-col gap-6 sticky top-24">
            {/* Automatic Device Location & Standing */}
            <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Device Location
                </span>
                <button
                  type="button"
                  aria-label="Refresh device location"
                  onClick={() => void refreshDeviceLocation()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-orange-700 dark:text-orange-400 hover:underline cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>{deviceLocation.status === 'detecting' ? 'Locating...' : 'Refresh'}</span>
                </button>
              </div>
              <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-white">
                <MapPin className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                <span className="truncate">
                  {deviceLocation.status === 'detecting'
                    ? 'Detecting location...'
                    : activeLocationLabel}
                </span>
              </div>
              {deviceLocation.status === 'denied' && (
                <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                  Allow browser location access to tag your area automatically.
                </p>
              )}
              <p className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400">
                Karma:{' '}
                <strong className="font-mono-num text-neutral-900 dark:text-white">
                  {karma.toLocaleString()}
                </strong>{' '}
                · {karmaTier.title}
              </p>
            </div>

            {/* Single Channel & Quick Filters */}
            <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4">
              <p className="px-2.5 pb-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Channel
              </p>
              <ul className="space-y-0.5">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setPollsOnly(false);
                      setEphemeralOnly(false);
                      setActiveHashtag(null);
                      setActiveNav('feed');
                    }}
                    className={`w-full min-h-[40px] px-2.5 rounded-xl flex items-center justify-between text-sm transition-colors cursor-pointer ${
                      activeNav === 'feed' && !pollsOnly && !ephemeralOnly
                        ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-800 dark:text-orange-300 font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="truncate">Confessions</span>
                    <span className="font-mono-num text-xs text-neutral-400">
                      {liveConfessions.length}
                    </span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setPollsOnly((prev) => !prev);
                      setActiveNav('feed');
                    }}
                    className={`w-full min-h-[40px] px-2.5 rounded-xl flex items-center justify-between text-sm transition-colors cursor-pointer ${
                      activeNav === 'feed' && pollsOnly
                        ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-800 dark:text-orange-300 font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="truncate">Anonymous Polls</span>
                    <span className="font-mono-num text-xs text-neutral-400">
                      {liveConfessions.filter((c) => c.hasPoll).length}
                    </span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setEphemeralOnly((prev) => !prev);
                      setActiveNav('feed');
                    }}
                    className={`w-full min-h-[40px] px-2.5 rounded-xl flex items-center justify-between text-sm transition-colors cursor-pointer ${
                      activeNav === 'feed' && ephemeralOnly
                        ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-800 dark:text-orange-300 font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="truncate">24h Late Night</span>
                    <span className="font-mono-num text-xs text-neutral-400">
                      {liveConfessions.filter((c) => c.isEphemeral).length}
                    </span>
                  </button>
                </li>
              </ul>
            </div>

            {/* PWA Install Action (visible only when installable or on iOS Safari) */}
            <PWAInstallButton />

            {/* Utility Controls: Theme + Sign Out */}
            <div className="flex items-center justify-between px-2 text-xs text-neutral-500 dark:text-neutral-400">
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-xl hover:bg-neutral-200/70 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl hover:bg-neutral-200/70 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* CENTER STREAM */}
          <main className="lg:col-span-9 xl:col-span-5 space-y-5 min-w-0">
            {activeNav === 'karma' ? (
              <KarmaView
                profile={profile}
                myConfessions={myConfessions}
                darkMode={darkMode}
                onToggleDarkMode={() => setDarkMode((prev) => !prev)}
                onSignOut={handleSignOut}
                onSelectConfession={(c) => setSelectedConfessionId(c.id)}
                onDeleteConfession={handleDeleteConfession}
                onOpenCompose={() => setComposeOpen(true)}
              />
            ) : activeNav === 'moderation' && isAdmin ? (
              <ModerationView
                customPrompt={customPrompt}
                defaultPrompt={todaysPrompt}
                onError={handleAsyncError}
              />
            ) : (
              <>
                {/* Feed Heading & Jodel 3-Tab Sort Control */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h1 className="font-display text-2xl font-bold text-neutral-900 dark:text-white truncate">
                      {activeNav === 'pinned' ? 'Pinned Confessions' : 'Confessions'}
                    </h1>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1.5">
                      <span>
                        {displayedConfessions.length}{' '}
                        {displayedConfessions.length === 1 ? 'confession' : 'confessions'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0 text-orange-600 dark:text-orange-400" />
                        {deviceLocation.status === 'detecting'
                          ? 'Detecting location...'
                          : activeLocationLabel}
                      </span>
                    </p>
                  </div>

                  {/* Classic Jodel 3-Tab Sort Bar */}
                  <div
                    role="tablist"
                    aria-label="Sort confessions"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 self-start"
                  >
                    {(
                      [
                        { id: 'newest', label: 'Newest' },
                        { id: 'most_commented', label: 'Most Commented' },
                        { id: 'loudest', label: 'Loudest' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        role="tab"
                        aria-selected={sortBy === tab.id}
                        type="button"
                        onClick={() => setSortBy(tab.id)}
                        className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          sortBy === tab.id
                            ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search + Polls & 24h Ephemeral Toggles */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search confessions or #hashtags..."
                      className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      aria-pressed={pollsOnly}
                      onClick={() => setPollsOnly((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        pollsOnly
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-black border-neutral-900 dark:border-white'
                          : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>Polls</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={ephemeralOnly}
                      onClick={() => setEphemeralOnly((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        ephemeralOnly
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-black border-neutral-900 dark:border-white'
                          : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>24h Late Night</span>
                    </button>
                  </div>
                </div>

                {/* Daily Campus Prompt ("Question of the Day") */}
                {activeNav === 'feed' && (
                  <section className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5">
                    <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                      <span className="font-semibold text-orange-700 dark:text-orange-400">
                        Question of the Day
                      </span>
                      <span className="font-mono-num">
                        {qotdAnswerCount} {qotdAnswerCount === 1 ? 'answer' : 'answers'}
                      </span>
                    </div>
                    <p className="font-display text-base sm:text-lg font-bold text-neutral-900 dark:text-white leading-snug mb-4">
                      {activePrompt.question}
                    </p>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setComposePrompt(activePrompt);
                          setComposeOpen(true);
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                      >
                        Answer Anonymously
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveHashtag((prev) =>
                            prev === activePrompt.hashtag ? null : activePrompt.hashtag
                          )
                        }
                        className="min-h-[40px] px-4 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {activeHashtag === activePrompt.hashtag
                          ? 'Showing Answers'
                          : 'View Answers'}
                      </button>
                    </div>
                  </section>
                )}

                {/* Active Filter Reset Strip */}
                {(activeHashtag || pollsOnly || ephemeralOnly) && (
                  <div className="flex items-center gap-3 flex-wrap text-xs text-neutral-600 dark:text-neutral-400">
                    <span>Active filter:</span>
                    {activeHashtag && (
                      <button
                        type="button"
                        onClick={() => setActiveHashtag(null)}
                        className="inline-flex items-center gap-1 font-semibold text-orange-700 dark:text-orange-400 hover:underline cursor-pointer"
                      >
                        <span>{activeHashtag}</span>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {pollsOnly && (
                      <button
                        type="button"
                        onClick={() => setPollsOnly(false)}
                        className="inline-flex items-center gap-1 font-semibold text-orange-700 dark:text-orange-400 hover:underline cursor-pointer"
                      >
                        <span>Polls</span>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {ephemeralOnly && (
                      <button
                        type="button"
                        onClick={() => setEphemeralOnly(false)}
                        className="inline-flex items-center gap-1 font-semibold text-orange-700 dark:text-orange-400 hover:underline cursor-pointer"
                      >
                        <span>24h Late Night</span>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {/* Quick Compose Prompt Bar */}
                <button
                  type="button"
                  onClick={() => {
                    setComposePrompt(null);
                    setComposeOpen(true);
                  }}
                  className="w-full min-h-[56px] px-5 py-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-orange-400 dark:hover:border-orange-500 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <span className="text-sm text-neutral-500 dark:text-neutral-400 truncate">
                    Confess something anonymously from {activeLocationLabel}...
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 dark:text-orange-400 whitespace-nowrap shrink-0">
                    <PenSquare className="w-4 h-4" />
                    Post
                  </span>
                </button>

                {/* Confession Feed Stream */}
                {feedLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-44 rounded-2xl bg-neutral-200/70 dark:bg-neutral-900 animate-pulse"
                      />
                    ))}
                  </div>
                ) : displayedConfessions.length === 0 ? (
                  <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-10 text-center">
                    <MessageCircle className="w-9 h-9 text-neutral-300 dark:text-neutral-700 mx-auto mb-3" />
                    <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white mb-1">
                      {activeNav === 'pinned'
                        ? 'No pinned confessions yet'
                        : confessions.length === 0
                          ? 'Your confessions feed is brand new'
                          : 'No confessions match your filters'}
                    </h2>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto mb-6">
                      {activeNav === 'pinned'
                        ? 'Tap Pin on any confession card to keep track of its discussion here.'
                        : confessions.length === 0
                          ? 'Be the first to drop an anonymous confession, or load a starter pack of confessions to explore voting and polls.'
                          : 'Try clearing your search or active filter.'}
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setComposeOpen(true)}
                        className="min-h-[44px] px-5 rounded-xl bg-[#D95000] hover:bg-[#B84300] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Write First Confession
                      </button>
                      {confessions.length === 0 && activeNav === 'feed' && (
                        <button
                          type="button"
                          disabled={seeding}
                          onClick={() => void handleSeedSamples()}
                          className="min-h-[44px] px-5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          {seeding ? 'Loading Sample Posts...' : 'Load Sample Confessions'}
                        </button>
                      )}
                      {confessions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPollsOnly(false);
                            setEphemeralOnly(false);
                            setActiveHashtag(null);
                            setSearchQuery('');
                            setActiveNav('feed');
                          }}
                          className="min-h-[44px] px-5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Reset Filters
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {displayedConfessions.map((confession) => (
                      <ConfessionCard
                        key={confession.id}
                        confession={confession}
                        currentUid={user.uid}
                        isAdmin={isAdmin}
                        isSelected={selectedConfessionId === confession.id}
                        isPinned={(profile?.pinnedIds ?? []).includes(confession.id)}
                        userVote={userVotes[confession.id] ?? 0}
                        userReaction={userReactions[confession.id] ?? null}
                        userPollChoice={userPollChoices[confession.id] ?? null}
                        onSelect={(c) => setSelectedConfessionId(c.id)}
                        onVote={handleVote}
                        onReact={handleReact}
                        onPollVote={handlePollVote}
                        onTogglePin={handleTogglePin}
                        onReport={handleReport}
                        onDelete={handleDeleteConfession}
                        onHashtagClick={(tag) => {
                          setActiveHashtag(tag);
                          setActiveNav('feed');
                        }}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </main>

          {/* RIGHT DOCKED PANEL (Desktop XL): Active Thread Inspector or Campus Digest */}
          <aside className="hidden xl:block xl:col-span-4 sticky top-24">
            {selectedConfession ? (
              <div className="h-[calc(100vh-7.5rem)] rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-xs">
                <ThreadPanel
                  confession={selectedConfession}
                  currentUid={user.uid}
                  isAdmin={isAdmin}
                  profile={profile}
                  onClose={() => setSelectedConfessionId(null)}
                  onError={handleAsyncError}
                />
              </div>
            ) : (
              <div className="space-y-6">
                {/* Trending Hashtags */}
                <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
                      Trending on Campus
                    </h2>
                    <Flame className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  </div>
                  {trendingHashtags.length === 0 ? (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                      Add hashtags like #level400 or #exams to your confessions to surface campus topics here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {trendingHashtags.map(([tag, count]) => (
                        <li key={tag}>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveHashtag(tag);
                              setActiveNav('feed');
                            }}
                            className="w-full min-h-[42px] py-2 flex items-center justify-between text-sm hover:text-orange-700 dark:hover:text-orange-400 transition-colors cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5 font-medium truncate">
                              <Hash className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                              <span className="truncate">{tag.slice(1)}</span>
                            </span>
                            <span className="font-mono-num text-xs text-neutral-400 shrink-0">
                              {count} {count === 1 ? 'post' : 'posts'}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Campus Anonymity Guidelines */}
                <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
                      Jodel-Style Campus Etiquette
                    </h2>
                    <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <ol className="space-y-2.5 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    <li>01. Click any confession card to open its anonymous thread with OJ and #1, #2 badges.</li>
                    <li>02. Upvote helpful or funny posts; confessions reaching -5 votes auto-hide from the feed.</li>
                    <li>03. Never post phone numbers, student IDs, or private names—flag any doxxing immediately.</li>
                  </ol>
                </div>

                {/* Creator Acknowledgment */}
                <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6">
                  <div className="flex items-center justify-between mb-2.5">
                    <h2 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
                      About Campus Gist
                    </h2>
                    <GraduationCap className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Designed and created by{' '}
                    <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                      Paul Kissi Frimpong
                    </span>{' '}
                    to give students a safe, lively space for anonymous campus conversation.
                  </p>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Slide-Over Thread Drawer for viewports < XL */}
      {selectedConfession && (
        <div
          className="xl:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
          onClick={() => setSelectedConfessionId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full shadow-2xl"
          >
            <ThreadPanel
              confession={selectedConfession}
              currentUid={user.uid}
              isAdmin={isAdmin}
              profile={profile}
              onClose={() => setSelectedConfessionId(null)}
              onError={handleAsyncError}
            />
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (<= 15% sticky cap, >= 44px touch hitboxes) */}
      <nav
        aria-label="Mobile navigation"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-black/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 grid items-center ${
          isAdmin ? 'grid-cols-4' : 'grid-cols-3'
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveNav('feed')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeNav === 'feed'
              ? 'text-orange-700 dark:text-orange-400'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px] font-medium">Confessions</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('pinned')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeNav === 'pinned'
              ? 'text-orange-700 dark:text-orange-400'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <Bookmark className="w-5 h-5" />
          <span className="text-[11px] font-medium">Pinned</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('karma')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeNav === 'karma'
              ? 'text-orange-700 dark:text-orange-400'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <Award className="w-5 h-5" />
          <span className="text-[11px] font-medium">Karma</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveNav('moderation')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeNav === 'moderation'
                ? 'text-orange-700 dark:text-orange-400'
                : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            <Shield className="w-5 h-5" />
            <span className="text-[11px] font-medium">Admin</span>
          </button>
        )}
      </nav>

      {/* Compose Confession Modal */}
      <ComposeModal
        isOpen={composeOpen}
        locationLabel={activeLocationLabel}
        activePrompt={composePrompt}
        onClose={() => {
          setComposeOpen(false);
          setComposePrompt(null);
        }}
        onSubmit={handleCreateConfession}
      />
    </div>
  );
}
