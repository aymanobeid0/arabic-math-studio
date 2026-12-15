import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';

interface PendingUpdate {
  version: string;
  downloadAndInstall: (
    onEvent?: (event: {
      event: string;
      data: { contentLength?: number; chunkLength?: number };
    }) => void,
  ) => Promise<void>;
}

/**
 * Checks GitHub Releases for signed Tauri updates when running inside the desktop app.
 * Renders nothing on web / GitHub Pages or when up to date.
 */
export const UpdateBanner: React.FC = () => {
  const [update, setUpdate] = useState<PendingUpdate | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [progressPct, setProgressPct] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const { check } = await import('@tauri-apps/plugin-updater');
        const found = await check();
        if (!cancelled && found) {
          setUpdate(found as unknown as PendingUpdate);
        }
      } catch {
        // Offline or network restricted — ignore silently
      }
    }, 3000);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  if (!update || dismissed) {
    return null;
  }

  const handleInstall = async () => {
    setInstalling(true);
    setErrorMsg(null);
    let downloaded = 0;
    let total = 0;

    try {
      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          total = event.data.contentLength ?? 0;
          downloaded = 0;
          setProgressPct(total > 0 ? 0 : null);
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength ?? 0;
          if (total > 0) {
            setProgressPct(Math.min(100, Math.round((downloaded / total) * 100)));
          }
        } else if (event.event === 'Finished') {
          setProgressPct(100);
        }
      });

      const { relaunch } = await import('@tauri-apps/plugin-process');
      await relaunch();
    } catch (err) {
      setInstalling(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر تنزيل التحديث أو تثبيته.',
      );
    }
  };

  return (
    <div
      dir="rtl"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 bg-blue-700 px-3 py-1.5 text-xs text-white"
    >
      <div className="flex items-center gap-2 font-semibold">
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>
          يتوفر تحديث جديد للبرنامج (الإصدار {update.version})
          {errorMsg ? ` — ${errorMsg}` : ''}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={installing}
          onClick={handleInstall}
          className="inline-flex items-center gap-1 rounded bg-white px-2.5 py-1 text-[11px] font-bold text-blue-800 shadow-xs transition hover:bg-blue-50 disabled:opacity-70"
        >
          {installing ? (
            <>
              <RefreshCw className="h-3 w-3 animate-spin" />
              <span>
                {progressPct !== null
                  ? `جاري التحديث ${progressPct}%`
                  : 'جاري تنزيل التحديث...'}
              </span>
            </>
          ) : (
            <span>تحديث وإعادة التشغيل</span>
          )}
        </button>

        {!installing && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[11px] text-blue-100 hover:bg-blue-600"
            title="لاحقاً"
          >
            <X className="h-3.5 w-3.5" />
            <span>لاحقاً</span>
          </button>
        )}
      </div>
    </div>
  );
};
