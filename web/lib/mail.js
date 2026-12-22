// Sends email through Resend's HTTP API. Off unless RESEND_API_KEY and MAIL_FROM are set, so a server
// without a verified sending domain never tries (and the app hides the email option).
export const mailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export async function sendMail({ to, subject, text, html }) {
  if (!mailConfigured()) throw new Error('Email is not set up on this server.');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text, html }),
  });
  if (!res.ok) throw new Error(`Email failed (${res.status})`);
  return true;
}
