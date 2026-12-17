// Word lists for Doodle Dash (draw and guess) and Forehead Frenzy (guess the word on your forehead).
// Family friendly, original. No Husker trivia, no brand or trademarked names. Edit freely: Eddie reviews these in
// WORD-LISTS-FOR-REVIEW.md (rebuild it with: cd tools && node word-review.mjs).
// Levels: kids = little kids can play, all = all ages, teen = teens and adults (still family friendly, just harder).
// The room's difficulty picks the pool: Easy = kids, Medium = kids + all, Hard = all + teen.
export const WORD_LEVELS = { kids: 'Kids', all: 'All Ages', teen: 'Teen & Adult' };
export const POOL_FOR = { easy: ['kids'], medium: ['kids', 'all'], hard: ['all', 'teen'] };

// ---------- Doodle Dash: things you can draw ----------
export const DOODLE_WORDS = {
  'Animals': {
    kids: ['cat', 'dog', 'fish', 'bird', 'frog', 'duck', 'cow', 'pig', 'horse', 'snake', 'turtle', 'bunny', 'bee', 'spider', 'snail', 'owl', 'lion', 'elephant', 'giraffe', 'monkey', 'whale', 'octopus', 'butterfly', 'penguin', 'crab'],
    all: ['kangaroo', 'shark', 'dinosaur', 'flamingo', 'zebra', 'peacock', 'jellyfish', 'bat', 'squirrel', 'hedgehog', 'camel', 'crocodile', 'unicorn', 'dragon', 'ladybug', 'seahorse'],
    teen: ['chameleon', 'platypus', 'sloth', 'porcupine', 'narwhal', 'armadillo', 'pelican', 'moose'],
  },
  'Food': {
    kids: ['apple', 'banana', 'pizza', 'cake', 'cookie', 'ice cream', 'carrot', 'grapes', 'cheese', 'egg', 'donut', 'hot dog', 'popcorn', 'cupcake', 'watermelon', 'sandwich', 'lollipop', 'strawberry'],
    all: ['taco', 'burger', 'spaghetti', 'pancakes', 'pretzel', 'pineapple', 'mushroom', 'cherry', 'lemon', 'french fries', 'milkshake', 'birthday cake', 'sushi', 'ice pop', 'chocolate bar', 'peanut'],
    teen: ['lasagna', 'avocado toast', 'burrito', 'fortune cookie', 'cotton candy', 'meatball', 'smoothie', 'food truck'],
  },
  'Everyday Things': {
    kids: ['ball', 'hat', 'shoe', 'sock', 'book', 'chair', 'cup', 'key', 'clock', 'sun', 'moon', 'star', 'tree', 'flower', 'house', 'car', 'boat', 'kite', 'balloon', 'umbrella', 'rainbow', 'cloud', 'bed', 'door', 'toothbrush'],
    all: ['lighthouse', 'ladder', 'scissors', 'glasses', 'backpack', 'camera', 'lamp', 'candle', 'envelope', 'headphones', 'toolbox', 'hammer', 'mailbox', 'piano', 'telescope', 'magnet', 'light bulb', 'crown', 'treasure chest', 'anchor', 'compass'],
    teen: ['smartphone', 'selfie', 'traffic light', 'vacuum', 'microwave', 'password', 'alarm clock', 'battery', 'calendar', 'thermometer', 'satellite', 'blender', 'washing machine', 'shopping cart', 'remote control'],
  },
  'Actions': {
    kids: ['jump', 'sleep', 'swim', 'run', 'dance', 'eat', 'smile', 'wave', 'sing', 'read'],
    all: ['fishing', 'juggling', 'sneezing', 'brushing teeth', 'climbing', 'painting', 'cooking', 'skating', 'yawning', 'laughing', 'snoring', 'flying a kite'],
    teen: ['sleepwalking', 'daydreaming', 'texting', 'parallel parking', 'high five', 'brain freeze', 'stage fright', 'sunburn', 'hiccups', 'jet lag'],
  },
  'Places': {
    kids: ['beach', 'farm', 'park', 'school', 'zoo', 'castle'],
    all: ['volcano', 'island', 'desert', 'igloo', 'waterfall', 'city', 'airport', 'campfire', 'cave', 'bridge'],
    teen: ['skyscraper', 'hospital', 'library', 'museum', 'carnival', 'construction site', 'haunted house', 'space station'],
  },
  'Sports & Fun': {
    kids: ['soccer ball', 'bike', 'slide', 'swing', 'drum', 'guitar', 'robot', 'rocket', 'train', 'snowman', 'sandcastle'],
    all: ['basketball', 'baseball bat', 'skateboard', 'tennis', 'bowling', 'trampoline', 'roller coaster', 'fireworks', 'parachute', 'surfboard', 'tent', 'magic trick'],
    teen: ['scuba diving', 'snowboarding', 'karate', 'archery', 'rock climbing', 'marathon', 'hot air balloon', 'ghost story', 'board game', 'video game', 'karaoke', 'talent show'],
  },
};

