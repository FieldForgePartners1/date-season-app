// Runs once a day (web/vercel.json). Vercel sends "Authorization: Bearer $CRON_SECRET". Answers with counts only.
import { backUpPlans, alertIfWrong, vault } from '../../../../lib/backup.js';
import { json } from '../../../../lib/http.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, 401);
  const report = vault ? await backUpPlans().catch((e) => ({ error: e?.name ?? 'Error' })) : { error: 'BACKUP_BLOB_READ_WRITE_TOKEN is not set.' };
  console.log('backup', JSON.stringify(report));
  await alertIfWrong(report);
  return json(report, report.error || report.errors || report.missing ? 500 : 200);
}
