import { requireRole } from '@/lib/auth';
import { getRoleLabel } from '@/lib/types/berita';
import {
  getPengumumanList,
  type PengumumanItem,
} from '@/lib/pengumuman/actions';
import PengumumanClient from './PengumumanClient';

export type { PengumumanItem };

export const dynamic = 'force-dynamic';

export default async function AdminPengumumanPage() {
  const user = await requireRole(['SUPER_ADMIN', 'ADMIN_PENGUMUMAN']);
  const initialData = await getPengumumanList();

  return (
    <PengumumanClient
      initialData={initialData}
      currentUserName={user.name}
      currentUserRoleLabel={getRoleLabel(user.role)}
      currentUserAvatarUrl={user.avatarUrl}
    />
  );
}
