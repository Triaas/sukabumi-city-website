function SukabumiNotFoundIllustration() {
  return (
    <svg
      viewBox="0 0 380 192"
      width={380}
      height={192}
      aria-hidden="true"
      focusable="false"
      className="w-full max-w-[300px] sm:max-w-[356px] md:max-w-[380px] h-auto mx-auto select-none"
    >
      {/* Kabut awan minimalis di kiri dan kanan */}
      <g fill="#f1f5f3">
        <rect x="18" y="46" width="54" height="8" rx="4" />
        <rect x="36" y="60" width="44" height="7" rx="3.5" />
        <rect x="306" y="54" width="50" height="8" rx="4" />
        <rect x="294" y="68" width="36" height="7" rx="3.5" />
      </g>

      {/* Siluet halus Gunung Gede Pangrango sebagai latar geografis Kota Sukabumi */}
      <path d="M 48 178 L 116 96 L 166 154 L 182 178 Z" fill="#f1f5f3" />
      <path d="M 134 178 L 222 72 L 298 178 Z" fill="#e8efec" />
      <path
        d="M 222 72 L 204 94 L 214 91 L 222 97 L 231 90 L 239 95 Z"
        fill="#ffffff"
        fillOpacity="0.72"
      />
      <path d="M 254 178 L 308 118 L 352 178 Z" fill="#f2f6f4" />

      {/* Tiang penanda dan alas tumpuan arsitektural */}
      <rect
        x="185"
        y="114"
        width="10"
        height="58"
        fill="#64748b"
        stroke="#172135"
        strokeWidth="1.75"
      />
      <rect x="187.25" y="116" width="2.25" height="54" fill="#94a3b8" />
      <path
        d="M 178 178 L 181 171 L 199 171 L 202 178 Z"
        fill="#475569"
        stroke="#172135"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />

      {/* Plakat penanda resmi hijau Kota Sukabumi dengan sudut chamfer */}
      <path
        d="M 120 22 H 260 L 272 34 V 104 L 260 116 H 120 L 108 104 V 34 Z"
        fill="#12803d"
        stroke="#172135"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M 123 28 H 257 L 266 37 V 101 L 257 110 H 123 L 114 101 V 37 Z"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.88"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />

      {/* Pin aksen emas simetris di atas dan bawah angka */}
      <circle cx="190" cy="36" r="2.25" fill="#e5c158" />
      <circle cx="190" cy="102" r="2.25" fill="#e5c158" />

      <text
        x="190"
        y="70"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#ffffff"
        fontSize="42"
        fontWeight="700"
        letterSpacing="3"
        style={{
          fontFamily: 'var(--font-sans), Inter, Arial, sans-serif',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        404
      </text>

      {/* Garis horizon dasar yang bersih dan simetris */}
      <g stroke="#172135" strokeWidth="1.75" strokeLinecap="round">
        <line x1="44" y1="178" x2="62" y2="178" />
        <line x1="70" y1="178" x2="73" y2="178" />
        <line x1="82" y1="178" x2="298" y2="178" />
        <line x1="307" y1="178" x2="310" y2="178" />
        <line x1="318" y1="178" x2="336" y2="178" />
      </g>
    </svg>
  );
}

export default function NotFoundView() {
  return (
    <div
      data-not-found-page="true"
      className="min-h-dvh w-full bg-white text-[#172135] flex flex-col justify-between"
    >
      <div className="h-[3px] w-full bg-[#159447] shrink-0" aria-hidden="true" />

      <main className="flex-1 w-full flex flex-col items-center justify-center px-5 py-12 sm:px-8 sm:py-16">
        <div className="w-full max-w-[540px] mx-auto text-center">
          <SukabumiNotFoundIllustration />

          <h1 className="mt-7 sm:mt-8 text-[1.75rem] sm:text-[2.125rem] md:text-[2.375rem] font-bold tracking-[-0.02em] text-[#172135] leading-[1.2]">
            Halaman Tidak Ditemukan
          </h1>

          <p className="mt-3.5 max-w-[46ch] mx-auto text-sm sm:text-[15px] md:text-base text-[#566276] leading-relaxed">
            Maaf, alamat yang Anda tuju tidak tersedia atau telah dipindahkan.
            Periksa kembali tautan yang dibuka.
          </p>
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
