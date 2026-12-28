// The words behind the written coded messages (lib/cipher.js). Everything here is fixed and checked by
// tests, so a puzzle always has exactly one answer. Nothing may name a place, a time of day, money,
// alcohol, romance or who is playing: friends, families and couples all get these.
export const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' };

// [has the letter, doesn't]. The letter must be the only one in the first word that is missing from the second.
export const PAIRS = {
  A: [['boat', 'bolt'], ['bread', 'breed'], ['toast', 'ghosts']], B: [['bear', 'dear'], ['blend', 'lend'], ['table', 'tale']], C: [['cloud', 'loud'], ['clamp', 'lamp'], ['coat', 'oat']],
  D: [['dream', 'cream'], ['cold', 'colt'], ['bend', 'bent']], E: [['planet', 'plant'], ['heart', 'chart'], ['stone', 'stony']], F: [['flight', 'light'], ['leaf', 'lean'], ['flock', 'clock']],
  G: [['glove', 'love'], ['bridge', 'bride'], ['ground', 'round']], H: [['chart', 'cart'], ['shell', 'sell'], ['ghost', 'goats']], I: [['paint', 'pant'], ['maid', 'mad'], ['train', 'tarn']],
  J: [['jam', 'ham'], ['joke', 'woke'], ['jumble', 'mumble']], K: [['kite', 'bite'], ['monkey', 'money'], ['brake', 'bare']], L: [['plant', 'pant'], ['gold', 'good'], ['cloak', 'croak']],
  M: [['moon', 'noon'], ['farm', 'fair'], ['charm', 'chair']], N: [['candle', 'cradle'], ['snail', 'sail'], ['honey', 'hockey']], O: [['frost', 'first'], ['cloud', 'lucid'], ['mouse', 'muse']],
  P: [['spoon', 'soon'], ['plane', 'lane'], ['maple', 'male']], Q: [['quilt', 'built'], ['quest', 'guest'], ['quote', 'outer']], R: [['river', 'dive'], ['frog', 'fog'], ['trail', 'tail']],
  S: [['snow', 'know'], ['mist', 'mint'], ['star', 'tar']], T: [['boat', 'boar'], ['tent', 'den'], ['trail', 'rail']], U: [['house', 'horse'], ['mount', 'month'], ['cloud', 'cold']],
  V: [['cave', 'cane'], ['silver', 'slicer'], ['drive', 'drier']], W: [['window', 'indoor'], ['swing', 'sing'], ['crown', 'corn']], X: [['fox', 'fog'], ['mix', 'mist'], ['boxer', 'boer']],
  Y: [['story', 'store'], ['yarn', 'barn'], ['pony', 'pond']], Z: [['maze', 'make'], ['doze', 'dome'], ['blaze', 'blame']],
};

// Five-letter words with the letter in the middle.
export const MIDDLES = {
  A: ['BRAVE', 'CHALK', 'SNACK'], B: ['CABIN', 'ROBIN', 'ZEBRA'], C: ['BACON', 'MICRO', 'DECAL'], D: ['MEDAL', 'RADIO', 'TIDAL'], E: ['BREAD', 'STEAM', 'QUEEN'], F: ['WAFER', 'SAFER', 'LOFTY'],
  G: ['TIGER', 'SUGAR', 'WAGON'], H: ['OTHER', 'ETHIC', 'ASHEN'], I: ['BRICK', 'SPICE', 'PRINT'], J: ['MAJOR', 'ENJOY', 'RAJAH'], K: ['BAKER', 'TOKEN', 'JOKER'], L: ['MELON', 'PILOT', 'SALAD'],
  M: ['LEMON', 'CAMEL', 'COMET'], N: ['HONEY', 'PANDA', 'TUNIC'], O: ['CLOCK', 'GHOST', 'SPOON'], P: ['PAPER', 'SUPER', 'TOPAZ'], Q: ['PIQUE', 'TOQUE', 'ROQUE'], R: ['CARGO', 'STRAW', 'FORTY'],
  S: ['BASIL', 'MUSIC', 'VISOR'], T: ['OTTER', 'PATIO', 'METAL'], U: ['CLUMP', 'FRUIT', 'SQUID'], V: ['RIVER', 'NOVEL', 'SEVEN'], W: ['TOWEL', 'POWER', 'JEWEL'], X: ['PIXEL', 'TAXIS', 'MIXER'],
  Y: ['CRYPT', 'BAYOU', 'MAYOR'], Z: ['PIZZA', 'RAZOR', 'FUZZY'],
};

