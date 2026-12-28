function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function centroid(points) {
  let x = 0;
  let y = 0;
  for (const point of points) {
    x += point.x;
    y += point.y;
  }
  const n = Math.max(points.length, 1);
  return { x: x / n, y: y / n };
}

function isBlockedTarget(target) {
  if (document.querySelector('.tutorial:not(.hidden)')) return true;
  if (document.getElementById('notepad-panel')?.classList.contains('is-open')) return true;
  return Boolean(
    target?.closest?.(
      '.phone-bar, .lil-gui, .tutorial, .notepad-card, button, a, input, textarea, select, label',
    ),
  );
}

let lastTouchAt = 0;

function isGesturePointer(event) {
  const type = event.pointerType || 'mouse';
  if (type === 'touch' || type === 'pen') {
    lastTouchAt = performance.now();
    return true;
  }
  // Ignore only the compatibility mouse event a browser fires right after a touch.
  if (type === 'mouse' && performance.now() - lastTouchAt < 700) return false;
  return true;
}

const isFinger = (event) => (event.pointerType || 'mouse') !== 'mouse';

function angleOf(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_SLOP = 28;
const TAP_MOVE_SLOP = 18;
// Fingers never keep exactly the same distance, so a small change is not a pinch yet.
const PINCH_SLOP = 0.05;
// Two fingers moving over the picture also tilt a little; only a clear twist (radians) counts.
const TWIST_SLOP = 0.25;

/** What a mouse press does: the scroll wheel button (or Shift) turns, the left button moves. */
function mouseAction(event) {
  if (event.button === 1) return 'turn';
  if (event.button !== 0 || event.ctrlKey) return null; // Control + click is a right click on a Mac
  return event.shiftKey ? 'turn' : 'move';
}

export function mountTouchGestures({ onDrag, onPan, onPinch, onRotate, onFrame, onGestureEnd, onDoubleTap } = {}) {
  const pointers = new Map();
  let drag = null;
  let duo = null;
  let lastTap = null;
  let duoFrame = 0;

  function resetGesture() {
    cancelAnimationFrame(duoFrame);
    duoFrame = 0;
    drag = null;
    duo = null;
  }

  function onPointerDown(event) {
    if (!isGesturePointer(event)) return;
    const action = isFinger(event) ? 'move' : mouseAction(event);
    if (!action) return;
    const blocked = isBlockedTarget(event.target);
    pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      blocked,
    });

    if (!blocked) event.preventDefault();

    if (pointers.size === 1 && !blocked) {
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        originX: event.clientX,
        originY: event.clientY,
        moved: false,
        turn: action === 'turn',
      };
      duo = null;
      try {
        event.target?.setPointerCapture?.(event.pointerId);
      } catch {
        /* ignore */
      }
      return;
    }

    if (pointers.size === 2) {
      drag = null;
      const pts = [...pointers.values()];
      const center = centroid(pts);
      duo = {
        dist: Math.max(distance(pts[0], pts[1]), 1),
        angle: angleOf(pts[0], pts[1]),
        x: center.x,
        y: center.y,
        startX: center.x,
        startY: center.y,
        pinching: false,
        twisting: false,
        blocked: pts.some((point) => point.blocked),
        moved: false,
      };
    }

    if (pointers.size > 2) {
      resetGesture();
    }
  }

  function onPointerMove(event) {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    // The button came up where the page could not see it (a right-click menu, another window).
    // Without this the picture would keep following the mouse.
    if (!isFinger(event) && !event.buttons) {
      finishPointer(event);
      return;
    }
    point.x = event.clientX;
    point.y = event.clientY;

    if (pointers.size === 1 && drag && event.pointerId === drag.id) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
      const travel = Math.hypot(event.clientX - drag.originX, event.clientY - drag.originY);
      if (travel > TAP_MOVE_SLOP) drag.moved = true;
      // A tap, or the first of two fingers to land, wobbles a little: that is not a swipe yet.
      else if (!drag.moved && isFinger(event)) return;
      onDrag?.(dx, dy, event.pointerType, drag.turn);
      return;
    }

    if (pointers.size !== 2 || !duo || duo.blocked) return;
    // The browser reports the two fingers one after the other. Looking in between would see them
    // closer or farther apart than they are, so wait until both are in: once per frame.
    duoFrame ||= requestAnimationFrame(moveDuo);
  }

  function moveDuo() {
    cancelAnimationFrame(duoFrame);
    duoFrame = 0;
    if (pointers.size !== 2 || !duo) return;
    const pts = [...pointers.values()];
    const dist = Math.max(distance(pts[0], pts[1]), 1);
    const center = centroid(pts);
    const ratio = dist / duo.dist;
    const panDx = center.x - duo.x;
    const panDy = center.y - duo.y;
    let turn = angleOf(pts[0], pts[1]) - duo.angle;
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    // Fingers sliding side by side drift apart a little, so a pinch must also be a good part of
    // the movement. (With one finger still, the middle moves half as far as the distance changes.)
    const slid = distance(center, { x: duo.startX, y: duo.startY });
    if (!duo.pinching && Math.abs(Math.log(ratio)) > PINCH_SLOP && Math.abs(dist - duo.dist) > slid * 0.5) {
      duo.pinching = true;
      duo.dist = dist; // start from here, so the picture doesn't jump
    }
    if (!duo.twisting && Math.abs(turn) > TWIST_SLOP) {
      duo.twisting = true;
      duo.angle = angleOf(pts[0], pts[1]); // start from here
      turn = 0;
    }
    if (duo.twisting) duo.angle = angleOf(pts[0], pts[1]);
    duo.x = center.x;
    duo.y = center.y;

    if (duo.pinching && dist !== duo.dist) {
      duo.moved = true;
      onPinch?.(dist / duo.dist);
      duo.dist = dist;
    }
    if (Math.abs(panDx) >= 0.2 || Math.abs(panDy) >= 0.2) {
      duo.moved = true;
      onPan?.(panDx, panDy);
    }
    if (duo.twisting && turn) {
      duo.moved = true;
      onRotate?.((turn * 180) / Math.PI);
    }
    onFrame?.();
  }

  function finishPointer(event) {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    if (duoFrame) moveDuo(); // the last bit of a two-finger move
    pointers.delete(event.pointerId);

    if (drag && event.pointerId === drag.id) {
      const { moved, turn } = drag;
      drag = null;
      if (moved || point.blocked) {
        lastTap = null;
        if (moved) onGestureEnd?.('drag', event.pointerType);
        return;
      }
      if (turn) return; // a press on the scroll wheel is not a tap
      const now = performance.now();
      const x = event.clientX;
      const y = event.clientY;
      if (
        lastTap &&
        now - lastTap.time <= DOUBLE_TAP_MS &&
        Math.hypot(x - lastTap.x, y - lastTap.y) <= DOUBLE_TAP_SLOP
      ) {
        lastTap = null;
        onDoubleTap?.();
        return;
      }
      lastTap = { time: now, x, y };
      return;
    }

    if (duo && pointers.size < 2) {
      const moved = !duo.blocked && duo.moved;
      duo = null;
      drag = null; // the finger still down does nothing more: one finger turns, two move
      if (moved) onGestureEnd?.('duo');
    }
  }

  document.addEventListener('pointerdown', onPointerDown, { passive: false });
  // Browsers start scrolling by themselves when the scroll wheel is pressed, and take the drag away.
  document.addEventListener('mousedown', (event) => {
    if (event.button === 1 && !isBlockedTarget(event.target)) event.preventDefault();
  }, { passive: false });
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerup', finishPointer);
  document.addEventListener('pointercancel', finishPointer);

  return {
    /** True while a finger (or a pressed mouse button) is down. */
    isDown: () => pointers.size > 0,
  };
}
