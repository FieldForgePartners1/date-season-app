# Moving from mallowdates.com to meetmallow.com

Wes chose and registered meetmallow.com on 2026-12-26. It went live the same day: meetmallow.com is the
address in use, and mallowdates.com only forwards public pages and keeps old private links working. Still to do: Google
Search Console (add both domains, submit the sitemap, then Change of Address).

## What happens to people already using Mallow

| Thing | After the move |
| --- | --- |
| Private links (`/p`, `/s`, `/m`), printed gift-card QR codes | Keep working on mallowdates.com, without forwarding |
| Calendar subscriptions (`/cal`) | Keep updating from mallowdates.com. Not every calendar app follows a forward, so we don't use one |
| Phone reminders | Keep arriving. They belong to the address they were turned on at |
| Home Screen icon | Keeps opening the same plan. The old picture stays until they add it again |
| Signed-in people | Sign in once more on the new address. Their plans are still there |
| "Welcome back" and a half-finished signup | Saved in the browser per address, so they don't carry over. "Find my dates" and sign-in do |
| Public pages (home, start, meet, pricing, privacy, terms) | Forward to the same page on meetmallow.com |

Because of this, **mallowdates.com must stay registered and attached to the Vercel project**. If it lapses, whoever buys
it receives every old private link and all mail to toast@mallowdates.com.

## Steps, in order

1. Turn auto-renew on for both domains.
2. At Namecheap, delete the default "URL Redirect" record on `@` for meetmallow.com. It adds a second address
   (192.64.119.88) beside Vercel's, so some visits would land on a parking page. Only the dashboard can remove it.
3. Open a private link on meetmallow.com and check it loads with a valid certificate. Leave `mallowdates.com` as it is in
   Vercel: do **not** set a redirect on it there, because that would also forward private links. The app forwards the
   public pages itself.
4. Email, before changing the sender: set up forwarding for toast@meetmallow.com at Namecheap (sending is already
   verified in SendGrid, and a DMARC record is in place). Send a sign-in email to Gmail and Outlook and check it isn't in spam:
   the new domain has no sending history.
5. Vercel production settings, then redeploy: `SITE_URL=https://meetmallow.com`, `NEXT_PUBLIC_SITE=meetmallow.com`.
   This starts the forwarding, and points sign-in emails, the sitemap and sharing images at the new address.
6. Only after step 4 passes, and redeploy: `MAIL_FROM=Mallow <toast@meetmallow.com>`, `CONTACT_EMAIL=toast@meetmallow.com`,
   `DEV_EMAIL=toast@meetmallow.com`. Keep toast@mallowdates.com forwarding.
7. Point the two old `*.vercel.app` redirects at meetmallow.com.
8. Search: add meetmallow.com to Google Search Console, submit its sitemap, and use Change of Address from the old property.

## Check afterwards

- An existing `/s/`, `/p/` and `/m/` link opens on mallowdates.com without changing address.
- `mallowdates.com/pricing` lands on `meetmallow.com/pricing`.
- Sign-in works end to end on the new address, and a reminder arrives on a phone subscribed before the move.

## Undo

Set `SITE_URL` back and redeploy. Both addresses still serve the app. Browsers may remember the forward for people who
already followed it, so meetmallow.com has to stay attached.

The calendar event id in `web/lib/meet.js` keeps `@mallowdates.com` for good. It is never shown, and changing it would
duplicate events people already saved.
