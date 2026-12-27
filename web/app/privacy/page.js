import { publicPage, crumbs } from '../../lib/seo.js';
import JsonLd from '../../components/JsonLd';
import SiteHeader from '../../components/SiteHeader';
import SiteFooter from '../../components/SiteFooter';
import { CONTACT_EMAIL } from '../../lib/site.js';

export const metadata = publicPage({ path: '/privacy', title: 'Privacy · Mallow', description: 'What Mallow collects during the pilot, why, and how to delete it.' });

// Plain-language and specific to how the code works today. Update it whenever data handling changes.
export default function Privacy() {
  return (
    <main className="wrap narrow stack prose" id="main">
      <JsonLd data={crumbs('/privacy', 'Privacy')} />
      <SiteHeader />
      <h1>Privacy</h1>
      <p className="muted">Mallow is a small private pilot. This page says what we collect, what it’s for, and who else touches it. Last updated December 2026.</p>

      <h2>Your location</h2>
      <p>You type a city and state, or a ZIP code. We look it up with Open-Meteo’s geocoder to get its rough center, time zone and weather. If Open-Meteo doesn’t answer, we ask Firecrawl’s copy of the same service instead, which means the town you typed is sent to Firecrawl. We never ask for your device’s GPS location and never track where you go. Places and events are found near that town center.</p>

      <h2>What you write</h2>
      <p>Your answers in the sign-up (interests, things to avoid, inside jokes, anything in the free-text boxes) and what you type to Ask Mallow are sent to an AI model (Anthropic’s Claude, through Vercel’s AI Gateway) to write your plan and clues. <strong>Your names are never sent to the AI.</strong> Please don’t put anything in a free-text box you wouldn’t want stored with your plan.</p>

      <h2>Voice input</h2>
      <p>The microphone button uses your browser’s own speech recognition. Mallow never receives or stores audio, only the text that appears in the box. Some browsers (for example Chrome) send the audio to their maker’s servers to turn it into text; that’s between you and your browser.</p>

      <h2>Your email</h2>
      <p>If you save your plan or sign in, we keep your email to send sign-in links, reminders and the plan itself. Email is sent through Twilio SendGrid. We don’t send marketing and we don’t sell or share your email.</p>

      <h2>Pick a spot for us</h2>
      <p>On a “Pick a spot for us” link, the person who starts types where to meet (a city and state or a ZIP code), how far from there is fine, and what to spend per person. The person they invite sees all three and isn’t asked for a location or a budget. Each person can add what they’re in the mood for and a first name. The other person sees your first name and the place Mallow picked. We look the town or ZIP up to its rough center, the same way as above, and never ask for a street address.</p>
      <p>Links made before this change asked both people for their own town, travel limit and budget. Those stay private: the other person never sees them.</p>
      <p>To find places, we send DataForSEO the center of the place you chose (on older links, the point halfway between your two towns), how far to look, and the kind of place to look for. It sends back public Google Maps listings. Nothing else about either of you is sent.</p>
      <p><strong>The follow-up email.</strong> If you ask for a nudge after you meet, we keep your email address only to send one email, through Twilio SendGrid, asking how it went. We delete the address once that email is sent, once you answer “Did you meet?” yourself, or if it couldn’t go out within three days of your meet. You can remove it sooner on your page. The other person never sees it, and we never use it for anything else.</p>
      <p><strong>The survey.</strong> Your “How’s Mallow?” rating and comment are saved with the link. Comments, and ratings of 3 or lower, are also emailed to our team inbox.</p>
      <p><strong>Deleting.</strong> A link and what each person entered stay until you ask us to delete them. Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with your link.</p>

      <h2>Homepage visits</h2>
      <p>We count visits to the homepage, which button people press, and whether that visit ended in a plan. It’s tied to a random number that your browser forgets when you close the tab. We don’t use cookies for this, don’t save your IP address or name with it, and don’t link it to your plan.</p>

      <h2>Photos and feedback</h2>
      <p>Photos you upload during a date are stored privately with your plan (on Vercel Blob storage) and shown only on your plan’s pages. If you share one to an app like Instagram, that app’s own rules apply to the copy you post. Feedback you send comes to our inbox. We only quote you on the site if you say yes.</p>

      <h2>Children</h2>
      <p>Mallow is for adults to set up, and family plans are coming soon. Until then, please don’t use Mallow to plan for children, or type a child’s name or details anywhere. If you made a family plan before we paused them, it still works. For those, we hold the age range of the youngest person and, if anyone is under 13, only how many people are coming, not the children’s names. Photos on plans with anyone under 18 can’t be shared with our team. If you think a child has given us information, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we’ll delete it.</p>

      <h2>Learning what you like</h2>
      <p>When you start a new plan, we check whether this phone or your account already has one, and ask if it’s for the same people. If you say yes, the new plan gets a copy of which kinds of dates you rated “More of this” or “Less of this”, which kinds you’ve done, and which places you’ve been. It doesn’t copy your clues, photos or notes. If you don’t pick them, nothing carries over, so what you like with a partner never shapes a plan with a friend. Your ratings, and which nearby places you’ve already been to, are sent to the AI with the rest of your answers. The copy stays with the new plan until you delete that plan.</p>

      <h2>Your plan’s links</h2>
      <p>Plans live at private links. Anyone with a link can open it, so share it only with the people coming. Plan pages are kept out of search engines.</p>

      <h2>Backups</h2>
      <p>Once a day we copy your plan to a second private store on Vercel, so we can put it back if something breaks. Each copy is erased after about two weeks, so something you change in your plan can stay in an older copy until then. Photos, videos and their captions aren’t copied. If you delete one, it’s gone, so save the ones you love to your phone. “Pick a spot for us” links aren’t copied either.</p>

      <h2>Deleting</h2>
      <p>You can delete your dates from your plan page, which removes the plan, its photos and any backup copies of the plan for good. Or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we’ll do it for you.</p>
      <SiteFooter />
    </main>
  );
}
