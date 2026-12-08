'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type AutoSaveStatus =
  | 'idle'
  | 'unsaved'
  | 'saving'
  | 'saved'
  | 'offline'
  | 'local_only'
  | 'error';

export interface BeritaFormSnapshot {
  title: string;
  content: string;
  caption: string;
  sourceCredit: string;
  selectedTags: string[];
  publishDate?: string;
  publishTime?: string;
}

export interface LocalBeritaDraft extends BeritaFormSnapshot {
  version: 1;
  savedAt: string;
  articleUuid: string | null;
}

export interface AutoSaveDbResult {
  success: boolean;
  id?: number;
  uuid?: string;
  slug?: string;
  imageUrl?: string | null;
  error?: string;
}

interface UseBeritaAutoSaveOptions {
  storageScope: 'admin' | 'reporter';
  userId: number;
  initialArticleUuid: string | null;
  activeArticleUuid: string | null;
  isEditMode: boolean;
  canAutoSaveDb: boolean;
  enabled: boolean;
  snapshot: BeritaFormSnapshot;
  initialSnapshot: BeritaFormSnapshot;
  hasLocalImageFile: boolean;
  existingImageUrl: string | null;
  initialImageUrl: string | null;
  isManualSubmitting: boolean;
  onSaveToDb: (snapshotToSave: BeritaFormSnapshot) => Promise<AutoSaveDbResult>;
  onRestoreLocalDraft: (draft: LocalBeritaDraft) => void;
}

const LOCAL_STORAGE_PREFIX = 'sukabumi_berita_autosave';
const LOCAL_DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari
const LOCAL_DEBOUNCE_MS = 500;
const DB_DEBOUNCE_MS = 3000;

function stripHtmlText(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim();
}

function normalizeEditorHtml(html: string): string {
  const trimmed = html.trim();
  if (!trimmed || stripHtmlText(trimmed).length === 0) {
    // Jika hanya markup kosong seperti <p></p> tanpa gambar/iframe, anggap kosong
    if (!/<(img|iframe|table)\b/i.test(trimmed)) {
      return '';
    }
  }
  return trimmed;
}

export function hasMeaningfulBeritaContent(
  snapshot: BeritaFormSnapshot,
  hasImage: boolean
): boolean {
  return (
    snapshot.title.trim().length > 0 ||
    snapshot.caption.trim().length > 0 ||
    snapshot.sourceCredit.trim().length > 0 ||
    normalizeEditorHtml(snapshot.content).length > 0 ||
    snapshot.selectedTags.length > 0 ||
    hasImage
  );
}

function areSnapshotsEqual(
  a: BeritaFormSnapshot,
  b: BeritaFormSnapshot,
  compareSchedule: boolean
): boolean {
  if (a.title !== b.title) return false;
  if (a.caption !== b.caption) return false;
  if (a.sourceCredit !== b.sourceCredit) return false;
  if (normalizeEditorHtml(a.content) !== normalizeEditorHtml(b.content)) {
    return false;
  }
  if (a.selectedTags.length !== b.selectedTags.length) return false;
  for (let i = 0; i < a.selectedTags.length; i += 1) {
    if (a.selectedTags[i] !== b.selectedTags[i]) return false;
  }
  if (
    compareSchedule &&
    a.publishDate &&
    b.publishDate &&
    (a.publishDate !== b.publishDate || a.publishTime !== b.publishTime)
  ) {
    return false;
  }
  return true;
}

function buildStorageKey(
  scope: 'admin' | 'reporter',
  userId: number,
  uuid: string | null
): string {
  return `${LOCAL_STORAGE_PREFIX}:${scope}:u${userId}:${uuid || 'new'}`;
}

function readLocalDraft(key: string): LocalBeritaDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalBeritaDraft>;
    if (!parsed || parsed.version !== 1 || typeof parsed.savedAt !== 'string') {
      window.localStorage.removeItem(key);
      return null;
    }
    const savedTime = Date.parse(parsed.savedAt);
    if (Number.isNaN(savedTime) || Date.now() - savedTime > LOCAL_DRAFT_MAX_AGE_MS) {
      window.localStorage.removeItem(key);
      return null;
    }
    return {
      version: 1,
      savedAt: parsed.savedAt,
      articleUuid: typeof parsed.articleUuid === 'string' ? parsed.articleUuid : null,
      title: typeof parsed.title === 'string' ? parsed.title : '',
      content: typeof parsed.content === 'string' ? parsed.content : '',
      caption: typeof parsed.caption === 'string' ? parsed.caption : '',
      sourceCredit: typeof parsed.sourceCredit === 'string' ? parsed.sourceCredit : '',
      selectedTags: Array.isArray(parsed.selectedTags)
        ? parsed.selectedTags.filter((item): item is string => typeof item === 'string')
        : [],
      publishDate: typeof parsed.publishDate === 'string' ? parsed.publishDate : undefined,
      publishTime: typeof parsed.publishTime === 'string' ? parsed.publishTime : undefined,
    };
  } catch {
    return null;
  }
}

