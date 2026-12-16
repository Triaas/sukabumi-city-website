'use client';

import { useState, useTransition, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Plus,
  Search,
  Pencil,
  Trash2,
  Tags,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Lock,
  ExternalLink,
  ArrowRightLeft,
  FileText,
} from 'lucide-react';
import type {
  CategoryWithCount,
  CategoryLinkedNewsItem,
} from '@/lib/berita/category';
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
  getCategoryLinkedNewsAction,
  reassignAndDeleteCategoryAction,
  reassignSelectedNewsCategoryAction,
  deleteCategoryAndDraftNewsAction,
  reassignSelectedNewsAndDeleteCategoryAction,
} from './actions';
import ToastNotification from '@/components/ToastNotification';

interface CategoryManagementTableProps {
  initialCategories: CategoryWithCount[];
}

export default function CategoryManagementTable({
  initialCategories,
}: CategoryManagementTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modal Tambah / Edit
  const [formModal, setFormModal] = useState<{
    mode: 'CREATE' | 'EDIT';
    category?: CategoryWithCount;
  } | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  // Modal Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = useState<CategoryWithCount | null>(
    null
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Modal Inspeksi & Pindahkan Kategori Terkunci
  const [inspectTarget, setInspectTarget] = useState<CategoryWithCount | null>(
    null
  );
  const [linkedNews, setLinkedNews] = useState<CategoryLinkedNewsItem[]>([]);
  const [isLoadingLinkedNews, setIsLoadingLinkedNews] = useState(false);
  const [linkedNewsSearch, setLinkedNewsSearch] = useState('');
  const [selectedNewsIds, setSelectedNewsIds] = useState<number[]>([]);
  const [targetCategoryId, setTargetCategoryId] = useState('');
  const [reassignError, setReassignError] = useState<string | null>(null);
  const [isConfirmingDraftDelete, setIsConfirmingDraftDelete] = useState(false);
  const [isConfirmingSelectedDelete, setIsConfirmingSelectedDelete] =
    useState(false);
  const [pendingInspectAction, setPendingInspectAction] = useState<
    | 'MOVE_SELECTED'
    | 'MOVE_SELECTED_AND_DELETE'
    | 'REASSIGN_DELETE'
    | 'DELETE_AND_DRAFT'
    | null
  >(null);
  const [inspectMobileTab, setInspectMobileTab] = useState<'actions' | 'news'>(
    'actions'
  );
  const selectAllCheckboxRef = useRef<HTMLInputElement | null>(null);

  const closeInspectModal = () => {
    setInspectTarget(null);
    setLinkedNewsSearch('');
    setSelectedNewsIds([]);
    setTargetCategoryId('');
    setReassignError(null);
    setIsConfirmingDraftDelete(false);
    setIsConfirmingSelectedDelete(false);
    setPendingInspectAction(null);
    setInspectMobileTab('actions');
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) {
        if (formModal) {
          setFormModal(null);
          setModalError(null);
        }
        if (deleteTarget) {
          setDeleteTarget(null);
          setDeleteError(null);
        }
        if (inspectTarget) {
          closeInspectModal();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [formModal, deleteTarget, inspectTarget, isPending]);

  const trimmedLinkedSearch = linkedNewsSearch.trim().toLowerCase();
  const filteredLinkedNews = trimmedLinkedSearch
    ? linkedNews.filter((item) =>
        item.title.toLowerCase().includes(trimmedLinkedSearch)
      )
    : linkedNews;

  const selectedNewsIdSet = new Set(selectedNewsIds);
  const visibleSelectedCount = filteredLinkedNews.filter((item) =>
    selectedNewsIdSet.has(item.id)
  ).length;
  const allVisibleSelected =
    filteredLinkedNews.length > 0 &&
    visibleSelectedCount === filteredLinkedNews.length;
  const someVisibleSelected =
    visibleSelectedCount > 0 && !allVisibleSelected;
  const hasSelectedNews = selectedNewsIds.length > 0;
  const allLinkedSelected =
    linkedNews.length > 0 && selectedNewsIds.length >= linkedNews.length;
  const unselectedNews = linkedNews.filter(
    (item) => !selectedNewsIdSet.has(item.id)
  );
  const unselectedCount = unselectedNews.length;
  const unselectedWillBeDraftedCount = unselectedNews.filter(
    (item) =>
      item.other_categories.length === 0 &&
      (item.status === 'PUBLISHED' || item.status === 'SUBMITTED')
  ).length;
  const unselectedWillStayPublishedCount = unselectedNews.filter(
    (item) => item.other_categories.length > 0 && item.status === 'PUBLISHED'
  ).length;
  const willBeDraftedCount = linkedNews.filter(
    (item) =>
      item.other_categories.length === 0 &&
      (item.status === 'PUBLISHED' || item.status === 'SUBMITTED')
  ).length;
  const willStayPublishedCount = linkedNews.filter(
    (item) => item.other_categories.length > 0 && item.status === 'PUBLISHED'
  ).length;

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const filteredCategories = initialCategories.filter((cat) =>
    cat.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const totalCategories = initialCategories.length;

  const openCreateModal = () => {
    setFeedback(null);
    setModalError(null);
    setNameInput('');
    setFormModal({ mode: 'CREATE' });
  };

  const openEditModal = (category: CategoryWithCount) => {
    setFeedback(null);
    setModalError(null);
    setNameInput(category.name);
    setFormModal({ mode: 'EDIT', category });
  };

  const openDeleteModal = (category: CategoryWithCount) => {
    if (category.raw_total_count > 0) return;
    setFeedback(null);
    setDeleteError(null);
    setDeleteTarget(category);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending || !formModal) return;

    const trimmed = nameInput.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      setModalError('Nama kategori wajib diisi.');
      return;
    }
    if (trimmed.length > 30) {
      setModalError('Nama kategori tidak boleh melebihi 30 karakter.');
      return;
    }

    setModalError(null);

    startTransition(async () => {
      const formData = new FormData();
      formData.append('name', trimmed);

      const res =
        formModal.mode === 'CREATE'
          ? await createCategoryAction(formData)
          : await updateCategoryAction(formModal.category!.id, formData);

      if (!res.success) {
        setModalError(res.error || 'Gagal menyimpan kategori.');
        return;
      }

      const successText =
        formModal.mode === 'CREATE'
          ? `Kategori "${trimmed}" berhasil ditambahkan.`
          : `Kategori berhasil diperbarui menjadi "${trimmed}".`;

      setFormModal(null);
      setNameInput('');
      setFeedback({ type: 'success', message: successText });
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    if (isPending || !deleteTarget) return;
    setDeleteError(null);

    startTransition(async () => {
      const res = await deleteCategoryAction(deleteTarget.id);

      if (!res.success) {
        setDeleteError(res.error || 'Gagal menghapus kategori.');
        return;
      }

      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      setFeedback({
        type: 'success',
        message: `Kategori "${deletedName}" berhasil dihapus.`,
      });
      router.refresh();
    });
  };

  const openInspectModal = (category: CategoryWithCount) => {
    setFeedback(null);
    setReassignError(null);
    setTargetCategoryId('');
    setLinkedNewsSearch('');
    setSelectedNewsIds([]);
    setIsConfirmingDraftDelete(false);
    setIsConfirmingSelectedDelete(false);
    setPendingInspectAction(null);
    setInspectMobileTab('actions');
    setLinkedNews([]);
    setInspectTarget(category);
    setIsLoadingLinkedNews(true);

    getCategoryLinkedNewsAction(category.id)
      .then((items) => {
        setLinkedNews(items);
      })
      .catch(() => {
        setReassignError('Gagal memuat daftar berita terkait.');
      })
      .finally(() => {
        setIsLoadingLinkedNews(false);
      });
  };

  const toggleSelectNews = (newsId: number) => {
    setReassignError(null);
    setIsConfirmingDraftDelete(false);
    setIsConfirmingSelectedDelete(false);
    setSelectedNewsIds((prev) =>
      prev.includes(newsId)
        ? prev.filter((id) => id !== newsId)
        : [...prev, newsId]
    );
  };

  const toggleSelectAllVisible = () => {
    setReassignError(null);
    setIsConfirmingDraftDelete(false);
    setIsConfirmingSelectedDelete(false);
    const visibleIds = filteredLinkedNews.map((item) => item.id);
    if (visibleIds.length === 0) return;

    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedNewsIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedNewsIds((prev) => [...new Set([...prev, ...visibleIds])]);
    }
  };

  const clearSelectedNews = () => {
    setReassignError(null);
    setIsConfirmingSelectedDelete(false);
    setSelectedNewsIds([]);
  };

  const handleReassignSelectedNews = () => {
    if (
      isPending ||
      !inspectTarget ||
      !targetCategoryId ||
      selectedNewsIds.length === 0
    ) {
      return;
    }
    setReassignError(null);

    const parsedTargetId = Number(targetCategoryId);
    if (!Number.isFinite(parsedTargetId) || parsedTargetId <= 0) {
      setReassignError('Silakan pilih kategori tujuan terlebih dahulu.');
      return;
    }

    const idsToMove = [...selectedNewsIds];
    setPendingInspectAction('MOVE_SELECTED');

    startTransition(async () => {
      try {
        const res = await reassignSelectedNewsCategoryAction(
          inspectTarget.id,
          parsedTargetId,
          idsToMove
        );

        if (!res.success) {
          setReassignError(
            res.error || 'Gagal memindahkan berita terpilih ke kategori tujuan.'
          );
          return;
        }

        const oldName = inspectTarget.name;
        const newName = res.category?.name || 'kategori tujuan';
        const moved = res.movedCount ?? idsToMove.length;
        const remaining =
          res.remainingCount ?? Math.max(0, linkedNews.length - moved);

        if (remaining === 0) {
          closeInspectModal();
          setLinkedNews([]);
          setFeedback({
            type: 'success',
            message: `${moved} berita dipindahkan ke "${newName}". Kategori "${oldName}" kini kosong dan dapat dihapus.`,
          });
        } else {
          const movedSet = new Set(idsToMove);
          const nextLinkedNews = linkedNews.filter(
            (item) => !movedSet.has(item.id)
          );
          const nextTotalCount = nextLinkedNews.filter(
            (item) => !item.is_reporter_private_draft
          ).length;

          setLinkedNews(nextLinkedNews);
          setSelectedNewsIds([]);
          setTargetCategoryId('');
          setInspectTarget((prev) =>
            prev
              ? {
                  ...prev,
                  raw_total_count: remaining,
                  total_count: nextTotalCount,
                }
              : null
          );
          setFeedback({
            type: 'success',
            message: `${moved} berita berhasil dipindahkan ke "${newName}".`,
          });
        }

        router.refresh();
      } finally {
        setPendingInspectAction(null);
      }
    });
  };

  const handleReassignSelectedAndDelete = () => {
    if (
      isPending ||
      !inspectTarget ||
      !targetCategoryId ||
      selectedNewsIds.length === 0
    ) {
      return;
    }
    setReassignError(null);

    const parsedTargetId = Number(targetCategoryId);
    if (!Number.isFinite(parsedTargetId) || parsedTargetId <= 0) {
      setReassignError('Silakan pilih kategori tujuan terlebih dahulu.');
      return;
    }

    const idsToMove = [...selectedNewsIds];
    setPendingInspectAction('MOVE_SELECTED_AND_DELETE');

    startTransition(async () => {
      try {
        const res = await reassignSelectedNewsAndDeleteCategoryAction(
          inspectTarget.id,
          parsedTargetId,
          idsToMove
        );

        if (!res.success) {
          setReassignError(
            res.error ||
              'Gagal memindahkan berita terpilih dan menghapus kategori.'
          );
          return;
        }

        const deletedName = res.deletedCategoryName || inspectTarget.name;
        const targetName =
          res.targetCategoryName ||
          initialCategories.find((c) => c.id === parsedTargetId)?.name ||
          'kategori tujuan';
        const moved = res.movedCount ?? idsToMove.length;
        const drafted = res.draftedCount ?? 0;
        const keptPublished = res.keptPublishedCount ?? 0;

        let message = `${moved} berita dipindahkan ke "${targetName}" dan kategori "${deletedName}" dihapus.`;
        if (drafted > 0 && keptPublished > 0) {
          message = `${moved} berita dipindahkan ke "${targetName}", ${drafted} berita sisa diubah menjadi Draf, ${keptPublished} berita sisa dengan kategori lain tetap tayang, dan kategori "${deletedName}" dihapus.`;
        } else if (drafted > 0) {
          message = `${moved} berita dipindahkan ke "${targetName}", ${drafted} berita sisa diubah menjadi Draf, dan kategori "${deletedName}" dihapus.`;
        } else if (keptPublished > 0) {
          message = `${moved} berita dipindahkan ke "${targetName}", ${keptPublished} berita sisa dengan kategori lain tetap tayang, dan kategori "${deletedName}" dihapus.`;
        }

        closeInspectModal();
        setLinkedNews([]);
        setFeedback({
          type: 'success',
          message,
        });
        router.refresh();
      } finally {
        setPendingInspectAction(null);
      }
    });
  };

  const handleReassignAndDelete = () => {
    if (isPending || !inspectTarget || !targetCategoryId) return;
    setReassignError(null);

    const parsedTargetId = Number(targetCategoryId);
    if (!Number.isFinite(parsedTargetId) || parsedTargetId <= 0) {
      setReassignError('Silakan pilih kategori pengganti terlebih dahulu.');
      return;
    }

    setPendingInspectAction('REASSIGN_DELETE');

    startTransition(async () => {
      try {
        const res = await reassignAndDeleteCategoryAction(
          inspectTarget.id,
          parsedTargetId
        );

        if (!res.success) {
          setReassignError(
            res.error || 'Gagal memindahkan berita dan menghapus kategori.'
          );
          return;
        }

        const oldName = inspectTarget.name;
        const newName = res.category?.name || 'kategori tujuan';
        const moved = res.movedCount ?? inspectTarget.raw_total_count;

        closeInspectModal();
        setLinkedNews([]);
        setFeedback({
          type: 'success',
          message: `${moved} berita dipindahkan ke "${newName}" dan kategori "${oldName}" berhasil dihapus.`,
        });
        router.refresh();
      } finally {
        setPendingInspectAction(null);
      }
    });
  };

  const handleDeleteAndDraftNews = () => {
    if (isPending || !inspectTarget) return;
    setReassignError(null);
    setPendingInspectAction('DELETE_AND_DRAFT');

    startTransition(async () => {
      try {
        const res = await deleteCategoryAndDraftNewsAction(inspectTarget.id);

        if (!res.success) {
          setReassignError(
            res.error || 'Gagal menghapus kategori dan mengubah berita ke draf.'
          );
          return;
        }

        const deletedName = res.deletedCategoryName || inspectTarget.name;
        const drafted = res.draftedCount ?? 0;
        const keptPublished = res.keptPublishedCount ?? 0;

        let message = `Kategori "${deletedName}" dihapus.`;
        if (drafted > 0 && keptPublished > 0) {
          message = `Kategori "${deletedName}" dihapus. ${drafted} berita diubah menjadi Draf, ${keptPublished} berita dengan kategori lain tetap tayang.`;
        } else if (drafted > 0) {
          message = `Kategori "${deletedName}" dihapus. ${drafted} berita diubah menjadi Draf.`;
        } else if (keptPublished > 0) {
          message = `Kategori "${deletedName}" dihapus. ${keptPublished} berita dengan kategori lain tetap tayang.`;
        }

        closeInspectModal();
        setLinkedNews([]);
        setFeedback({
          type: 'success',
          message,
        });
        router.refresh();
      } finally {
        setPendingInspectAction(null);
      }
    });
  };

  return (
    <div className="w-full space-y-6 pb-10">
      {/* 1. HEADER & TOMBOL AKSI */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Link
              href="/admin/berita"
              className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#159447] transition-colors"
            >
              <ArrowLeft size={12} aria-hidden="true" />
              Kelola Berita
            </Link>
            <span className="text-[11px] font-semibold text-slate-300">/</span>
            <span className="text-[11px] font-semibold text-slate-600">
              Master Kategori
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#172135] tracking-tight">
            Manajemen Kategori Berita
          </h1>
          <p className="text-xs sm:text-sm text-[#566276] max-w-2xl leading-relaxed mt-1">
            Kelola daftar master kategori berita portal Pemerintah Kota Sukabumi. Kategori yang sedang digunakan oleh naskah berita tidak dapat dihapus.
          </p>
        </div>

        <div className="flex items-center shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#159447] hover:bg-[#12803d] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold transition-all shadow-sm cursor-pointer"
            style={{ backgroundColor: '#159447' }}
          >
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            <span>Tambah Kategori</span>
          </button>
        </div>
      </div>

      {/* NOTIFIKASI POP-UP TOAST */}
      <ToastNotification
        message={feedback?.message}
        type={feedback?.type}
        onClose={() => setFeedback(null)}
      />

      {/* 2. RINGKASAN SINGKAT & PENCARIAN */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-[#172135] text-xs font-semibold">
              <Tags size={13} className="text-[#159447]" aria-hidden="true" />
              Total: {totalCategories} Kategori
            </span>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              size={14}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama kategori..."
              aria-label="Cari nama kategori"
              className="w-full bg-[#f8fafc] border border-slate-200/80 rounded-xl pl-8.5 pr-8 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#159447] focus:border-[#159447] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Bersihkan pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* 3. TABEL MASTER KATEGORI */}
        <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4 w-14 text-center">No</th>
                <th className="py-3 px-4">Nama Kategori</th>
                <th className="py-3 px-4 w-24 text-center">Total</th>
                <th className="py-3 px-4 w-28 text-center">Diterbitkan</th>
                <th className="py-3 px-4 w-28 text-center">Draf / Peninjauan</th>
                <th className="py-3 px-4 w-32 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 text-xs">
              {filteredCategories.length > 0 ? (
                filteredCategories.map((cat, idx) => {
                  const isLocked = cat.raw_total_count > 0;
                  const lockReason =
                    cat.raw_total_count > cat.total_count
                      ? 'Terkunci: Masih digunakan oleh draf pribadi reporter.'
                      : 'Terkunci: Masih digunakan oleh naskah berita aktif.';
                  return (
                    <tr
                      key={cat.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 text-center font-semibold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#f0fdf4] text-[#12803d] border border-[#bbf7d0]">
                            #{cat.name.replace(/\s+/g, '')}
                          </span>
                          <span className="font-bold text-[#172135] text-sm">
                            {cat.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex flex-col items-center gap-0.5">
                          {cat.total_count > 0 ? (
                            <Link
                              href={`/admin/berita?category=${encodeURIComponent(cat.name)}`}
                              title={`Lihat ${cat.total_count} berita di Kelola Berita`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-[#172135] transition-colors"
                            >
                              <span>{cat.total_count}</span>
                              <ExternalLink size={10} aria-hidden="true" />
                            </Link>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500">
                              0
                            </span>
                          )}
                          {cat.raw_total_count > cat.total_count && (
                            <span className="text-[10px] font-medium text-amber-700">
                              +{cat.raw_total_count - cat.total_count} draf reporter
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {cat.published_count > 0 ? (
                          <Link
                            href={`/admin/berita?category=${encodeURIComponent(cat.name)}&status=PUBLISHED`}
                            title={`Lihat ${cat.published_count} berita diterbitkan`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-green-50 text-[#12803d] border border-green-200 hover:bg-green-100 transition-colors"
                          >
                            <span>{cat.published_count}</span>
                            <ExternalLink size={10} aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-green-50 text-[#12803d] border border-green-200">
                            0
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {cat.draft_count > 0 ? (
                          <Link
                            href={`/admin/berita?category=${encodeURIComponent(cat.name)}`}
                            title={`Lihat ${cat.draft_count} draf / peninjauan`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
                          >
                            <span>{cat.draft_count}</span>
                            <ExternalLink size={10} aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            0
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            title={`Edit kategori ${cat.name}`}
                            aria-label={`Edit kategori ${cat.name}`}
                            className="w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#159447] hover:border-[#bbf7d0] hover:bg-[#f0fdf4] flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Pencil size={13} aria-hidden="true" />
                          </button>

                          {isLocked ? (
                            <button
                              type="button"
                              onClick={() => openInspectModal(cat)}
                              title={`${lockReason} Klik untuk lihat berita atau pindahkan kategori.`}
                              aria-label={`Kelola berita terkait kategori ${cat.name}`}
                              className="w-7 h-7 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 hover:border-amber-300 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Lock size={13} aria-hidden="true" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openDeleteModal(cat)}
                              title={`Hapus kategori ${cat.name}`}
                              aria-label={`Hapus kategori ${cat.name}`}
                              className="w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">
                        <Tags size={18} aria-hidden="true" />
                      </div>
                      <p className="text-xs font-semibold text-slate-600">
                        {searchQuery.trim()
                          ? `Kategori "${searchQuery.trim()}" tidak ditemukan.`
                          : 'Belum ada kategori yang terdaftar di database.'}
                      </p>
                      {!searchQuery.trim() && (
                        <button
                          type="button"
                          onClick={openCreateModal}
                          className="text-xs font-semibold text-[#159447] hover:text-[#12803d] underline cursor-pointer"
                        >
                          Tambah kategori pertama
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL FORM TAMBAH / EDIT KATEGORI */}
      {formModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => {
            if (!isPending) {
              setFormModal(null);
              setModalError(null);
            }
          }}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-[#159447] flex items-center justify-center">
                  <Tags size={18} aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#172135]">
                    {formModal.mode === 'CREATE'
                      ? 'Tambah Kategori Baru'
                      : 'Edit Nama Kategori'}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Maksimal 30 karakter dan bebas duplikat.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setFormModal(null);
                  setModalError(null);
                }}
                aria-label="Tutup dialog"
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="category-name-input"
                    className="text-xs font-bold text-[#172135]"
                  >
                    Nama Kategori <span className="text-red-500">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      nameInput.trim().length > 25
                        ? 'text-amber-600 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {nameInput.trim().length} / 30
                  </span>
                </div>
                <input
                  id="category-name-input"
                  type="text"
                  maxLength={30}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Contoh: Layanan Digital"
                  autoFocus
                  className="w-full bg-[#f8fafc] border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#172135] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#159447]/20 focus:border-[#159447] transition-all"
                />
              </div>

              {modalError && (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  <AlertCircle
                    size={14}
                    className="shrink-0 text-red-500"
                    aria-hidden="true"
                  />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setFormModal(null);
                    setModalError(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    isPending ||
                    !nameInput.trim() ||
                    nameInput.trim().length > 30
                  }
                  className="px-4 py-2 rounded-xl bg-[#159447] hover:bg-[#12803d] text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ backgroundColor: '#159447' }}
                >
                  {isPending ? (
                    <>
                      <Loader2
                        size={14}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>
                      {formModal.mode === 'CREATE'
                        ? 'Simpan Kategori'
                        : 'Simpan Perubahan'}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS KATEGORI */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => {
            if (!isPending) {
              setDeleteTarget(null);
              setDeleteError(null);
            }
          }}
        >
          <div
            className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 border-2 border-red-100 text-red-600">
                <Trash2 className="h-6 w-6 stroke-[2]" aria-hidden="true" />
              </div>

              <h3 className="mb-2 text-lg font-bold text-[#1b293c]">
                Konfirmasi Hapus Kategori
              </h3>

              <p className="mb-3 text-sm text-[#66758a] whitespace-normal">
                Apakah Anda yakin ingin menghapus kategori ini secara permanen?
              </p>

              <p className="mb-4 text-xs text-slate-700 font-semibold bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2 w-full text-center">
                #{deleteTarget.name}
              </p>

              {deleteError && (
                <div className="mb-4 w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium text-left">
                  <AlertCircle
                    size={14}
                    className="shrink-0 text-red-500"
                    aria-hidden="true"
                  />
                  <span>{deleteError}</span>
                </div>
              )}

              <div className="flex w-full gap-3">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeleteError(null);
                  }}
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Tidak
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleConfirmDelete}
                  className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-70"
                >
                  {isPending ? (
                    <>
                      <Loader2
                        size={16}
                        className="animate-spin text-white"
                        aria-hidden="true"
                      />
                      <span>Menghapus...</span>
                    </>
                  ) : (
                    <span>Ya, Hapus</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL INSPEKSI BERITA & PINDAHKAN KATEGORI TERKUNCI */}
      {inspectTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => {
            if (!isPending) {
              closeInspectModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="inspect-category-modal-title"
            className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-4 sm:p-5 max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <Lock size={17} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="inspect-category-modal-title"
                    className="text-sm sm:text-base font-bold text-[#172135] leading-snug"
                  >
                    Kategori &ldquo;{inspectTarget.name}&rdquo; Masih Digunakan
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                    Terikat pada {inspectTarget.raw_total_count} berita. Pindahkan ke kategori lain atau hapus dan jadikan draf.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={closeInspectModal}
                aria-label="Tutup dialog"
                className="w-11 h-11 -mr-1.5 -mt-1.5 flex items-center justify-center text-slate-600 hover:text-[#172135] hover:bg-slate-100 rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {/* Tab Mobile & Tablet (< lg) agar opsi hapus kategori langsung terlihat tanpa scroll */}
            <div
              role="tablist"
              aria-label="Tampilan dialog kategori"
              className="lg:hidden shrink-0 mt-3 bg-slate-100 p-1 rounded-xl grid grid-cols-2 gap-1"
            >
              <button
                type="button"
                role="tab"
                id="inspect-tab-actions"
                aria-selected={inspectMobileTab === 'actions'}
                aria-controls="inspect-panel-actions"
                onClick={() => setInspectMobileTab('actions')}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') {
                    setInspectMobileTab('news');
                  }
                }}
                className={`min-h-[44px] px-3 rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] ${
                  inspectMobileTab === 'actions'
                    ? 'bg-white text-[#172135] font-bold shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-[#172135] font-semibold'
                }`}
              >
                <span>Opsi Hapus &amp; Pindah</span>
                {hasSelectedNews && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#159447] text-white text-[10px] font-bold">
                    {selectedNewsIds.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                id="inspect-tab-news"
                aria-selected={inspectMobileTab === 'news'}
                aria-controls="inspect-panel-news"
                onClick={() => setInspectMobileTab('news')}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') {
                    setInspectMobileTab('actions');
                  }
                }}
                className={`min-h-[44px] px-3 rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] ${
                  inspectMobileTab === 'news'
                    ? 'bg-white text-[#172135] font-bold shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-[#172135] font-semibold'
                }`}
              >
                <span>Daftar Berita</span>
                {!isLoadingLinkedNews && (
                  <span className="text-[11px] font-semibold text-slate-600">
                    ({linkedNews.length})
                  </span>
                )}
              </button>
            </div>

            <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1.1fr_1fr] lg:gap-4 pt-3 lg:pt-4 overflow-hidden">
            {/* Bagian 1 (Kolom Kiri Desktop): Daftar Berita Terkait */}
            <div
              id="inspect-panel-news"
              className={`${
                inspectMobileTab === 'news' ? 'flex' : 'hidden'
              } lg:flex flex-col flex-1 min-h-0 border border-slate-200/80 rounded-xl overflow-hidden bg-white`}
            >
              <div className="bg-[#f8fafc] px-3.5 sm:px-4 py-2.5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-bold text-[#172135] flex items-center gap-1.5">
                  <FileText size={13} className="text-slate-600" aria-hidden="true" />
                  <span>Daftar Berita Terkait</span>
                  {!isLoadingLinkedNews && (
                    <span className="text-[11px] font-semibold text-slate-600">
                      ({trimmedLinkedSearch
                        ? `${filteredLinkedNews.length} dari ${linkedNews.length}`
                        : linkedNews.length})
                    </span>
                  )}
                </span>
                {inspectTarget.total_count > 0 && (
                  <Link
                    href={`/admin/berita?category=${encodeURIComponent(inspectTarget.name)}`}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#159447] hover:text-[#12803d] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] rounded"
                  >
                    <span>Buka di Kelola Berita</span>
                    <ExternalLink size={11} aria-hidden="true" />
                  </Link>
                )}
              </div>

              {/* Search Bar & Toolbar Pilih Semua */}
              {!isLoadingLinkedNews && linkedNews.length > 0 && (
                <div className="bg-white px-3.5 sm:px-4 py-2.5 border-b border-slate-200/80 space-y-2 shrink-0">
                  <div className="relative">
                    <Search
                      size={14}
                      aria-hidden="true"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={linkedNewsSearch}
                      onChange={(e) => setLinkedNewsSearch(e.target.value)}
                      placeholder="Cari judul berita..."
                      aria-label="Cari judul berita terkait"
                      disabled={isPending}
                      className="w-full bg-[#f8fafc] border border-slate-200 rounded-lg pl-8.5 pr-9 py-2 text-xs text-[#172135] placeholder:text-slate-500 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#159447]/20 focus:border-[#159447] transition-all disabled:opacity-50"
                    />
                    {linkedNewsSearch && (
                      <button
                        type="button"
                        onClick={() => setLinkedNewsSearch('')}
                        aria-label="Bersihkan pencarian judul berita"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-600 hover:text-[#172135] rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447]"
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 min-h-[28px]">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none py-1">
                      <input
                        ref={selectAllCheckboxRef}
                        type="checkbox"
                        checked={allVisibleSelected}
                        disabled={isPending || filteredLinkedNews.length === 0}
                        onChange={toggleSelectAllVisible}
                        className="w-4 h-4 rounded border-slate-300 accent-[#159447] cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-1"
                      />
                      <span>
                        {trimmedLinkedSearch
                          ? `Pilih semua hasil (${filteredLinkedNews.length})`
                          : `Pilih semua (${linkedNews.length})`}
                      </span>
                    </label>

                    {hasSelectedNews && (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#f0fdf4] border border-[#bbf7d0] text-[#12803d] text-[11px] font-semibold">
                          {selectedNewsIds.length} dipilih
                        </span>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={clearSelectedNews}
                          className="text-[11px] font-semibold text-slate-600 hover:text-[#172135] underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed py-1 px-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447]"
                        >
                          Batal pilih
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
                {isLoadingLinkedNews ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-600">
                    <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                    <span>Memuat daftar berita...</span>
                  </div>
                ) : filteredLinkedNews.length > 0 ? (
                  filteredLinkedNews.map((item) => {
                    const isSelected = selectedNewsIdSet.has(item.id);
                    const statusBadge = item.is_reporter_private_draft
                      ? {
                          label: 'Draf Pribadi Reporter',
                          cls: 'bg-slate-100 text-slate-700 border-slate-200',
                        }
                      : item.status === 'PUBLISHED'
                      ? {
                          label: 'Diterbitkan',
                          cls: 'bg-green-50 text-[#12803d] border-green-200',
                        }
                      : item.status === 'SUBMITTED'
                      ? {
                          label: 'Perlu Peninjauan',
                          cls: 'bg-blue-50 text-blue-700 border-blue-200',
                        }
                      : {
                          label: 'Draf',
                          cls: 'bg-amber-50 text-amber-800 border-amber-200',
                        };

                    return (
                      <div
                        key={item.id}
                        className={`px-3.5 sm:px-4 py-2 flex items-center justify-between gap-2.5 transition-colors ${
                          isSelected
                            ? 'bg-[#f0fdf4]/75 hover:bg-[#f0fdf4]'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <label className="flex items-start gap-3 min-w-0 flex-1 py-1 min-h-[44px] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={isPending}
                            onChange={() => toggleSelectNews(item.id)}
                            aria-label={`Pilih berita ${item.title}`}
                            className="mt-0.5 w-4 h-4 rounded border-slate-300 accent-[#159447] shrink-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-1"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#172135] truncate">
                              {item.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusBadge.cls}`}
                              >
                                {statusBadge.label}
                              </span>
                              <span className="text-[11px] text-slate-600">
                                oleh {item.author_name}
                              </span>
                              {item.other_categories.length > 0 && (
                                <span className="text-[11px] text-slate-600 truncate">
                                  • Juga di: {item.other_categories.join(', ')}
                                </span>
                              )}
                            </div>
                          </div>
                        </label>

                        {!item.is_reporter_private_draft && item.uuid && (
                          <Link
                            href={`/admin/berita/tambah?ref=${item.uuid}`}
                            className="shrink-0 inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447]"
                          >
                            <Pencil size={11} aria-hidden="true" />
                            <span>Edit</span>
                          </Link>
                        )}
                      </div>
                    );
                  })
                ) : trimmedLinkedSearch ? (
                  <div className="py-8 px-4 text-center space-y-2">
                    <p className="text-xs font-medium text-slate-600">
                      Tidak ada berita dengan judul &ldquo;{linkedNewsSearch.trim()}&rdquo;.
                    </p>
                    <button
                      type="button"
                      onClick={() => setLinkedNewsSearch('')}
                      className="text-xs font-semibold text-[#159447] hover:text-[#12803d] underline cursor-pointer py-1.5 px-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447]"
                    >
                      Bersihkan pencarian
                    </button>
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-slate-600">
                    Tidak ada berita yang terikat pada kategori ini.
                  </div>
                )}
              </div>

              {hasSelectedNews && (
                <div className="lg:hidden shrink-0 border-t border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#12803d]">
                    {selectedNewsIds.length} berita dipilih
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectMobileTab('actions')}
                    className="min-h-[44px] px-3.5 rounded-lg bg-[#159447] hover:bg-[#12803d] text-white text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-1"
                  >
                    Atur Pemindahan
                  </button>
                </div>
              )}
            </div>

            {/* Bagian 2 (Kolom Kanan Desktop): Aksi Pemindahan / Hapus Kategori & Auto-Draf */}
            <div
              id="inspect-panel-actions"
              className={`${
                inspectMobileTab === 'actions' ? 'flex' : 'hidden'
              } lg:flex flex-col flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-0.5`}
            >
            {hasSelectedNews ? (
              <div className="bg-[#f8fafc] border border-slate-200/80 rounded-xl p-3 sm:p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <ArrowRightLeft
                      size={15}
                      className="text-[#159447] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-[#172135]">
                        Pindahkan {selectedNewsIds.length} Berita Terpilih
                      </h3>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        {allLinkedSelected ? (
                          <>
                            Seluruh berita ({selectedNewsIds.length}) akan dipindahkan. Pilih{' '}
                            <strong>Pindahkan &amp; Hapus Kategori</strong> untuk sekaligus menghapus{' '}
                            <strong>{inspectTarget.name}</strong>.
                          </>
                        ) : (
                          <>
                            <strong>{selectedNewsIds.length} berita</strong> dipindahkan ke tujuan. Jika memilih{' '}
                            <strong>Pindahkan &amp; Hapus Kategori</strong>, sisa{' '}
                            <strong>{unselectedCount} berita</strong> tanpa kategori lain otomatis menjadi Draf.
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={clearSelectedNews}
                    className="shrink-0 text-[11px] font-semibold text-slate-600 hover:text-[#172135] underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed py-1 px-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447]"
                  >
                    Batal pilih
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="target-category-select"
                    className="block text-[11px] font-bold text-[#172135] mb-1"
                  >
                    Pindahkan {selectedNewsIds.length} berita terpilih ke kategori:
                  </label>
                  <select
                    id="target-category-select"
                    value={targetCategoryId}
                    onChange={(e) => {
                      setTargetCategoryId(e.target.value);
                      setReassignError(null);
                      setIsConfirmingSelectedDelete(false);
                    }}
                    disabled={isPending}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-[#172135] cursor-pointer disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#159447]/20 focus:border-[#159447]"
                  >
                    <option value="">-- Pilih kategori tujuan --</option>
                    {initialCategories
                      .filter((c) => c.id !== inspectTarget.id)
                      .map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name} ({c.total_count} berita)
                        </option>
                      ))}
                  </select>
                </div>

                {targetCategoryId && (
                  <div className="px-2.5 py-1.5 rounded-lg border bg-[#f0fdf4] border-[#bbf7d0] text-[#12803d] text-[11px] font-medium leading-snug">
                    {allLinkedSelected ? (
                      <>
                        Seluruh {selectedNewsIds.length} berita akan dipindahkan ke{' '}
                        <strong>
                          {initialCategories.find(
                            (c) => String(c.id) === targetCategoryId
                          )?.name ?? 'kategori tujuan'}
                        </strong>
                        . Klik <strong>Pindahkan &amp; Hapus Kategori</strong> untuk sekaligus menghapus kategori{' '}
                        <strong>{inspectTarget.name}</strong>.
                      </>
                    ) : (
                      <>
                        {selectedNewsIds.length} berita terpilih akan dipindahkan ke{' '}
                        <strong>
                          {initialCategories.find(
                            (c) => String(c.id) === targetCategoryId
                          )?.name ?? 'kategori tujuan'}
                        </strong>
                        . Jika memilih <strong>Pindahkan &amp; Hapus Kategori</strong>, sisa{' '}
                        {unselectedCount} berita yang tidak dicentang akan otomatis berubah menjadi Draf (kecuali masih memiliki kategori lain).
                      </>
                    )}
                  </div>
                )}

                {reassignError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                    <AlertCircle size={14} className="shrink-0 text-red-600" aria-hidden="true" />
                    <span>{reassignError}</span>
                  </div>
                )}

                {isConfirmingSelectedDelete && !allLinkedSelected ? (
                  <div className="bg-white border border-red-200 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-start gap-2 text-xs text-red-800">
                      <AlertCircle
                        size={15}
                        className="shrink-0 text-red-600 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        <p className="font-bold">
                          Konfirmasi pindahkan &amp; hapus kategori &ldquo;{inspectTarget.name}&rdquo;?
                        </p>
                        <p className="text-[11px] text-red-700 leading-snug">
                          {selectedNewsIds.length} berita terpilih akan dipindahkan ke{' '}
                          <strong>
                            {initialCategories.find(
                              (c) => String(c.id) === targetCategoryId
                            )?.name ?? 'kategori tujuan'}
                          </strong>
                          .{' '}
                          {unselectedWillBeDraftedCount > 0 &&
                          unselectedWillStayPublishedCount > 0
                            ? `Dari ${unselectedCount} berita sisa yang tidak dicentang, ${unselectedWillBeDraftedCount} berita tanpa kategori lain akan otomatis diubah menjadi Draf dan ${unselectedWillStayPublishedCount} berita dengan kategori lain tetap tayang.`
                            : unselectedWillBeDraftedCount > 0
                            ? `Sebanyak ${unselectedWillBeDraftedCount} berita sisa yang tidak dicentang akan otomatis diubah menjadi Draf.`
                            : unselectedWillStayPublishedCount > 0
                            ? `Sisa ${unselectedWillStayPublishedCount} berita tayang masih memiliki kategori lain sehingga tetap tayang.`
                            : `Sisa ${unselectedCount} berita yang tidak dicentang tetap berstatus Draf tanpa kategori.`}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setIsConfirmingSelectedDelete(false)}
                        className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                      >
                        Kembali
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={handleReassignSelectedAndDelete}
                        className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-1"
                      >
                        {pendingInspectAction === 'MOVE_SELECTED_AND_DELETE' ? (
                          <>
                            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                            <span>Memindahkan &amp; Menghapus...</span>
                          </>
                        ) : (
                          <>
                            <Trash2 size={14} aria-hidden="true" />
                            <span>Ya, Pindahkan &amp; Hapus</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={isPending || !targetCategoryId}
                      onClick={handleReassignSelectedNews}
                      className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#159447] bg-white hover:bg-[#f0fdf4] text-[#159447] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-1"
                    >
                      {pendingInspectAction === 'MOVE_SELECTED' ? (
                        <>
                          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                          <span>Memindahkan Berita...</span>
                        </>
                      ) : (
                        <>
                          <ArrowRightLeft size={14} aria-hidden="true" />
                          <span>Pindahkan {selectedNewsIds.length} Berita</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isPending || !targetCategoryId}
                      onClick={() => {
                        setReassignError(null);
                        if (allLinkedSelected) {
                          handleReassignSelectedAndDelete();
                        } else {
                          setIsConfirmingSelectedDelete(true);
                        }
                      }}
                      className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-1"
                    >
                      {pendingInspectAction === 'MOVE_SELECTED_AND_DELETE' ? (
                        <>
                          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                          <span>Memindahkan &amp; Menghapus...</span>
                        </>
                      ) : (
                        <>
                          <Trash2 size={14} aria-hidden="true" />
                          <span>Pindahkan &amp; Hapus Kategori</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* Opsi 1: Pindahkan Semua Berita & Hapus Kategori */}
                <div className="bg-[#f8fafc] border border-slate-200/80 rounded-xl p-3 sm:p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <ArrowRightLeft
                      size={15}
                      className="text-[#159447] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="text-xs font-bold text-[#172135]">
                        Pindahkan Semua Berita &amp; Hapus Kategori
                      </h3>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        Semua berita (termasuk draf reporter) dipindahkan tanpa mengubah status tayangnya, lalu{' '}
                        <strong>{inspectTarget.name}</strong> langsung dihapus.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="target-category-select"
                      className="block text-[11px] font-bold text-[#172135] mb-1"
                    >
                      Pindahkan semua berita ke kategori:
                    </label>
                    <select
                      id="target-category-select"
                      value={targetCategoryId}
                      onChange={(e) => {
                        setTargetCategoryId(e.target.value);
                        setReassignError(null);
                        setIsConfirmingDraftDelete(false);
                      }}
                      disabled={isPending}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-[#172135] cursor-pointer disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#159447]/20 focus:border-[#159447]"
                    >
                      <option value="">-- Pilih kategori tujuan --</option>
                      {initialCategories
                        .filter((c) => c.id !== inspectTarget.id)
                        .map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name} ({c.total_count} berita)
                          </option>
                        ))}
                    </select>
                  </div>

                  {targetCategoryId && (
                    <div className="px-2.5 py-1.5 rounded-lg border bg-[#f0fdf4] border-[#bbf7d0] text-[#12803d] text-[11px] font-medium leading-snug">
                      {inspectTarget.raw_total_count} berita dipindahkan ke{' '}
                      <strong>
                        {initialCategories.find(
                          (c) => String(c.id) === targetCategoryId
                        )?.name ?? 'kategori tujuan'}
                      </strong>
                      , lalu <strong>{inspectTarget.name}</strong> dihapus permanen.
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isPending || !targetCategoryId}
                    onClick={handleReassignAndDelete}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#159447] hover:bg-[#12803d] text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-1"
                  >
                    {pendingInspectAction === 'REASSIGN_DELETE' ? (
                      <>
                        <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                        <span>Memindahkan &amp; Menghapus...</span>
                      </>
                    ) : (
                      <>
                        <ArrowRightLeft size={14} aria-hidden="true" />
                        <span>Pindahkan Semua Berita &amp; Hapus Kategori</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Opsi 2: Hapus Kategori & Jadikan Berita Draf */}
                <div className="bg-red-50/40 border border-red-200/80 rounded-xl p-3 sm:p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <Trash2
                      size={15}
                      className="text-red-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="text-xs font-bold text-[#172135]">
                        Hapus Kategori &amp; Jadikan Draf
                      </h3>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        Berita yang hanya memiliki kategori ini otomatis berubah menjadi Draf. Berita dengan kategori lain tetap tayang.
                      </p>
                    </div>
                  </div>

                  {!isConfirmingDraftDelete ? (
                    <button
                      type="button"
                      disabled={isPending || isLoadingLinkedNews}
                      onClick={() => {
                        setReassignError(null);
                        setIsConfirmingDraftDelete(true);
                      }}
                      className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-red-300 bg-white hover:bg-red-50 text-red-700 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-1"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Hapus Kategori &amp; Jadikan Draf</span>
                    </button>
                  ) : (
                    <div className="bg-white border border-red-200 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-start gap-2 text-xs text-red-800">
                        <AlertCircle
                          size={15}
                          className="shrink-0 text-red-600 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="space-y-1">
                          <p className="font-bold">
                            Konfirmasi hapus kategori &ldquo;{inspectTarget.name}&rdquo;?
                          </p>
                          <p className="text-[11px] text-red-700 leading-snug">
                            {willBeDraftedCount > 0 && willStayPublishedCount > 0
                              ? `${willBeDraftedCount} berita tanpa kategori lain akan diubah menjadi Draf dan ${willStayPublishedCount} berita dengan kategori lain tetap tayang.`
                              : willBeDraftedCount > 0
                              ? `${willBeDraftedCount} berita yang hanya memakai kategori ini akan otomatis diubah menjadi Draf.`
                              : willStayPublishedCount > 0
                              ? `${willStayPublishedCount} berita tayang masih memiliki kategori lain sehingga tetap tayang.`
                              : `Kategori "${inspectTarget.name}" akan dihapus permanen dan berita terkait tetap berstatus Draf tanpa kategori.`}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => setIsConfirmingDraftDelete(false)}
                          className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                        >
                          Kembali
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={handleDeleteAndDraftNews}
                          className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-1"
                        >
                          {pendingInspectAction === 'DELETE_AND_DRAFT' ? (
                            <>
                              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                              <span>Menghapus &amp; Mengubah ke Draf...</span>
                            </>
                          ) : (
                            <>
                              <Trash2 size={14} aria-hidden="true" />
                              <span>Ya, Hapus &amp; Jadikan Draf</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {reassignError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                    <AlertCircle size={14} className="shrink-0 text-red-600" aria-hidden="true" />
                    <span>{reassignError}</span>
                  </div>
                )}
              </div>
            )}
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

