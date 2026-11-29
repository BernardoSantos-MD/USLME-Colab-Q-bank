import React, { useState } from "react";
import { ShieldCheck, Database, Sparkles, Cloud, UserX, Loader2, X } from "lucide-react";
import type { UIStrings } from "../i18n/translations";

interface AuthGateModalProps {
  open: boolean;
  canDismiss: boolean;
  strings: UIStrings;
  keepGoogleSession?: boolean;
  onToggleKeepSession?: (keep: boolean) => Promise<void> | void;
  onGoogleSignIn: (keepSession?: boolean) => Promise<void>;
  onChooseAnonymous: () => Promise<void>;
  onClose?: () => void;
}

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  open,
  canDismiss,
  strings,
  keepGoogleSession = true,
  onToggleKeepSession,
  onGoogleSignIn,
  onChooseAnonymous,
  onClose,
}) => {
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleGoogle = async () => {
    setLoadingGoogle(true);
    setErrorMsg(null);
    try {
      await onGoogleSignIn(keepGoogleSession);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Google sign-in was cancelled or blocked."
      );
    } finally {
      setLoadingGoogle(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={strings.auth.gateTitle}
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/icon.svg"
              alt="USLME-Colab-Q-bank"
              className="h-11 w-11 rounded-xl border border-slate-200 dark:border-slate-700"
            />
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                {strings.auth.gateTitle}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Local-First SQLite WASM · Collaborative USMLE QBank
              </p>
            </div>
          </div>
          {canDismiss && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {strings.auth.gateSubtitle}
        </p>

        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Option 1: Google Sign-In */}
          <div className="flex flex-col justify-between rounded-xl border border-sky-200 bg-sky-50/50 p-4 dark:border-sky-900/60 dark:bg-sky-950/30 space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-800 dark:text-sky-300">
                <Sparkles className="h-4 w-4" />
                <span>Google Account (AI + Drive)</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {strings.auth.googleBenefits}
              </p>
              <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  {strings.auth.keepSignedInHint}
                </li>
                <li className="flex items-center gap-1.5">
                  <Cloud className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                  Sync SQLite, decks & prompts to Drive
                </li>
              </ul>

              {onToggleKeepSession && (
                <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-700 cursor-pointer dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={keepGoogleSession}
                    onChange={(e) => void onToggleKeepSession(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-sky-700"
                  />
                  <span>{strings.auth.keepSignedIn}</span>
                </label>
              )}
            </div>

            {/* Official Google Sign-In Button Styling */}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={loadingGoogle}
              className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {loadingGoogle ? (
                <Loader2 className="h-4 w-4 animate-spin text-sky-700" />
              ) : (
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>{strings.auth.signInGoogle}</span>
            </button>
          </div>

          {/* Option 2: Anonymous Local-First Mode */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60 space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Database className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                <span>{strings.auth.anonymousBadge}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {strings.auth.anonBenefits}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void onChooseAnonymous()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <UserX className="h-4 w-4" />
              <span>{strings.auth.continueAnonymous}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
