'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  ariaLabel?: string
  className?: string
}

function getPageNumbers(currentPage: number, totalPages: number): (number | '...')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  const pages: (number | '...')[] = []
  const left = Math.max(2, currentPage - 1)
  const right = Math.min(totalPages - 1, currentPage + 1)
  pages.push(1)
  if (left > 2) pages.push('...')
  for (let i = left; i <= right; i++) pages.push(i)
  if (right < totalPages - 1) pages.push('...')
  pages.push(totalPages)
  return pages
}

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  ariaLabel = 'Navigasi halaman',
  className = 'mt-12',
}: PaginationProps) {
  if (totalPages <= 1) return null

  const pages = getPageNumbers(currentPage, totalPages)

  return (
    <nav aria-label={ariaLabel} className={`${className} flex items-center justify-center gap-1 sm:gap-2`}>
      <button
        type="button"
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        disabled={currentPage === 1}
        aria-label="Halaman sebelumnya"
        className={`flex items-center justify-center rounded-xl w-8 min-[360px]:w-9 sm:w-auto sm:px-4 h-9 sm:h-10 text-sm font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#159447]/30 shrink-0 ${
          currentPage === 1
            ? 'cursor-not-allowed bg-slate-100 text-slate-400'
            : 'bg-white text-slate-600 border border-slate-200 hover:border-[#159447] hover:text-[#159447] shadow-sm cursor-pointer'
        }`}
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </button>

      <div className="flex items-center gap-0.5 min-[360px]:gap-1 sm:gap-1.5">
        {pages.map((page, idx) =>
          page === '...' ? (
            <span
              key={`ellipsis-${idx}`}
              aria-hidden="true"
              className="w-4 min-[360px]:w-5 sm:w-8 h-9 sm:h-10 flex items-center justify-center text-slate-400 font-semibold text-xs sm:text-sm select-none"
            >
              ...
            </span>
          ) : (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              aria-label={`Halaman ${page}`}
              aria-current={currentPage === page ? 'page' : undefined}
              className={`w-7 min-[360px]:w-8 sm:w-10 h-9 sm:h-10 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#159447]/30 cursor-pointer shrink-0 ${
                currentPage === page
                  ? 'bg-[#159447] text-white shadow-md shadow-green-200 scale-105'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-[#159447] hover:text-[#159447]'
              }`}
            >
              {page}
            </button>
          )
        )}
      </div>

      <button
        type="button"
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage === totalPages}
        aria-label="Halaman berikutnya"
        className={`flex items-center justify-center rounded-xl w-8 min-[360px]:w-9 sm:w-auto sm:px-4 h-9 sm:h-10 text-sm font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#159447]/30 shrink-0 ${
          currentPage === totalPages
            ? 'cursor-not-allowed bg-slate-100 text-slate-400'
            : 'bg-[#159447] text-white hover:bg-[#127a3a] shadow-sm shadow-green-200 cursor-pointer'
        }`}
      >
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  )
}
