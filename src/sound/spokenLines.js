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
  galaxy: ['Every dot is a star. Tap, and see them find their way back.', 'You are looking at a galaxy. You live in one, too.'],
  rain: ['Stay a while. It is raining outside.', 'The best place to be when it rains is behind a window.'],
  jelly: ['Tap softly. They are a little shy.', 'Jellyfish have no brain and no worries.'],
  smoke: ['Tap to blow a puff of smoke.', 'It never takes the same shape twice.'],
  skygarden: ['Tap the sky, and let the birds fly up.', 'The windmills do the work up there. The people have time for tea.'],
  sunwindow: ['Tap the glass, and watch the light run through it.', 'The sun is the painter here. The glass only helps.'],
  gardentown: ['Tap a garden, and switch on the lamps.', 'Everything this town needs, it grows itself.'],
  landscape: ['What a view. Stay as long as you like.', 'The air is very good up there.'],
  city: ['Somewhere up there, someone is still awake.', 'Every light is somebody. One of them just made tea.'],
  skycity: ['This city is still being built. It always will be.', 'Up there, someone is late for work. They took the flying car.'],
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

/** When its life (src/lifeCycle.js) is at its best: what there is to see. */
const IN_BLOOM = {
  spocks: 'Look, the drawing is complete. Now it starts over, a little different.',
  spiro: 'All the pens are drawing now.',
  knot: 'The knot is closed. There is no end to find any more.',
  lace: 'The last thread is in. Look how fine it is.',
  ribbons: 'The ribbons are at their brightest now.',
  starspin: 'All the stars are dancing.',
  flow: 'The whole swarm is here.',
  kaleido: 'The crystal picture is complete. It only looks like this once.',
  mandala: 'The flower is open. This is a good moment to look.',
  layers: 'All the sheets are in place. See the pattern they make together?',
  fractals: 'This is as rich as the shape gets.',
  illusions: 'The trick is at its strongest. Look at one spot, and see what happens around it.',
  coderain: 'The machine is running at full speed.',
  wormhole: 'The tunnel is wide open.',
  tunnel: 'Everything in here is alive now.',
  mirrors: 'All the lanterns are lit.',
  blocks: 'The whole wall is awake.',
  cave: 'The cave is full of light now.',
  aurora: 'This is what people travel all the way north for.',
  fireworks: 'Here comes the finale.',
  particles: 'A pinch of dust, and look at it now.',
  galaxy: 'A whole galaxy, and it began with a little dust.',
  rain: 'It is really pouring out there.',
  jelly: 'They are all grown up. Say hello.',
  smoke: 'Look at the shapes in the smoke.',
  skygarden: 'Every island is a garden now. It began as a bare rock.',
  sunwindow: 'The last pane is in. Now the sun can do the rest.',
  gardentown: 'The whole town is in blossom. This is a good day to visit.',
  landscape: 'The lights are on in the cabins. Somebody is home.',
  city: 'The whole city is awake.',
  skycity: 'Every tower is up. It will not stay that way for long.',
  water: 'The lake is at its most beautiful now.',
  metaballs: 'So many drops, and once it was only one.',
  marble: 'All the colors are in. It is finished, for a moment.',
  reaction: 'A few spots, and now a whole coral.',
  life: 'Look how many there are. They all come from a few.',
  cyclic: 'Great spirals. Nobody planned them.',
  orb: 'It has become a world of its own.',
  gears: 'Every wheel is in its place, and the machine runs.',
  frost: 'The window is full of ice flowers.',
  gem: 'The crystal is at its brightest now.',
  spectrum: 'Everything is on. This is the high point of the concert.',
};

/** When the stars have made another galaxy. By the name in src/galaxies.js. */
const GALAXY_LINES = {
  Spiral: 'A spiral galaxy. The arms stay, and the stars pass through them.',
  'Grand spiral': 'A grand spiral. Two great arms, turning very slowly.',
  'Barred spiral': 'A barred spiral. Our own Milky Way looks a bit like this.',
  Feathery: 'This one has no real arms. It is all feathers.',
  Ring: 'A ring of stars, with nearly nothing in between.',
  Wheel: 'A galaxy like a wheel. There is a real one like this out there.',
  Sombrero: 'Seen from the side, this one looks like a hat.',
  'Star ball': 'A ball of stars. The real ones are among the oldest things there are.',
  'Two meeting': 'Two galaxies that pull at each other. It takes them hundreds of millions of years.',
  'With jets': 'There is a black hole in the middle, and it shoots out two beams of light.',
  'Star cloud': 'A small wild cloud, where new stars are born.',
};

/** What the voice says when something happens, so it is about what people see and hear at that moment. */
const MOMENTS = {
  old: ['It is getting old. That is part of it.', 'It is slowing down now. A tap keeps it going a little longer.', 'Look now, before it goes.'],
  born: ['And here is a new one. No two are the same.', 'It starts all over again. Watch it grow.', 'A new one begins. Tap to help it along.'],
  deep: ['Do not look for the end. There is none.', 'Deeper and deeper, and you have not moved at all.'],
  tower: ['There goes another tower.', 'A new building, with a new view.'],
  swimmer: ['Look down. There comes another one.', 'They swim up, and up, and never look back.'],
  melt: ['Watch it closely. It is turning into something else.', 'It never stays the same shape for long.'],
  rain: ['Here comes the rain.', 'Did you bring an umbrella?'],
  snow: ['It is snowing.', 'Snow. Everything sounds softer now.'],
  confetti: ['Somebody has something to celebrate.', 'Congratulations, to whoever it is.'],
  storm: ['Did you see that? Count until the thunder comes.', 'The storm is out there. You are in here.'],
  visitor: ['Hello there. Every tap is a note: high up is high, low down is low.', 'Hello. Go on, it likes to be touched.'],
  player: ['That was a nice tune. I will remember it.', 'You play well. Listen, it is coming back in the music.'],
};

/** turn: how many lines it has said already. Null when there is nothing to say about it. */
export function momentLine(what, visual, turn = 0) {
  if (what === 'blooming') return IN_BLOOM[visual] ?? null;
  if (what === 'galaxy') return GALAXY_LINES[visual] ?? null; // here `visual` is the kind
  const lines = MOMENTS[what];
  return lines ? lines[turn % lines.length] : null;
}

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