// [question, answer]. Every answer must start with the letter whatever people call it.
export const FIRSTS = {
  A: [['The continent with the penguins and no countries', 'Antarctica'], ['The fruit Newton is said to have watched fall', 'Apple'], ['The boy who found a genie in a lamp', 'Aladdin']],
  B: [['The animal that builds dams', 'Beaver'], ['The yellow fruit whose peel people slip on in cartoons', 'Banana'], ['The capital of Germany', 'Berlin']],
  C: [['The ship of the desert', 'Camel'], ['The orange vegetable snowmen wear as a nose', 'Carrot'], ['She lost a glass slipper', 'Cinderella']],
  D: [['What kind of animal Flipper was', 'Dolphin'], ['The bird that went extinct on Mauritius', 'Dodo'], ['What you roll in Yahtzee', 'Dice']],
  E: [['The animal with a trunk and tusks', 'Elephant'], ['What Humpty Dumpty is usually drawn as', 'Egg'], ['The planet you are standing on', 'Earth']],
  F: [['The bird that stands on one leg and is pink', 'Flamingo'], ['What a tadpole becomes', 'Frog'], ['The hobbit who carried the ring to Mordor', 'Frodo']],
  G: [['The tallest animal in the world', 'Giraffe'], ['The metal with the symbol Au', 'Gold'], ['The wooden puppet’s father, a woodcarver', 'Geppetto']],
  H: [['What bees make', 'Honey'], ['The river horse, in Greek', 'Hippopotamus'], ['The tool that drives a nail', 'Hammer']],
  I: [['What water turns into in the freezer', 'Ice'], ['The country shaped like a boot', 'Italy'], ['The house built from blocks of snow', 'Igloo']],
  J: [['The biggest planet in the solar system', 'Jupiter'], ['The month named after Julius Caesar', 'July'], ['The country whose capital is Tokyo', 'Japan']],
  K: [['The animal that carries a joey', 'Kangaroo'], ['The chess piece you can’t afford to lose', 'King'], ['The toy that needs wind and a string', 'Kite']],
  L: [['The animal called the king of the jungle', 'Lion'], ['The sour yellow fruit', 'Lemon'], ['The city with Big Ben', 'London']],
  M: [['The planet closest to the Sun', 'Mercury'], ['Leonardo’s most famous smile', 'Mona Lisa'], ['The dish with elbow pasta and cheese', 'Macaroni']],
  N: [['The planet farthest from the Sun', 'Neptune'], ['The sea animal known as the unicorn of the sea', 'Narwhal'], ['The nurse called the Lady with the Lamp, by her last name', 'Nightingale']],
  O: [['The sea animal with eight arms', 'Octopus'], ['The fastest bird on foot', 'Ostrich'], ['The vegetable that makes cooks cry', 'Onion']],
  P: [['The city with the Eiffel Tower', 'Paris'], ['The black-and-white bird that swims but can’t fly', 'Penguin'], ['The puppet whose nose grows', 'Pinocchio']],
  Q: [['The most powerful piece in chess', 'Queen'], ['Four of these make a gallon', 'Quarts'], ['The game played on brooms by wizards', 'Quidditch']],
  R: [['The colors after a storm, in an arc', 'Rainbow'], ['The city with the Colosseum', 'Rome'], ['She let down her hair from a tower', 'Rapunzel']],
  S: [['The planet with the famous rings', 'Saturn'], ['The slow animal that carries a spiral house', 'Snail'], ['The country whose capital is Madrid', 'Spain']],
  T: [['The big cat with stripes', 'Tiger'], ['The city that is the capital of Japan', 'Tokyo'], ['The slow one that beat the hare', 'Tortoise']],
  U: [['The horned horse of legend', 'Unicorn'], ['The planet that spins on its side', 'Uranus'], ['What you open over your head in the rain', 'Umbrella']],
  V: [['The string instrument tucked under the chin', 'Violin'], ['The hottest planet in the solar system', 'Venus'], ['A mountain that erupts', 'Volcano']],
  W: [['The Arctic animal with tusks and whiskers', 'Walrus'], ['Seven days in a row', 'Week'], ['The first name of Shakespeare', 'William']],
  X: [['The picture a doctor takes of your bones', 'X-ray'], ['The instrument with wooden bars you hit with mallets', 'Xylophone'], ['The mutant superheroes led by Professor Xavier', 'X-Men']],
  Y: [['The color of a school bus', 'Yellow'], ['The toy that goes down and up a string', 'Yo-yo'], ['The small green Jedi master', 'Yoda']],
  Z: [['The striped animal that looks like a horse', 'Zebra'], ['The king of the Greek gods', 'Zeus'], ['The green squash people bake into bread', 'Zucchini']],
};

