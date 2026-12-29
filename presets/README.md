# Saved presets

`saved-presets.json` holds the presets you save with **Save preset** in the menu.
Because it lives in the project, it is kept in git (and on GitHub) like any other
file, and the live site gets the same presets after you push and it deploys.

How it works:

- When you run the visualizer on your Mac with `npm run dev`, Save, Rename and
  Delete write straight into this file.
- On the live site (Netlify) the page cannot write files, so new saves stay in that
  browser only and a `.json` copy downloads as before. Drop that file into the menu's
  Upload preset button while running `npm run dev` to add it here.
- After saving, commit and push this file to keep the presets on GitHub.
