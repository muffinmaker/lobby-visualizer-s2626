/**
 * DJ-style channel strip for the Shader Mixer. The first channel is always the active visual: the
 * picture everything else is laid on. After it comes one opacity fader per added layer, and a +
 * that brings in another visual. The channels share the width, however many there are.
 * Each channel has its visual's name, an on/off button and a fader (0–100). Pushing a fader up on
 * an off channel turns it on, like opening a channel on a DJ mixer.
 */

const STYLE_ID = 'mixer-faders-style';

const CSS = `
.mixer-faders {
  display: flex;
  gap: 6px;
  padding: 6px 6px 8px;
  overflow-x: auto;
  touch-action: pan-x;
}
.mixer-faders[hidden] { display: none; }
.mixer-channel {
  flex: 1 1 0;
  min-width: calc(38px * var(--menu-scale, 1));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 5px 2px 6px;
  container-type: inline-size;
  border-radius: 6px;
  background: rgb(0 0 0 / 0.28);
}
.mixer-channel.is-off { opacity: 0.55; }
.mixer-channel.is-main { box-shadow: inset 0 0 0 1px var(--number-color, #2cc9ff); }
.mixer-channel.gamepad-menu-focus {
  outline: 2px solid #8fd3ff;
  outline-offset: -1px;
  background: rgba(143, 211, 255, 0.14);
}
.mixer-channel-on {
  border: 0;
  border-radius: 4px;
  font: inherit;
  font-size: 0.62rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  padding: 2px 0;
  width: 100%;
  cursor: pointer;
  background: #333;
  color: #aaa;
}
.mixer-channel:not(.is-off) .mixer-channel-on { background: var(--number-color, #2cc9ff); color: #000; }
.mixer-fader {
  position: relative;
  width: 100%;
  max-width: calc(64px * var(--menu-scale, 1));
  height: calc(var(--fader-height, 72px) * var(--menu-scale, 1));
  cursor: ns-resize;
  touch-action: none;
  outline: none;
}
.mixer-fader:focus-visible { box-shadow: 0 0 0 2px var(--focus-color, #0af); border-radius: 4px; }
.mixer-fader-track {
  position: absolute;
  left: 50%;
  top: 6px;
  bottom: 6px;
  width: 4px;
  transform: translateX(-50%);
  border-radius: 2px;
  background: #111;
  overflow: hidden;
}
.mixer-fader-fill {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--number-color, #2cc9ff);
}
.mixer-fader-cap {
  position: absolute;
  left: 15%;
  right: 15%;
  height: 12px;
  margin-bottom: -6px;
  border-radius: 3px;
  background: linear-gradient(#ddd, #888);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.6);
  pointer-events: none;
}
.mixer-fader-cap::after {
  content: '';
  position: absolute;
  left: 3px;
  right: 3px;
  top: 5px;
  height: 2px;
  background: #222;
}
.mixer-channel-name {
  display: flex;
  align-items: center;
  justify-content: center;
  /* Room for two lines, so the buttons and faders of all channels line up. */
  min-height: calc(1.6rem * var(--menu-scale, 1));
  max-width: 100%;
  /* Smaller when there are many channels, so a name such as Fireworks stays in one piece. */
  font-size: clamp(7.5px, 17cqw, calc(0.66rem * var(--menu-scale, 1)));
  line-height: 1.2;
  text-align: center;
  overflow-wrap: break-word;
  hyphens: auto;
}
.mixer-add {
  position: relative;
  flex: 0 0 calc(34px * var(--menu-scale, 1));
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed rgb(255 255 255 / 0.35);
  border-radius: 6px;
  font-size: calc(1.3rem * var(--menu-scale, 1));
  color: rgb(255 255 255 / 0.8);
}
.mixer-add[hidden] { display: none; }
.mixer-add:hover, .mixer-add:focus-within { border-color: var(--number-color, #2cc9ff); color: #fff; }
.mixer-add.gamepad-menu-focus { outline: 2px solid #8fd3ff; outline-offset: -1px; }
/* The list of visuals lies over the +, unseen: a click on the + opens it. */
.mixer-add select {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
`;

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));

