'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const digest =
    error instanceof Error && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : null;

  useEffect(() => {
    console.error('Unhandled global application error:', error);
  }, [error]);

  return (
    <html lang="id">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Gangguan Layanan | Pemerintah Kota Sukabumi</title>
      </head>
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#ffffff',
          color: '#172135',
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <div
          aria-hidden="true"
          style={{ height: '3px', width: '100%', backgroundColor: '#159447' }}
        />

        <main
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '48px 20px',
          }}
        >
          <div style={{ maxWidth: '520px', width: '100%', textAlign: 'center' }}>
            <img
              src="/images/Lambang_Kota_Sukabumi.png"
              alt="Lambang Pemerintah Kota Sukabumi"
              width={56}
              height={56}
              fetchPriority="high"
              style={{
                width: '56px',
                height: '56px',
                objectFit: 'contain',
                display: 'block',
                margin: '0 auto',
              }}
            />

            <p
              style={{
                marginTop: '20px',
                marginBottom: '8px',
                fontSize: '12px',
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#12803d',
              }}
            >
              Gangguan Layanan Sementara
            </p>

            <h1
              style={{
                margin: 0,
                fontSize: 'clamp(1.5rem, 4vw, 2rem)',
                fontWeight: 700,
                lineHeight: 1.2,
                color: '#172135',
              }}
            >
              Terjadi Kendala Pada Portal
            </h1>

            <p
              style={{
                marginTop: '14px',
                marginBottom: 0,
                fontSize: '15px',
                lineHeight: 1.6,
                color: '#566276',
              }}
            >
              Sistem mengalami kendala tak terduga saat memuat halaman utama.
              Silakan muat ulang halaman atau kembali ke beranda.
            </p>

            {digest && (
              <p
                style={{
                  marginTop: '12px',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  color: '#566276',
                }}
              >
                Kode referensi: {digest}
              </p>
            )}

            <div
              style={{
                marginTop: '28px',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '12px',
                justifyContent: 'center',
              }}
            >
              <button
                type="button"
                onClick={() => retry()}
                style={{
                  minHeight: '44px',
                  padding: '10px 20px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: '#12803d',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Coba Muat Ulang
              </button>

              <a
                href="/"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '44px',
                  padding: '10px 20px',
                  borderRadius: '12px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#172135',
                  fontSize: '14px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  cursor: 'pointer',
                }}
              >
                Kembali ke Beranda
              </a>
            </div>
          </div>
        </main>

        <footer
          style={{
            borderTop: '1px solid #f1f5f9',
            padding: '20px',
            textAlign: 'center',
            fontSize: '12px',
            color: '#566276',
          }}
        >
          Dinas Komunikasi dan Informatika Kota Sukabumi
        </footer>
      </body>
    </html>
  );
}
