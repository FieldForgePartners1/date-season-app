// Where to put your own photos: add or swap entries below. src = any image URL (landscape works best;
// shown as tall 4:5 cards), alt = what's in the photo, caption = the kind of date.
// For non-Unsplash images, remove by/link and the credit line is skipped.
// Mood photos for the homepage: free Unsplash License (no Unsplash+), hotlinked from Unsplash as they ask.
// Captions describe the KIND of date only. Never pair these with quotes or imply these people use Mallow:
// the licence forbids implying endorsement by the people pictured.
const u = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=720&h=900&q=72`;
export const PHOTOS = [
  { src: u('photo-1758525225795-834d6b62a323'), alt: 'Two people enjoying coffee at an outdoor cafe', caption: 'Slow coffee mornings', by: 'Vitaly Gariev', link: 'https://unsplash.com/photos/dTLIHSWyhmc' },
  { src: u('photo-1474552226712-ac0f0961a954'), alt: 'Couple riding bikes, reaching for each other’s hands', caption: 'Bike rides to somewhere new', by: 'Everton Vila', link: 'https://unsplash.com/photos/AsahNlC0VhQ' },
  { src: u('photo-1549934159-af720506e2bb'), alt: 'Couple on a picnic blanket beside a wicker basket', caption: 'Picnics in the park', by: 'Tim Collins', link: 'https://unsplash.com/photos/oJYUA1g72AQ' },
  { src: u('photo-1776620688995-49164dded1a7'), alt: 'Couple sitting on a park bench at sunset', caption: 'Sunset benches', by: 'Bruno BD', link: 'https://unsplash.com/photos/pnzOzry4Wqk' },
  { src: u('photo-1513279922550-250c2129b13a'), alt: 'Two people behind glowing candles overlooking a city', caption: 'Candlelit nights out', by: 'Nathan Dumlao', link: 'https://unsplash.com/photos/EdULZpOKsUE' },
  { src: u('photo-1531747056595-07f6cbbe10ad'), alt: 'Man and woman dancing among trees', caption: 'Dancing where nobody’s watching', by: 'Scott Broome', link: 'https://unsplash.com/photos/BcVvVvqiCGA' },
  { src: u('photo-1576097449798-7c7f90e1248a'), alt: 'Couple baking together, sliding a tray into the oven', caption: 'Baking something messy', by: 'Hannah Busing', link: 'https://unsplash.com/photos/5we-PtvuCyE' },
  { src: u('photo-1773474352672-452579bdfe40'), alt: 'Two people looking at art in a gallery', caption: 'Lost in a gallery', by: 'Egor Myznik', link: 'https://unsplash.com/photos/ifdGh_suSio' },
  { src: u('photo-1599499463092-7e8a7f5b59d0'), alt: 'Silhouettes of two people under a starry night sky', caption: 'Stargazing somewhere dark', by: 'Tati y Adri', link: 'https://unsplash.com/photos/mGCpUTubtdg' },
  { src: u('photo-1760594387039-8db5aa19c06a'), alt: 'Couple hiking along a sunny trail', caption: 'A trail you’ve never tried', by: 'Logan Weaver', link: 'https://unsplash.com/photos/LFFS_vf8hjk' },
  { src: u('photo-1570472456794-8578e4bf1fab'), alt: 'People playing games in a lit-up arcade', caption: 'Arcade rematches', by: 'Brittani Burns', link: 'https://unsplash.com/photos/MdN5h3QCiTw' },
  { src: u('photo-1526399743290-f73cb4022f48'), alt: 'People browsing plants at a market stall', caption: 'Farmers market mornings', by: 'Kyle Nieber', link: 'https://unsplash.com/photos/eE-ffApg7oI' },
];
