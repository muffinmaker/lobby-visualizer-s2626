---
name: run-lobby-visualizer
description: Run, start, open, screenshot or try out the Lobby Visualizer (visuals, presets, sliders, menu, phone bar, kiosk). Use to look at a visual, check that a change works in the real app, take a screenshot, or measure fps.
---

# Run the Lobby Visualizer

A fullscreen WebGL page (Three.js, lil-gui, Vite). `driver.mjs` next to this file starts this folder's code, opens it
in a hidden Chrome, does the steps you list, in order, and saves screenshots. All paths below start at the repo root.

## Prerequisites

Node 22 and a Chrome. The driver uses `QA_CHROME` if set, else Google Chrome, else Microsoft Edge (Mac), else
Playwright's own Chromium. Nothing else had to be installed. The libraries:

```bash
npm ci
```

## Run (agent path)

```bash
node .claude/skills/run-lobby-visualizer/driver.mjs menu=off visual=orb preset='Ember Orb' set=uZoom:10 shot=orb state
```

This takes about 10 seconds. Then **open the PNG and look at it** (`qa-output/run/orb.png`; git ignores that folder).
Exit code 1 means a step failed, the page logged an error, or a screenshot was blank.

With no steps, the driver prints every step and option. The most used:

| Step | What it does |
| --- | --- |
| `list`, `presets` | ids of all visuals; preset names of the current one |
| `visual=orb`, `preset='Ember Orb'` | open a visual, pick one of its presets |
| `get=zoom`, `set=uZoom:80` | find a setting's key and value; move it the way its slider does |
| `menu=on`, `menu=off` | unfold the menu; hide it with the fps line |
| `click=…`, `key=KeyP`, `drag=300,400,900,300` | real mouse and keyboard |
| `shot=name`, `state`, `fps`, `wait=3000` | look, read, measure, let it run |
| `eval='qa.openFolderCount'` | anything else on the `window.__lobbyQA` hook (end of `src/main.js`) |

Click through the menu, the phone bar, and Kiosk:

```bash
node .claude/skills/run-lobby-visualizer/driver.mjs visual=orb menu=on 'click=text="Look & Colors"' shot=menu
node .claude/skills/run-lobby-visualizer/driver.mjs --phone visual=jelly 'click=text="Mix"' shot=phone
node .claude/skills/run-lobby-visualizer/driver.mjs --query kiosk state shot=kiosk
```

To check a change, run the same steps before and after with a different `--out` folder and compare the pictures.
Each driver starts its own copy on a free port, so it never touches a dev server that is already open. Without a
graphics card, run one at a time: four at once made clicks time out.

## Run (human path)

```bash
npm run dev
```

Opens at http://localhost:5173 until Ctrl+C. Useless without a screen.

## Test

`npm run build` takes seconds. The full check, `npm run qa`, needs a real graphics card, so run it on the Mac (command
in CLAUDE.md). In a cloud container without one it took 8.5 minutes and failed for that reason alone: fps far below
the Mac's baseline, then timing checks and a click that timed out. Don't "fix" those or save a new baseline there.

## Gotchas

- **`?qa` changes the page.** The driver adds it to get the test hook. It also skips the first-visit welcome card and
  turns Auto quality off, so those two can't be tried with this driver.
- **`menuVisible` is true while the menu is folded** to its small toolbar, which is how the page starts. `menu=on`
  unfolds it. Two quick Spaces move the menu to another corner instead.
- **`text=Colors` finds hidden things.** Menu words also sit in closed lists. The driver clicks only what is visible;
  exact text in quotes (`text="Look & Colors"`) is safer still.
- **`set=` takes values beyond a slider's range** without complaint. Sliders run 0–100.
- **Saving a preset under a dev server rewrites `presets/saved-presets.json`**, a file in git. The driver blocks that.
  With `npm run dev`, check `git status` afterwards.
- **Pictures move**, so two shots of the same look are never pixel-identical. Compare by eye.
- **The key hint at the bottom** goes away after 8 seconds: put `wait=6000` before a clean `shot`.
- **`fps` without a graphics card** is about 10–15. Compare it only with another run on the same machine.

## Troubleshooting

- `no control "…" on this visual`: each visual has its own sliders. Open it first, then look the key up with `get=`.
- `locator.click: Timeout … exceeded`: the thing is not on screen (put `menu=on` first, and open its section), or
  the machine is too busy (run one driver at a time).
