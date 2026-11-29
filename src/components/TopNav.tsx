import React from "react";
import {
  ArrowLeft,
  X,
  UserCheck,
  UserX,
  BookOpen,
  ClipboardList,
  Layers,
  FileText,
  LayoutGrid,
  BarChart3,
  Settings,
  PlusCircle,
  PlayCircle,
  HelpCircle,
  Clock,
  FileEdit,
} from "lucide-react";
import type { UIStrings } from "../i18n/translations";
import type { StudySession } from "../types/qbank";

export type AppView =
  | "bank"
  | "register"
  | "blocks"
  | "simulator"
  | "flashcards"
  | "notes"
  | "analytics"
  | "settings";

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNewQuestion: () => void;
  hasActiveBlock: boolean;
  strings: UIStrings;
  isGoogleConnected: boolean;
  userLabel?: string | null;
  onOpenAuthModal: () => void;
  onOpenHelp: () => void;
  activeStudySession?: StudySession | null;
  checkinElapsedSec?: number;
  onOpenCheckin?: () => void;
  activeDraftsCount?: number;
  onOpenDrafts?: () => void;
  canGoBack?: boolean;
  backLabel?: string;
  onGoBack?: () => void;
}

function formatCheckinStopwatch(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onNavigate,
  onNewQuestion,
  hasActiveBlock,
  strings,
  isGoogleConnected,
  userLabel,
  onOpenAuthModal,
  onOpenHelp,
  activeStudySession = null,
  checkinElapsedSec = 0,
  onOpenCheckin,
  activeDraftsCount = 0,
  onOpenDrafts,
  canGoBack = false,
  backLabel,
  onGoBack,
}) => {
  const [moreSheetOpen, setMoreSheetOpen] = React.useState(false);

  const navItems: { id: AppView; label: string }[] = [
    { id: "bank", label: strings.nav.bank },
    { id: "blocks", label: strings.nav.blocks },
    ...(hasActiveBlock
      ? [{ id: "simulator" as AppView, label: strings.nav.activeBlock }]
      : []),
    { id: "flashcards", label: strings.nav.flashcards },
    { id: "notes", label: strings.nav.notes },
    { id: "analytics", label: strings.nav.analytics },
    { id: "settings", label: strings.nav.settings },
  ];

  const handleNav = (id: AppView) => {
    onNavigate(id);
    setMoreSheetOpen(false);
  };

  const isMoreActive =
    activeView === "analytics" ||
    activeView === "settings" ||
    activeView === "register" ||
    moreSheetOpen;

  const showBottomBar = activeView !== "simulator";

  return (
    <>
      <header className="sticky top-0 z-30 w-full overflow-x-clip border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-8 sm:py-3">
          {/* Zone 1: Back Button + Single-line Brand Wordmark */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            {onGoBack && (
              <button
                type="button"
                disabled={!canGoBack}
                onClick={() => {
                  setMoreSheetOpen(false);
                  onGoBack();
                }}
                title={
                  canGoBack
                    ? backLabel
                      ? `${strings.nav.backTo}: ${backLabel}`
                      : strings.nav.back
                    : strings.nav.back
                }
                aria-label={
                  canGoBack && backLabel
                    ? `${strings.nav.backTo}: ${backLabel}`
                    : strings.nav.back
                }
                className={`inline-flex h-8 w-8 sm:h-8 sm:w-auto sm:px-2 items-center justify-center gap-1 rounded-lg border text-xs font-medium shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                  canGoBack
                    ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-sky-950/50 dark:hover:text-sky-300"
                    : "border-transparent bg-transparent text-slate-300 cursor-default dark:text-slate-700"
                }`}
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                {canGoBack && (
                  <span className="hidden xl:inline max-w-[100px] truncate">
                    {strings.nav.back}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNav("bank")}
              className="inline-flex min-w-0 items-center gap-1.5 sm:gap-2.5 font-display text-sm sm:text-lg font-bold tracking-tight text-slate-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 rounded-md dark:text-slate-100"
            >
              <img
                src="/icon.svg"
                alt=""
                className="h-6 w-6 sm:h-7 sm:w-7 rounded-md shrink-0"
              />
              <span className="truncate">USLME-Colab-Q-bank</span>
            </button>
          </div>

          {/* Zone 2: Desktop single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`relative py-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 rounded-sm ${
                    isActive
                      ? "text-sky-700 font-semibold dark:text-sky-400"
                      : "hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-sky-700 dark:bg-sky-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Auth Status + Primary Action */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAuthModal}
              title={
                isGoogleConnected
                  ? `${strings.auth.connectedAs}: ${userLabel || "Google"}`
                  : strings.auth.anonymousBadge
              }
              aria-label={
                isGoogleConnected
                  ? `${strings.auth.connectedAs}: ${userLabel || "Google"}`
                  : strings.auth.switchGoogle
              }
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 sm:px-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isGoogleConnected
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {isGoogleConnected ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {userLabel || strings.auth.connectedAs}
                  </span>
                </>
              ) : (
                <>
                  <UserX className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {strings.auth.switchGoogle}
                  </span>
                </>
              )}
            </button>

            {onOpenCheckin && (
              <button
                type="button"
                onClick={onOpenCheckin}
                title={
                  activeStudySession
                    ? `${strings.checkin.activeBadge}: ${activeStudySession.stationLabel}`
                    : strings.checkin.navBtn
                }
                aria-label={strings.checkin.navBtn}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 sm:px-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activeStudySession
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {activeStudySession ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCheckinStopwatch(checkinElapsedSec)}
                    </span>
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                    <span className="hidden xl:inline">{strings.checkin.navBtn}</span>
                  </>
                )}
              </button>
            )}

            {onOpenDrafts && (
              <button
                type="button"
                onClick={onOpenDrafts}
                title={strings.drafts.drawerTitle}
                aria-label={strings.drafts.drawerTitle}
                className={`relative inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 sm:px-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activeDraftsCount > 0
                    ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <FileEdit className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden xl:inline">{strings.drafts.navBtn}</span>
                {activeDraftsCount > 0 && (
                  <span className="font-mono text-[10px] font-bold tabular-nums">
                    ({activeDraftsCount})
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenHelp}
              title={strings.help.navButton}
              aria-label={strings.help.navButton}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 sm:px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <HelpCircle className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
              <span className="hidden md:inline">{strings.help.navButton}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreSheetOpen(false);
                onNewQuestion();
              }}
              className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500"
            >
              <span className="sm:hidden">{strings.nav.newQuestionShort}</span>
              <span className="hidden sm:inline">{strings.nav.newQuestion}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (Thumb Zone) */}
      {showBottomBar && (
        <nav
          aria-label="Mobile bottom navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-15 items-stretch">
            <button
              type="button"
              onClick={() => handleNav("bank")}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
                activeView === "bank" && !moreSheetOpen
                  ? "text-sky-700 font-semibold dark:text-sky-400"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <BookOpen className="h-5 w-5" />
              <span className="truncate max-w-[64px]">{strings.nav.bank}</span>
            </button>

            <button
              type="button"
              onClick={() => handleNav("blocks")}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
                activeView === "blocks" && !moreSheetOpen
                  ? "text-sky-700 font-semibold dark:text-sky-400"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <ClipboardList className="h-5 w-5" />
              <span className="truncate max-w-[64px]">
                {strings.nav.blocks}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleNav("flashcards")}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
                activeView === "flashcards" && !moreSheetOpen
                  ? "text-sky-700 font-semibold dark:text-sky-400"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Layers className="h-5 w-5" />
              <span className="truncate max-w-[64px]">
                {strings.nav.flashcards}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleNav("notes")}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
                activeView === "notes" && !moreSheetOpen
                  ? "text-sky-700 font-semibold dark:text-sky-400"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <FileText className="h-5 w-5" />
              <span className="truncate max-w-[64px]">{strings.nav.notes}</span>
            </button>

            <button
              type="button"
              onClick={() => setMoreSheetOpen((v) => !v)}
              aria-expanded={moreSheetOpen}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
                isMoreActive
                  ? "text-sky-700 font-semibold dark:text-sky-400"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <LayoutGrid className="h-5 w-5" />
              <span className="truncate max-w-[64px]">{strings.nav.more}</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile Bottom Sheet Drawer ("More" menu in thumb zone) */}
      {moreSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px]"
          onClick={() => setMoreSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={strings.nav.more}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-2xl border-t border-slate-200 bg-white px-4 pb-6 pt-2.5 shadow-xl dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                {strings.nav.more}
              </span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label="Close"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1">
              {hasActiveBlock && (
                <button
                  type="button"
                  onClick={() => handleNav("simulator")}
                  className="flex w-full items-center gap-3 rounded-xl bg-sky-50 px-3.5 py-3 text-left text-sm font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer dark:bg-sky-950/50 dark:text-sky-300"
                >
                  <PlayCircle className="h-5 w-5 shrink-0" />
                  <span>{strings.nav.resumeActiveBlock}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleNav("analytics")}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium cursor-pointer ${
                  activeView === "analytics"
                    ? "bg-slate-100 text-sky-700 font-semibold dark:bg-slate-900 dark:text-sky-400"
                    : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900"
                }`}
              >
                <BarChart3 className="h-5 w-5 shrink-0 text-slate-500" />
                <span>{strings.nav.analytics}</span>
              </button>

              <button
                type="button"
                onClick={() => handleNav("settings")}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium cursor-pointer ${
                  activeView === "settings"
                    ? "bg-slate-100 text-sky-700 font-semibold dark:bg-slate-900 dark:text-sky-400"
                    : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900"
                }`}
              >
                <Settings className="h-5 w-5 shrink-0 text-slate-500" />
                <span>{strings.nav.settings}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  onNewQuestion();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:text-slate-200 dark:hover:bg-slate-900"
              >
                <PlusCircle className="h-5 w-5 shrink-0 text-sky-600" />
                <span>{strings.nav.newQuestion}</span>
              </button>

              {onOpenCheckin && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    onOpenCheckin();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium cursor-pointer ${
                    activeStudySession
                      ? "bg-emerald-50 text-emerald-800 font-semibold dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Clock className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
                    <span>{strings.checkin.modalTitle}</span>
                  </span>
                  {activeStudySession && (
                    <span className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {formatCheckinStopwatch(checkinElapsedSec)}
                    </span>
                  )}
                </button>
              )}

              {onOpenDrafts && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    onOpenDrafts();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:text-slate-200 dark:hover:bg-slate-900"
                >
                  <span className="flex items-center gap-3">
                    <FileEdit className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>{strings.drafts.drawerTitle}</span>
                  </span>
                  {activeDraftsCount > 0 && (
                    <span className="font-mono text-xs font-bold tabular-nums text-amber-700 dark:text-amber-300">
                      {activeDraftsCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  onOpenHelp();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:text-slate-200 dark:hover:bg-slate-900"
              >
                <HelpCircle className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>{strings.help.mobileNavItem}</span>
              </button>

              <div className="my-2 border-t border-slate-200 dark:border-slate-800" />

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  onOpenAuthModal();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:text-slate-200 dark:hover:bg-slate-900"
              >
                {isGoogleConnected ? (
                  <UserCheck className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <UserX className="h-5 w-5 shrink-0 text-slate-500" />
                )}
                <span className="truncate">
                  {isGoogleConnected
                    ? `${strings.auth.connectedAs}: ${userLabel || "Google"}`
                    : strings.auth.switchGoogle}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
