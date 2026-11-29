import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  History,
  Image as ImageIcon,
  Loader2,
  Nfc,
  Play,
  Plus,
  Printer,
  QrCode,
  Square,
  Trash2,
  X,
} from "lucide-react";
import type {
  SimilarityFolder,
  StudyActivityView,
  StudyCheckinMethod,
  StudyPhase,
  StudySession,
  StudyStation,
} from "../types/qbank";
import type { UIStrings } from "../i18n/translations";
import {
  buildStudyCheckinUrl,
  decodeQrFromCanvas,
  decodeQrFromImageFile,
  downloadPrintableQrStationCard,
  generateCheckinQrDataUrl,
  isWebNfcSupported,
  parseCheckinPayloadFromString,
  startNfcScan,
  writeCheckinNfcTag,
} from "../utils/studyCheckinMedia";

interface StudyCheckinModalProps {
  open: boolean;
  strings: UIStrings;
  activeSession: StudySession | null;
  elapsedSec: number;
  stations: StudyStation[];
  sessions: StudySession[];
  similarityFolders?: SimilarityFolder[];
  currentViewActivity: StudyActivityView;
  onClose: () => void;
  onCheckIn: (input: {
    stationId?: number | null;
    stationLabel: string;
    method: StudyCheckinMethod;
    activityView: StudyActivityView;
    notes?: string;
    folderId?: number | null;
    plannedGoalCount?: number;
    studyPhase?: StudyPhase;
  }) => Promise<void>;
  onCheckOut: (sessionId: number, notes?: string) => Promise<void>;
  onToggleByCode: (
    code: string,
    method: StudyCheckinMethod,
    fallbackActivity?: StudyActivityView
  ) => Promise<{ action: "checked_in" | "checked_out"; session: StudySession | null }>;
  onSaveStation: (input: {
    code: string;
    label: string;
    defaultActivity: StudyActivityView;
  }) => Promise<void>;
  onDeleteStation: (id: number) => Promise<void>;
  onDeleteSession: (id: number) => Promise<void>;
}

type CheckinTab = "overview" | "qr" | "nfc" | "history";

const ACTIVITIES: StudyActivityView[] = [
  "general",
  "bank",
  "blocks",
  "simulator",
  "flashcards",
  "notes",
];

function formatDurationClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(
    rem
  ).padStart(2, "0")}`;
}

export const StudyCheckinModal: React.FC<StudyCheckinModalProps> = ({
  open,
  strings,
  activeSession,
  elapsedSec,
  stations,
  sessions,
  similarityFolders = [],
  currentViewActivity,
  onClose,
  onCheckIn,
  onCheckOut,
  onToggleByCode,
  onSaveStation,
  onDeleteStation,
  onDeleteSession,
}) => {
  const [tab, setTab] = useState<CheckinTab>("overview");
  const [selectedStationId, setSelectedStationId] = useState<number | null>(
    stations[0]?.id ?? null
  );
  const [activityView, setActivityView] =
    useState<StudyActivityView>(currentViewActivity);
  const [selectedFolderId, setSelectedFolderId] = useState<number | "">("");
  const [plannedGoalCount, setPlannedGoalCount] = useState<number>(0);
  const [sessionNotes, setSessionNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add station form
  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newActivity, setNewActivity] = useState<StudyActivityView>("general");

  // QR state
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [cameraScanning, setCameraScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanRafRef = useRef<number | null>(null);
  const scanBusyRef = useRef(false);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);

  // NFC state
  const nfcSupported = useMemo(() => isWebNfcSupported(), []);
  const [nfcListening, setNfcListening] = useState(false);
  const [nfcWriting, setNfcWriting] = useState(false);
  const nfcStopRef = useRef<(() => void) | null>(null);

  const selectedStation = useMemo(() => {
    return (
      stations.find((s) => s.id === selectedStationId) ?? stations[0] ?? null
    );
  }, [stations, selectedStationId]);

  const qrUrl = useMemo(() => {
    const code = selectedStation?.code || "DESK-HOME";
    return buildStudyCheckinUrl(code, "qr");
  }, [selectedStation]);

  const nfcUrl = useMemo(() => {
    const code = selectedStation?.code || "DESK-HOME";
    return buildStudyCheckinUrl(code, "nfc");
  }, [selectedStation]);

  useEffect(() => {
    if (stations.length > 0 && !stations.some((s) => s.id === selectedStationId)) {
      setSelectedStationId(stations[0].id);
    }
  }, [stations, selectedStationId]);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setStatusMsg(null);
    if (activeSession) {
      setSessionNotes(activeSession.notes || "");
      setActivityView(activeSession.activityView);
    } else {
      setSessionNotes("");
      setActivityView(currentViewActivity);
    }
  }, [open, activeSession, currentViewActivity]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void generateCheckinQrDataUrl(qrUrl, 280).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [open, qrUrl]);

  const stopCameraScan = () => {
    if (scanRafRef.current !== null) {
      cancelAnimationFrame(scanRafRef.current);
      scanRafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraScanning(false);
  };

  const stopNfcListener = () => {
    if (nfcStopRef.current) {
      nfcStopRef.current();
      nfcStopRef.current = null;
    }
    setNfcListening(false);
  };

  useEffect(() => {
    if (!open) {
      stopCameraScan();
      stopNfcListener();
    }
    return () => {
      stopCameraScan();
      stopNfcListener();
    };
  }, [open]);

  useEffect(() => {
    if (tab !== "qr") stopCameraScan();
    if (tab !== "nfc") stopNfcListener();
  }, [tab]);

  if (!open) return null;

  const methodLabel = (method: StudyCheckinMethod): string => {
    if (method === "qr") return strings.checkin.methodQr;
    if (method === "nfc") return strings.checkin.methodNfc;
    if (method === "url") return strings.checkin.methodUrl;
    return strings.checkin.methodButton;
  };

  const handleToggleMainButton = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (activeSession) {
        await onCheckOut(activeSession.id, sessionNotes);
        setStatusMsg(strings.checkin.idleBadge);
      } else {
        await onCheckIn({
          stationId: selectedStation?.id ?? null,
          stationLabel: selectedStation?.label || "Study Desk",
          method: "button",
          activityView,
          notes: sessionNotes,
          folderId: selectedFolderId === "" ? null : selectedFolderId,
          plannedGoalCount: plannedGoalCount > 0 ? plannedGoalCount : 0,
        });
        setStatusMsg(strings.checkin.activeBadge);
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() && !newLabel.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const code = (newCode.trim() || newLabel.trim())
        .toUpperCase()
        .replace(/[^A-Z0-9_-]+/g, "-")
        .slice(0, 24);
      const label = newLabel.trim() || code;
      await onSaveStation({ code, label, defaultActivity: newActivity });
      setNewCode("");
      setNewLabel("");
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleDetectedPayload = async (
    rawText: string,
    method: StudyCheckinMethod
  ) => {
    const parsed = parseCheckinPayloadFromString(rawText);
    if (!parsed) {
      setErrorMsg(`Unrecognized check-in payload: ${rawText.slice(0, 60)}`);
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await onToggleByCode(parsed.code, method, activityView);
      setStatusMsg(
        res.action === "checked_in"
          ? `${strings.checkin.activeBadge}: ${res.session?.stationLabel ?? parsed.code}`
          : `${strings.checkin.idleBadge}: ${formatDurationClock(
              res.session?.durationSec ?? 0
            )}`
      );
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const startCameraScan = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Camera access is not available in this browser.");
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraScanning(true);
      await new Promise((r) => setTimeout(r, 80));
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const canvas = document.createElement("canvas");
      const loop = async () => {
        if (!streamRef.current || !videoRef.current) return;
        const v = videoRef.current;
        if (v.readyState >= 2 && v.videoWidth > 0 && !scanBusyRef.current) {
          scanBusyRef.current = true;
          try {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
              const decoded = await decodeQrFromCanvas(canvas);
              if (decoded) {
                stopCameraScan();
                await handleDetectedPayload(decoded, "qr");
                return;
              }
            }
          } finally {
            scanBusyRef.current = false;
          }
        }
        if (streamRef.current) {
          scanRafRef.current = requestAnimationFrame(() => {
            void loop();
          });
        }
      };
      scanRafRef.current = requestAnimationFrame(() => {
        void loop();
      });
    } catch (err) {
      stopCameraScan();
      setErrorMsg((err as Error).message);
    }
  };

  const handleQrImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setErrorMsg("No QR code detected in the selected image.");
        return;
      }
      await handleDetectedPayload(decoded, "qr");
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handlePrintQrCard = () => {
    if (!qrDataUrl || !selectedStation) return;
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(`<!doctype html><html><head><title>${selectedStation.label}</title>
      <style>
        body { font-family: Inter, system-ui, sans-serif; display:flex; align-items:center; justify-content:center; min-height:95vh; margin:0; }
        .card { border: 2px dashed #64748b; border-radius: 16px; padding: 32px; text-align: center; width: 340px; }
        .badge { background: #0369a1; color: #fff; font-weight: 700; font-size: 12px; letter-spacing: .08em; padding: 8px 12px; border-radius: 8px; }
        h1 { font-size: 22px; margin: 16px 0 4px; color: #0f172a; }
        .code { font-family: monospace; font-size: 13px; color: #475569; margin-bottom: 18px; }
        img { width: 240px; height: 240px; }
        p { font-size: 12px; color: #334155; margin-top: 16px; }
      </style>
    </head><body>
      <div class="card">
        <div class="badge">USLME-COLAB STUDY STATION</div>
        <h1>${selectedStation.label.replace(/</g, "&lt;")}</h1>
        <div class="code">${selectedStation.code} · ${selectedStation.defaultActivity.toUpperCase()}</div>
        <img src="${qrDataUrl}" alt="QR Code" />
        <p>${strings.checkin.qrScanTitle}</p>
      </div>
    </body></html>`);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1000);
    }, 150);
  };

  const handleToggleNfcListen = async () => {
    if (nfcListening) {
      stopNfcListener();
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const stopFn = await startNfcScan(
        (raw) => {
          void handleDetectedPayload(raw, "nfc");
        },
        (msg) => setErrorMsg(msg)
      );
      nfcStopRef.current = stopFn;
      setNfcListening(true);
      setStatusMsg(strings.checkin.nfcStatusListening);
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const handleWriteNfcTag = async () => {
    if (!selectedStation) return;
    setNfcWriting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await writeCheckinNfcTag(nfcUrl, selectedStation.code);
      setStatusMsg(strings.checkin.nfcStatusWritten);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setNfcWriting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                activeSession
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                  : "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400"
              }`}
            >
              <Clock className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {strings.checkin.modalTitle}
                </h2>
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    activeSession
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  · {activeSession ? strings.checkin.activeBadge : strings.checkin.idleBadge}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {strings.checkin.modalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Top Live Check-In / Check-Out Bar */}
        <div
          className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800 ${
            activeSession
              ? "bg-emerald-50/70 dark:bg-emerald-950/20"
              : "bg-slate-50/70 dark:bg-slate-950/50"
          }`}
        >
          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {strings.checkin.elapsedLabel}
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {activeSession ? formatDurationClock(elapsedSec) : "00:00:00"}
              </span>
              {activeSession && (
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {activeSession.stationLabel} · {methodLabel(activeSession.method)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleToggleMainButton()}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 ${
              activeSession
                ? "bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500"
                : "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            }`}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : activeSession ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            {activeSession ? strings.checkin.checkOutBtn : strings.checkin.checkInBtn}
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 px-5 py-2 dark:border-slate-800">
          {(
            [
              { id: "overview", label: strings.checkin.tabOverview, icon: Clock },
              { id: "qr", label: strings.checkin.tabQr, icon: QrCode },
              { id: "nfc", label: strings.checkin.tabNfc, icon: Nfc },
              { id: "history", label: strings.checkin.tabHistory, icon: History },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "bg-sky-700 text-white dark:bg-sky-600"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Status Feedback */}
        {(statusMsg || errorMsg) && (
          <div className="px-5 pt-3">
            {statusMsg && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === "overview" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {strings.checkin.stationLabel}
                  </label>
                  <select
                    value={selectedStation?.id ?? ""}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setSelectedStationId(id);
                      const st = stations.find((s) => s.id === id);
                      if (st && !activeSession) {
                        setActivityView(st.defaultActivity);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {strings.checkin.activityLabel}
                  </label>
                  <select
                    value={activityView}
                    onChange={(e) =>
                      setActivityView(e.target.value as StudyActivityView)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {ACTIVITIES.map((act) => (
                      <option key={act} value={act}>
                        {act.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {similarityFolders.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {strings.planner.activeFolderLabel}
                    </label>
                    <select
                      value={selectedFolderId}
                      onChange={(e) =>
                        setSelectedFolderId(e.target.value ? Number(e.target.value) : "")
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="">{strings.planner.allFoldersChip}</option>
                      {similarityFolders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {strings.planner.goalCountLabel}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={plannedGoalCount}
                      onChange={(e) =>
                        setPlannedGoalCount(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              <div>
                <input
                  type="text"
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder={strings.checkin.notesPlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              {/* Saved Stations + New Station */}
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {strings.checkin.stationsTitle}
                </h3>

                <form
                  onSubmit={handleAddStation}
                  className="grid gap-2 sm:grid-cols-12"
                >
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder={strings.checkin.stationCodePlaceholder}
                    className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder={strings.checkin.stationLabelPlaceholder}
                    className="sm:col-span-4 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <select
                    value={newActivity}
                    onChange={(e) =>
                      setNewActivity(e.target.value as StudyActivityView)
                    }
                    className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    {ACTIVITIES.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={busy || (!newCode.trim() && !newLabel.trim())}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {strings.checkin.addStationBtn}
                  </button>
                </form>

                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {stations.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStationId(st.id);
                          setActivityView(st.defaultActivity);
                        }}
                        className="flex flex-1 items-center gap-2 text-left min-w-0 cursor-pointer"
                      >
                        <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                          {st.code}
                        </span>
                        <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {st.label}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          · {st.defaultActivity}
                        </span>
                      </button>
                      {stations.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void onDeleteStation(st.id)}
                          aria-label="Delete station"
                          className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "qr" && (
            <div className="grid gap-5 md:grid-cols-2">
              {/* QR Generator */}
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {strings.checkin.qrGenTitle}
                </h3>

                <select
                  value={selectedStation?.id ?? ""}
                  onChange={(e) => setSelectedStationId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.code})
                    </option>
                  ))}
                </select>

                <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={selectedStation?.label || "Station QR"}
                      className="h-48 w-48 rounded-lg"
                    />
                  ) : (
                    <div className="flex h-48 w-48 items-center justify-center text-xs text-slate-400">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  )}
                  <div className="mt-2 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {selectedStation?.code} · {selectedStation?.label}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!selectedStation}
                    onClick={() =>
                      selectedStation &&
                      void downloadPrintableQrStationCard(
                        selectedStation,
                        qrUrl,
                        strings.checkin.qrScanTitle
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer whitespace-nowrap shrink-0 dark:bg-sky-600"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {strings.checkin.qrDownloadCard}
                  </button>
                  <button
                    type="button"
                    disabled={!qrDataUrl}
                    onClick={handlePrintQrCard}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {strings.checkin.qrPrintCard}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(qrUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    {copiedLink ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {strings.checkin.qrCopyLink}
                  </button>
                </div>
              </div>

              {/* QR Camera & File Scanner */}
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {strings.checkin.qrScanTitle}
                </h3>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      cameraScanning ? stopCameraScan() : void startCameraScan()
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 ${
                      cameraScanning
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {cameraScanning
                      ? strings.checkin.qrStopCamera
                      : strings.checkin.qrStartCamera}
                  </button>

                  <button
                    type="button"
                    onClick={() => qrFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    {strings.checkin.qrUploadImage}
                  </button>
                  <input
                    ref={qrFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleQrImageFile}
                    className="hidden"
                  />
                </div>

                {cameraScanning ? (
                  <div className="overflow-hidden rounded-xl border border-slate-300 bg-black dark:border-slate-700">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="h-56 w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center dark:border-slate-700 dark:bg-slate-950/60">
                    <QrCode className="h-8 w-8 text-slate-400 mb-2" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {strings.checkin.qrUrlLabel}:{" "}
                      <span className="font-mono break-all text-slate-700 dark:text-slate-300">
                        {qrUrl}
                      </span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "nfc" && (
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400">
                  <Nfc className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {strings.checkin.nfcTitle}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {nfcSupported
                      ? strings.checkin.nfcSupported
                      : strings.checkin.nfcUnsupported}
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {strings.checkin.stationLabel}
                </label>
                <select
                  value={selectedStation?.id ?? ""}
                  onChange={(e) => setSelectedStationId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!nfcSupported}
                  onClick={() => void handleToggleNfcListen()}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    nfcListening
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-sky-700 hover:bg-sky-800 dark:bg-sky-600"
                  }`}
                >
                  <Nfc className="h-3.5 w-3.5" />
                  {nfcListening
                    ? strings.checkin.nfcStopReadBtn
                    : strings.checkin.nfcReadBtn}
                </button>

                <button
                  type="button"
                  disabled={!nfcSupported || nfcWriting || !selectedStation}
                  onClick={() => void handleWriteNfcTag()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  {nfcWriting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Nfc className="h-3.5 w-3.5" />
                  )}
                  {strings.checkin.nfcWriteBtn}
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <span className="font-semibold">{strings.checkin.qrUrlLabel}:</span>{" "}
                <span className="font-mono break-all">{nfcUrl}</span>
              </div>
            </div>
          )}

          {tab === "history" && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {strings.checkin.historyTitle}
              </h3>

              {sessions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {strings.checkin.noSessions}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {sessions.map((sess) => {
                    const isOpen = !sess.endedAt;
                    const dur = isOpen ? elapsedSec : sess.durationSec;
                    return (
                      <div
                        key={sess.id}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 text-xs"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {sess.stationLabel}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              · {methodLabel(sess.method)} · {sess.activityView}
                            </span>
                            {isOpen && (
                              <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                · {strings.checkin.activeBadge}
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {sess.startedAt.slice(0, 16).replace("T", " ")}
                            {sess.notes ? ` · ${sess.notes}` : ""}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatDurationClock(dur)}
                          </span>
                          {!isOpen && (
                            <button
                              type="button"
                              onClick={() => void onDeleteSession(sess.id)}
                              aria-label="Delete session"
                              className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
