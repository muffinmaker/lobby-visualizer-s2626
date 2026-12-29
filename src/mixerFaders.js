/**
 * DJ-style channel strip for the Shader Mixer. The first channel is always the active visual: the
 * picture everything else is mixed onto, so it stays at 100 %. After it comes one vertical opacity
 * fader per added shader layer.
 * Each channel has an on/off button, a fader (0–100 %) and its shader name. Pushing a fader up on an
 * off channel turns it on, like opening a channel on a DJ mixer.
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
  min-width: calc(52px * var(--menu-scale, 1));
  max-width: calc(84px * var(--menu-scale, 1));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 5px 4px 6px;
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
.mixer-channel-main { pointer-events: none; }
.mixer-channel.is-main .mixer-fader { cursor: default; }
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
  width: calc(34px * var(--menu-scale, 1));
  height: calc(120px * var(--menu-scale, 1));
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
  left: 2px;
  right: 2px;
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
.mixer-channel-value {
  font-size: calc(0.66rem * var(--menu-scale, 1));
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}
.mixer-channel-name {
  font-size: calc(0.62rem * var(--menu-scale, 1));
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: center;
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
 * @param {() => string} opts.getMain  id of the active visual
 * @param {(id: string) => string} opts.getLabel
 * @param {(index: number, final: boolean) => void} opts.onChange  called after a slot's mix/on changed
 */
export function createMixerFaders({ getSlots, getMain, getLabel, onChange }) {
  ensureStyle();
  const root = document.createElement('div');
  root.className = 'mixer-faders';
  root.dataset.help = 'The first channel is the active visual. The faders after it are your layers: slide up to fade a layer in, down to fade it out. The button turns a layer on or off.';
  let channels = [];
  const main = buildMain();

  /** The active visual: always first, always full, nothing to drag. */
  function buildMain() {
    const el = document.createElement('div');
    el.className = 'mixer-channel is-main';
    el.innerHTML = `
      <button type="button" tabindex="-1" class="mixer-channel-on mixer-channel-main">MAIN</button>
      <div class="mixer-fader"><div class="mixer-fader-track"><div class="mixer-fader-fill" style="height:100%"></div></div></div>
      <div class="mixer-channel-value">100%</div>
      <div class="mixer-channel-name"></div>`;
    return { el, name: el.querySelector('.mixer-channel-name') };
  }

  function paintMain() {
    const name = getLabel(getMain());
    if (main.name.textContent === name) return;
    main.name.textContent = name;
    main.el.title = `${name}: the active visual. Layers are mixed on top of it.`;
  }

  function paint(channel, slot) {
    const mix = clamp(slot.mix ?? 0);
    channel.el.classList.toggle('is-off', !slot.on);
    channel.on.textContent = slot.on ? 'ON' : 'OFF';
    channel.fill.style.height = `${mix}%`;
    channel.cap.style.bottom = `calc(6px + (100% - 12px) * ${mix / 100})`;
    channel.value.textContent = `${mix}%`;
    channel.fader.setAttribute('aria-valuenow', String(mix));
    const name = getLabel(slot.shader);
    if (channel.name.textContent !== name) {
      channel.name.textContent = name;
      channel.name.title = name;
      channel.fader.setAttribute('aria-label', `${name} opacity`);
    }
  }

  function setMix(index, value, final) {
    const slot = getSlots()[index];
    if (!slot) return;
    const mix = clamp(value);
    if (mix === slot.mix && !final) return;
    slot.mix = mix;
    if (mix > 0 && !slot.on) slot.on = true;
    paint(channels[index], slot);
    onChange(index, final);
  }

  function build(index) {
    const el = document.createElement('div');
    el.className = 'mixer-channel';
    const on = document.createElement('button');
    on.type = 'button';
    on.className = 'mixer-channel-on';
    on.title = 'Turn this layer on or off';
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
    const value = document.createElement('div');
    value.className = 'mixer-channel-value';
    const name = document.createElement('div');
    name.className = 'mixer-channel-name';
    el.append(on, fader, value, name);

    on.addEventListener('click', (event) => {
      event.stopPropagation();
      const slot = getSlots()[index];
      if (!slot) return;
      slot.on = !slot.on;
      paint(channels[index], slot);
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
      setMix(index, getSlots()[index]?.mix ?? 0, true);
    };
    fader.addEventListener('pointerup', end);
    fader.addEventListener('pointercancel', end);
    fader.addEventListener('dblclick', (event) => {
      event.stopPropagation();
      setMix(index, 0, true);
    });
    fader.addEventListener('keydown', (event) => {
      const slot = getSlots()[index];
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
      const slot = getSlots()[index];
      if (!slot) return;
      event.preventDefault();
      setMix(index, slot.mix - Math.sign(event.deltaY) * 4, true);
    }, { passive: false });

    return { el, on, fader, fill, cap, value, name };
  }

  /** Rebuild channels after layers were added or removed. */
  function refresh() {
    const slots = getSlots();
    root.replaceChildren(main.el);
    channels = slots.map((_, index) => build(index));
    for (const channel of channels) root.append(channel.el);
    update();
  }

  /** Repaint from slot state (after MIDI, presets or the folder controls change a layer). */
  function update() {
    paintMain();
    const slots = getSlots();
    if (slots.length !== channels.length) {
      refresh();
      return;
    }
    slots.forEach((slot, index) => paint(channels[index], slot));
  }

  /** The layer faders, left to right, for the menu's arrow keys (the main channel has nothing to move). */
  function items() {
    return channels.map((channel, index) => ({
      el: channel.el,
      nudge: (delta) => setMix(index, (getSlots()[index]?.mix ?? 0) + delta, true),
      toggle: () => channel.on.click(),
      name: () => channel.name.textContent,
      get: () => getSlots()[index]?.mix ?? 0,
      set: (mix) => setMix(index, mix, false),
      finish: () => setMix(index, getSlots()[index]?.mix ?? 0, true),
    }));
  }

  return { el: root, refresh, update, items };
}
