// Make a mix video: a recorded mix plays here, the picture follows it, the artist and title of each song stand on
// it, and all of that is saved as one video. Everything stays on this computer.
//
// The picture gets the shape of the video while this is open (body.mix-shape), so nothing has to be cut off later.
// The names are drawn once, on a canvas in #overlay, and the video is the picture with that canvas on top: what
// you see is what is saved. Recording takes as long as the mix, because it is played.
import { isTracklist, cleanSongs, readTime, readTracklist, songAt, writeTime } from './tracklist.js';

export const SHAPES = {
  wide: { name: 'Wide', says: 'YouTube', width: 1920, height: 1080 },
  tall: { name: 'Tall', says: 'Reels, Shorts', width: 1080, height: 1920 },
  square: { name: 'Square', says: 'posts', width: 1080, height: 1080 },
};
const NAMES = { start: { name: 'When a song starts' }, always: { name: 'Always' }, off: { name: 'Off' } };
/** How long a name stays with "When a song starts", and how long it fades, in seconds. */
const NAME_STAYS = 9;
const NAME_FADES = 0.7;
const AUDIO_BITS = 256000;
/** Without a file to write to, the video waits in memory. */
const LONGEST_IN_MEMORY = 15 * 60;
const TYPES = [
  'video/mp4;codecs=avc1.64002A,mp4a.40.2', 'video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.64002A,opus',
  'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm',
];
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** A long video is a big file, so it gets fewer bits a second. */
const videoBits = (seconds) => (seconds > 600 ? 8e6 : 14e6);
const isSound = (file) => /^audio\//.test(file.type) || /\.(mp3|wav|m4a|aac|flac|aiff?|ogg)$/i.test(file.name);
const withoutEnding = (name) => name.replace(/\.[^.]+$/, '');

/** Where DJsON offers a mix: "#mix=PORT/KEY". Only ever this same computer. */
export function readMixLink(hash = window.location.hash) {
  const [, port, key] = /^#mix=(\d{4,5})\/([A-Za-z0-9-]{16,64})$/.exec(hash) ?? [];
  return port && Number(port) < 65536 ? `http://127.0.0.1:${port}/${key}` : null;
}

