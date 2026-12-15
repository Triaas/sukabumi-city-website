import type { Metadata } from 'next';
import {
  getAllLoginGatewayPaths,
  getCurrentSessionStepUpUntil,
  requireRole,
} from '@/lib/auth';
import { getUsersList } from '@/lib/users/actions';
import UsersClient from './UsersClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Manajemen User | Portal Admin Kota Sukabumi',
  description:
    'Pengelolaan akun pengelola portal, penetapan jabatan, dan reset kata sandi kedinasan.',
};

export default async function AdminUsersPage() {
  const currentUser = await requireRole(['SUPER_ADMIN']);
  const [initialUsers, stepUpValidUntil] = await Promise.all([
    getUsersList(),
    currentUser.totpEnabled ? getCurrentSessionStepUpUntil() : Promise.resolve(null),
  ]);

  return (
    <UsersClient
      initialUsers={initialUsers}
      currentUserId={currentUser.id}
      currentUserIsPrimary={currentUser.isPrimary}
      currentUserTotpEnabled={currentUser.totpEnabled}
      initialStepUpValidUntil={
        stepUpValidUntil ? stepUpValidUntil.toISOString() : null
      }
      loginGatewayPaths={getAllLoginGatewayPaths()}
    />
  );
}
