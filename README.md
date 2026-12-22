# date-season-app

Curated date "seasons" for couples: themed date nights hidden behind cryptic clues, planned from real local data.

## engine/

The curation engine (Node 22, no dependencies).

Pipeline: venue data (DataForSEO / Google Maps) + real dated events (SeatGeek, Google Events incl. Eventbrite, Ticketmaster)
-> hard filters in code -> shortlist -> Claude drafts the season -> code validator -> human review -> calendar files.

```bash
cd engine
npm run shortlist -- profiles/woodlands.json   # build shortlists (needs DataForSEO + Firecrawl access)
npm run validate -- profiles/woodlands.json    # check out/<id>/draft.json, write report.md + .ics
node --test test/engine.test.js                # unit tests
```

Environment variables (production): `FIRECRAWL_API_KEY`, `TICKETMASTER_API_KEY` (optional), `AI_GATEWAY_API_KEY` or `ANTHROPIC_API_KEY`, DataForSEO login.
Eventbrite has had no public event search since 2020; its events arrive through Google Events.

Gate (Dec 28): at least 90% of planned dates real, open and worth doing across a suburb, a small town and a big city.
Current: 12/12 dates pass across The Woodlands, Fredericksburg, Chicago and a hard-mode Woodlands profile.
