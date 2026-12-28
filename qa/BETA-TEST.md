# Beta test: ten made-up users

28 December 2026, branch `claude/project-thread-pxvz85`.

**These ten people are invented and their answers and scores are simulated.** No real person was asked. What is real: every task was tried in the real app by a test script, and the numbers under "What was measured" come from those runs. Use the scores to choose what to look at, not as proof of what people think.

## In short

- Fun scored highest, ease of use lowest. The app can do a lot, but things were hard to find and random looks could not be taken back.
- Five problems were fixed on this branch: finding a setting, undo, leaving Kiosk, the technical text on the lobby screen, and slow 4K.
- The biggest things left: toolbar icons without words, small preset pictures, and a short stutter the first time some visuals open.

## The users and their scores (simulated, 1 to 5, before the fixes)

| # | Who | Task | Usability | Ease | Smooth | Fun |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Receptionist, lobby touch screen, no keyboard | Start the show, then stop it | 2 | 2 | 5 | 4 |
| 2 | Event planner | Add snow and a greeting | 3 | 2 | 4 | 5 |
| 3 | Person with weak eyesight | Read the menu and the hints | 2 | 2 | 4 | 4 |
| 4 | Teenager on a phone | Find something cool in a minute | 4 | 3 | 4 | 5 |
| 5 | DJ with a Launchkey | Jump between sections during a set | 3 | 3 | 4 | 5 |
| 6 | Person sensitive to flashes | A calm picture | 4 | 4 | 5 | 4 |
| 7 | Designer who changes their mind | Try random looks, go back to the best one | 2 | 2 | 4 | 5 |
| 8 | Owner of an old laptop | Keep it running smoothly | 3 | 3 | 3 | 4 |
| 9 | IT admin with a 4K wall | Install it and leave it | 3 | 3 | 2 | 4 |
| 10 | Keyboard-only user | Turn on snow | 4 | 2 | 4 | 4 |
| | **Average** | | **3.0** | **2.6** | **3.9** | **4.4** |

## What they said (simulated)

1. **Receptionist:** "Starting was one tap. Then I couldn't stop it. I tapped, double-tapped, and in the end pulled the plug."
2. **Event planner:** "I knew there was snow somewhere. Sixteen headings, and I opened six of them."
3. **Weak eyesight:** "The line at the bottom that explains the keys is grey on a moving picture. I didn't notice it."
4. **Teenager:** "Swiping is fun. I don't know what the wave and the round arrow do."
5. **DJ:** "Effects were split over two pages of pads. In the dark I lose track of the page."
6. **Sensitive to flashes:** "Calm did what it says. I would want the new fireworks to be safe too."
7. **Designer:** "I pressed R once too often and my look was gone. Undo said there was nothing to undo."
8. **Old laptop:** "Lite helps. When I open a new visual there is a small hiccup."
9. **IT admin:** "Why does it say 60 fps and particle level on my lobby wall?"
10. **Keyboard only:** "It works, but it took 36 presses to get to snow."

## What was measured

| Test | Before | After |
| --- | --- | --- |
| Top sections in the menu | 16 | 8 |
| Finding Snow | open sections until you see it, or 36 key presses | type "snow", Enter |
| Undo after a random look, preset or visual | did nothing | brings the whole look back |
| Leaving Kiosk by mouse or touch | not possible | hold the corner button for 1.5 seconds |
| Double-click in Kiosk | menu appeared over the show | only the picture |
| Fps text in Kiosk | shown | hidden |
| Rainy Window at 4K | 19 fps | 36 fps |
| Northern Lights at 4K | 29 fps | 51 fps |
| Fireworks at 4K | 30 fps | 41 fps |
| Jellyfish at 4K | 33 fps | 59 fps |
| Clockwork at 4K | 35 fps | 53 fps |
| Brightness jump in Fireworks within 0.3 s, of 255 | 5.4 normally | 3.1 with Calm |
| Longest pause when a visual first opens | mostly 33 to 83 ms; Spirograph 200, Spiro Flow 167 | not changed |

The 4K numbers are from this Mac, in a test browser. The new visuals draw fewer pixels at 4K to reach them; at normal screen sizes nothing changes.

## What was improved

- **Find a setting**: a search box at the top of the menu, for settings, visuals and presets.
- **8 sections instead of 16**, all on one page of Launchkey pads. The visual list has family headings.
- **Undo for whole looks**, with a button in the toolbar and on the phone bar.
- **A way out of Kiosk** for mouse and touch. It has to be held, so passers-by don't stop the show.
- **A clean Kiosk picture**: no fps line, no menu on a double-click.
- **A readable hint line** at the bottom.
- **Less work at 4K** for the five new visuals, and Performance skips Rainy Window in Lite.

## What is left

Ideas to test are in `IMPROVEMENTS.md`, under "Ideas to test". The first one is to repeat this with three real people.
