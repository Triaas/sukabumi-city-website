'use client';

import {
  AlertCircle,
  Check,
  HardDrive,
  History,
  Loader2,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import {
  formatAutoSaveTimeWib,
  type AutoSaveStatus,
  type LocalBeritaDraft,
} from '@/lib/berita/useBeritaAutoSave';

interface AutoSaveStatusBadgeProps {
  status: AutoSaveStatus;
  lastSavedAt: string | null;
  lastError: string | null;
  canAutoSaveDb: boolean;
  onRetry?: () => void;
}

export function AutoSaveStatusBadge({
  status,
  lastSavedAt,
  lastError,
  canAutoSaveDb,
  onRetry,
}: AutoSaveStatusBadgeProps) {
  if (status === 'idle') {
    return null;
  }

  const formattedTime = formatAutoSaveTimeWib(lastSavedAt);

  if (status === 'saving') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#566276]"
      >
        <Loader2
          size={14}
          aria-hidden="true"
          className="animate-spin text-[#159447] motion-reduce:animate-none shrink-0"
        />
        <span>Menyimpan draf...</span>
      </div>
    );
  }

  if (status === 'saved') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#566276]"
      >
        <Check
          size={14}
          aria-hidden="true"
          className="shrink-0 text-[#159447]"
        />
        <span>
          {formattedTime
            ? `Tersimpan otomatis ${formattedTime} WIB`
            : 'Tersimpan otomatis'}
        </span>
      </div>
    );
  }

  if (status === 'unsaved' && canAutoSaveDb) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#566276]"
      >
        <HardDrive size={13} aria-hidden="true" className="shrink-0" />
        <span>Menunggu simpan otomatis...</span>
      </div>
    );
  }

  if (status === 'offline') {
    return (
      <div
        role="status"
        aria-live="polite"
        title="Koneksi internet terputus. Tulisan tersimpan sementara di browser dan akan disinkronkan saat koneksi kembali."
        className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800"
      >
        <WifiOff size={14} aria-hidden="true" className="shrink-0" />
        <span>
          Offline, tersimpan di perangkat
          {formattedTime ? ` (${formattedTime})` : ''}
        </span>
      </div>
    );
  }

  if (status === 'local_only') {
    return (
      <div
        role="status"
        aria-live="polite"
        title="Perubahan pada berita tayang atau yang sedang ditinjau dicadangkan di perangkat. Tekan tombol Simpan untuk memperbarui data di server."
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#566276]"
      >
        <HardDrive size={13} aria-hidden="true" className="shrink-0" />
        <span>
          Cadangan lokal aktif{formattedTime ? ` (${formattedTime})` : ''}
        </span>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        role="alert"
        className="inline-flex flex-wrap items-center gap-2 text-xs font-medium text-red-700"
      >
        <span className="inline-flex items-center gap-1.5">
          <AlertCircle size={14} aria-hidden="true" className="shrink-0" />
          <span title={lastError || undefined}>
            Gagal sinkron (aman di perangkat)
          </span>
        </span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs font-semibold text-red-700 underline underline-offset-2 hover:text-red-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <RotateCcw size={11} aria-hidden="true" />
            <span>Coba lagi</span>
          </button>
        )}
      </div>
    );
  }

  return null;
}

interface LocalDraftRecoveryBannerProps {
  draft: LocalBeritaDraft | null;
  onRestore: () => void;
  onDismiss: () => void;
}

export function LocalDraftRecoveryBanner({
  draft,
  onRestore,
  onDismiss,
}: LocalDraftRecoveryBannerProps) {
  if (!draft) return null;

  const savedDate = new Date(draft.savedAt);
  const formattedTimestamp = Number.isNaN(savedDate.getTime())
    ? ''
    : new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(savedDate);

  const previewTitle = draft.title.trim();

  return (
    <div
      role="region"
      aria-label="Pemulihan draf tersimpan lokal"
      className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 sm:p-5 shadow-2xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 border border-amber-200">
            <History size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-amber-950">
              Draf cadangan lokal ditemukan
            </p>
            <p className="mt-0.5 text-xs text-amber-900 leading-relaxed">
              Ada tulisan yang belum sempat tersimpan ke server
              {formattedTimestamp ? ` pada ${formattedTimestamp} WIB` : ''}
              {previewTitle ? ` dengan judul "${previewTitle}"` : ''}. Pulihkan
              untuk melanjutkan penulisan?
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRestore}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#12803d] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#0e6b32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 cursor-pointer"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Pulihkan Draf</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center justify-center min-h-[44px] rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 cursor-pointer"
          >
            Abaikan
          </button>
        </div>
      </div>
    </div>
  );
}
