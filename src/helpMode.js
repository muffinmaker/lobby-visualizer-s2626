export function mountHelpMode(roots, buttons) {
  const tip = document.createElement('div');
  tip.className = 'help-tip';
  tip.hidden = true;
  document.body.append(tip);

  let enabled = false;
  // On a touch screen there is no hovering: a tap reads out what something does, and a button is not pressed.
  // Sections still open, and so do Settings and Help itself, or nobody could get to the rest.
  let touching = matchMedia('(hover: none)').matches;
  const buttonList = buttons.filter(Boolean);

  function setEnabled(next) {
    enabled = next;
    for (const button of buttonList) {
      button.classList.toggle('is-active', enabled);
      button.setAttribute('aria-pressed', String(enabled));
    }
    for (const root of roots) root?.classList.toggle('help-mode', enabled);
    tip.hidden = !(enabled && touching);
    tip.classList.toggle('is-touch', touching);
    if (enabled && touching) tip.textContent = 'Tap any button or setting to read what it does. Tap Help again to stop.';
  }

  function toggle() {
    setEnabled(!enabled);
  }

  function describe(event) {
    const node = event.target;
    if (!(node instanceof Element)) return '';
    const marked = node.closest('[data-help]');
    if (marked?.dataset.help) return marked.dataset.help;
    const buttonEl = node.closest('button');
    if (buttonEl) return buttonEl.getAttribute('aria-label') || buttonEl.getAttribute('title') || '';
    const title = node.closest('.lil-gui:not(.root) > .title');
    if (title) {
      // Only its own words: the header also holds buttons and a few words about what is inside.
      const name = title.firstChild?.textContent.trim();
      const inside = title.querySelector('.section-hint')?.textContent ?? title.title.replace(/^Inside: /, '');
      return name ? `${name}${inside ? `: ${inside}` : ''}.` : '';
    }
    return '';
  }

  function onOver(event) {
    if (!enabled) return;
    touching = event.pointerType === 'touch';
    tip.classList.toggle('is-touch', touching);
    const text = describe(event);
    if (!text) {
      tip.hidden = true;
      return;
    }
    tip.textContent = text;
    tip.hidden = false;
    move(event);
  }

  function move(event) {
    if (tip.hidden || touching) return;
    const pad = 14;
    const rect = tip.getBoundingClientRect();
    let x = event.clientX + pad;
    let y = event.clientY + pad;
    if (x + rect.width > window.innerWidth - 8) x = event.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 8) y = event.clientY - rect.height - pad;
    tip.style.left = `${Math.max(8, x)}px`;
    tip.style.top = `${Math.max(8, y)}px`;
  }

  for (const root of roots) {
    if (!root) continue;
    root.addEventListener('pointerover', onOver);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerleave', () => {
      if (!touching) tip.hidden = true;
    });
    root.addEventListener('click', (event) => {
      if (!enabled || !touching || !event.target.closest?.('.transport-btn, .controller.function button')) return;
      if (event.target.closest('.help-btn, .phone-settings-btn, .waiting-button')) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  return { setEnabled, toggle };
}
