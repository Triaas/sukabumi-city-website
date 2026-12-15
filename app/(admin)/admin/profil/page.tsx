import { requireRole } from '@/lib/auth';
import ProfileSettingsClient from '@/components/ProfileSettingsClient';

export const dynamic = 'force-dynamic';

export default async function AdminProfilPage() {
  const user = await requireRole(['SUPER_ADMIN', 'ADMIN_BERITA', 'ADMIN_PENGUMUMAN']);

  return (
    <ProfileSettingsClient
      initialName={user.name}
      initialAvatarUrl={user.avatarUrl}
      email={user.email}
      role={user.role}
      initialTotpEnabled={user.totpEnabled}
    />
  );
}
