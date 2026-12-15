import type { Metadata } from 'next';
import NotFoundView from '@/components/NotFoundView';

export const metadata: Metadata = {
  title: '404 | Halaman Tidak Ditemukan - Pemerintah Kota Sukabumi',
  description:
    'Halaman yang Anda tuju tidak tersedia atau telah dipindahkan pada portal resmi Pemerintah Kota Sukabumi.',
};

export default function NotFound() {
  return <NotFoundView />;
}
