// What the spoken voice says. Short, friendly, and always of some use: what this is, what a visitor
// can do with it, or what time it is.

/** An invitation for each visual, and something to say the next time. "Tap" fits a finger and a mouse. */
const INVITATIONS = {
  spocks: ['One pen, going round and round. No two spirals are the same.', 'It has been drawing since you came in. It is never quite done.'],
  spiro: ['Tap the picture. Where you tap decides the note.', 'Every pen has its own way. Together they make a dance.'],
  knot: ['Try to follow the line with your eyes. It has no end.', 'One rope, and no beginning.'],
  lace: ['Hundreds of threads, and not one of them is straight.', 'It takes a lot of patience to be this delicate.'],
  ribbons: ['Breathe in with the ribbons. And slowly out.', 'Look at one ribbon, and let the others go.'],
  starspin: ['Pick a star, and see where it takes you.', 'They have been dancing all day. They are not tired yet.'],
  flow: ['Tap the dots, and blow them away.', 'Nothing here is in a hurry. You do not have to be either.'],
  kaleido: ['Everything here is one small piece, seen in many mirrors.', 'You will never see this exact pattern again.'],
  mandala: ['Take a moment. The circle will wait for you.', 'Start in the middle, and let your eyes walk outward.'],
  layers: ['Tap anywhere, and watch the rings meet.', 'Two simple patterns, and a third one that nobody drew.'],
  fractals: ['However close you look, there is always more.', 'The small parts look like the big ones. All the way down.'],
  illusions: ['Are you sure that is moving? Look again.', 'Your eyes are working hard right now. Give them a moment.'],
  coderain: ['Tap, and send a wave through the letters.', 'If you can read this, you have been here too long.'],
  wormhole: ['Next stop, somewhere far away.', 'Please keep your hands inside the wormhole.'],
  tunnel: ['Hold on. There is no speed limit in here.', 'We are nearly there. We are always nearly there.'],
  mirrors: ['Only a few of these lights are real. Can you tell which?', 'Look far into the back. That one is a mirror too.'],
  blocks: ['The walls are awake.', 'Every stone here knows its place. For a moment, at least.'],
  cave: ['It is quiet down here. Listen for the drops.', 'These crystals make their own light.'],
  aurora: ['Tap the sky for a shooting star, and make a wish.', 'This is the north, on a very good night.'],
  fireworks: ['Tap the sky, and send up a rocket.', 'The next one is yours. Tap where it should open.'],
  particles: ['Tap the dust, and see it scatter.', 'A little dust, a little light, and a lot of time.'],
  rain: ['Stay a while. It is raining outside.', 'The best place to be when it rains is behind a window.'],
  jelly: ['Tap softly. They are a little shy.', 'Jellyfish have no brain and no worries.'],
  smoke: ['Tap to blow a puff of smoke.', 'It never takes the same shape twice.'],
  landscape: ['What a view. Stay as long as you like.', 'The air is very good up there.'],
  city: ['Somewhere up there, someone is still awake.', 'Every light is somebody. One of them just made tea.'],
  water: ['Throw a stone into the lake. Just tap the water.', 'Listen to the lake. It has nothing to tell you, and that is nice.'],
  metaballs: ['Tap to add another drop.', 'They meet, they become one, they change their minds.'],
  marble: ['Tap to let a drop of ink fall in.', 'Paint on water. It only does this once.'],
  reaction: ['This grows by itself. Tap to plant something new.', 'Nobody is drawing this. It draws itself.'],
  life: ['Every dot is alive. Tap to give them company.', 'Three simple rules, and look what happens.'],
  cyclic: ['Every color chases the next. Tap to start a new race.', 'Nobody wins this race, and nobody minds.'],
  orb: ['Hello, little planet.', 'It is a small world. This one, anyway.'],
  gears: ['Every wheel here turns another one.', 'If you ever wondered what makes the world go round.'],
  frost: ['Tap the glass, and let a new crystal grow.', 'No two ice flowers are alike.'],
  gem: ['It took nature a million years. Here it takes a minute.', 'Look into it, not at it.'],
  spectrum: ['Play some music, and watch it dance.', 'Low notes on the left, high notes on the right.'],
};

/** turn: how many times it has spoken already, so it doesn't repeat itself. */
export const invitationFor = (visual, turn = 0) => {
  const lines = INVITATIONS[visual] ?? ['Tap the picture, and see what happens.'];
  return lines[turn % lines.length];
};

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
