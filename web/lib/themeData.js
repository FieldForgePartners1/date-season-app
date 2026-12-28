// What only one theme has: its games, the Wikipedia articles its questions and facts are written from, and a
// few checked ones for when that isn't possible (lib/themed.js picks, lib/localFacts.js writes and checks).

// Games that run through the whole date, on top of the challenges written for the plan. Couples, friends,
// groups and families all get these, any time of year and anywhere: free, no props anyone would have to buy,
// nothing romantic, nothing about strangers, and never a hint at where they're going.
export const GAMES = {
  valentines: [
    ['Secret note', 'Write one kind line about someone here and keep it hidden. Hand it over before you head home.'],
    ['Secret admirer', 'Quietly do three kind things for someone here. At the end, see how many they noticed.'],
    ['Caught being great', 'Catch each other doing something great and say it out loud. First to spot five wins.'],
    ['Your song', 'Each pick a song for someone here. Play them on the way home and say why.'],
    ['Dearest', 'At every stop, say one ordinary thing as if it were a line in a very old letter. “My dearest, the parking was dreadful” counts.'],
    ['Remember when', 'Each think of a favorite memory with someone here. The others get ten yes-or-no questions to guess it.'],
  ],
  snow: [
    ['Snowball', 'Crumple a scrap of paper into a snowball. Slip it into someone’s pocket or bag unnoticed. Whoever has it at the end loses.'],
    ['Freeze', 'Everyone gets one “Freeze!” to call today. Hold still for ten seconds. First to move owes a silly dance.'],
    ['Snowed under', '“Cold,” “snow” and “winter” are frozen words. Say one and it’s a slip. Fewest slips by the end wins.'],
    ['Snow globe', 'At each stop, pick the one thing you’d put in a snow globe to remember it. Vote for the best at the end.'],
    ['Penguins', 'Everyone gets one “Penguins!” to call today. All of you waddle the next ten steps. Whoever breaks the waddle first loses.'],
    ['In your footsteps', 'Take turns leading for one minute, somewhere safe to walk. Everyone else steps exactly where the leader steps.'],
  ],
  leprechaun: [
    ['The coin decides', 'Bring one coin. Whenever you can’t agree, flip it and do what it says. No arguing with the coin.'],
    ['Lucky number', 'Each pick a number from 1 to 9. Spot yours out in the world and call it for a point. Most by the end wins.'],
    ['Rainbow run', 'Spot something red, orange, yellow, green, blue and purple, in that order. Call them out as you go.'],
    ['Two truths and a trick', 'Each tell two true stories and one fib. Score a point for everyone you fool.'],
    ['Winning streak', 'Play one round of rock, paper, scissors at every stop. The longest streak picks the music home.'],
    ['Lucky charm', 'Each find a free lucky charm along the way: a leaf, a ticket stub, a good pebble. Trade them at the end and say what the luck is for.'],
  ],
  jester: [
    ['Secret roles', 'Each invent a secret character and drop hints all day. Before you head home, guess who everyone was.'],
    ['Stage names', 'Give each other new names for the day. Use a real one by mistake and you take a bow.'],
    ['Copycat', 'Secretly copy one thing someone here does. See how long it takes them to notice.'],
    ['Grand entrance', 'At the door of every stop, take turns announcing each other in your best theater whisper.'],
    ['Passwords', 'Each make up one odd sentence and slip it into the conversation. Spot someone else’s and the point is yours.'],
    ['The play of the day', 'Before you head home, tell the story of today as a play: one line each, as dramatic as you can.'],
  ],
};
export const GAME_POINTS = 6;

// What this theme's fact is called on the page.
export const DROP_NAMES = { valentines: 'Mallow’s secret', snow: 'From the snow globe', leprechaun: 'A lucky find', jester: 'Behind the mask' };

// Exact English Wikipedia titles, picked because they hold surprising numbers.
export const ARTICLES = {
  valentines: ['Valentine\'s Day', 'Penny Black', 'Homing pigeon', 'Chocolate', 'Swan', 'Tulip', 'Heart symbol', 'Strawberry', 'Rose', 'Love letter'],
  snow: ['Snowman', 'Snowflake', 'Snow globe', 'Emperor penguin', 'Hot chocolate', 'Wilson Bentley', 'Icehotel (Jukkasjärvi)', 'Marshmallow', 'Ice skating', 'Reindeer'],
  leprechaun: ['Four-leaf clover', 'Rock paper scissors', 'Rainbow', 'Fortune cookie', 'Coin flipping', 'Leprechaun', 'Dice', 'Gold', 'Horseshoe', 'Shamrock'],
  jester: ['Jester', 'Macy\'s Thanksgiving Day Parade', 'Carnival of Venice', 'Mardi Gras', 'Puppet', 'Juggling', 'Masquerade ball', 'Rio Carnival', 'Mask', 'Confetti'],
};