// Lines of a note in Mallow's voice, each starting with its letter.
export const LINES = {
  A: ['All good secrets need a little patience.', 'Ask me anything. I will answer nothing.', 'A clever eye never hurries.'], B: ['Be suspicious of ordinary words.', 'Bring your best thinking face.', 'Between us, I nearly told you everything.'],
  C: ['Curiosity suits you.', 'Can you keep a secret? So can I.', 'Careful, you are getting warmer.'], D: ['Do not trust a marshmallow who is grinning.', 'Days from now, you will laugh at this.', 'Doubt everything except me.'],
  E: ['Every word here was chosen on purpose.', 'Even my ears are sworn to silence.', 'Easy? I should hope not.'], F: ['Forget what the note says for a moment.', 'For once, I am being perfectly honest.', 'Fluffy on the outside, sneaky on the inside.'],
  G: ['Good things are already on the way.', 'Go slowly here.', 'Guess all you like, I will not blink.'], H: ['Hiding things is my favorite hobby.', 'Have you spotted it yet?', 'Hold this note a little farther away.'],
  I: ['I have said too much already.', 'It is right in front of you.', 'If in doubt, start again.'], J: ['Just between us, this is the fun part.', 'Jumping ahead will not help.', 'Join the dots, if you can find them.'],
  K: ['Keep this somewhere safe.', 'Knowing looks will get you nowhere.', 'Kindly stop asking my ears for hints.'], L: ['Look again.', 'Let the words sit for a while.', 'Little things matter most.'],
  M: ['My lips are sealed.', 'Maybe read this twice.', 'Most people miss it the first time.'], N: ['Nothing is here by accident.', 'No, I will not say it out loud.', 'Now you are thinking like me.'],
  O: ['Of course there is a trick.', 'Only the patient get dessert.', 'Oh, you are closer than you think.'], P: ['Pretend this is a perfectly normal note.', 'Patience, please.', 'Put your heads together.'],
  Q: ['Quietly, now.', 'Questions are welcome, answers are not included.', 'Quick thinkers tend to miss it.'], R: ['Read between nothing. It is not there.', 'Relax, there is plenty of time.', 'Remember where every sentence begins.'],
  S: ['Some notes say more than they say.', 'Slow down.', 'Sneaky, am I not?'], T: ['There is more to this than it seems.', 'Take your time.', 'Trust the shape of things.'],
  U: ['Usually I am terrible at secrets.', 'Until then, not a word.', 'Under all this fluff is a plan.'], V: ['Very few marshmallows can write, you know.', 'Vague? Me? Never.', 'Victory will taste sweet.'],
  W: ['What a lovely day to be puzzled.', 'Wait for it.', 'Whisper it when you know.'], X: ['X marks nothing here, sorry.', 'Xylophones have nothing to do with this.', 'X is a very hard letter to begin with.'],
  Y: ['You are doing better than you think.', 'Yes, this is the whole message.', 'Your answer is hiding in plain sight.'], Z: ['Zero hints from me.', 'Zip. That is my mouth closing.', 'Zoom out a little.'],
};

// Themed codes (THEME_CODES in cipher.js). First Snow: the letter in brackets is covered, and only that letter fits.
export const SNOWED = {
  A: ['SNOWFL[A]KE', 'BL[A]NKET'], B: ['TO[B]OGGAN', 'ICE[B]ERG'], C: ['I[C]ICLE', '[C]HIMNEY'], D: ['SLED[D]ING', 'HOLI[D]AY'], E: ['SW[E]ATER', 'MITT[E]NS'],
  F: ['EARMUF[F]S', 'SNOW[F]LAKE'], G: ['I[G]LOO', 'SLEI[G]H'], H: ['C[H]IMNEY', 'S[H]OVEL'], I: ['M[I]TTENS', 'PENGU[I]N'], J: ['PA[J]AMAS', '[J]ANUARY'],
  K: ['SNOWFLA[K]E', 'BLAN[K]ET'], L: ['B[L]ANKET', 'IG[L]OO'], M: ['SNOW[M]AN', 'CHI[M]NEY'], N: ['S[N]OWFLAKE', 'MITTE[N]S'], O: ['SN[O]WMAN', 'SH[O]VEL'],
  P: ['SLI[P]PERS', '[P]ENGUIN'], Q: ['S[Q]UIRREL', '[Q]UIET SNOW'], R: ['SQUIR[R]EL', 'REINDEE[R]'], S: ['[S]NOWMAN', '[S]NOWFLAKE'], T: ['MIT[T]ENS', 'ICE SKA[T]ES'],
  U: ['EARM[U]FFS', 'PENG[U]IN'], V: ['SHO[V]EL', '[V]ELVET'], W: ['SNO[W]MAN', 'S[W]EATER'], X: ['E[X]CITED', 'E[X]TRA WARM'], Y: ['HOLIDA[Y]', 'CHIMNE[Y]'], Z: ['BLI[Z]ZARD', 'FREE[Z]ING'],
};
// Masquerade: words that an extra letter slips into.
export const GUESTS = ['PARADE', 'FEATHER', 'TRUMPET', 'COSTUME', 'VELVET', 'RIBBON', 'JUGGLER', 'LANTERN', 'CURTAIN', 'CARNIVAL', 'SEQUIN', 'DISGUISE', 'BALCONY', 'FANFARE'];
