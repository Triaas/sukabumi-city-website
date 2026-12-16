'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { requestPasswordResetAction } from '@/lib/auth/actions';

function formatCountdown(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

interface ForgotPasswordFormProps {
  expiryMinutes: number;
  loginPath: string;
}

export default function ForgotPasswordForm({
  expiryMinutes,
  loginPath,
}: ForgotPasswordFormProps) {
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isRateLimited = remainingSeconds > 0;

  useEffect(() => {
    if (!isRateLimited) return;

    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRateLimited]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setRemainingSeconds(0);
      setErrorMessage('Alamat email wajib diisi.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setRemainingSeconds(0);
      setErrorMessage('Format alamat email tidak valid.');
      return;
    }

    const formData = new FormData();
    formData.set('email', trimmedEmail);

    startTransition(async () => {
      const result = await requestPasswordResetAction(formData);
      if (result.success) {
        setSubmittedEmail(trimmedEmail);
        setIsSubmitted(true);
        setRemainingSeconds(0);
        setErrorMessage('');
        return;
      }

      if (
        typeof result.retryAfterSeconds === 'number' &&
        result.retryAfterSeconds > 0
      ) {
        setRemainingSeconds(Math.max(1, Math.ceil(result.retryAfterSeconds)));
        setErrorMessage('');
        return;
      }

      setRemainingSeconds(0);
      setErrorMessage(
        result.error ||
          'Gagal memproses permintaan reset kata sandi. Silakan coba kembali.'
      );
    });
  };

  if (isSubmitted) {
    return (
      <div className="space-y-5">
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-xs sm:text-sm text-emerald-950 space-y-2 leading-relaxed"
        >
          <p className="font-bold text-emerald-950">
            Permintaan Reset Telah Diproses
          </p>
          <p>
            Jika email{' '}
            <span className="font-semibold break-all">{submittedEmail}</span>{' '}
            terdaftar sebagai akun pengelola aktif pada gerbang ini, tautan
            untuk mengatur ulang kata sandi telah dikirimkan.
          </p>
          <p className="text-emerald-900">
            Periksa kotak masuk atau folder spam Anda. Tautan berlaku selama{' '}
            {expiryMinutes} menit dan hanya dapat digunakan satu kali.
          </p>
        </div>

        <div className="space-y-2.5">
          <Link
            href={loginPath}
            className="w-full min-h-[46px] rounded-xl bg-[#12803d] hover:bg-[#0e6b32] active:bg-[#0b5628] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            Kembali ke Halaman Masuk
          </Link>

          <button
            type="button"
            onClick={() => {
              setIsSubmitted(false);
              setErrorMessage('');
            }}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 active:bg-slate-200/70 px-4 py-2 text-xs sm:text-sm font-semibold text-[#172135] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            Kirim Ulang dengan Email Lain
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-xs sm:text-sm text-[#566276] leading-relaxed">
        Masukkan alamat email akun pengelola Anda. Kami akan mengirimkan tautan
        sekali pakai yang berlaku selama {expiryMinutes} menit untuk membuat
        kata sandi baru.
      </p>

      {(isRateLimited || errorMessage) && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-medium text-red-800"
        >
          {isRateLimited ? (
            <>
              Terlalu banyak permintaan dalam waktu singkat. Silakan coba lagi
              dalam{' '}
              <span className="tabular-nums font-semibold" aria-live="off">
                {formatCountdown(remainingSeconds)}
              </span>
              .
            </>
          ) : (
            errorMessage
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="forgot-email"
            className="block text-xs sm:text-sm font-semibold text-[#172135] mb-1.5"
          >
            Alamat Email Terdaftar
          </label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={isPending}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errorMessage) setErrorMessage('');
              if (remainingSeconds > 0) setRemainingSeconds(0);
            }}
            placeholder="nama@sukabumikota.go.id"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#172135] placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:outline-none focus:border-[#159447] focus:ring-2 focus:ring-[#159447]/25 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 motion-reduce:transition-none"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full min-h-[46px] rounded-xl bg-[#12803d] hover:bg-[#0e6b32] active:bg-[#0b5628] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          {isPending ? (
            <>
              <Loader2
                size={17}
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
              <span>Mengirim tautan reset...</span>
            </>
          ) : (
            <span>Kirim Tautan Atur Ulang</span>
          )}
        </button>

        <p className="pt-1 text-center text-xs text-[#566276] leading-relaxed">
          Tidak bisa mengakses email akun? Hubungi Administrator untuk bantuan
          reset manual.
        </p>
      </form>
    </div>
  );
}