const wiki = (title) => ({ source: title, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}` });
const ask = (q, unit, answer, title) => ({ q, unit, answer, ...wiki(title) });
const drop = (text, title) => ({ text, ...wiki(title) });
// Each line was checked against the article named beside it on 2026-12-28. No fact gives away a question's answer.
export const SPARE = {
  valentines: {
    asks: [
      ask('What year did Cadbury make a heart-shaped box of chocolates for Valentine’s Day?', 'year', 1868, 'Chocolate'),
      ask('How many stamps were on one sheet of the Penny Black, Britain’s first postage stamp?', 'stamps', 240, 'Penny Black'),
      ask('What year was “Charlie and the Chocolate Factory” first published?', 'year', 1964, 'Chocolate'),
      ask('What year did a Dutch grower breed the first truly black tulip?', 'year', 1986, 'Tulip'),
      ask('What percent of a strawberry is water?', 'percent', 91, 'Strawberry'),
    ],
    drops: [
      drop('The oldest valentine that survives in English is a letter from 1477. Margery Brews calls John Paston “my right well-beloved Valentine.”', 'Valentine\'s Day'),
      drop('Red hearts have been on playing cards since the late 1400s.', 'Heart symbol'),
      drop('Garden strawberries carry eight sets of chromosomes. You get by on two.', 'Strawberry'),
      drop('In 1897, pigeons began carrying mail between Great Barrier Island and Auckland, New Zealand. It may have been the first regular airmail.', 'Homing pigeon'),
      drop('In South Korea, women give chocolate on February 14. Men answer with candy a month later, on White Day.', 'Valentine\'s Day'),
    ],
  },
  snow: {
    asks: [
      ask('How many feet tall was the record snowwoman built in Bethel, Maine, in 2008?', 'feet', 122, 'Snowman'),
      ask('What percent of a marshmallow is air?', 'percent', 50, 'Marshmallow'),
      ask('How many shapes of freshly formed snow crystal did the scientists Magono and Lee list?', 'shapes', 80, 'Snowflake'),
      ask('Wilson “Snowflake” Bentley photographed snow crystals. How many of his photos are in his 1931 book?', 'photos', 2500, 'Wilson Bentley'),
      ask('What year was the first snow globe patent granted in the United States?', 'year', 1929, 'Snow globe'),
    ],
    drops: [
      drop('In 1494, one of the Medici hired Michelangelo to build a snowman.', 'Snowman'),
      drop('Studies suggest fewer than 1 in 1,000 snowflakes has that perfect six-sided shape.', 'Snowflake'),
      drop('The man with the first snow globe patent, Erwin Perzy of Austria, made surgical instruments.', 'Snow globe'),
      drop('Emperor penguins breed in the coldest place of any bird on Earth.', 'Emperor penguin'),
      drop('Sweden’s Icehotel is rebuilt from scratch each winter, to a new design.', 'Icehotel (Jukkasjärvi)'),
    ],
  },
  leprechaun: {
    asks: [
      ask('Researchers in Amsterdam once tossed coins to see if a flip is fair. How many tosses did they do?', 'tosses', 350757, 'Coin flipping'),
      ask('How many four-leaf clovers did Gabriella Gerhardt find in one hour, for a record in 2019?', 'clovers', 451, 'Four-leaf clover'),
      ask('How many main colors did Isaac Newton first divide the rainbow into?', 'colors', 5, 'Rainbow'),
      ask('What year did a Tokyo lab build a robot hand that never loses at rock paper scissors?', 'year', 2012, 'Rock paper scissors'),
      ask('Gold can be beaten very thin. How many square feet of sheet does one ounce make?', 'square feet', 300, 'Gold'),
    ],
    drops: [
      drop('A flipped coin isn’t quite fair. It lands the same way up as it started slightly more than half the time.', 'Coin flipping'),
      drop('Before the 20th century, leprechauns were generally said to wear red, not green.', 'Leprechaun'),
      drop('Fortune cookies most likely come from a cookie made by Japanese immigrants to the United States.', 'Fortune cookie'),
      drop('In 2006, a federal judge in Florida ordered two sides in a lawsuit to settle a point with rock paper scissors.', 'Rock paper scissors'),
      drop('The longest-lasting rainbow on record, over Taipei in 2017, stayed for 8 hours and 58 minutes.', 'Rainbow'),
    ],
  },
  jester: {
    asks: [
      ask('What year was the first Macy’s Thanksgiving Day Parade?', 'year', 1924, 'Macy\'s Thanksgiving Day Parade'),
      ask('How many people does it take to handle one big character balloon in the Macy’s parade?', 'people', 90, 'Macy\'s Thanksgiving Day Parade'),
      ask('In Bunraku, Japan’s puppet theater, how many puppeteers usually work one puppet?', 'puppeteers', 3, 'Puppet'),
      ask('The Carnival of Venice disappeared for a long time. What year did it come back?', 'year', 1979, 'Carnival of Venice'),
      ask('What year was Rio de Janeiro’s first carnival masquerade?', 'year', 1840, 'Rio Carnival'),
    ],
    drops: [
      drop('In 2015, the Welsh town of Conwy appointed an official jester. The job had been empty since 1295.', 'Jester'),
      drop('After the 1931 Macy’s parade, a blue hippo balloon floated off past the Empire State Building. It was never found.', 'Macy\'s Thanksgiving Day Parade'),
      drop('In old Venice, masks were allowed for so much of the year that people could spend a large part of it in disguise.', 'Carnival of Venice'),
      drop('From the 12th to the 17th century, a “juggler” usually meant someone who did magic tricks.', 'Juggling'),
      drop('The first organized Mardi Gras in what became the United States was in Mobile, in 1703. New Orleans didn’t exist yet.', 'Mardi Gras'),
    ],
  },
};