// ---------- Forehead Frenzy: decks of words to act out or describe ----------
export const FRENZY_DECKS = {
  'Animals': {
    kids: ['dog', 'cat', 'cow', 'pig', 'chicken', 'horse', 'duck', 'frog', 'monkey', 'elephant', 'lion', 'tiger', 'bear', 'rabbit', 'snake', 'fish', 'bird', 'shark', 'giraffe', 'penguin', 'turtle', 'kangaroo', 'owl', 'mouse'],
    all: ['octopus', 'flamingo', 'peacock', 'sloth', 'hedgehog', 'raccoon', 'skunk', 'gorilla', 'zebra', 'crocodile', 'dolphin', 'bat', 'parrot', 'polar bear', 'jellyfish', 'ostrich', 'koala', 'panda', 'beaver', 'goat'],
    teen: ['platypus', 'narwhal', 'armadillo', 'chameleon', 'porcupine', 'walrus', 'pelican', 'moose', 'hyena', 'manatee', 'anteater'],
  },
  'Food & Drinks': {
    kids: ['pizza', 'ice cream', 'banana', 'apple', 'cookie', 'cake', 'hot dog', 'pancakes', 'popcorn', 'spaghetti', 'cheese', 'milk', 'orange juice', 'sandwich', 'cupcake', 'carrot', 'grapes', 'watermelon', 'donut', 'chocolate'],
    all: ['taco', 'burrito', 'sushi', 'pretzel', 'lemonade', 'hot chocolate', 'french fries', 'cereal', 'pineapple', 'broccoli', 'meatballs', 'mac and cheese', 'waffles', 'chicken nuggets', 'peanut butter', "s'mores", 'corn dog', 'cotton candy', 'pickle', 'bubble gum'],
    teen: ['avocado toast', 'lasagna', 'smoothie', 'guacamole', 'fortune cookie', 'chili', 'iced coffee', 'food truck', 'barbecue', 'buffet', 'salsa', 'cheesecake'],
  },
  'Act It Out': {
    kids: ['jumping jacks', 'brushing teeth', 'swimming', 'sleeping', 'crying baby', 'dancing', 'eating spaghetti', 'riding a bike', 'flying like a bird', 'blowing bubbles', 'tiptoeing', 'hopping like a bunny', 'roaring lion', 'sneezing', 'clapping', 'waving hello'],
    all: ['juggling', 'playing guitar', 'fishing', 'surfing', 'walking a dog', 'taking a selfie', 'lifting weights', 'ice skating', 'yawning', 'shoveling snow', 'climbing a ladder', 'painting a wall', 'karate chop', 'conducting an orchestra', 'opening a stuck jar'],
    teen: ['parallel parking', 'job interview', 'stuck in traffic', 'stepping on a toy', 'brain freeze', 'sleepwalking', 'opening a gift you do not like', 'losing your phone', 'running late', 'giving a speech', 'building furniture', 'walking on ice'],
  },
  'Everyday Things': {
    kids: ['toothbrush', 'backpack', 'pencil', 'shoe', 'sock', 'umbrella', 'ball', 'book', 'hat', 'spoon', 'cup', 'glasses', 'crayon', 'scissors', 'balloon', 'blanket', 'pillow', 'clock'],
    all: ['headphones', 'flashlight', 'wallet', 'keys', 'sunglasses', 'calculator', 'stapler', 'glue stick', 'paper clip', 'hairbrush', 'magnet', 'envelope', 'light bulb', 'bandage', 'battery', 'tape measure'],
    teen: ['smartphone', 'password', 'phone charger', 'receipt', 'group chat', 'calendar', 'alarm clock', 'wifi router', 'coffee mug', 'sticky note', 'to-do list', 'laptop'],
  },
  'Around the House': {
    kids: ['bed', 'bathtub', 'door', 'window', 'couch', 'lamp', 'stairs', 'kitchen', 'fridge', 'television', 'table', 'chair', 'sink', 'toilet', 'closet'],
    all: ['dishwasher', 'microwave', 'vacuum', 'laundry basket', 'doorbell', 'ceiling fan', 'garage', 'mailbox', 'bookshelf', 'fireplace', 'oven mitt', 'toaster', 'garden hose', 'welcome mat', 'coat rack'],
    teen: ['thermostat', 'smoke detector', 'junk drawer', 'home office', 'recycling bin', 'extension cord', 'air fryer', 'washing machine', 'ironing board', 'basement', 'attic'],
  },
  'Sports & Outdoors': {
    kids: ['soccer', 'basketball', 'swimming pool', 'swing', 'slide', 'kite', 'bike', 'sandbox', 'jump rope', 'tag', 'hide and seek', 'snowman', 'playground', 'trampoline'],
    all: ['baseball', 'tennis', 'bowling', 'golf', 'skateboard', 'camping', 'fishing pole', 'hiking', 'volleyball', 'hockey', 'skiing', 'sledding', 'gymnastics', 'canoe', 'marathon', 'campfire', 'tent', 'wrestling'],
    teen: ['rock climbing', 'scuba diving', 'snowboarding', 'archery', 'kayaking', 'triathlon', 'yoga', 'referee', 'overtime', 'halftime show', 'sunscreen'],
  },
  'Movies & Make-Believe': {
    kids: ['superhero', 'pirate', 'princess', 'dragon', 'unicorn', 'mermaid', 'robot', 'dinosaur', 'fairy', 'wizard', 'castle', 'magic wand', 'treasure map', 'monster', 'knight', 'rocket ship'],
    all: ['alien', 'ghost', 'cowboy', 'ninja', 'detective', 'secret agent', 'genie', 'giant', 'time machine', 'flying carpet', 'haunted house', 'crystal ball', 'magician', 'spaceship', 'villain', 'sidekick', 'puppet show', 'cartoon'],
    teen: ['vampire', 'werewolf', 'zombie', 'plot twist', 'sequel', 'red carpet', 'movie trailer', 'popcorn bucket', '3D glasses', 'stunt double', 'blooper', 'award show', 'mummy'],
  },
};
export const FRENZY_DECK_KEYS = ['mix', ...Object.keys(FRENZY_DECKS)];
export const deckName = (k) => k === 'mix' ? 'Mix It Up' : k;

