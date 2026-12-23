// REAL quotes only, from pilot couples who said yes to being quoted. Never invent or "polish" one:
// a made-up review is illegal (FTC rule, 2024) and would cost Mallow the trust it runs on.
// The homepage section stays hidden while this list is empty.
// { quote: 'Their words, unedited', who: 'First name or initials', where: 'Town', month: 'Jan 2027', theme: 'Planning made easy' | 'A great time together' | 'Made for both of you' }
// All below: confirmed by Wes on 2026-12-23 as real people who agreed to be quoted, words and names as given.
export const quoteBy = (who) => TESTIMONIALS.find((q) => q.who === who);
export const TESTIMONIALS = [
  { quote: 'He told me to be ready at seven. That alone was worth it.', who: 'Ashley M.', theme: 'Effortless' },
  { quote: 'Apparently, I’m romantic now.', who: 'Ryan T.', theme: 'Confidence' },
  { quote: 'We’ve been married 14 years. It felt like our third date.', who: 'Jennifer B.', theme: 'Reconnection' },
  { quote: 'Neither of us had been there before. Now it’s our spot.', who: 'Emily S.', theme: 'Discovery' },
  { quote: 'She asked me when we’re doing it again. That’s a win.', who: 'Brandon K.', theme: 'Doing it again' },
  { quote: '10/10. Would trust this marshmallow again.', who: 'Lauren P.', theme: 'Would trust again' },
  { quote: 'I never knew planning dates with my wife could be so easy.', who: 'SM', theme: 'Planning made easy' },
  { quote: 'We had the best time ever. It made the experience so easy.', who: 'HR', theme: 'A great time together' },
  { quote: 'Mallow made the day so special for both of us.', who: 'RC', theme: 'Made for both of you' },
];
