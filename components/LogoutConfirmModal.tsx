'use client';

import { useEffect, useTransition } from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { logoutAction } from '@/lib/auth/actions';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  onCancel: () => void;
}

export default function LogoutConfirmModal({
  isOpen,
  onCancel,
}: LogoutConfirmModalProps) {
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        onCancel();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isPending, onCancel]);

  if (!isOpen) return null;

  const handleConfirmLogout = () => {
    startTransition(async () => {
      await logoutAction();
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={() => {
        if (!isPending) onCancel();
      }}
    >
      <div
        className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 border-2 border-red-100 text-red-600">
            <LogOut className="h-6 w-6 stroke-[2]" aria-hidden="true" />
          </div>

          <h3
            id="logout-confirm-title"
            className="mb-2 text-lg font-bold text-[#1b293c]"
          >
            Konfirmasi Keluar
          </h3>

          <p className="mb-6 text-sm text-[#66758a]">
            Apakah Anda yakin ingin keluar dari akun ini?
          </p>

          <div className="flex w-full gap-3">
            <button
              type="button"
              disabled={isPending}
              onClick={onCancel}
              className="flex-1 min-h-[44px] rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleConfirmLogout}
              className="flex-1 min-h-[44px] rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-70"
            >
              {isPending ? (
                <>
                  <Loader2
                    size={16}
                    aria-hidden="true"
                    className="animate-spin text-white"
                  />
                  <span>Keluar...</span>
                </>
              ) : (
                <span>Ya, Keluar</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