// Build a flat pool [{w, cat, lv}] for a room difficulty (easy/medium/hard) from one of the lists above.
export function wordPool(lists, level = 'medium', deck = 'mix') {
  const lvls = POOL_FOR[level] || POOL_FOR.medium; const out = [];
  for (const [cat, byLv] of Object.entries(lists)) {
    if (deck !== 'mix' && cat !== deck) continue;
    for (const lv of lvls) for (const w of byLv[lv] || []) out.push({ w, cat, lv });
  }
  return out;
}
// Guess matching: lowercase, letters and digits only, single spaces. "Hot-Dog!" -> "hot dog"
export const normWord = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function guessMatches(guess, word) {
  const g = normWord(guess), w = normWord(word); if (!g) return false;
  const nosp = (x) => x.replace(/ /g, '');
  return g === w || nosp(g) === nosp(w) || nosp(g) === nosp(w) + 's' || nosp(g) === nosp(w) + 'es' || nosp(g) + 's' === nosp(w);
}
// One letter off (typo, missing or extra letter) on words of 4+ letters = "so close!"
export function guessClose(guess, word) {
  const a = normWord(guess).replace(/ /g, ''), b = normWord(word).replace(/ /g, ''); if (b.length < 4 || !a) return false;
  if (Math.abs(a.length - b.length) > 1) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length] === 1;
}

