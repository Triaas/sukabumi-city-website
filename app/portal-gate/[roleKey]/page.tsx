import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import {
  GATEWAY_ROLE_HEADER,
  GATEWAY_VERIFIED_HEADER,
  ROLE_GATEWAY_CONFIG,
  getCurrentUser,
  getForgotPasswordGatewayPath,
  resolveRoleByInternalKey,
  resolveSafeRedirectPath,
  type UserRole,
} from '@/lib/auth';
import LoginForm, { type DevQuickAccount } from '../_components/LoginForm';

export const dynamic = 'force-dynamic';

const DEV_TEST_ACCOUNTS: Record<UserRole, DevQuickAccount> = {
  SUPER_ADMIN: {
    label: 'Super Admin',
    email: 'superadmin@sukabumikota.go.id',
    password: 'AdminSukabumi123!',
  },
  ADMIN_BERITA: {
    label: 'Admin Berita',
    email: 'adminberita@sukabumikota.go.id',
    password: 'BeritaSukabumi123!',
  },
  ADMIN_PENGUMUMAN: {
    label: 'Admin Pengumuman',
    email: 'adminpengumuman@sukabumikota.go.id',
    password: 'PengumumanSukabumi123!',
  },
  REPORTER: {
    label: 'Reporter',
    email: 'reporter@sukabumikota.go.id',
    password: 'ReporterSukabumi123!',
  },
};

interface RoleLoginPageProps {
  params: Promise<{ roleKey: string }>;
  searchParams?: Promise<{
    next?: string;
    reset?: string;
  }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ roleKey: string }>;
}): Promise<Metadata> {
  const { roleKey } = await params;
  const role = resolveRoleByInternalKey(roleKey);

  if (!role) {
    return {
      title: 'Halaman Tidak Ditemukan | Pemerintah Kota Sukabumi',
      robots: { index: false, follow: false },
    };
  }

  const config = ROLE_GATEWAY_CONFIG[role];
  return {
    title: `${config.heading} | Pemerintah Kota Sukabumi`,
    description: config.description,
    robots: { index: false, follow: false },
  };
}

export default async function RoleLoginPage({
  params,
  searchParams,
}: RoleLoginPageProps) {
  const { roleKey } = await params;
  const role = resolveRoleByInternalKey(roleKey);
  if (!role) {
    notFound();
  }

  // Pastikan permintaan masuk melalui rewrite proxy.ts dari slug gerbang rahasia.
  const reqHeaders = await headers();
  if (
    reqHeaders.get(GATEWAY_VERIFIED_HEADER) !== '1' ||
    reqHeaders.get(GATEWAY_ROLE_HEADER) !== role
  ) {
    notFound();
  }

  const resolvedParams = searchParams ? await searchParams : {};
  const nextPath = resolvedParams.next?.trim() || '';
  const isResetSuccess = resolvedParams.reset === 'success';

  const currentUser = await getCurrentUser();
  if (currentUser) {
    if (currentUser.mustChangePassword || currentUser.isPasswordExpired) {
      redirect('/ganti-sandi-wajib');
    }
    redirect(resolveSafeRedirectPath(nextPath, currentUser.role));
  }

  const gatewayConfig = ROLE_GATEWAY_CONFIG[role];
  const isDevelopment = process.env.NODE_ENV === 'development';

  return (
    <div className="min-h-dvh w-full bg-[#f4f7f6] flex flex-col justify-between">
      <main className="flex-1 w-full flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full max-w-[440px] bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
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
                <p className="text-xs font-semibold text-[#566276]">
                  Pemerintah Kota Sukabumi
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-[#172135] tracking-tight leading-snug">
                  {gatewayConfig.heading}
                </h1>
              </div>
            </div>

            <LoginForm
              nextPath={nextPath}
              forgotPasswordPath={getForgotPasswordGatewayPath(role)}
              isDevelopment={isDevelopment}
              devAccount={isDevelopment ? DEV_TEST_ACCOUNTS[role] : null}
              resetSuccess={isResetSuccess}
            />
          </div>
        </div>
      </main>

      <footer className="w-full border-t border-slate-200/80 px-5 py-5 text-center">
        <p className="text-xs text-[#566276]">
          Dinas Komunikasi dan Informatika Kota Sukabumi
        </p>
      </footer>
    </div>
  );
}