/**
 * @param {object} opts
 * @param {() => Array<{on:boolean, shader:string, mix:number}>} opts.getSlots
 * @param {() => {on:boolean, shader:string, mix:number}} opts.getMain  the active visual
 * @param {(change: {on?:boolean, mix?:number}) => void} opts.setMain
 * @param {(id: string) => string} opts.getLabel
 * @param {Record<string, string>} opts.choices  visual name -> id, for the + list
 * @param {(select: HTMLSelectElement) => void} opts.groupList  sorts that list into families
 * @param {() => boolean} opts.canAdd
 * @param {(id?: string) => void} opts.onAdd
 * @param {(index: number, final: boolean) => void} opts.onChange  called after a slot's mix/on changed (-1: the active visual)
 */
export function createMixerFaders({ getSlots, getMain, setMain, getLabel, choices, groupList, canAdd, onAdd, onChange }) {
  ensureStyle();
  const root = document.createElement('div');
  root.className = 'mixer-faders';
  root.dataset.help = 'One fader for each visual in the picture. The first is the main one, the others lie on top of it. Slide up to make a visual stronger, down to fade it out. The button turns it on or off, and + brings in another visual.';
  let channels = [];
  const MAIN = -1;
  const slotAt = (index) => (index === MAIN ? getMain() : getSlots()[index]);
  const channelAt = (index) => (index === MAIN ? main : channels[index]);
  const change = (index, values) => {
    if (index === MAIN) setMain(values);
    else Object.assign(getSlots()[index], values);
  };
  const main = build(MAIN);
  main.el.classList.add('is-main');
  const plus = buildPlus();

  /** The + at the end: a click opens the list of visuals, picking one adds it as a layer. */
  function buildPlus() {
    const el = document.createElement('div');
    el.className = 'mixer-add';
    el.append('+');
    el.title = 'Add another visual on top';
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Add another visual on top');
    select.append(new Option('Add a visual…', ''));
    for (const [name, id] of Object.entries(choices)) select.append(new Option(name, id));
    groupList(select);
    select.addEventListener('change', () => {
      const id = select.value;
      select.value = '';
      select.blur(); // give the keys back to the picture
      if (id) onAdd(id);
    });
    select.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
    });
    el.append(select);
    return el;
  }

  function paint(channel, slot) {
    const mix = clamp(slot.mix ?? 0);
    channel.el.classList.toggle('is-off', !slot.on);
    channel.on.textContent = slot.on ? 'ON' : 'OFF';
    channel.fill.style.height = `${mix}%`;
    channel.cap.style.bottom = `calc(6px + (100% - 12px) * ${mix / 100})`;
    channel.fader.title = `${mix}`;
    channel.fader.setAttribute('aria-valuenow', String(mix));
    const name = getLabel(slot.shader);
    if (channel.name.textContent !== name) {
      channel.name.textContent = name;
      channel.el.title = channel === main ? `${name}: the main visual. Layers lie on top of it.` : name;
      channel.fader.setAttribute('aria-label', `${name} opacity`);
    }
  }

  function setMix(index, value, final) {
    const slot = slotAt(index);
    if (!slot) return;
    const mix = clamp(value);
    if (mix === slot.mix && !final) return;
    change(index, { mix, on: slot.on || mix > 0 });
    paint(channelAt(index), slotAt(index));
    onChange(index, final);
  }

  function build(index) {
    const el = document.createElement('div');
    el.className = 'mixer-channel';
    const on = document.createElement('button');
    on.type = 'button';
    on.className = 'mixer-channel-on';
    on.title = 'Turn this visual on or off';
    const fader = document.createElement('div');
    fader.className = 'mixer-fader';
    fader.tabIndex = 0;
    fader.setAttribute('role', 'slider');
    fader.setAttribute('aria-orientation', 'vertical');
    fader.setAttribute('aria-valuemin', '0');
    fader.setAttribute('aria-valuemax', '100');
    const track = document.createElement('div');
    track.className = 'mixer-fader-track';
    const fill = document.createElement('div');
    fill.className = 'mixer-fader-fill';
    track.append(fill);
    const cap = document.createElement('div');
    cap.className = 'mixer-fader-cap';
    fader.append(track, cap);
    const name = document.createElement('div');
    name.className = 'mixer-channel-name';
    el.append(name, on, fader);

    on.addEventListener('click', (event) => {
      event.stopPropagation();
      const slot = slotAt(index);
      if (!slot) return;
      change(index, { on: !slot.on });
      paint(channelAt(index), slotAt(index));
      onChange(index, true);
    });

    const valueAt = (clientY) => {
      const rect = fader.getBoundingClientRect();
      const usable = Math.max(1, rect.height - 12);
      return ((rect.bottom - 6 - clientY) / usable) * 100;
    };
    let dragging = false;
    fader.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      dragging = true;
      fader.setPointerCapture?.(event.pointerId);
      fader.focus({ preventScroll: true });
      setMix(index, valueAt(event.clientY), false);
    });
    fader.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      setMix(index, valueAt(event.clientY), false);
    });
    const end = (event) => {
      if (!dragging) return;
      dragging = false;
      fader.releasePointerCapture?.(event.pointerId);
      setMix(index, slotAt(index)?.mix ?? 0, true);
    };
    fader.addEventListener('pointerup', end);
    fader.addEventListener('pointercancel', end);
    fader.addEventListener('dblclick', (event) => {
      event.stopPropagation();
      setMix(index, index === MAIN ? 100 : 0, true);
    });
    fader.addEventListener('keydown', (event) => {
      const slot = slotAt(index);
      if (!slot) return;
      const step = event.shiftKey ? 10 : 2;
      let next = null;
      if (event.key === 'ArrowUp' || event.key === 'ArrowRight') next = slot.mix + step;
      else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') next = slot.mix - step;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = 100;
      if (next === null) return;
      event.preventDefault();
      event.stopPropagation();
      setMix(index, next, true);
    });
    fader.addEventListener('wheel', (event) => {
      const slot = slotAt(index);
      if (!slot) return;
      event.preventDefault();
      setMix(index, slot.mix - Math.sign(event.deltaY) * 4, true);
    }, { passive: false });

    return { el, on, fader, fill, cap, name };
  }

  /** Rebuild channels after layers were added or removed. */
  function refresh() {
    const slots = getSlots();
    root.replaceChildren(main.el);
    channels = slots.map((_, index) => build(index));
    for (const channel of channels) root.append(channel.el);
    root.append(plus);
    plus.hidden = !canAdd();
    update();
  }

  /** Repaint from slot state (after MIDI, presets or the folder controls change a layer). */
  function update() {
    paint(main, getMain());
    const slots = getSlots();
    if (slots.length !== channels.length) {
      refresh();
      return;
    }
    slots.forEach((slot, index) => paint(channels[index], slot));
  }

  function item(index) {
    const channel = channelAt(index);
    const finish = () => setMix(index, slotAt(index)?.mix ?? 0, true);
    return {
      el: channel.el,
      nudge: (delta) => setMix(index, (slotAt(index)?.mix ?? 0) + delta, true),
      toggle: () => channel.on.click(),
      name: () => channel.name.textContent,
      get: () => slotAt(index)?.mix ?? 0,
      set: (mix) => setMix(index, mix, false),
      finish,
    };
  }

  /** The layer faders, left to right. */
  const layerItems = () => channels.map((_, index) => item(index));
  /** Every fader, the main visual's first. */
  const items = () => [item(MAIN), ...layerItems()];
  /** What the menu's arrow keys walk through: the faders, then the + (Enter adds the next visual). */
  function menuItems() {
    if (!canAdd()) return items();
    return [...items(), { el: plus, nudge: (delta) => delta > 0 && onAdd(), toggle: () => onAdd() }];
  }

  return { el: root, refresh, update, items, layerItems, menuItems };
}
