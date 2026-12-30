// Reads which song starts when in a mix: a CUE file (DJsON and most DJ programs save one), or a plain list with
// times, as in a YouTube description ("12:34 Artist - Title").

export const isTracklist = (name) => /\.(cue|txt)$/i.test(name);

/** "1:02:03", "62:03" or "95" in seconds. NaN when it isn't a time. */
export function readTime(text) {
  const parts = String(text).trim().split(':');
  if (parts.length > 3 || !parts.every((part) => /^\d+$/.test(part))) return NaN;
  return parts.reduce((sum, part) => sum * 60 + Number(part), 0);
}

export function writeTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const two = (n) => String(n).padStart(2, '0');
  const [h, m, s] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60];
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

const inQuotes = (line) => (/"(.*)"/.exec(line)?.[1] ?? line.replace(/^\s*\w+\s+/, '')).trim();

function readCue(lines) {
  const songs = [];
  let song = null;
  for (const line of lines) {
    if (/^\s*TRACK\s/i.test(line)) songs.push((song = { at: NaN, artist: '', title: '' }));
    else if (!song) continue; // the title and DJ of the whole mix
    else if (/^\s*TITLE\s/i.test(line)) song.title = inQuotes(line);
    else if (/^\s*PERFORMER\s/i.test(line)) song.artist = inQuotes(line);
    else {
      // Minutes, seconds and 75ths of a second
      const at = /^\s*INDEX\s+01\s+(\d+):(\d+):(\d+)/i.exec(line);
      if (at) song.at = Number(at[1]) * 60 + Number(at[2]) + Number(at[3]) / 75;
    }
  }
  return songs;
}

function readList(lines) {
  return lines.map((line) => {
    const time = /[[(]?\b(\d{1,3}:\d{2}(?::\d{2})?)\b[\])]?/.exec(line);
    if (!time) return null;
    const name = line.replace(time[0], '').trim().replace(/^\d{1,3}[.)]\s+/, '').replace(/^[\s\-–—|]+|[\s\-–—|]+$/g, '');
    const [first, ...rest] = name.split(/\s+[-–—]\s+/);
    return { at: readTime(time[1]), artist: rest.length ? first : '', title: rest.length ? rest.join(' - ') : first };
  });
}

/** The songs in order of time: { at (seconds), artist, title }. Lines without a time or a name are left out. */
export function readTracklist(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  const songs = lines.some((line) => /^\s*TRACK\s+\d+/i.test(line)) ? readCue(lines) : readList(lines);
  return cleanSongs(songs);
}

export function cleanSongs(songs) {
  return (Array.isArray(songs) ? songs : [])
    .map((song) => ({ at: Number(song?.at ?? NaN), artist: String(song?.artist ?? '').slice(0, 200), title: String(song?.title ?? '').slice(0, 200) }))
    .filter((song) => Number.isFinite(song.at) && song.at >= 0 && (song.artist || song.title))
    .sort((a, b) => a.at - b.at);
}

/** The song that plays at this moment, or null before the first one. */
export function songAt(songs, seconds) {
  let now = null;
  for (const song of songs) {
    if (song.at > seconds) break;
    now = song;
  }
  return now;
}
