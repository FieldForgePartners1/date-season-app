// Sending web push. Used by the reminder job, and to send a test the moment someone turns reminders on,
// so "on" is something they saw happen and not just our word.
import * as webpushModule from 'web-push';
const webpush = webpushModule.default ?? webpushModule;

// web-push's sendNotification with our keys, or null when no keys are set.
export function pushSender() {
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject = 'mailto:reminders@example.invalid' } = process.env;
  if (!pub || !priv) return null;
  webpush.setVapidDetails(subject, pub, priv);
  return (sub, payload, options = {}) => webpush.sendNotification(sub, payload, { TTL: 6 * 3600, urgency: 'normal', ...options });
}

// The browsers' own push services. The address comes from the visitor's browser and a test is sent on request, so
// nothing else is called.
const SERVICES = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

// True when the push service accepted the test. That isn't proof the phone showed it, so the page asks them to look.
export async function sendTest(subscription, { url, body, send = pushSender() }) {
  try {
    if (!send || !SERVICES.test(new URL(subscription.endpoint).hostname)) return false;
    await send({ endpoint: subscription.endpoint, keys: subscription.keys }, JSON.stringify({ title: 'Reminders are on', body, url }), { TTL: 300, urgency: 'high', timeout: 8000 });
    return true;
  } catch (e) { console.error('test reminder', e?.statusCode ?? e?.message); return false; }
}
