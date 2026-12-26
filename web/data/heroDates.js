// The dates shown in the home page hero. Rules for this list:
// - Only dates Mallow can really plan: `plan` names the matching template in engine/src/templates.js.
//   (No outdoor movies: the validator rejects outdoor stops after sunset.)
// - The mood and the time of week, never a calendar date (it goes stale) or a real place (that's the surprise).
// - Photos: free Unsplash License (no Unsplash+), hotlinked as they ask. Never imply the people pictured use Mallow.
const u = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=960&h=640&q=70`;

export const HERO_DATES = [
  { plan: 'live-music-dinner', when: 'Fri night', title: 'Dinner and live jazz', text: 'A table for two, then a sax you can hear from the street.',
    src: u('1725830071503-d705ef4a0975'), alt: 'Silhouette of a saxophone player against purple stage light', focus: '42% 50%', by: 'Denny Müller', link: 'https://unsplash.com/photos/z_disLOcoKM' },
  { plan: 'get-moving', when: 'Sat afternoon', title: 'Out on the water', text: 'One kayak, two paddles, and something good to eat after.',
    src: u('1783858431287-47d68da21144'), alt: 'Two people paddling a kayak as the sun goes down', focus: '70% 50%', by: 'farmer popo', link: 'https://unsplash.com/photos/DFcU4kySKVo' },
  { plan: 'live-music-dinner', when: 'Sat night', title: 'This one’s a surprise', sealed: true, clue: 'I have keys but open no doors.', answer: 'A piano. Live music, with dinner close by.' },
  { plan: 'tasting-flight', when: 'Fri evening', title: 'Wine and small bites', text: 'Taste a few, pick a favorite, defend it badly.',
    src: u('1719996155228-bbac3f5a8843'), alt: 'Glasses of red wine beside a board of cheese and crackers', focus: '40% 50%', by: 'Alessio Roversi', link: 'https://unsplash.com/photos/W3qIf--zZzs' },
  { plan: 'make-something', when: 'Sun morning', title: 'Make something messy', text: 'Two lumps of clay. Then dessert, and a verdict on whose is worse.',
    src: u('1764507768797-5b7de6eedcb7'), alt: 'Hands shaping a clay bowl on a pottery wheel', focus: '55% 50%', by: 'Laura Tommasina', link: 'https://unsplash.com/photos/5fO9grtkVYo' },
];
