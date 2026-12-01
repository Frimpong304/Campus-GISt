import { useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthLandingProps {
  onSignIn: () => Promise<void>;
  authError: string | null;
}

export function AuthLanding({ onSignIn, authError }: AuthLandingProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-black text-neutral-900 dark:text-neutral-100 grid grid-cols-1 lg:grid-cols-12">
      {/* Campus Photo Backdrop (Mobile Hero + Desktop Left Panel) */}
      <div className="relative h-56 sm:h-72 lg:h-auto lg:col-span-7 bg-neutral-900 overflow-hidden">
        {!imgFailed ? (
          <img
            src="/assets/aistudio/images_5291e0d2.jpeg"
            alt="Aerial view of university campus grounds under blue skies"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-neutral-950 via-neutral-900 to-orange-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/15 to-black/85 flex flex-col justify-between p-6 sm:p-8 lg:p-12">
          <span className="font-display text-lg lg:text-xl font-extrabold tracking-tight text-white drop-shadow-sm">
            Campus Gist
          </span>
          <div className="max-w-md">
            <p className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-snug drop-shadow-sm">
              What everyone on campus is thinking, said anonymously.
            </p>
          </div>
        </div>
      </div>

      {/* Right Focused Login Panel */}
      <div className="lg:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-12 lg:py-10 lg:px-16 bg-white dark:bg-black">
        <div className="w-full max-w-sm mx-auto my-auto py-6 lg:py-12">
          <p className="text-xs font-semibold text-orange-700 dark:text-orange-400 mb-3">
            Anonymous Campus Confessions
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white mb-2">
            Welcome to Campus Gist
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed mb-8">
            Sign in to read your campus feed, vote, and post anonymously.
          </p>

          <button
            type="button"
            onClick={handleClick}
            disabled={signingIn}
            className="w-full inline-flex items-center justify-center gap-2.5 min-h-[48px] px-5 py-3 rounded-xl bg-[#D95000] hover:bg-[#B84300] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {authError && (
            <p role="alert" className="mt-4 text-xs text-rose-600 dark:text-rose-400 font-medium">
              {authError}
            </p>
          )}

          <div className="mt-6 flex items-start gap-2.5 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            <Lock className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
            <span>
              Your real name and email are never displayed on confessions or replies.
            </span>
          </div>
        </div>

        <footer className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500 dark:text-neutral-400 text-center lg:text-left">
          <span>
            Created by{' '}
            <span className="font-semibold text-neutral-700 dark:text-neutral-300">
              Paul Kissi Frimpong
            </span>
          </span>
          <PWAInstallButton compact />
        </footer>
      </div>
    </div>
  );
}
