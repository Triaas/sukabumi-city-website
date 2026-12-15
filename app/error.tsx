'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const digest =
    error instanceof Error && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : null;

  useEffect(() => {
    console.error('Unhandled application error:', error);
  }, [error]);

  return (
    <div className="min-h-dvh w-full bg-white text-[#172135] flex flex-col justify-between">
      <div className="h-[3px] w-full bg-[#159447] shrink-0" aria-hidden="true" />

      <main className="flex-1 w-full flex flex-col items-center justify-center px-5 py-12 sm:px-8 sm:py-16">
        <div className="w-full max-w-[520px] mx-auto text-center">
          <img
            src="/images/Lambang_Kota_Sukabumi.png"
            alt="Lambang Pemerintah Kota Sukabumi"
            width={56}
            height={56}
            fetchPriority="high"
            className="w-14 h-14 mx-auto object-contain"
          />

          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.08em] text-[#12803d]">
            Gangguan Layanan Sementara
          </p>

          <h1 className="mt-2 text-[1.625rem] sm:text-[2rem] font-bold tracking-[-0.02em] text-[#172135] leading-[1.2]">
            Terjadi Kendala Saat Memuat Halaman
          </h1>

          <p className="mt-3.5 max-w-[46ch] mx-auto text-sm sm:text-[15px] text-[#566276] leading-relaxed">
            Sistem mengalami gangguan sementara saat memproses permintaan Anda.
            Silakan coba muat ulang halaman ini atau kembali ke beranda portal.
          </p>

          {digest && (
            <p className="mt-3 text-xs font-mono text-[#566276]">
              Kode referensi: {digest}
            </p>
          )}

          <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#12803d] hover:bg-[#0e6b32] active:bg-[#0b5628] text-sm font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              Coba Muat Ulang
            </button>

            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 text-sm font-semibold text-[#172135] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </main>

      <footer className="w-full border-t border-slate-100 px-5 py-5 text-center">
        <p className="text-xs text-[#566276]">
          Dinas Komunikasi dan Informatika Kota Sukabumi
        </p>
      </footer>
    </div>
  );
}
