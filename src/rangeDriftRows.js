/**
 * The line with two handles under a slider, while Drift is on: drag them to where the setting may go.
 * That also starts it; the numbers at the end switch this slider off and on again.
 */
const HELP = 'Drift moves this setting between the two handles. Drag them to where it may go: that starts it. The numbers at the end switch it off and on.';

/**
 * drift: the RangeDrift. onChange(range, before): a finished change, for undo and saving.
 * onMove(): while dragging.
 */
export function addRangeRow({ controller, name, key, spec, drift, onChange, onMove }) {
  const row = controller.domElement;
  const widget = row.querySelector(':scope > .widget');
  const line = document.createElement('div');
  line.className = 'range-line';
  line.dataset.help = HELP;
  const track = document.createElement('div');
  track.className = 'range-track';
  const span = document.createElement('div');
  span.className = 'range-span';
  const handles = ['from', 'to'].map((end) => {
    const handle = document.createElement('div');
    handle.className = 'range-handle';
    handle.tabIndex = 0;
    handle.setAttribute('role', 'slider');
    handle.setAttribute('aria-label', `${name}: drift ${end}`);
    handle.setAttribute('aria-valuemin', spec.min);
    handle.setAttribute('aria-valuemax', spec.max);
    return handle;
  });
  const numbers = document.createElement('button');
  numbers.type = 'button';
  numbers.className = 'range-numbers';
  track.append(span, ...handles);
  line.append(track, numbers);
  widget.append(line);

  const fit = (value) => Math.max(spec.min, Math.min(spec.max, Math.round(value)));
  const get = () => {
    const range = drift.ranges[key];
    return range ? { from: fit(range.from), to: fit(range.to), on: range.on } : { from: spec.min, to: spec.max, on: false };
  };
  const place = (value) => `${((value - spec.min) / (spec.max - spec.min)) * 100}%`;

  function draw() {
    const { from, to, on } = get();
    line.classList.toggle('is-on', on);
    span.style.left = place(from);
    span.style.right = `calc(100% - ${place(to)})`;
    [from, to].forEach((value, i) => {
      handles[i].style.left = place(value);
      handles[i].setAttribute('aria-valuenow', value);
    });
    numbers.textContent = `${from}–${to}`;
    numbers.setAttribute('aria-pressed', String(on));
    numbers.setAttribute('aria-label', `${name}: drift from ${from} to ${to}`);
    numbers.title = on ? 'Press to stop this one' : 'Press to let this one drift';
  }

  /** Put one end somewhere; it can't pass the other one. */
  function put(end, value) {
    const range = get();
    if (end === 0) range.from = Math.min(fit(value), range.to);
    else range.to = Math.max(fit(value), range.from);
    range.on = true;
    drift.setRange(key, range);
    draw();
    onMove();
  }

  // A row keeps the keys for itself while something in it has the focus, so the mouse doesn't give it:
  // Space and Ctrl+Z go on working after a drag. With the Tab key the handles can still be reached.
  line.addEventListener('mousedown', (event) => event.preventDefault());

  let drag = null;
  track.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    const box = track.getBoundingClientRect();
    const at = spec.min + ((event.clientX - box.left) / box.width) * (spec.max - spec.min);
    const { from, to } = get();
    // The nearest one. When both are on the same spot: the one on the side of the finger.
    const end = Math.abs(at - from) === Math.abs(at - to) ? Number(at > to || from === spec.min) : Number(Math.abs(at - to) < Math.abs(at - from));
    const handle = [from, to][end];
    const near = Math.abs(at - handle) / (spec.max - spec.min) * box.width < 9;
    drag = { end, box, before: drift.ranges, offset: near ? handle - at : 0, id: event.pointerId };
    track.setPointerCapture(event.pointerId);
    if (!near) put(end, at);
  });
  track.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const { end, box, offset } = drag;
    put(end, spec.min + ((event.clientX - box.left) / box.width) * (spec.max - spec.min) + offset);
  });
  track.addEventListener('pointerup', (event) => {
    if (drag?.id !== event.pointerId) return;
    const { before } = drag;
    drag = null;
    if (drift.ranges !== before) onChange(name, before);
  });
  // A finger that turned out to scroll the menu: as it was.
  track.addEventListener('pointercancel', () => {
    if (!drag) return;
    drift.setRanges(drag.before);
    drag = null;
    draw();
    onMove();
  });

  handles.forEach((handle, end) => {
    handle.addEventListener('keydown', (event) => {
      const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
      if ((event.ctrlKey || event.metaKey) && event.code === 'KeyZ') document.body.dispatchEvent(new KeyboardEvent('keydown', event));
      if (!step) return;
      event.preventDefault();
      event.stopPropagation();
      const before = drift.ranges;
      const { from, to } = get();
      put(end, [from, to][end] + step * (event.shiftKey ? 10 : 1));
      onChange(name, before);
    });
  });

  numbers.addEventListener('click', (event) => {
    event.stopPropagation();
    const before = drift.ranges;
    const range = get();
    drift.setRange(key, { ...range, on: !range.on });
    draw();
    onMove();
    onChange(name, before);
  });

  draw();
  return { draw, remove: () => line.remove() };
}
