// Picture on a second screen: a window that shows only the picture, with its text and logo, while the menu stays
// here. Drag it to a projector or a second screen and double-click it.
//
// Nothing is drawn twice: after each frame the window gets a copy of the canvas, and the text and logo
// (#overlay) are kept the same as here. They sit in a frame exactly as big as this page, which is then sized to the
// window, so every line breaks at the same word.

/** When the window has another shape: cut off at most this much instead of showing black bars. */
const MOST_CUT = 1.15;

/** Make `copy` the same as `node`, changing only what differs. */
function follow(node, copy) {
  if (node.nodeType !== Node.ELEMENT_NODE) {
    if (copy.nodeValue !== node.nodeValue) copy.nodeValue = node.nodeValue;
    return;
  }
  for (const { name, value } of node.attributes) if (copy.getAttribute(name) !== value) copy.setAttribute(name, value);
  if (copy.attributes.length > node.attributes.length) {
    for (const { name } of [...copy.attributes]) if (!node.hasAttribute(name)) copy.removeAttribute(name);
  }
  if (node.localName === 'canvas') {
    paint(node, copy);
    return;
  }
  const kids = node.childNodes;
  for (let i = 0; i < kids.length; i += 1) {
    let twin = copy.childNodes[i];
    if (!twin || twin.nodeName !== kids[i].nodeName) {
      const fresh = copy.ownerDocument.importNode(kids[i], false);
      if (twin) twin.replaceWith(fresh);
      else copy.append(fresh);
      twin = fresh;
    }
    follow(kids[i], twin);
  }
  while (copy.childNodes.length > kids.length) copy.lastChild.remove();
}

function paint(canvas, copy) {
  if (!canvas.width || !canvas.height) return;
  if (copy.width !== canvas.width) copy.width = canvas.width;
  if (copy.height !== canvas.height) copy.height = canvas.height;
  copy.pen ??= copy.getContext('2d');
  copy.pen.globalCompositeOperation = 'copy';
  copy.pen.drawImage(canvas, 0, 0);
}

export function createSecondScreen({ canvas, overlay, onChange }) {
  let win = null;
  let frame = null;
  let picture = null;
  let words = null;

  function fit() {
    if (!win || !frame) return;
    const [w, h] = [window.innerWidth, window.innerHeight];
    const [x, y] = [win.innerWidth / w, win.innerHeight / h];
    const scale = Math.min(Math.max(x, y), Math.min(x, y) * MOST_CUT);
    const style = `position:absolute;border:0;pointer-events:none;width:${w}px;height:${h}px;left:50%;top:50%;transform:translate(-50%,-50%) scale(${scale})`;
    if (frame.style.cssText !== style && frame.dataset.fit !== style) {
      frame.dataset.fit = style;
      frame.style.cssText = style;
    }
  }

  function close() {
    const was = win;
    if (!was) return;
    win = null;
    frame = null;
    picture = null;
    words = null;
    was.close();
    onChange?.(false);
  }

  function open() {
    const next = window.open('', 'lobby-second-screen', 'popup,width=960,height=540');
    if (!next) return false; // the browser held the window back
    win = next;
    const doc = win.document;
    doc.title = 'The picture';
    doc.body.innerHTML = '';
    doc.body.style.cssText = 'margin:0;height:100vh;overflow:hidden;background:#000;cursor:none';
    frame = doc.createElement('iframe');
    const tip = doc.createElement('div');
    tip.textContent = 'Drag this window to the other screen, then double-click it';
    tip.style.cssText = 'position:fixed;left:50%;bottom:8%;transform:translateX(-50%);padding:.7em 1.2em;border-radius:2em;'
      + 'background:#000b;color:#fffd;font:500 16px/1.4 system-ui,sans-serif;text-align:center;transition:opacity .6s';
    doc.body.append(frame, tip);
    const inside = frame.contentDocument;
    inside.body.style.cssText = 'margin:0;overflow:hidden;background:#000';
    for (const sheet of document.querySelectorAll('style, link[rel="stylesheet"]')) inside.head.append(inside.importNode(sheet, true));
    picture = inside.createElement('canvas');
    picture.style.cssText = 'position:fixed;inset:0;width:100%;height:100%';
    words = inside.importNode(overlay, false);
    inside.body.append(picture, words);

    const full = () => {
      if (doc.fullscreenElement) doc.exitFullscreen?.();
      else doc.documentElement.requestFullscreen?.().catch(() => {});
    };
    win.addEventListener('dblclick', full);
    win.addEventListener('keydown', (event) => { if (event.code === 'KeyF') full(); });
    doc.addEventListener('fullscreenchange', () => { tip.style.opacity = doc.fullscreenElement ? 0 : 1; });
    win.focus();
    onChange?.(true);
    return true;
  }

  window.addEventListener('pagehide', close);

  return {
    get on() {
      return Boolean(win && !win.closed);
    },
    toggle() {
      if (this.on) {
        close();
        return true;
      }
      return open();
    },
    /** Right after the picture is drawn: the canvas can only be copied in the same turn. */
    update() {
      if (!win) return;
      if (win.closed) {
        close();
        return;
      }
      fit();
      paint(canvas, picture);
      follow(overlay, words);
    },
  };
}
