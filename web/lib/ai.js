// Which model writes the clues. Explicit keys win; on Vercel with neither, the project's own
// identity token (OIDC) authenticates to the AI Gateway, so no key is stored anywhere.
import { completionFromEnv } from '@date-season/engine';
import { getVercelOidcToken } from '@vercel/oidc';

export const aiConfigured = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.ANTHROPIC_API_KEY || process.env.VERCEL);

export function completion() {
  const direct = completionFromEnv();
  if (direct) return direct;
  if (!process.env.VERCEL) return null;
  return async (system, messages) => {
    const token = await getVercelOidcToken();
    return completionFromEnv({ ...process.env, AI_GATEWAY_API_KEY: token })(system, messages);
  };
}
