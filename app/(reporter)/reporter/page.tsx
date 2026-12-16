import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function ReporterRootPage() {
    redirect('/reporter/berita')
}
