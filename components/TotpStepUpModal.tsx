'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, ShieldCheck, X } from 'lucide-react';

interface TotpStepUpModalProps {
  open: boolean;
  actionLabel: string;
  isPending: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (code: string) => void;
}

export default function TotpStepUpModal({
  open,
  actionLabel,
  isPending,
  error,
  onClose,
  onSubmit,
}: TotpStepUpModalProps) {
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setLocalError(null);
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  if (!open) return null;

  const displayedError = localError || error;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = code.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setLocalError('Masukkan 6 digit angka dari aplikasi Google Authenticator.');
      return;
    }
    setLocalError(null);
    onSubmit(cleaned);
  };

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isPending) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[70] bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-totp-step-up-title"
        className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#12803d]">
              <ShieldCheck size={20} aria-hidden="true" />
            </span>
            <div>
              <h2
                id="modal-totp-step-up-title"
                className="text-base sm:text-lg font-bold text-[#172135] tracking-tight"
              >
                Verifikasi Google Authenticator
              </h2>
              <p className="text-xs text-[#566276] mt-0.5 leading-relaxed">
                {actionLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            aria-label="Tutup dialog verifikasi Google Authenticator"
            className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-[#566276] hover:text-[#172135] hover:bg-slate-100 active:bg-slate-200/70 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] motion-reduce:transition-none"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs text-[#566276] leading-relaxed">
          Buka aplikasi Google Authenticator di HP Anda lalu masukkan kode 6 digit yang sedang tampil. Setelah berhasil, verifikasi berlaku selama 10 menit pada sesi ini.
        </p>

        {displayedError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
          >
            <AlertCircle size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>{displayedError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="totp-step-up-code"
              className="block text-xs sm:text-sm font-semibold text-[#172135] mb-1.5"
            >
              Kode 6 Digit Authenticator
            </label>
            <input
              ref={inputRef}
              id="totp-step-up-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              disabled={isPending}
              value={code}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                setCode(digits);
                if (localError) setLocalError(null);
              }}
              placeholder="000000"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-lg font-semibold tracking-[0.3em] text-center text-[#172135] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-sm placeholder:text-slate-400 hover:border-slate-400 focus:outline-none focus:border-[#159447] focus:ring-2 focus:ring-[#159447]/25 disabled:cursor-not-allowed disabled:bg-slate-100 motion-reduce:transition-none"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 active:bg-slate-200/70 text-xs sm:text-sm font-semibold text-[#172135] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] motion-reduce:transition-none"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending || code.length !== 6}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#12803d] hover:bg-[#0e6b32] active:bg-[#0b5628] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              {isPending ? (
                <>
                  <Loader2
                    size={16}
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none"
                  />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <span>Verifikasi & Lanjutkan</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
