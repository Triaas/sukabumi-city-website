import type { Metadata } from 'next';
import Link from 'next/link';
import { validatePasswordResetToken } from '@/lib/auth';
import ResetPasswordForm from './ResetPasswordForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Atur Ulang Kata Sandi | Pemerintah Kota Sukabumi',
  description:
    'Buat kata sandi baru untuk akun pengelola Portal Resmi Pemerintah Kota Sukabumi.',
};

interface ResetPasswordPageProps {
  searchParams?: Promise<{
    token?: string;
  }>;
}

function getInvalidReasonCopy(
  reason: 'missing' | 'invalid' | 'used' | 'expired'
): { title: string; detail: string } {
  if (reason === 'expired') {
    return {
      title: 'Tautan Telah Kedaluwarsa',
      detail:
        'Masa berlaku tautan atur ulang kata sandi ini sudah habis. Ajukan permintaan baru untuk mendapatkan tautan yang masih aktif.',
    };
  }
  if (reason === 'used') {
    return {
      title: 'Tautan Sudah Pernah Digunakan',
      detail:
        'Tautan ini hanya berlaku satu kali dan sudah dipakai sebelumnya. Jika masih membutuhkan reset, ajukan tautan baru.',
    };
  }
  return {
    title: 'Tautan Tidak Valid',
    detail:
      'Tautan atur ulang kata sandi tidak lengkap atau tidak ditemukan. Pastikan Anda membuka alamat lengkap dari email atau ajukan permintaan baru.',
  };
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const rawToken = resolvedParams.token?.trim() || '';
  const validation = await validatePasswordResetToken(rawToken);

  return (
    <div className="min-h-dvh w-full bg-[#f4f7f6] flex flex-col justify-between px-4 py-8 sm:px-6 sm:py-12">
      <main className="w-full max-w-[460px] mx-auto my-auto">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="h-1.5 w-full bg-[#159447]" aria-hidden="true" />

          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-3.5 pb-6 mb-6 border-b border-slate-200/80">
              <img
                src="/images/Lambang_Kota_Sukabumi.png"
                alt="Lambang Pemerintah Kota Sukabumi"
                width={52}
                height={52}
                fetchPriority="high"
                className="w-[52px] h-[52px] object-contain shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#566276] truncate">
                  {validation.valid
                    ? validation.email
                    : 'Pemerintah Kota Sukabumi'}
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-[#172135] tracking-tight leading-snug">
                  Atur Ulang Kata Sandi
                </h1>
              </div>
            </div>

            {validation.valid ? (
              <ResetPasswordForm token={rawToken} />
            ) : (
              <div className="space-y-5">
                {(() => {
                  const copy = getInvalidReasonCopy(validation.reason);
                  return (
                    <div
                      role="alert"
                      className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-4 text-xs sm:text-sm text-amber-950 space-y-1.5 leading-relaxed"
                    >
                      <p className="font-bold text-amber-950">{copy.title}</p>
                      <p>{copy.detail}</p>
                    </div>
                  );
                })()}

                <div className="space-y-2.5">
                  <Link
                    href="/lupa-sandi"
                    className="w-full min-h-[46px] rounded-xl bg-[#12803d] hover:bg-[#0e6b32] active:bg-[#0b5628] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 motion-reduce:transition-none"
                  >
                    Ajukan Tautan Reset Baru
                  </Link>

                  <Link
                    href="/login"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 active:bg-slate-200/70 px-4 py-2 text-xs sm:text-sm font-semibold text-[#172135] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 motion-reduce:transition-none"
                  >
                    Kembali ke Halaman Masuk
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {validation.valid && (
          <div className="mt-4 flex justify-center">
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold text-[#566276] hover:text-[#172135] hover:bg-slate-200/60 active:bg-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              Batal dan Kembali ke Halaman Masuk
            </Link>
          </div>
        )}
      </main>

      <footer className="mt-8 text-center text-xs text-[#566276]">
        Diskominfo Kota Sukabumi
      </footer>
    </div>
  );
}