// ---------- more Doodle Dash words (Dec 2026). Merged into the lists above; anything already there is skipped. ----------
const MORE_DOODLE = {
  'Animals': { kids: ['chicken', 'sheep', 'mouse', 'bear', 'fox', 'ant', 'worm', 'goat', 'dolphin', 'parrot'],
    all: ['koala', 'panda', 'gorilla', 'rhino', 'hippo', 'starfish', 'walrus', 'lobster', 'beaver', 'swan'],
    teen: ['anteater', 'stingray', 'toucan', 'hummingbird', 'bulldog', 'wolf'] },
  'Food': { kids: ['bread', 'orange', 'corn', 'pie', 'cereal', 'muffin', 'pear', 'peas'],
    all: ['noodles', 'broccoli', 'corn dog', 's\'mores', 'waffle', 'bacon', 'salad', 'grilled cheese'],
    teen: ['nachos', 'dumplings', 'gingerbread house', 'kebab', 'picnic basket', 'breakfast in bed'] },
  'Everyday Things': { kids: ['spoon', 'fork', 'bucket', 'crayon', 'pencil', 'bell', 'tooth', 'hand', 'eye', 'window', 'shirt', 'glove', 'ring'],
    all: ['paintbrush', 'broom', 'ice cube', 'wallet', 'keyboard', 'stapler', 'trophy', 'map', 'globe', 'bandage', 'zipper'],
    teen: ['laptop', 'fire extinguisher', 'parking meter', 'ceiling fan', 'power outlet', 'receipt', 'hourglass', 'sticky note'] },
  'Actions': { kids: ['clap', 'cry', 'kick', 'hug', 'sit', 'throw', 'catch'],
    all: ['whistling', 'knitting', 'tiptoeing', 'shivering', 'bowing', 'sweeping', 'hiding', 'digging'],
    teen: ['photobombing', 'binge watching', 'moonwalking', 'procrastinating', 'multitasking', 'sleep talking'] },
  'Places': { kids: ['playground', 'pond', 'garden', 'bakery', 'barn'],
    all: ['jungle', 'pyramid', 'mountain', 'river', 'outer space', 'swamp', 'train station', 'treehouse'],
    teen: ['stadium', 'laundromat', 'movie theater', 'science lab', 'ski lodge', 'drive-in'] },
  'Sports & Fun': { kids: ['jump rope', 'teddy bear', 'puzzle', 'blocks', 'yo-yo', 'bubbles', 'puppet'],
    all: ['golf', 'hockey', 'frisbee', 'kayak', 'sled', 'chess', 'pinata', 'water slide', 'carousel'],
    teen: ['bungee jumping', 'skydiving', 'escape room', 'limbo', 'tug of war', 'paddleboarding'] },
};
{
  const seen = new Set(Object.values(DOODLE_WORDS).flatMap(c => Object.values(c).flat()).map(w => w.toLowerCase()));
  for (const [cat, lv] of Object.entries(MORE_DOODLE)) for (const [l, words] of Object.entries(lv)) for (const w of words) {
    if (seen.has(w.toLowerCase()) || !DOODLE_WORDS[cat]?.[l]) continue; DOODLE_WORDS[cat][l].push(w); seen.add(w.toLowerCase());
  }
}
