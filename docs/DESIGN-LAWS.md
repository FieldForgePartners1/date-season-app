# Design laws

The standing rules for every MallowDates page. The test is always the same: **does the person know what to do next?**
Looking prettier comes second. These are rules of thumb, not proof: nothing here has been measured against real users.

When two rules conflict: knowing what to do next wins, then never hiding something needed for a decision, then looking simpler.

Styles that exist to follow these laws are in `web/app/design-laws.css`, loaded after `globals.css`.

| Law | Rule here | Where it lives |
| --- | --- | --- |
| Von Restorff | One filled `.btn` per view. Everything else is `.btn.ghost` or `.linkish`. In a list of things to send or do, only the next one is filled. | `.btn`, `GuestLink` |
| Similarity | Same action, same words, same look. "Plan a date" is always called that. | home page |
| Proximity | Space comes from the parent `.stack` gap, never from margins on children. | `.stack` in `globals.css` |
| Uniform connectedness | Things done in order are joined by a line: stops, clue steps, how it works. | `.stop`, `.pstop`, `.ladder`, `.meet-stops`, `.steps.big` |
| Serial position | First on the page is what they came for: tonight's clue, the link to send, the question left to answer. Past dates go under "Already behind you". | `SeasonClient`, `MeetClient` `After` |
| Occam's razor | One control per job. One confirmation per action. | `ConfirmDialog` |
| Progressive disclosure | Fold detail, but keep title, count and status showing. Anything that points at folded content opens it. | `PlannerDate` `show`, `GiftCard` |
| Paradox of the active user | One sentence under a title. The rest goes behind "How this works". | `/meet` |
| Tesler | The app does the work it can: open the right date, scroll to the link, copy the message. | `PlannerClient` |
| Peak-end | After finishing: say what happened, what's next, and put it where they are looking. An error shows next to the button that caused it. | approve bar, share card |

## Confirming something that can't be undone

Use `ConfirmDialog`. It says what is lost, names the action on the button, and starts on Cancel. Never use
`window.confirm`, and never add a second confirmation. The server must also refuse without the confirmation
(`{"confirm": "delete"}`, `{"confirm": "start-over"}`). If it can be put back, like removing a date, don't confirm at all.

## Never

- Fake urgency, invented percentages or made-up deadlines.
- Hide an error, a date that needs a fix, a weather warning, or anything waiting on the reader.
- Preselect anything that emails, publishes or spends.
- Say "Copied" or "Saved" before it is true. Use `useCopy`.
- Change data or permissions as part of a design pass.

Wording rules (what we never promise) are in [BUYER-INTELLIGENCE.md](BUYER-INTELLIGENCE.md).
