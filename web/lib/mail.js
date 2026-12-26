// Sends email through SendGrid (SENDGRID_API_KEY + MAIL_FROM, e.g. "Mallow <toast@mallowdates.com>").
// Resend (RESEND_API_KEY + MAIL_FROM) works as a fallback. With neither, email is off and the app
// quietly falls back to the email + 4-digit code flow.
import { CONTACT_EMAIL } from './site.js';

const sendgridOn = () => !!(process.env.SENDGRID_API_KEY && process.env.MAIL_FROM);
const resendOn = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
export const mailConfigured = () => sendgridOn() || resendOn();
export const DEV_EMAIL = () => process.env.DEV_EMAIL || CONTACT_EMAIL;

// "Mallow <toast@x.com>" -> { name, email }
const parseFrom = (f) => { const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(f); return m ? { name: m[1] || undefined, email: m[2] } : { email: f.trim() }; };

export async function sendMail({ to, subject, text, html, replyTo }) {
  if (sendgridOn()) {
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: parseFrom(process.env.MAIL_FROM),
        ...(replyTo && { reply_to: { email: replyTo } }),
        subject,
        content: [{ type: 'text/plain', value: text }, ...(html ? [{ type: 'text/html', value: html }] : [])],
        tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } }, // keep sign-in links clean
      }),
    });
    if (!res.ok) throw new Error(`SendGrid ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
    return true;
  }
  if (!resendOn()) throw new Error('Email is not set up on this server.');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text, html, ...(replyTo && { reply_to: replyTo }) }),
  });
  if (!res.ok) throw new Error(`Email failed (${res.status})`);
  return true;
}

// Pilot notes to the developer (feedback, "Tell the developer", quote opt-ins). Never blocks the user.
export async function notifyDeveloper(subject, text) {
  if (!mailConfigured()) return false;
  try { await sendMail({ to: DEV_EMAIL(), subject: `[Mallow] ${subject}`, text }); return true; } catch (e) { console.error('notifyDeveloper:', e.message); return false; }
}
