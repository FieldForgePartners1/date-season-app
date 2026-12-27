// Famous places for "how many miles from your town" guess-offs. Coordinates are good to about a mile.
const L = [
  ['eiffel', 'the Eiffel Tower', 48.8584, 2.2945], ['liberty', 'the Statue of Liberty', 40.6892, -74.0445], ['golden-gate', 'the Golden Gate Bridge', 37.8199, -122.4783],
  ['pyramid', 'the Great Pyramid of Giza', 29.9792, 31.1342], ['taj', 'the Taj Mahal', 27.1751, 78.0421], ['colosseum', 'the Colosseum in Rome', 41.8902, 12.4922],
  ['big-ben', 'Big Ben in London', 51.5007, -0.1246], ['sydney', 'the Sydney Opera House', -33.8568, 151.2153], ['rushmore', 'Mount Rushmore', 43.8791, -103.4591],
  ['old-faithful', 'Old Faithful in Yellowstone', 44.4605, -110.8281], ['space-needle', 'the Space Needle in Seattle', 47.6205, -122.3493], ['machu', 'Machu Picchu in Peru', -13.1631, -72.545],
  ['north-pole', 'the North Pole', 90, 0], ['south-pole', 'the South Pole', -90, 0], ['everest', 'the top of Mount Everest', 27.9881, 86.925],
  ['niagara', 'Niagara Falls', 43.0799, -79.0747], ['hollywood', 'the Hollywood Sign', 34.1341, -118.3215], ['fuji', 'Mount Fuji in Japan', 35.3606, 138.7274],
  ['stonehenge', 'Stonehenge in England', 51.1789, -1.8262], ['arch', 'the Gateway Arch in St. Louis', 38.6247, -90.1848], ['christ', 'the Christ the Redeemer statue in Rio', -22.9519, -43.2105],
  ['pisa', 'the Leaning Tower of Pisa', 43.723, 10.3966], ['kilauea', 'the Kīlauea volcano in Hawaii', 19.421, -155.287], ['loch-ness', 'Loch Ness in Scotland', 57.3229, -4.4244],
  ['santa', 'North Pole, Alaska (a real town)', 64.7511, -147.3494], ['times-square', 'Times Square in New York', 40.758, -73.9855], ['four-corners', 'Four Corners, where four states meet', 36.9989, -109.0452],
  ['burj', 'the Burj Khalifa in Dubai', 25.1972, 55.2744], ['chichen', 'Chichén Itzá in Mexico', 20.6843, -88.5678], ['key-west', 'Key West, Florida', 24.5551, -81.78],
  ['disney-world', 'Cinderella Castle at Walt Disney World', 28.4195, -81.5812],
];
export const LANDMARKS = L.map(([id, name, lat, lng]) => ({ id, name, lat, lng }));
