// Answers the same people had in earlier plans (profile.hadAnswers), and how a new plan stays clear of them.
// The clue writer is told which words are taken. This is the check that it listened.

// A plural counts as the same word.
const root = (w) => String(w ?? '').toUpperCase().replace(/[^A-Z]/g, '').replace(/(?<=..)S$/, '');
export const sameAnswer = (a, b) => !!root(a) && root(a) === root(b);
export const hadBefore = (word, had) => (had ?? []).some((x) => sameAnswer(x, word));

// Which puzzles need a new answer: 'opener' for the letter, else the date. An answer used twice in one plan counts.
export function repeatedAnswers(draft, had = []) {
  const seen = [...had], out = [];
  for (const [id, word] of [['opener', draft?.opener?.keyword], ...(draft?.dates ?? []).map((d) => [d.date, d.keyword])]) {
    if (hadBefore(word, seen)) out.push(id);
    else if (word) seen.push(word);
  }
  return out;
}

export const askFresh = (ids, had, draft) => {
  const taken = [...new Set([...had, draft.opener?.keyword, ...draft.dates.map((d) => d.keyword)].filter(Boolean))];
  return `Everything stays as it is except these puzzles, whose answers have been used before: ${ids.join(', ')}.
Write a brand new puzzle for each, with a different answer and a different idea behind it. Never use any of these words, or a plural or other form of one: ${taken.join(', ')}. Follow every rule.
Return ONLY JSON: {"puzzles":[{"for": string (exactly as written above), "teaser": string, "clue": string, "hint": string, "clueAnswer": string, "keyword": string}]}. For "opener", only "for", "teaser" and "keyword".`;
};

const text = (s) => (typeof s === 'string' && s.trim() ? s.trim() : null);
// The draft with one new puzzle in it, or null when the puzzle can't be used.
export function withPuzzle(draft, p) {
  const keyword = String(p?.keyword ?? '').toUpperCase().replace(/[^A-Z]/g, ''), teaser = text(p?.teaser);
  if (!keyword || !teaser) return null;
  if (p.for === 'opener') return { ...draft, opener: { ...draft.opener, teaser, keyword } };
  const clue = text(p.clue), hint = text(p.hint);
  if (!clue || !hint || !draft.dates.some((d) => d.date === p.for)) return null;
  return { ...draft, dates: draft.dates.map((d) => (d.date === p.for ? { ...d, teaser, clue, hint, clueAnswer: text(p.clueAnswer) ?? keyword, keyword } : d)) };
}
