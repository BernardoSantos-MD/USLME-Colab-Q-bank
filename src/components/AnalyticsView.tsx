import React, { useEffect, useState } from "react";
import { Clock, Nfc, QrCode, PlayCircle, Link2 } from "lucide-react";
import type {
  AnalyticsData,
  AnalyticsPeriodMetrics,
  AnalyticsPeriodPreset,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import { getAnalyticsPeriodMetrics } from "../db/sqlite";

interface AnalyticsViewProps {
  data: AnalyticsData;
  strings: UIStrings;
  onOpenCheckin?: () => void;
}

function formatDurationCompact(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const remSec = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, "0")}m`;
  if (mins > 0) return `${mins}m ${String(remSec).padStart(2, "0")}s`;
  return `${remSec}s`;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  data,
  strings,
  onOpenCheckin,
}) => {
  const [preset, setPreset] = useState<AnalyticsPeriodPreset>("30d");
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [periodMetrics, setPeriodMetrics] =
    useState<AnalyticsPeriodMetrics | null>(null);

  useEffect(() => {
    let active = true;
    void getAnalyticsPeriodMetrics({
      preset,
      startDate: preset === "custom" ? customStart : undefined,
      endDate: preset === "custom" ? customEnd : undefined,
    }).then((res) => {
      if (active) setPeriodMetrics(res);
    });
    return () => {
      active = false;
    };
  }, [
    preset,
    customStart,
    customEnd,
    data.totalAnsweredAttempts,
    data.totalCheckinSessions,
    data.totalCheckinTimeSec,
  ]);

  const maxErr = Math.max(1, ...data.errorBreakdown.map((e) => e.count));

  const chartW = 600;
  const chartH = 220;
  const padX = 44;
  const padY = 24;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padY * 2;

  const trendPoints = data.blockTrend.map((b, i) => {
    const x =
      data.blockTrend.length === 1
        ? padX + plotW / 2
        : padX + (i / (data.blockTrend.length - 1)) * plotW;
    const y = padY + plotH - (b.accuracy / 100) * plotH;
    return { ...b, x, y };
  });

  const polylinePts = trendPoints.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    trendPoints.length > 0
      ? `M ${trendPoints[0].x},${padY + plotH} ` +
        trendPoints.map((p) => `L ${p.x},${p.y}`).join(" ") +
        ` L ${trendPoints[trendPoints.length - 1].x},${padY + plotH} Z`
      : "";

  const periodTabs: Array<[AnalyticsPeriodPreset, string]> = [
    ["24h", strings.analytics.period24h || "24h"],
    ["7d", strings.analytics.period7d || "7d"],
    ["30d", strings.analytics.period30d || "30d"],
    ["6m", strings.analytics.period6m || "6m"],
    ["1y", strings.analytics.period1y || "1y"],
    ["all", strings.analytics.periodAll || "All"],
    ["custom", strings.analytics.periodCustom || "Custom"],
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 space-y-6">
      <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {strings.analytics.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {strings.analytics.subtitle}
        </p>
      </div>

      {/* Period Performance Filter & KPIs */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              {strings.analytics.periodSectionTitle || "Study Volume & Pacing by Period"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {strings.analytics.periodSectionSubtitle ||
                "Filter solved questions, total study time, average pace per question, and accuracy across timeframes."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {periodTabs.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPreset(id)}
                className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  preset === id
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {preset === "custom" && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>{strings.analytics.fromDate || "From"}</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>{strings.analytics.toDate || "To"}</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {strings.analytics.periodSolved || "Questions Solved"}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {periodMetrics?.solvedCount ?? 0}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              {periodMetrics?.correctCount ?? 0} / {periodMetrics?.solvedCount ?? 0} correct
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {strings.analytics.periodTotalTime || "Total Study Time"}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {formatDurationCompact(periodMetrics?.totalTimeSec ?? 0)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {preset.toUpperCase()}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {strings.analytics.periodAvgTime || "Avg Time / Question"}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {formatDurationCompact(periodMetrics?.avgTimePerQuestionSec ?? 0)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              USMLE Target: 1m 30s
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {strings.analytics.periodAccuracy || "Period Accuracy"}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-sky-700 tabular-nums dark:text-sky-400">
              {periodMetrics?.accuracy ?? 0}%
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {periodMetrics?.startDate || "All"} → {periodMetrics?.endDate || "Now"}
            </div>
          </div>
        </div>

        {/* Check-In Study Time Summary Strip inside Period Performance */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-4 py-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <div>
                <div className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">
                  {strings.checkin.analyticsTitle}
                </div>
                <div className="font-mono text-sm font-bold text-emerald-800 tabular-nums dark:text-emerald-300">
                  {formatDurationCompact(periodMetrics?.checkinTotalTimeSec ?? 0)}
                  <span className="ml-2 text-xs font-normal text-emerald-700/80 dark:text-emerald-400/80">
                    ({periodMetrics?.checkinSessionsCount ?? 0} {strings.checkin.totalSessionsLabel})
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1">
                <PlayCircle className="h-3.5 w-3.5 text-slate-500" />
                {strings.checkin.methodButton}: {periodMetrics?.checkinByMethod.button ?? 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <QrCode className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                QR: {periodMetrics?.checkinByMethod.qr ?? 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <Nfc className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                NFC: {periodMetrics?.checkinByMethod.nfc ?? 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <Link2 className="h-3.5 w-3.5 text-slate-500" />
                URL: {periodMetrics?.checkinByMethod.url ?? 0}
              </span>
            </div>
          </div>

          {onOpenCheckin && (
            <button
              type="button"
              onClick={onOpenCheckin}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{strings.checkin.navBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* 5-Column KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {strings.analytics.questionsInBank}
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {data.totalQuestions}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.totalAnsweredAttempts} {strings.analytics.attemptsRecorded}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {strings.analytics.overallAccuracy}
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-sky-700 tabular-nums dark:text-sky-400">
            {data.overallAccuracy}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {strings.analytics.completedBlocks}: {data.completedBlocks}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {strings.analytics.completedBlocks}
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {data.completedBlocks}
          </div>
          <div className="mt-1 text-xs text-slate-500">SQLite WASM</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {strings.analytics.dueFlashcards}
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
            {data.dueFlashcards}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            / {data.totalFlashcards} FSRS
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {strings.analytics.hintsUsed}
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {data.totalHintsUsed}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {strings.simulator.hintUsedBadge}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {strings.analytics.trendTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {strings.analytics.trendSubtitle}
            </p>
          </div>

          {trendPoints.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Complete at least 1 block to chart your accuracy trend.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full min-w-[420px] h-56"
                role="img"
                aria-label={strings.analytics.trendTitle}
              >
                {[0, 25, 50, 75, 100].map((tick) => {
                  const y = padY + plotH - (tick / 100) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={chartW - padX}
                        y2={y}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padX - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 font-mono text-[10px]"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {trendPoints.length > 1 && (
                  <path
                    d={areaPath}
                    className="fill-sky-600/10 dark:fill-sky-400/10"
                  />
                )}

                {trendPoints.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylinePts}
                  />
                )}

                {trendPoints.map((pt, i) => (
                  <g key={pt.id}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="5"
                      className="fill-white stroke-sky-600 dark:fill-slate-900 dark:stroke-sky-400"
                      strokeWidth="2.5"
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      className="fill-slate-800 font-mono text-[11px] font-semibold dark:fill-slate-200"
                    >
                      {pt.accuracy}%
                    </text>
                    <text
                      x={pt.x}
                      y={chartH - 4}
                      textAnchor="middle"
                      className="fill-slate-500 font-mono text-[10px]"
                    >
                      #{i + 1} ({pt.date.slice(5)})
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {strings.analytics.errorJournalTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {strings.analytics.errorJournalSubtitle}
            </p>
          </div>

          {data.errorBreakdown.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No error classifications recorded yet.
            </div>
          ) : (
            <div className="space-y-3.5 pt-2">
              {data.errorBreakdown.map((item) => {
                const widthPct = Math.round((item.count / maxErr) * 100);
                return (
                  <div key={item.reason} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.reason}
                      </span>
                      <span className="font-mono font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-amber-500 dark:bg-amber-400"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="mb-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              By USMLE Step
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {data.byStep.map((s) => (
                <div
                  key={s.step}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {s.step}
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                    {s.questionCount}Q ·{" "}
                    {s.accuracy !== null ? `${s.accuracy}%` : "—"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {strings.analytics.byTagTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {strings.analytics.byTagSubtitle}
          </p>
        </div>

        {data.byTag.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Answer questions inside blocks to compute per-tag accuracy.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.byTag.map((tag) => {
              const barColor =
                tag.accuracy >= 70
                  ? "bg-emerald-600 dark:bg-emerald-500"
                  : tag.accuracy >= 50
                    ? "bg-amber-500 dark:bg-amber-400"
                    : "bg-red-600 dark:bg-red-500";
              return (
                <div
                  key={tag.name}
                  className="rounded-lg border border-slate-200 p-4 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {tag.name}
                    </span>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                      {tag.accuracy}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${tag.accuracy}%` }}
                    />
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {tag.correctAttempts}/{tag.totalAttempts}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Study Check-In Sessions History */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {strings.checkin.analyticsTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {strings.checkin.checkinHoursLabel}:{" "}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {formatDurationCompact(data.totalCheckinTimeSec)}
              </span>{" "}
              · {data.totalCheckinSessions} {strings.checkin.totalSessionsLabel}
            </p>
          </div>
          {onOpenCheckin && (
            <button
              type="button"
              onClick={onOpenCheckin}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer dark:bg-sky-600"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{strings.checkin.modalTitle}</span>
            </button>
          )}
        </div>

        {data.recentStudySessions.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            {strings.checkin.noSessions}
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {data.recentStudySessions.map((sess) => (
              <div
                key={sess.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                    {sess.stationLabel}
                  </span>
                  <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                    {sess.endedAt
                      ? formatDurationCompact(sess.durationSec)
                      : strings.checkin.activeBadge}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono">
                    {sess.method.toUpperCase()}
                  </span>
                  <span>{sess.activityView}</span>
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {new Date(sess.startedAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
