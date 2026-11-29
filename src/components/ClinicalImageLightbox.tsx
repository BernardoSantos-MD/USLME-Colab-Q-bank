import React, { useEffect, useState } from "react";
import { X, Maximize2, ExternalLink, ImageOff, Copy, Check } from "lucide-react";
import type { UIStrings } from "../i18n/translations";
import { resolveDisplayImage } from "../utils/imageCompression";
import { copyImageToClipboard } from "../utils/clipboard";

interface ClinicalImageLightboxProps {
  open: boolean;
  src: string;
  alt?: string;
  citation?: string;
  externalUrl?: string;
  strings?: UIStrings["media"];
  onClose: () => void;
}

export const ClinicalImageLightbox: React.FC<ClinicalImageLightboxProps> = ({
  open,
  src,
  alt = "Clinical figure",
  citation,
  externalUrl,
  strings,
  onClose,
}) => {
  const [copiedImg, setCopiedImg] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCopiedImg(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !src) return null;

  const handleCopy = async () => {
    try {
      await copyImageToClipboard(src);
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 1800);
    } catch {
      // Fallback: ignore if host blocked canvas export
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-2.5">
          <span className="truncate text-xs font-medium text-slate-200">
            {alt}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              {copiedImg ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedImg
                  ? strings?.copiedImageToast || "Copied"
                  : strings?.copyImageBtn || "Copy Image"}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-950 p-3 sm:p-5 flex items-center justify-center">
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="max-h-[75vh] w-auto max-w-full rounded object-contain"
          />
        </div>

        {(citation?.trim() || externalUrl?.trim()) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-900 px-4 py-2.5 text-xs text-slate-300">
            <span className="leading-snug">
              {citation?.trim() && (
                <>
                  <strong className="text-slate-100">
                    {strings?.sourcePrefix || "Source"}:
                  </strong>{" "}
                  {citation.trim()}
                </>
              )}
            </span>
            {externalUrl?.trim() && (
              <a
                href={externalUrl.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-sky-400 hover:underline shrink-0"
              >
                <span>{strings?.openOriginalLink || "Open source URL"}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface ResilientClinicalImageProps {
  imageWebp?: string | null;
  imageUrl?: string | null;
  imageCitation?: string | null;
  alt?: string;
  maxHeightClass?: string;
  strings?: UIStrings["media"];
  className?: string;
}

export const ResilientClinicalImage: React.FC<ResilientClinicalImageProps> = ({
  imageWebp,
  imageUrl,
  imageCitation,
  alt = "Clinical figure",
  maxHeightClass = "max-h-72",
  strings,
  className = "",
}) => {
  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copiedThumb, setCopiedThumb] = useState(false);

  const src = resolveDisplayImage(imageWebp, imageUrl);
  const cleanUrl = imageUrl?.trim() || "";
  const cleanCitation = imageCitation?.trim() || "";

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src && !cleanCitation) return null;

  const handleThumbCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!src) return;
    try {
      await copyImageToClipboard(src);
      setCopiedThumb(true);
      setTimeout(() => setCopiedThumb(false), 1600);
    } catch {
      // Ignore if CORS blocks canvas read
    }
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {src && !failed ? (
        <div className="group relative inline-block max-w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            title={strings?.zoomImage || "Expand image"}
            className="block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className={`${maxHeightClass} w-auto max-w-full object-contain`}
            />
          </button>
          <div className="absolute right-2 top-2 flex items-center gap-1 opacity-90 transition sm:opacity-0 sm:group-hover:opacity-100">
            <button
              type="button"
              onClick={(e) => void handleThumbCopy(e)}
              aria-label={strings?.copyImageBtn || "Copy Image"}
              title={strings?.copyImageBtn || "Copy Image"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200/80 bg-white/90 text-slate-700 shadow-xs hover:bg-white cursor-pointer dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200"
            >
              {copiedThumb ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={strings?.zoomImage || "Expand image"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200/80 bg-white/90 text-slate-700 shadow-xs hover:bg-white cursor-pointer dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3.5 py-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
          <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
            <ImageOff className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              {strings?.offlineUrlFallback ||
                "External image unavailable offline or blocked by host."}
            </span>
          </div>
          {cleanUrl && (
            <a
              href={cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1 font-medium text-sky-700 hover:underline dark:text-sky-400"
            >
              <span className="truncate max-w-xs sm:max-w-md">{cleanUrl}</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          )}
        </div>
      )}

      {(cleanCitation || (!imageWebp && cleanUrl && !failed)) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {cleanCitation && (
            <span>
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {strings?.sourcePrefix || "Source"}:
              </span>{" "}
              {cleanCitation}
            </span>
          )}
          {!imageWebp && cleanUrl && !failed && (
            <a
              href={cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-700 hover:underline dark:text-sky-400"
            >
              <span>{strings?.openOriginalLink || "Open source URL"}</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
        </div>
      )}

      {src && (
        <ClinicalImageLightbox
          open={lightboxOpen}
          src={src}
          alt={alt}
          citation={cleanCitation}
          externalUrl={cleanUrl}
          strings={strings}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
};