/** At most two lines that fit. The letters get smaller first, and what still doesn't fit ends in "…". */
function fitLines(pen, text, width, size, weight) {
  for (let px = size; ; px *= 0.92) {
    pen.font = `${weight} ${px}px ${FONT}`;
    const lines = [''];
    for (const word of text.split(/\s+/)) {
      const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (!lines.at(-1) || pen.measureText(longer).width <= width) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    const fits = lines.length <= 2 && lines.every((line) => pen.measureText(line).width <= width);
    if (fits) return { px, lines };
    if (px > size * 0.62) continue;
    const kept = lines.length > 2 ? [lines[0], lines.slice(1).join(' ')] : lines;
    return {
      px,
      lines: kept.map((line) => {
        let short = line;
        while (short && pen.measureText(short === line ? line : `${short}…`).width > width) short = short.slice(0, -1);
        return short === line ? line : `${short.trimEnd()}…`;
      }),
    };
  }
}

/** The artist big, the title under it, bottom left. On a tall video higher up, clear of an app's own buttons. */
export function drawSong(pen, song, { width, height }, alpha) {
  pen.clearRect(0, 0, width, height);
  if (!song || alpha <= 0) return;
  const unit = Math.min(width, height) / 1080;
  const tall = height > width;
  const left = 64 * unit;
  const room = width - left - (tall ? 170 : 64) * unit;
  const rows = [
    song.artist && { ...fitLines(pen, song.artist, room, 62 * unit, 700), weight: 700 },
    song.title && { ...fitLines(pen, song.title, room, (song.artist ? 42 : 58) * unit, 500), weight: 500 },
  ].filter(Boolean);
  const tallness = rows.reduce((sum, { px, lines }) => sum + px * 1.18 * lines.length, 0);
  let y = height - (tall ? height * 0.2 : 60 * unit) - tallness;
  pen.save();
  pen.globalAlpha = alpha;
  pen.fillStyle = '#fff';
  pen.textBaseline = 'top';
  pen.shadowColor = 'rgba(0, 0, 0, 0.8)';
  for (const { px, lines, weight } of rows) {
    pen.font = `${weight} ${px}px ${FONT}`;
    for (const line of lines) {
      // Twice: a wide soft shadow and a narrow one, so it can be read on a bright picture too.
      for (const blur of [28, 6]) {
        pen.shadowBlur = blur * unit;
        pen.fillText(line, left, y);
      }
      y += px * 1.18;
    }
  }
  pen.restore();
}

/** How visible a name is at this moment. */
export function nameAlpha(mode, song, seconds) {
  if (!song || mode === 'off') return 0;
  const since = seconds - song.at;
  const come = Math.min(1, since / NAME_FADES);
  return mode === 'always' ? come : Math.max(0, Math.min(come, (NAME_STAYS - since) / NAME_FADES));
}

/**
 * onListen(): the picture has to follow the mix now. onLeave(): it is closed. onShape(size or null).
 * onRecording(on). play(): make sure the picture runs. toast(words).
 */
export function createMixVideo({ canvas, overlay, onListen, onLeave, onShape, onRecording, play, toast }) {
  let panel = null;
  let audio = null;
  let context = null;
  let bus = null; // the sound of the mix, for the picture, the video and the loudspeakers
  let address = null;
  let mixName = '';
  let songs = [];
  let shape = 'wide';
  let names = 'start';
  let recording = null;
  let held = false; // the page is paused
  let playing = false; // what the person wants, also while the page is paused
  let drawn = '';
  let giver = null; // the address DJsON hands the mix over at
  let pulse = 0;
  const label = document.createElement('canvas');
  label.className = 'mix-names';
  const labelPen = label.getContext('2d');

  const $ = (query) => panel?.querySelector(query);
  const size = () => SHAPES[shape];
  const length = () => (Number.isFinite(audio?.duration) ? audio.duration : 0);

  /** The part to record, or what is wrong with it. */
  function part() {
    const [a, b] = [$('[name="from"]').value, $('[name="to"]').value];
    const from = a.trim() ? readTime(a) : 0;
    const to = b.trim() ? Math.min(readTime(b), length()) : length();
    if (Number.isNaN(from) || Number.isNaN(to)) return { problem: 'Write times like 12:30 or 1:02:30.' };
    if (to - from < 1) return { problem: 'The end has to come after the start.' };
    return { from, to, seconds: to - from };
  }

  function show() {
    if (!panel) return;
    const ready = length() > 0;
    $('.mix-file').textContent = mixName || 'Drop a recorded mix here, and its tracklist (a CUE file)';
    $('.mix-songs').textContent = !mixName ? ''
      : songs.length ? `${songs.length} ${songs.length === 1 ? 'song' : 'songs'} in the tracklist, first: ${[songs[0].artist, songs[0].title].filter(Boolean).join(' - ')}`
        : 'No tracklist yet, so no names. Drop its CUE file, or a text file with lines such as 12:34 Artist - Title.';
    for (const chip of panel.querySelectorAll('.vibe-chip')) {
      chip.setAttribute('aria-pressed', String(chip.dataset.id === (chip.dataset.for === 'shape' ? shape : names)));
      chip.disabled = Boolean(recording);
    }
    for (const field of panel.querySelectorAll('.mix-part input, .mix-choose')) field.disabled = Boolean(recording);
    $('.mix-play').disabled = !ready || Boolean(recording);
    $('.mix-play').textContent = playing && !recording ? 'Pause' : 'Play';
    $('.mix-seek').disabled = !ready || Boolean(recording);
    $('.mix-seek').max = String(length());
    const chosen = ready ? part() : {};
    $('.mix-record').disabled = !ready || (!recording && Boolean(chosen.problem));
    $('.mix-record').textContent = recording ? 'Stop and save' : 'Record the video';
    const gigabytes = ((videoBits(chosen.seconds) + AUDIO_BITS) * chosen.seconds) / 8e9;
    $('.mix-note').textContent = recording ? 'Keep this tab in sight. If you leave it, the recording waits for you.'
      : !ready ? '' : chosen.problem
        ?? `Takes ${writeTime(chosen.seconds)}, as long as the music. About ${gigabytes < 1 ? `${Math.max(1, Math.round(gigabytes * 1000))} MB` : `${gigabytes.toFixed(1)} GB`}.`;
    showTime();
  }

  function showTime() {
    if (!panel || !audio) return;
    const at = audio.currentTime;
    const seek = $('.mix-seek');
    if (document.activeElement !== seek || recording) seek.value = String(at);
    $('.mix-time').textContent = recording
      ? `● ${writeTime(at - recording.from)} of ${writeTime(recording.to - recording.from)}` : `${writeTime(at)} / ${writeTime(length())}`;
  }

  function setShape(next) {
    shape = next;
    const { width, height } = size();
    label.width = width;
    label.height = height;
    drawn = '';
    document.body.style.setProperty('--mix-shape', String(width / height));
    onShape(size());
    show();
  }

  function setUp() {
    if (audio) return;
    audio = new Audio();
    audio.crossOrigin = 'anonymous'; // a mix that DJsON hands over comes from another address
    audio.preload = 'auto';
    context = new AudioContext();
    bus = context.createGain();
    context.createMediaElementSource(audio).connect(bus);
    bus.connect(context.destination);
    audio.addEventListener('durationchange', show);
    audio.addEventListener('ended', () => {
      playing = false;
      if (recording) finish();
      show();
    });
    audio.addEventListener('error', () => {
      if (!mixName || !audio.getAttribute('src')) return;
      playing = false;
      toast(`This browser can't play ${mixName}. Try it as MP3 or WAV`);
      mixName = '';
      if (recording) finish();
      show();
    });
  }

  function useSound(url, name) {
    setUp();
    letGo();
    if (address) URL.revokeObjectURL(address);
    address = url.startsWith('blob:') ? url : null;
    playing = false;
    mixName = name;
    audio.src = url;
    audio.load();
    onListen();
    show();
  }

  async function useFiles(files) {
    if (recording) {
      toast('Stop the recording first');
      return;
    }
    const list = [...files];
    const sound = list.find(isSound);
    const tracks = list.find((file) => isTracklist(file.name));
    if (!sound && !tracks) {
      toast('Drop a mix (MP3, WAV, M4A) or its tracklist (CUE or text)');
      return;
    }
    open();
    if (sound) {
      songs = [];
      useSound(URL.createObjectURL(sound), withoutEnding(sound.name));
    }
    if (tracks) {
      songs = readTracklist(await tracks.text());
      drawn = '';
      if (!songs.length) toast(`No songs with times found in ${tracks.name}`);
      show();
    }
  }

  /** DJsON may stop handing over: the mix isn't needed any more. */
  function letGo() {
    clearInterval(pulse);
    if (giver) fetch(`${giver}/done`, { keepalive: true }).catch(() => {});
    giver = null;
  }

  /** A mix from DJsON, which hands it over at an address on this computer. */
  async function useLink(base) {
    if (recording) {
      toast('Stop the recording first');
      return;
    }
    open();
    try {
      const answer = await fetch(`${base}/mix.json`);
      if (!answer.ok) throw new Error(String(answer.status));
      const mix = await answer.json();
      songs = cleanSongs(mix.songs);
      useSound(`${base}/sound`, String(mix.name || 'Mix').slice(0, 200));
      giver = base;
      pulse = setInterval(() => fetch(`${base}/alive`).catch(() => {}), 60000); // DJsON stops when it hears nothing for long
    } catch {
      toast('DJsON did not answer. Keep it open, allow this page to reach it, and press its button again');
    }
  }

  async function start() {
    if (!length()) return;
    playing = true;
    play(); // a paused picture would stand still
    await context.resume();
    if (!held) await audio.play().catch(() => { playing = false; });
    show();
  }

  function stop() {
    playing = false;
    audio?.pause();
    show();
  }

  // ---- Recording ----

  async function record() {
    const { from, to, seconds, problem } = part();
    if (problem || recording) return;
    const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
    const ending = mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';
    const fileName = `${mixName.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Mix'} ${SHAPES[shape].name.toLowerCase()}.${ending}`;
    // Straight into a file where the browser can do that: an hour of video doesn't fit in memory.
    let writer = null;
    if (window.showSaveFilePicker) {
      try {
        const file = await window.showSaveFilePicker({
          suggestedName: fileName, types: [{ description: 'Video', accept: { [`video/${ending}`]: [`.${ending}`] } }],
        });
        writer = await file.createWritable();
      } catch (error) {
        if (error?.name !== 'AbortError') toast('The video could not be saved there');
        return;
      }
    } else if (seconds > LONGEST_IN_MEMORY) {
      toast('This browser can record 15 minutes at most. Use Chrome or Edge on a computer for longer videos');
      return;
    }
    if (!panel || recording) {
      writer?.abort();
      return;
    }

    stop();
    await seek(from);
    await context.resume();
    const { width, height } = size();
    const film = document.createElement('canvas');
    film.width = width;
    film.height = height;
    const pen = film.getContext('2d', { alpha: false });
    const sound = context.createMediaStreamDestination();
    bus.connect(sound);
    const stream = new MediaStream([...film.captureStream(60).getVideoTracks(), ...sound.stream.getAudioTracks()]);
    const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), videoBitsPerSecond: videoBits(seconds), audioBitsPerSecond: AUDIO_BITS });
    const now = { from, to, recorder, film, pen, sound, stream, writer, fileName, parts: [], writing: Promise.resolve(), bytes: 0, failed: false, stopping: false };
    recorder.ondataavailable = ({ data }) => {
      if (!data.size) return;
      now.bytes += data.size;
      if (!writer) now.parts.push(data);
      else {
        now.writing = now.writing.then(() => writer.write(data)).catch(() => {
          if (now.failed) return;
          now.failed = true; // the disk is full, most likely
          finish();
        });
      }
    };
    recorder.onerror = () => {
      now.failed = true;
      finish();
    };
    recorder.onstop = () => save(now);
    recording = now;
    onRecording(true);
    drawn = '';
    update();
    recorder.start(1000);
    if (held) recorder.pause();
    await start();
  }

  const seek = (to) => new Promise((done) => {
    if (Math.abs(audio.currentTime - to) < 0.01) {
      done();
      return;
    }
    audio.addEventListener('seeked', done, { once: true });
    audio.currentTime = to;
  });

  function finish() {
    if (!recording || recording.stopping) return;
    recording.stopping = true;
    stop();
    // The browser may have stopped it by itself after an error; then it was saved already.
    if (recording.recorder.state !== 'inactive') recording.recorder.stop();
  }

  async function save(now) {
    bus.disconnect(now.sound);
    now.stream.getTracks().forEach((track) => track.stop());
    stop();
    await now.writing;
    try {
      if (now.writer) await now.writer.close();
      else if (now.bytes) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob(now.parts, { type: now.recorder.mimeType.split(';')[0] }));
        link.download = now.fileName;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      }
    } catch {
      now.failed = true;
    }
    recording = null;
    onRecording(false);
    if (now.failed) toast('The recording stopped early. Is the disk full?');
    else toast(now.writer ? 'Video saved' : `Video saved in Downloads: ${now.fileName}`);
    show();
  }

  // ---- The panel ----

  const chips = (which, choices) => Object.entries(choices).map(([id, { name, says }]) => `
    <button type="button" class="vibe-chip" data-for="${which}" data-id="${id}"><strong>${name}</strong>${says ? `<span>${says}</span>` : ''}</button>`).join('');

  function open() {
    if (panel) return;
    panel = document.createElement('section');
    panel.id = 'mix-video';
    panel.setAttribute('aria-label', 'Make a mix video');
    panel.innerHTML = `
      <h2>Make a mix video</h2>
      <button type="button" class="welcome-close" aria-label="Close">×</button>
      <p class="mix-file"></p>
      <p class="mix-songs"></p>
      <button type="button" class="mix-choose">Choose files…</button>
      <input class="mix-input" type="file" multiple hidden accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.aif,.aiff,.cue,.txt">
      <h3>Shape</h3><div class="vibe-chips">${chips('shape', SHAPES)}</div>
      <h3>Artist and title</h3><div class="vibe-chips">${chips('names', NAMES)}</div>
      <div class="mix-part">
        <label>From <input name="from" placeholder="0:00" autocomplete="off"></label>
        <label>to <input name="to" placeholder="the end" autocomplete="off"></label>
      </div>
      <div class="mix-player">
        <button type="button" class="mix-play">Play</button>
        <input class="mix-seek" type="range" min="0" step="0.1" value="0" aria-label="Place in the mix">
        <span class="mix-time">0:00</span>
      </div>
      <button type="button" class="mix-record vibe-start">Record the video</button>
      <p class="mix-note"></p>`;
    document.body.append(panel);
    overlay.prepend(label);
    document.body.classList.add('mix-shape');
    // Space and the arrows work the buttons in here, not the picture.
    panel.addEventListener('keydown', (event) => event.stopPropagation());
    panel.addEventListener('click', (event) => {
      const chip = event.target.closest('.vibe-chip');
      if (chip?.dataset.for === 'shape') setShape(chip.dataset.id);
      else if (chip) {
        names = chip.dataset.id;
        show();
      }
    });
    $('.welcome-close').addEventListener('click', close);
    $('.mix-choose').addEventListener('click', () => $('.mix-input').click());
    $('.mix-input').addEventListener('change', (event) => {
      useFiles(event.target.files);
      event.target.value = '';
    });
    $('.mix-play').addEventListener('click', () => (playing ? stop() : start()));
    $('.mix-seek').addEventListener('input', (event) => {
      audio.currentTime = Number(event.target.value);
      showTime();
    });
    for (const field of panel.querySelectorAll('.mix-part input')) field.addEventListener('input', show);
    $('.mix-record').addEventListener('click', () => (recording ? finish() : record()));
    setShape(shape);
  }

  function close() {
    if (!panel) return;
    if (recording) {
      toast('Stop the recording first');
      return;
    }
    stop();
    letGo();
    panel.remove();
    panel = null;
    label.remove();
    document.body.classList.remove('mix-shape');
    onShape(null);
    if (audio) {
      mixName = '';
      songs = [];
      audio.removeAttribute('src');
      audio.load();
      if (address) URL.revokeObjectURL(address);
      address = null;
      context.suspend();
    }
    onLeave();
  }

  // ---- Every frame, right after the picture is drawn: the canvas can only be copied in the same turn ----

  function update() {
    if (!panel || !audio) return;
    const at = audio.currentTime;
    const song = songAt(songs, at);
    const alpha = nameAlpha(names, song, at);
    const { width, height } = size();
    const key = alpha ? `${song.at} ${song.artist} ${song.title} ${alpha.toFixed(2)}` : '';
    if (key !== drawn) {
      drawn = key;
      drawSong(labelPen, song, { width, height }, alpha);
    }
    if (recording) {
      recording.pen.drawImage(canvas, 0, 0, width, height);
      if (alpha) recording.pen.drawImage(label, 0, 0);
      if (at >= recording.to) finish();
    }
    showTime();
  }

  const hasFiles = (event) => event.dataTransfer?.types.includes('Files');
  window.addEventListener('dragover', (event) => {
    if (hasFiles(event)) event.preventDefault();
  });
  window.addEventListener('drop', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    useFiles(event.dataTransfer.files);
  });
  window.addEventListener('pagehide', letGo);
  window.addEventListener('beforeunload', (event) => {
    if (recording) event.preventDefault();
  });

  return {
    open, close, update, useFiles, useLink,
    get isOpen() {
      return Boolean(panel);
    },
    get recording() {
      return Boolean(recording);
    },
    /** For Music Mode: the sound of the mix as a stream. Null while there is no mix. */
    openEar() {
      if (!mixName) return null;
      const ear = context.createMediaStreamDestination();
      bus.connect(ear);
      return { stream: ear.stream, close: () => bus.disconnect(ear) };
    },
    /** The page stands still (hidden, or Pause): the mix and the video wait with it. */
    setPaused(on) {
      held = on;
      if (!audio) return;
      const recorder = recording?.recorder;
      if (on) {
        if (recorder?.state === 'recording') recorder.pause();
        audio.pause();
      } else if (playing) {
        if (recorder?.state === 'paused') recorder.resume();
        audio.play().catch(() => stop());
      }
    },
  };
}
