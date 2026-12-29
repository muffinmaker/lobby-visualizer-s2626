// What the spoken voice says. Short, friendly, and always of some use: what this is, what a visitor
// can do with it, or what time it is.

/** An invitation for each visual. "Tap" fits a finger and a mouse. */
const INVITATIONS = {
  spocks: 'One pen, going round and round. No two spirals are the same.',
  spiro: 'Tap the picture. Where you tap decides the note.',
  knot: 'Try to follow the line with your eyes. It has no end.',
  lace: 'Hundreds of threads, and not one of them is straight.',
  ribbons: 'Breathe in with the ribbons. And slowly out.',
  starspin: 'Pick a star, and see where it takes you.',
  flow: 'Tap the dots, and blow them away.',
  kaleido: 'Everything here is one small piece, seen in many mirrors.',
  mandala: 'Take a moment. The circle will wait for you.',
  layers: 'Tap anywhere, and watch the rings meet.',
  fractals: 'However close you look, there is always more.',
  illusions: 'Are you sure that is moving? Look again.',
  wormhole: 'Next stop, somewhere far away.',
  tunnel: 'Hold on. There is no speed limit in here.',
  mirrors: 'Only a few of these lights are real. Can you tell which?',
  blocks: 'The walls are awake.',
  cave: 'It is quiet down here. Listen for the drops.',
  aurora: 'Tap the sky for a shooting star, and make a wish.',
  fireworks: 'Tap the sky, and send up a rocket.',
  particles: 'Tap the dust, and see it scatter.',
  rain: 'Stay a while. It is raining outside.',
  jelly: 'Tap softly. They are a little shy.',
  landscape: 'What a view. Stay as long as you like.',
  city: 'Somewhere up there, someone is still awake.',
  water: 'Throw a stone into the lake. Just tap the water.',
  metaballs: 'Tap to add another drop.',
  marble: 'Tap to let a drop of ink fall in.',
  reaction: 'This grows by itself. Tap to plant something new.',
  life: 'Every dot is alive. Tap to give them company.',
  cyclic: 'Every color chases the next. Tap to start a new race.',
  orb: 'Hello, little planet.',
  gears: 'Every wheel here turns another one.',
  frost: 'Tap the glass, and let a new crystal grow.',
  gem: 'It took nature a million years. Here it takes a minute.',
  spectrum: 'Play some music, and watch it dance.',
};

export const invitationFor = (visual) => INVITATIONS[visual] ?? 'Tap the picture, and see what happens.';

export function greeting(hour) {
  if (hour >= 5 && hour < 11) return 'Good morning, and welcome.';
  if (hour >= 11 && hour < 17) return 'Hello, and welcome.';
  if (hour >= 17 && hour < 23) return 'Good evening, and welcome.';
  return 'Hello, night owl.';
}

/** "It is twenty past three" would need a table for each language; every voice can read 15:20 well. */
export function timeLine(date, language = 'en') {
  const time = new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(date);
  return language.startsWith('en') ? `It is ${time}.` : time;
}
