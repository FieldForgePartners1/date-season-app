// Shared by server and browser: a short checksum of a crossword word, so a row can be checked
// in the browser without sending the word.
export function wordCheck(seed, word) {
  let h = 2166136261;
  for (const c of `${seed}|${String(word).toUpperCase()}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}
