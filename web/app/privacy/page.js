import Brand from '../../components/Brand';
import SiteFooter from '../../components/SiteFooter';

export const metadata = { title: 'Privacy · Mallow', description: 'What Mallow collects during the pilot, why, and how to delete it.', robots: { index: true } };

// Plain-language and specific to how the code works today. Update it whenever data handling changes.
export default function Privacy() {
  return (
    <main className="wrap narrow stack prose" id="main">
      <header className="topbar"><Brand /></header>
      <h1>Privacy</h1>
      <p className="muted">Mallow is a small private pilot. This page says what we collect, what it’s for, and who else touches it. Last updated December 2026.</p>

      <h2>Your location</h2>
      <p>You type a town or city. We look it up with Open-Meteo’s geocoder to get its rough center, time zone and weather. We never ask for your device’s GPS location and never track where you go. Places and events are found near that town center.</p>

      <h2>What you write</h2>
      <p>Your answers in the sign-up (interests, things to avoid, inside jokes, anything in the free-text boxes) and what you type to Ask Mallow are sent to an AI model (Anthropic’s Claude, through Vercel’s AI Gateway) to write your plan and clues. <strong>Your names are never sent to the AI.</strong> Please don’t put anything in a free-text box you wouldn’t want stored with your plan.</p>

      <h2>Voice input</h2>
      <p>The microphone button uses your browser’s own speech recognition. Mallow never receives or stores audio, only the text that appears in the box. Some browsers (for example Chrome) send the audio to their maker’s servers to turn it into text; that’s between you and your browser.</p>

      <h2>Your email</h2>
      <p>If you save your plan or sign in, we keep your email to send sign-in links, reminders and the plan itself. Email is sent through Twilio SendGrid. We don’t send marketing and we don’t sell or share your email.</p>

      <h2>Photos and feedback</h2>
      <p>Photos you upload during a date are stored privately with your plan (on Vercel Blob storage) and shown only on your plan’s pages. Feedback you send comes to our inbox. We only quote you on the site if you say yes.</p>

      <h2>Your plan’s links</h2>
      <p>Plans live at private links. Anyone with a link can open it, so share it only with your partner. Plan pages are kept out of search engines.</p>

      <h2>Deleting</h2>
      <p>You can delete your dates from your plan page, which removes the plan and its photos. Or email <a href="mailto:toast@mallowdates.com">toast@mallowdates.com</a> and we’ll do it for you.</p>
      <SiteFooter />
    </main>
  );
}
