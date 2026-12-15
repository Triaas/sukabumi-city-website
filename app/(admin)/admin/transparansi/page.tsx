import { requireRole } from '@/lib/auth';
import { getRoleLabel } from '@/lib/types/berita';
import {
  getTransparansiList,
  type TransparansiItem,
} from '@/lib/transparansi/actions';
import TransparansiClient from './TransparansiClient';

export type { TransparansiItem };

export const dynamic = 'force-dynamic';

export default async function AdminTransparansiPage() {
  const user = await requireRole(['SUPER_ADMIN', 'ADMIN_PENGUMUMAN']);
  const initialData = await getTransparansiList();

  return (
    <TransparansiClient
      initialData={initialData}
      currentUserName={user.name}
      currentUserRoleLabel={getRoleLabel(user.role)}
      currentUserAvatarUrl={user.avatarUrl}
    />
  );
}
