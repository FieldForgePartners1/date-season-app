// Words the couple recognizes, for every internal value we store. Use these on any screen that
// repeats a choice back (review, planner page, emails), never the raw value.
export const BUDGETS = [
  ['free', 'Free', 'Parks, views, free events'],
  ['low', 'Up to $50', 'Coffee, dessert, a casual bite'],
  ['mid', '$50–$120', 'Dinner and an activity'],
  ['high', '$120+', 'Shows, nicer dinners'],
];
export const budgetLabel = (b) => BUDGETS.find(([k]) => k === b)?.[1] ?? '$50–$120';
export const BUDGET_NOTE = 'What you’d like to spend for two, per date, at the places you go. Mallow plans to fit it; Mallow’s own price is separate.';
export const FAMILY_BUDGET_NOTE = 'One total for everyone coming, per adventure, at the places you go. Mallow plans to fit it; Mallow’s own price is separate.';
export const DIFFICULTY = { easy: 'Easy', cryptic: 'Cryptic', hard: 'Hard' };
export const CLUE_STYLE = { sequence: 'Three clues', single: 'One clue' };
export const VIBE = { romantic: 'Romantic', playful: 'Playful', friends: 'Friends' };
export const TONE = { sweet: 'Sweet (PG)', flirty: 'Flirty (PG-13)' };
export const PUZZLE = { riddle: 'Riddles', wordsearch: 'Word searches', crossword: 'Mini crosswords', mix: 'A mix of riddles, word searches and crosswords' };

// Groups and the Friends vibe go on adventures; couples go on dates. One switch for every label.
const DATE_WORDS = { one: 'date', many: 'dates', One: 'Date', Many: 'Dates' };
const ADVENTURE_WORDS = { one: 'adventure', many: 'adventures', One: 'Adventure', Many: 'Adventures' };
export const isAdventure = (p) => !!p && (p.vibe === 'friends' || p.party?.kind === 'group' || !!p.group);
export const words = (p) => (isAdventure(p) ? ADVENTURE_WORDS : DATE_WORDS);
