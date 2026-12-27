# Backups of plans

Every day at 09:20 UTC (3:20 or 4:20 AM Central) `/api/cron/backup` copies every plan from the live Blob store
(`BLOB_READ_WRITE_TOKEN`) to a second private one (`BACKUP_BLOB_READ_WRITE_TOKEN`), as `plans/<id>/<day>.json`.
It then reads each copy back, restores it in memory, opens it through both private links and compares it with the live
plan. The code is `web/lib/backup.js`.

- **Is it working?** `/team` shows when plans were last copied. If a run finds a problem it emails `DEV_EMAIL`. If the
  job never starts, no email goes out, so look at `/team`.
- **Copies erase themselves** about two weeks after they were made.
- **Deleting a plan deletes its copies.** Always delete from the plan page. A plan removed by hand in the Vercel
  dashboard keeps its copies, and the next run reports it as lost.
- **Not covered:** photos, videos, captions, "Pick a spot for us" links, and changes made since the last copy. A
  restored plan shows the photos that still exist, without captions, and none are shared with the team.
- **Same Vercel account.** This protects against a bug, a bad deploy or a deleted store, not against losing the account.

## Put plans back

Put both tokens in the shell (Vercel dashboard, Storage, each store's settings). Never paste them into a file in this
repository, which is public. Then, from `web/`:

```bash
node scripts/restore-plans.mjs                 # what would come back; changes nothing
node scripts/restore-plans.mjs --write         # restore every plan missing from the live site
node scripts/restore-plans.mjs --id <id> --day 2027-01-05 --replace --write   # roll one plan back to that day
```

Links, sign-ins and reminders work again as soon as a plan is back. If the whole live store was deleted, create a new
private Blob store first, connect it to the project, redeploy, and use its token.
