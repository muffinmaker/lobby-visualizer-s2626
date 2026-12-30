// Writes CHANGELOG.md from the git history: what changed on each day, newest first.
// Run: npm run changelog
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64e6 });

if (git('rev-parse', '--is-shallow-repository').trim() === 'true') {
  console.error('This copy has only part of the history. Run first: git fetch --unshallow');
  process.exit(1);
}

// Housekeeping that nobody using the visualizer would notice.
const SKIP = /^(merge|revert "merge|wip\b|bump|changelog)/i;

const days = new Map();
for (const line of git('log', '--no-merges', '--date=short', '--format=%ad%x09%s').trim().split('\n')) {
  const [day, subject] = line.split('\t');
  if (!subject || SKIP.test(subject)) continue;
  if (!days.has(day)) days.set(day, new Set());
  days.get(day).add(subject);
}

const nice = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});
const lines = ['# What changed', '', 'Made from the git history by `npm run changelog`. Newest first.', ''];
for (const day of [...days.keys()].sort().reverse()) {
  lines.push(`## ${nice(day)}`, '', ...[...days.get(day)].map((subject) => `- ${subject}`), '');
}
writeFileSync('CHANGELOG.md', lines.join('\n'));
console.log(`CHANGELOG.md: ${days.size} days, ${[...days.values()].reduce((n, set) => n + set.size, 0)} changes`);
