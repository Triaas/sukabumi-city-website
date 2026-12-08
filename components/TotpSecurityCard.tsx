'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  beginTotpSetupAction,
  confirmTotpSetupAction,
  disableTotpAction,
} from '@/lib/auth/actions';

interface TotpSecurityCardProps {
  initialTotpEnabled: boolean;
}

interface PendingQrState {
  qrDataUrl: string;
  secretBase32: string;
  issuer: string;
}

export default function TotpSecurityCard({
  initialTotpEnabled,
}: TotpSecurityCardProps) {
  const router = useRouter();
  const [totpEnabled, setTotpEnabled] = useState(initialTotpEnabled);
  const [isPending, startTransition] = useTransition();

  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [setupPassword, setSetupPassword] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);
  const [pendingQr, setPendingQr] = useState<PendingQrState | null>(null);
  const [setupCode, setSetupCode] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [isDisableOpen, setIsDisableOpen] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [showDisablePassword, setShowDisablePassword] = useState(false);
  const [disableCode, setDisableCode] = useState('');

  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleBeginSetup = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!setupPassword) {
      setErrorMessage('Kata sandi saat ini wajib diisi untuk memulai aktivasi.');
      return;
    }

    startTransition(async () => {
      const result = await beginTotpSetupAction({
        currentPassword: setupPassword,
      });

      if (!result.success || !result.data) {
        setErrorMessage(
          result.error || 'Gagal membuat QR Code Google Authenticator.'
        );
        return;
      }

      setPendingQr(result.data);
      setSetupPassword('');
      setShowSetupPassword(false);
      setSetupCode('');
    });
  };

  const handleConfirmSetup = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanedCode = setupCode.replace(/\D/g, '');
    if (cleanedCode.length !== 6) {
      setErrorMessage('Masukkan 6 digit angka dari aplikasi Google Authenticator.');
      return;
    }

    startTransition(async () => {
      const result = await confirmTotpSetupAction({ totpCode: cleanedCode });
      if (!result.success) {
        setErrorMessage(
          result.error || 'Kode tidak valid. Pastikan jam di perangkat akurat.'
        );
        return;
      }

      setTotpEnabled(true);
      setIsSetupOpen(false);
      setPendingQr(null);
      setSetupCode('');
      setSuccessMessage(
        'Google Authenticator berhasil diaktifkan. Sesi Anda terverifikasi untuk 10 menit ke depan.'
      );
      router.refresh();
    });
  };

  const handleDisableTotp = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanedCode = disableCode.replace(/\D/g, '');
    if (!disablePassword) {
      setErrorMessage('Kata sandi saat ini wajib diisi.');
      return;
    }
    if (cleanedCode.length !== 6) {
      setErrorMessage('Masukkan 6 digit kode Google Authenticator yang aktif.');
      return;
    }

    startTransition(async () => {
      const result = await disableTotpAction({
        currentPassword: disablePassword,
        totpCode: cleanedCode,
      });

      if (!result.success) {
        setErrorMessage(
          result.error || 'Gagal menonaktifkan Google Authenticator.'
        );
        return;
      }

      setTotpEnabled(false);
      setIsDisableOpen(false);
      setDisablePassword('');
      setShowDisablePassword(false);
      setDisableCode('');
      setSuccessMessage('Google Authenticator telah dinonaktifkan.');
      router.refresh();
    });
  };

  const handleCopySecret = async () => {
    if (!pendingQr?.secretBase32) return;
    try {
      await navigator.clipboard.writeText(pendingQr.secretBase32);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      setErrorMessage('Gagal menyalin kode rahasia. Salin secara manual.');
    }
  };

  const isExpanded = isSetupOpen || Boolean(pendingQr) || isDisableOpen;

  return (
    <section
      id="google-authenticator"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm scroll-mt-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-[#159447]">
            <ShieldCheck size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#172135]">
                Verifikasi Google Authenticator
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                  totpEnabled
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-950'
                }`}
              >
                <Smartphone size={12} aria-hidden="true" />
                <span>{totpEnabled ? 'Aktif' : 'Belum Aktif'}</span>
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#566276] leading-relaxed">
              {totpEnabled
                ? 'Melindungi buat akun baru, reset kata sandi, dan ubah role ke Super Admin (jeda sesi 10 menit).'
                : 'Amankan aksi buat akun baru, reset kata sandi, dan ubah role ke Super Admin dengan kode 6 digit dari HP.'}
            </p>
          </div>
        </div>

        {!isExpanded && (
          <div className="flex items-center shrink-0 self-start sm:self-center">
            {!totpEnabled ? (
              <button
                type="button"
                aria-expanded={isSetupOpen}
                onClick={() => {
                  setIsSetupOpen(true);
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#12803d] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0e6b32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 cursor-pointer"
              >
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Aktifkan Authenticator</span>
              </button>
            ) : (
              <button
                type="button"
                aria-expanded={isDisableOpen}
                onClick={() => {
                  setIsDisableOpen(true);
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className="inline-flex items-center justify-center min-h-[44px] rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 cursor-pointer"
              >
                Nonaktifkan
              </button>
            )}
          </div>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
        >
          <AlertCircle size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
        >
          <CheckCircle2 size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {!totpEnabled && isSetupOpen && !pendingQr && (
        <form
          onSubmit={handleBeginSetup}
          className="mt-5 pt-5 border-t border-slate-100 space-y-4"
          noValidate
        >
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs text-[#566276] leading-relaxed space-y-1.5">
            <p className="font-semibold text-[#172135]">Langkah aktivasi:</p>
            <ol className="list-decimal pl-4 space-y-1">
              <li>Masukkan kata sandi akun Anda untuk menampilkan QR Code.</li>
              <li>Scan QR Code menggunakan aplikasi Google Authenticator di HP.</li>
              <li>
                Masukkan 6 angka pertama untuk menyelesaikan aktivasi.
              </li>
            </ol>
          </div>

          <div className="max-w-md">
            <label
              htmlFor="totpSetupPassword"
              className="block text-xs font-semibold text-[#172135] mb-1.5"
            >
              Kata Sandi Saat Ini <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <KeyRound size={16} aria-hidden="true" />
              </span>
              <input
                id="totpSetupPassword"
                type={showSetupPassword ? 'text' : 'password'}
                autoComplete="current-password"
                disabled={isPending}
                value={setupPassword}
                onChange={(e) => {
                  setSetupPassword(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Masukkan kata sandi akun Anda"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-12 py-2.5 text-sm text-[#172135] placeholder:text-slate-400 transition-colors focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
              />
              <button
                type="button"
                disabled={isPending}
                onClick={() => setShowSetupPassword((prev) => !prev)}
                aria-label={
                  showSetupPassword
                    ? 'Sembunyikan kata sandi saat ini'
                    : 'Tampilkan kata sandi saat ini'
                }
                aria-pressed={showSetupPassword}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg flex items-center justify-center text-[#566276] hover:text-[#172135] hover:bg-slate-100 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447]"
              >
                {showSetupPassword ? (
                  <EyeOff size={16} aria-hidden="true" />
                ) : (
                  <Eye size={16} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#12803d] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0e6b32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isPending ? (
                <>
                  <Loader2
                    size={16}
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none"
                  />
                  <span>Menyiapkan QR Code...</span>
                </>
              ) : (
                <span>Tampilkan QR Code</span>
              )}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setIsSetupOpen(false);
                setSetupPassword('');
                setShowSetupPassword(false);
                setErrorMessage('');
              }}
              className="inline-flex items-center justify-center min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#172135] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {!totpEnabled && pendingQr && (
        <form
          onSubmit={handleConfirmSetup}
          className="mt-5 pt-5 border-t border-slate-100 space-y-5"
          noValidate
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[240px_1fr] items-start">
            <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3">
              <img
                src={pendingQr.qrDataUrl}
                alt="QR Code untuk aplikasi Google Authenticator"
                width={220}
                height={220}
                className="h-[220px] w-[220px] rounded-lg"
              />
              <p className="mt-2 text-center text-[11px] font-medium text-[#566276]">
                {pendingQr.issuer}
              </p>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
                <p className="text-xs font-semibold text-[#172135]">
                  Langkah 1: Scan QR Code di HP Anda
                </p>
                <p className="text-xs text-[#566276] leading-relaxed">
                  Buka aplikasi Google Authenticator, tekan tombol tambah (+), lalu pilih Pindai kode QR. Jika kamera bermasalah, masukkan kunci manual berikut:
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <code className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs font-semibold tracking-wider text-[#172135] break-all">
                    {pendingQr.secretBase32}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopySecret}
                    className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#172135] hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447]"
                  >
                    {copiedSecret ? (
                      <>
                        <Check size={14} aria-hidden="true" className="text-[#12803d]" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} aria-hidden="true" />
                        <span>Salin Kunci</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="max-w-xs">
                <label
                  htmlFor="totpConfirmCode"
                  className="block text-xs font-semibold text-[#172135] mb-1.5"
                >
                  Langkah 2: Masukkan Kode 6 Digit <span className="text-red-500">*</span>
                </label>
                <input
                  id="totpConfirmCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  disabled={isPending}
                  value={setupCode}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setSetupCode(digits);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="000000"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-base font-semibold tracking-[0.25em] text-[#172135] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={isPending || setupCode.length !== 6}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#12803d] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0e6b32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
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
                    <>
                      <Check size={16} aria-hidden="true" />
                      <span>Verifikasi & Aktifkan</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setPendingQr(null);
                    setIsSetupOpen(false);
                    setSetupCode('');
                    setErrorMessage('');
                  }}
                  className="inline-flex items-center justify-center min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#172135] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {totpEnabled && isDisableOpen && (
        <form
          onSubmit={handleDisableTotp}
          className="mt-5 pt-5 border-t border-slate-100 space-y-4"
          noValidate
        >
          <div className="rounded-xl border border-red-200 bg-red-50/40 p-4 space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-red-900">
                Konfirmasi Penonaktifan Google Authenticator
              </p>
              <p className="text-xs text-[#566276]">
                Kehilangan perangkat HP? Hubungi administrator server untuk pemulihan darurat via CLI (<code className="font-mono text-[#172135]">reset:totp</code>).
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="totpDisablePassword"
                  className="block text-xs font-semibold text-[#172135] mb-1.5"
                >
                  Kata Sandi Saat Ini <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="totpDisablePassword"
                    type={showDisablePassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    disabled={isPending}
                    value={disablePassword}
                    onChange={(e) => {
                      setDisablePassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    placeholder="Masukkan kata sandi"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-3.5 pr-12 py-2.5 text-sm text-[#172135] placeholder:text-slate-400 focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
                  />
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setShowDisablePassword((prev) => !prev)}
                    aria-label={
                      showDisablePassword
                        ? 'Sembunyikan kata sandi'
                        : 'Tampilkan kata sandi'
                    }
                    aria-pressed={showDisablePassword}
                    className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg flex items-center justify-center text-[#566276] hover:text-[#172135] hover:bg-slate-100 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447]"
                  >
                    {showDisablePassword ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="totpDisableCode"
                  className="block text-xs font-semibold text-[#172135] mb-1.5"
                >
                  Kode 6 Digit Authenticator <span className="text-red-500">*</span>
                </label>
                <input
                  id="totpDisableCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  disabled={isPending}
                  value={disableCode}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setDisableCode(digits);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="000000"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-base font-semibold tracking-[0.25em] text-[#172135] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-red-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2
                      size={15}
                      aria-hidden="true"
                      className="animate-spin motion-reduce:animate-none"
                    />
                    <span>Menonaktifkan...</span>
                  </>
                ) : (
                  <span>Ya, Nonaktifkan</span>
                )}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setIsDisableOpen(false);
                  setDisablePassword('');
                  setDisableCode('');
                  setErrorMessage('');
                }}
                className="inline-flex items-center justify-center min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#172135] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
