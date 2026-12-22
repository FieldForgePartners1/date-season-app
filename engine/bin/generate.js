#!/usr/bin/env node
// Usage: node bin/generate.js profiles/woodlands.json [more...]
// Needs ONE of:
//   ANTHROPIC_API_KEY            -> calls api.anthropic.com directly
//   AI_GATEWAY_API_KEY           -> calls Vercel AI Gateway (OpenAI-compatible endpoint)
// Optional: MODEL (default claude-sonnet-5-6), MAX_ATTEMPTS (default 2).
// Reads out/<id>/request.json, writes out/<id>/draft.json. If the draft fails validation,
// it sends the errors back once and asks for a corrected draft (the "regenerate on failure" step).

import { readFileSync, writeFileSync } from 'node:fs';
import { validateSeason } from '../src/validate.js';

const MODEL = process.env.MODEL || 'claude-sonnet-5-6';
const MAX_ATTEMPTS = Number(process.env.MAX_ATTEMPTS || 2);

async function complete(system, messages) {
  if (process.env.ANTHROPIC_API_KEY) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 8000, system, messages }),
    });
    if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}: ${await res.text()}`);
    const j = await res.json();
    return j.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  }
  if (process.env.AI_GATEWAY_API_KEY) {
    const gatewayModel = 'anthropic/' + MODEL.replace(/^claude-(\w+)-(\d+)-(\d+)$/, 'claude-$1-$2.$3');
    const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.AI_GATEWAY_API_KEY}` },
      body: JSON.stringify({ model: gatewayModel, max_tokens: 8000, messages: [{ role: 'system', content: system }, ...messages] }),
    });
    if (!res.ok) throw new Error(`Gateway HTTP ${res.status}: ${await res.text()}`);
    const j = await res.json();
    return j.choices[0].message.content;
  }
  throw new Error('Set ANTHROPIC_API_KEY or AI_GATEWAY_API_KEY.');
}

function parse(raw) {
  const s = raw.indexOf('{');
  const e = raw.lastIndexOf('}');
  return JSON.parse(raw.slice(s, e + 1));
}

for (const f of process.argv.slice(2)) {
  const profile = JSON.parse(readFileSync(f, 'utf8'));
  const dir = `out/${profile.id}`;
  const shortlist = JSON.parse(readFileSync(`${dir}/shortlist.json`, 'utf8'));
  const { system, user } = JSON.parse(readFileSync(`${dir}/request.json`, 'utf8'));
  const messages = [{ role: 'user', content: user }];
  let raw = '';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    raw = await complete(system, messages);
    let errors;
    try {
      const results = validateSeason(profile, shortlist, parse(raw));
      errors = results.flatMap((r) => r.errors.map((e) => `${r.date}: ${e}`));
    } catch (e) {
      errors = [`reply was not valid JSON: ${e.message}`];
    }
    console.log(`${profile.id} attempt ${attempt}: ${errors.length} errors`);
    if (errors.length === 0) break;
    messages.push({ role: 'assistant', content: raw });
    messages.push({ role: 'user', content: `The validator rejected this draft:\n- ${errors.join('\n- ')}\nReturn the full corrected JSON only.` });
  }
  let out = raw;
  try { out = JSON.stringify({ shortlistVersion: shortlist.version, ...parse(raw) }); } catch { /* keep raw; validator reports it */ }
  writeFileSync(`${dir}/draft.json`, out);
}
