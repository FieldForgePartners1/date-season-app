# date-season-app

Curated date "seasons" for couples: themed date nights hidden behind cryptic clues, planned from real local data.

## What's here

- `web/`: the app (Next.js). Signup wizard, planner dashboard, the couple's themed season page, calendar files.
- `engine/`: the curation engine (Node 22, no dependencies). Real venues (DataForSEO / Google Maps), real dated
  events (SeatGeek, Google Events incl. Eventbrite, Ticketmaster), weather (Open-Meteo), hard rules in code,
  Claude writes the clues, a validator checks every stop.

## How a season works

1. **Signup** (`/start`): who plans (A: one partner surprised, B: both surprised), town, travel limits and an
   optional day trip, dates, budget and what you'll pay for, interests, inside-joke keywords, puzzle difficulty, tone, and a theme they pick themselves.
2. **Generate**: town -> coordinates and time zone; forecast for dates within 16 days (wet days lose outdoor stops);
   shortlist of open, well-rated, nearby places and real shows; Claude drafts; the validator rejects anything
   invented, closed, too far, after dark, leaking the answer, or missing tickets, and the AI gets one retry with the errors.
3. **Planner review** (`/p/<secret>`): every stop, answer and booking task (mode A), or status only (mode B).
   Only dates that pass every check can be shared.
4. **Couple** (`/s/<secret>`): solve the opener, then each date's clues arrive one by one (times in `web/lib/schedule.js`). The answer box opens with the last one. The right word
   opens the first stop; hints cost 2 points; challenges earn points. Answers and venues never reach the browser early.
   On the date, stops open one at a time (`web/lib/steps.js`): the place, then its one thing to do on "We're here" or
   around the planned arrival, then the next stop on "What's next?", never by the clock. Everything shows once it's over.
5. **Calendar**: couple version ("somewhere secret") and planner version (places, bookings), DST-correct.

### Reminders
Each partner can tap **Nudge this phone** on the couple page. They then get a push at 6pm the evening before each
date, when each clue opens, and at each stop with its one thing to do (local time). The text never gives away a clue,
an answer or a stop they haven't opened. A Vercel cron job
(`web/vercel.json`, every 15 minutes) sends them; it needs `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
and `CRON_SECRET`. On iPhone, push works only after the season is added to the Home Screen (iOS 16.4+); the page
walks people through it.

### Guess-offs
Each date gets one question about the area and one about that day in history. They are written alongside the clues from
Wikipedia articles, and every answer must be quoted from the article and confirmed by a second read (`web/lib/localFacts.js`).
Dates without one fall back to a distance from their town, then to `web/lib/guessBank.js`. Needs `FIRECRAWL_API_KEY`.

### Themes
People pick one of four themes on the last signup step; it never follows the calendar. Besides the look, a theme changes
the clue writer's style (`clues` and `play` in `engine/src/themes.js`) and adds, to every date: a game for the whole day, a
third guess-off at the last stop, and a fact with the first clue. One date per plan gets the theme's own coded message
(`THEME_CODES` in `web/lib/cipher.js`). Questions and facts are written per plan from Wikipedia and checked like the
guess-offs, with a checked spare set in `web/lib/themeData.js`. `web/lib/themed.js` saves it all on the date, for plans made
since 2026-12-28 only (`season.themed`). A theme also has a `twist` for warm and cold days (`engine/src/climate.js`: the
forecast, or an estimate from latitude and month) and leans toward recipes and places that suit it
(`engine/src/nudge.js`). That is only ever an order of preference among places that passed every rule. After the last date, both pages offer the themes those people haven't had.

### A second plan for the same people
Signup asks "Same people as last time?". When they pick an earlier plan, `web/lib/learn.js` hands the new one what they
rated, where they went, every answer they've had and the kinds of date in the last plan. An old answer gets a new puzzle
(`engine/src/answers.js`), and last time's kinds of date wait until every other kind has been tried (`lastTime` in
`engine/src/taste.js`). Both give way before a date would be lost: a small town can repeat a kind of date. Without that
pick, or without the earlier plan's link on the device or account, the new plan starts fresh.

### Backups
Once a day every plan is copied to a second private Blob store, and each copy is test-restored. How it works and how
to put plans back: [docs/BACKUPS.md](docs/BACKUPS.md).

## Run it

```bash
npm install
cp .env.example web/.env.local   # fill in what you have
npm run dev                      # http://localhost:3000
npm test                         # engine + app logic
```

Without an AI key, the planner page offers a paste-in box for the draft (development only).
Without Supabase settings, seasons are saved as files in `web/.data` (development only).
Engine scripts: `cd engine && npm run shortlist -- profiles/woodlands.json` / `npm run validate -- ...`.

## Production checklist

- Supabase project: run `web/supabase/schema.sql`, set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
- Vercel: set `AI_GATEWAY_API_KEY`, `FIRECRAWL_API_KEY`, `DATAFORSEO_LOGIN`/`DATAFORSEO_PASSWORD`,
  `TICKETMASTER_API_KEY` (optional), `ENGINE_CACHE_DIR=/tmp/engine-cache`.
- Not built yet: payments, email/push reminders, accounts (links are secret URLs), a 48-hour re-check
  of hours, weather and show availability before each date.
