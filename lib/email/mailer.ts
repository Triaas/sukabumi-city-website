import nodemailer from 'nodemailer';

export interface SendPasswordResetEmailInput {
  to: string;
  recipientName: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  mode: 'smtp' | 'console';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || '';
  const port = Number(process.env.SMTP_PORT) || 587;
  const secureEnv = process.env.SMTP_SECURE?.trim().toLowerCase();
  const secure =
    secureEnv === 'true' || (secureEnv !== 'false' && port === 465);
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  const from =
    process.env.SMTP_FROM?.trim() ||
    (user
      ? `Portal Kota Sukabumi <${user}>`
      : 'Portal Kota Sukabumi <noreply@sukabumikota.go.id>');

  return { host, port, secure, user, pass, from };
}

export async function sendPasswordResetEmail(
  input: SendPasswordResetEmailInput
): Promise<EmailDeliveryResult> {
  const { to, recipientName, resetUrl, expiresInMinutes } = input;
  const smtp = getSmtpConfig();

  if (!smtp.host) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(
        [
          '[DEV] Permintaan reset kata sandi (SMTP belum diatur)',
          `Penerima : ${recipientName} <${to}>`,
          `Berlaku  : ${expiresInMinutes} menit`,
          `Tautan   : ${resetUrl}`,
        ].join('\n')
      );
      return { delivered: true, mode: 'console' };
    }

    throw new Error(
      'Variabel lingkungan SMTP_HOST belum diatur pada server produksi.'
    );
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    ...(smtp.user && smtp.pass
      ? { auth: { user: smtp.user, pass: smtp.pass } }
      : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  const safeName = escapeHtml(recipientName || 'Pengelola Portal');
  const safeUrl = escapeHtml(resetUrl);

  const textBody = [
    `Halo ${recipientName || 'Pengelola Portal'},`,
    '',
    'Kami menerima permintaan untuk mengatur ulang kata sandi akun Portal Pengelola Pemerintah Kota Sukabumi.',
    '',
    `Buka tautan berikut untuk membuat kata sandi baru (berlaku selama ${expiresInMinutes} menit dan hanya dapat digunakan satu kali):`,
    resetUrl,
    '',
    'Jika Anda tidak mengajukan permintaan ini, abaikan email ini. Kata sandi akun Anda tidak akan berubah.',
    '',
    'Diskominfo Kota Sukabumi',
  ].join('\n');

  const htmlBody = `<!DOCTYPE html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Atur Ulang Kata Sandi</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#f4f7f6;font-family:Arial,Helvetica,sans-serif;color:#172135;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="height:6px;background-color:#159447;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#566276;">Pemerintah Kota Sukabumi</p>
          <h1 style="margin:0 0 18px;font-size:20px;line-height:1.35;color:#172135;">Atur Ulang Kata Sandi</h1>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#172135;">Halo ${safeName},</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">
            Kami menerima permintaan untuk mengatur ulang kata sandi akun Portal Pengelola Anda. Klik tombol di bawah untuk membuat kata sandi baru. Tautan ini berlaku selama <strong>${expiresInMinutes} menit</strong> dan hanya dapat digunakan satu kali.
          </p>
          <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 20px;">
            <tr>
              <td style="border-radius:10px;background-color:#12803d;">
                <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                  Buat Kata Sandi Baru
                </a>
              </td>
            </tr>
          </table>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#566276;">
            Jika tombol tidak berfungsi, salin dan buka alamat berikut di browser Anda:
          </p>
          <p style="margin:0 0 20px;font-size:12px;line-height:1.5;word-break:break-all;color:#12803d;">
            <a href="${safeUrl}" style="color:#12803d;text-decoration:underline;">${safeUrl}</a>
          </p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
          <p style="margin:0;font-size:12px;line-height:1.6;color:#566276;">
            Jika Anda tidak mengajukan permintaan ini, abaikan email ini. Kata sandi akun Anda tetap aman dan tidak berubah.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#566276;">
          Diskominfo Kota Sukabumi
        </td>
      </tr>
    </table>
  </body>
</html>`;

  await transporter.sendMail({
    from: smtp.from,
    to,
    subject: 'Atur Ulang Kata Sandi Portal Pengelola Kota Sukabumi',
    text: textBody,
    html: htmlBody,
  });

  return { delivered: true, mode: 'smtp' };
}