function writeLocalDraft(key: string, draft: LocalBeritaDraft): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Abaikan jika kuota penyimpanan browser penuh atau mode privat menolak akses
  }
}

function removeLocalDraft(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Abaikan kesalahan akses storage
  }
}

export function formatAutoSaveTimeWib(isoString: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function useBeritaAutoSave({
  storageScope,
  userId,
  initialArticleUuid,
  activeArticleUuid,
  isEditMode,
  canAutoSaveDb,
  enabled,
  snapshot,
  initialSnapshot,
  hasLocalImageFile,
  existingImageUrl,
  initialImageUrl,
  isManualSubmitting,
  onSaveToDb,
  onRestoreLocalDraft,
}: UseBeritaAutoSaveOptions) {
  const [savedSnapshot, setSavedSnapshot] =
    useState<BeritaFormSnapshot>(initialSnapshot);
  const [savedImageUrl, setSavedImageUrl] = useState<string | null>(
    initialImageUrl
  );
  const [hasBeenSavedToDb, setHasBeenSavedToDb] = useState<boolean>(isEditMode);
  const [status, setStatus] = useState<AutoSaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [recoverableDraft, setRecoverableDraft] =
    useState<LocalBeritaDraft | null>(null);
  const [hasCheckedRecovery, setHasCheckedRecovery] = useState<boolean>(false);

  const inFlightPromiseRef = useRef<Promise<void> | null>(null);
  const isSavingRef = useRef<boolean>(false);
  const latestSnapshotRef = useRef<BeritaFormSnapshot>(snapshot);
  const latestOnSaveToDbRef = useRef(onSaveToDb);
  const latestActiveUuidRef = useRef<string | null>(activeArticleUuid);

  latestSnapshotRef.current = snapshot;
  latestOnSaveToDbRef.current = onSaveToDb;
  latestActiveUuidRef.current = activeArticleUuid;

  const initialStorageKey = buildStorageKey(
    storageScope,
    userId,
    initialArticleUuid
  );
  const currentStorageKey = buildStorageKey(
    storageScope,
    userId,
    activeArticleUuid
  );

  // Sinkronkan jadwal awal ke savedSnapshot sekali ketika jadwal pertama kali terisi
  useEffect(() => {
    if (
      isEditMode &&
      !savedSnapshot.publishDate &&
      initialSnapshot.publishDate
    ) {
      setSavedSnapshot((prev) => ({
        ...prev,
        publishDate: initialSnapshot.publishDate,
        publishTime: initialSnapshot.publishTime,
      }));
    }
  }, [
    isEditMode,
    initialSnapshot.publishDate,
    initialSnapshot.publishTime,
    savedSnapshot.publishDate,
  ]);

  // Pantau status koneksi internet (online / offline)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(window.navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Cek cadangan draf lokal saat pertama kali membuka form
  useEffect(() => {
    if (!enabled) {
      setHasCheckedRecovery(true);
      return;
    }

    const stored = readLocalDraft(initialStorageKey);
    if (
      stored &&
      hasMeaningfulBeritaContent(stored, false) &&
      !areSnapshotsEqual(stored, initialSnapshot, false)
    ) {
      setRecoverableDraft(stored);
    } else if (stored) {
      removeLocalDraft(initialStorageKey);
    }
    setHasCheckedRecovery(true);
    // Hanya jalankan sekali saat mount / pergantian dokumen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, initialStorageKey]);

  const hasAnyImage = Boolean(hasLocalImageFile || existingImageUrl);
  const hasMeaningfulContent = hasMeaningfulBeritaContent(snapshot, hasAnyImage);

  const hasTextChangesSinceDb = hasBeenSavedToDb
    ? !areSnapshotsEqual(snapshot, savedSnapshot, isEditMode)
    : hasMeaningfulBeritaContent(snapshot, false);

  const hasImageChangesSinceDb =
    hasLocalImageFile || (existingImageUrl ?? null) !== (savedImageUrl ?? null);

  const hasUnsavedChanges =
    enabled &&
    (hasBeenSavedToDb
      ? hasTextChangesSinceDb || hasImageChangesSinceDb
      : hasMeaningfulContent);

  const clearLocalDraft = useCallback(() => {
    removeLocalDraft(initialStorageKey);
    removeLocalDraft(currentStorageKey);
    setRecoverableDraft(null);
  }, [initialStorageKey, currentStorageKey]);

  const markSavedToDb = useCallback(
    (nextSnapshot: BeritaFormSnapshot, nextImageUrl: string | null) => {
      setSavedSnapshot(nextSnapshot);
      setSavedImageUrl(nextImageUrl);
      setHasBeenSavedToDb(true);
      setLastSavedAt(new Date().toISOString());
      setLastError(null);
      setStatus('saved');
      clearLocalDraft();
    },
    [clearLocalDraft]
  );

  // Lapis 1: Cadangan instan ke localStorage (aktif untuk semua status, termasuk offline)
  useEffect(() => {
    if (!enabled || !hasCheckedRecovery || recoverableDraft || isManualSubmitting) {
      return;
    }

    if (!hasUnsavedChanges) {
      removeLocalDraft(currentStorageKey);
      setStatus((prev) => {
        if (prev === 'idle' || prev === 'saved') return prev;
        return hasBeenSavedToDb && canAutoSaveDb ? 'saved' : 'idle';
      });
      return;
    }

    const timer = window.setTimeout(() => {
      const nowIso = new Date().toISOString();
      const draftPayload: LocalBeritaDraft = {
        version: 1,
        savedAt: nowIso,
        articleUuid: latestActiveUuidRef.current,
        title: latestSnapshotRef.current.title,
        content: latestSnapshotRef.current.content,
        caption: latestSnapshotRef.current.caption,
        sourceCredit: latestSnapshotRef.current.sourceCredit,
        selectedTags: latestSnapshotRef.current.selectedTags,
        publishDate: latestSnapshotRef.current.publishDate,
        publishTime: latestSnapshotRef.current.publishTime,
      };
      writeLocalDraft(currentStorageKey, draftPayload);

      if (!canAutoSaveDb) {
        setLastSavedAt(nowIso);
        setStatus('local_only');
      } else if (!window.navigator.onLine) {
        setLastSavedAt(nowIso);
        setStatus('offline');
      } else if (!isSavingRef.current) {
        setStatus((prev) => (prev === 'error' ? prev : 'unsaved'));
      }
    }, LOCAL_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [
    enabled,
    hasCheckedRecovery,
    recoverableDraft,
    isManualSubmitting,
    hasUnsavedChanges,
    hasBeenSavedToDb,
    currentStorageKey,
    canAutoSaveDb,
    snapshot,
  ]);

  const executeDbAutoSave = useCallback(async () => {
    if (
      !enabled ||
      !canAutoSaveDb ||
      isManualSubmitting ||
      isSavingRef.current ||
      recoverableDraft
    ) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOnline(false);
      setStatus('offline');
      return;
    }

    const snapshotToSave: BeritaFormSnapshot = {
      ...latestSnapshotRef.current,
      selectedTags: [...latestSnapshotRef.current.selectedTags],
    };

    isSavingRef.current = true;
    setStatus('saving');
    setLastError(null);

    const run = (async () => {
      try {
        const result = await latestOnSaveToDbRef.current(snapshotToSave);
        if (!result.success) {
          setLastError(result.error || 'Gagal menyimpan draf secara otomatis.');
          setStatus(
            typeof window !== 'undefined' && !window.navigator.onLine
              ? 'offline'
              : 'error'
          );
          return;
        }

        const nowIso = new Date().toISOString();
        setSavedSnapshot(snapshotToSave);
        if (result.imageUrl !== undefined) {
          setSavedImageUrl(result.imageUrl ?? null);
        }
        setHasBeenSavedToDb(true);
        setLastSavedAt(nowIso);
        setLastError(null);

        // Bersihkan key 'new' bila naskah baru baru saja mendapatkan UUID di DB
        if (result.uuid) {
          removeLocalDraft(initialStorageKey);
          const nextKey = buildStorageKey(storageScope, userId, result.uuid);
          if (
            areSnapshotsEqual(
              latestSnapshotRef.current,
              snapshotToSave,
              isEditMode
            )
          ) {
            removeLocalDraft(nextKey);
          }
        } else if (
          areSnapshotsEqual(
            latestSnapshotRef.current,
            snapshotToSave,
            isEditMode
          )
        ) {
          removeLocalDraft(currentStorageKey);
        }

        setStatus('saved');
      } catch {
        const offlineNow =
          typeof window !== 'undefined' && !window.navigator.onLine;
        if (offlineNow) {
          setIsOnline(false);
          setStatus('offline');
        } else {
          setLastError('Koneksi ke server terganggu. Draf tetap aman di perangkat.');
          setStatus('error');
        }
      } finally {
        isSavingRef.current = false;
        inFlightPromiseRef.current = null;
      }
    })();

    inFlightPromiseRef.current = run;
    await run;
  }, [
    enabled,
    canAutoSaveDb,
    isManualSubmitting,
    recoverableDraft,
    initialStorageKey,
    currentStorageKey,
    storageScope,
    userId,
    isEditMode,
  ]);

  // Flush sinkron ke localStorage saat tab ditutup/di-reload agar ketikan terakhir sebelum debounce tidak hilang
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !enabled ||
      !hasCheckedRecovery ||
      recoverableDraft ||
      isManualSubmitting ||
      !hasUnsavedChanges
    ) {
      return;
    }

    const flushToLocalStorage = () => {
      const draftPayload: LocalBeritaDraft = {
        version: 1,
        savedAt: new Date().toISOString(),
        articleUuid: latestActiveUuidRef.current,
        title: latestSnapshotRef.current.title,
        content: latestSnapshotRef.current.content,
        caption: latestSnapshotRef.current.caption,
        sourceCredit: latestSnapshotRef.current.sourceCredit,
        selectedTags: latestSnapshotRef.current.selectedTags,
        publishDate: latestSnapshotRef.current.publishDate,
        publishTime: latestSnapshotRef.current.publishTime,
      };
      writeLocalDraft(currentStorageKey, draftPayload);
    };

    window.addEventListener('pagehide', flushToLocalStorage);
    window.addEventListener('beforeunload', flushToLocalStorage);
    return () => {
      window.removeEventListener('pagehide', flushToLocalStorage);
      window.removeEventListener('beforeunload', flushToLocalStorage);
    };
  }, [
    enabled,
    hasCheckedRecovery,
    recoverableDraft,
    isManualSubmitting,
    hasUnsavedChanges,
    currentStorageKey,
  ]);

  // Lapis 2: Sinkronisasi otomatis ke database (hanya untuk naskah baru / DRAFT saat online)
  useEffect(() => {
    if (
      !enabled ||
      !canAutoSaveDb ||
      !hasCheckedRecovery ||
      recoverableDraft ||
      isManualSubmitting ||
      !hasUnsavedChanges
    ) {
      return;
    }

    if (!isOnline) {
      return;
    }

    const timer = window.setTimeout(() => {
      void executeDbAutoSave();
    }, DB_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [
    enabled,
    canAutoSaveDb,
    hasCheckedRecovery,
    recoverableDraft,
    isManualSubmitting,
    hasUnsavedChanges,
    isOnline,
    snapshot,
    hasLocalImageFile,
    existingImageUrl,
    executeDbAutoSave,
  ]);

  const waitForPendingAutoSave = useCallback(async () => {
    if (inFlightPromiseRef.current) {
      await inFlightPromiseRef.current;
    }
  }, []);

  const restoreLocalDraft = useCallback(() => {
    if (!recoverableDraft) return;
    const draftToRestore = recoverableDraft;
    setRecoverableDraft(null);
    onRestoreLocalDraft(draftToRestore);
    if (!canAutoSaveDb) {
      setStatus('local_only');
      setLastSavedAt(draftToRestore.savedAt);
    } else if (!isOnline) {
      setStatus('offline');
      setLastSavedAt(draftToRestore.savedAt);
    } else {
      setStatus('unsaved');
    }
  }, [recoverableDraft, onRestoreLocalDraft, canAutoSaveDb, isOnline]);

  const dismissLocalDraft = useCallback(() => {
    clearLocalDraft();
    setStatus('idle');
  }, [clearLocalDraft]);

  const retryAutoSave = useCallback(() => {
    void executeDbAutoSave();
  }, [executeDbAutoSave]);

  return {
    autoSaveStatus: status,
    lastSavedAt,
    lastError,
    isOnline,
    hasUnsavedChanges,
    hasBeenSavedToDb,
    recoverableDraft,
    restoreLocalDraft,
    dismissLocalDraft,
    clearLocalDraft,
    markSavedToDb,
    retryAutoSave,
    waitForPendingAutoSave,
  };
}
