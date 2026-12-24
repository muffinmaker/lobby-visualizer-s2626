const DEFAULT_PINCH_SENSITIVITY = 24;

export function consumePinch(carry, ratio, sensitivity = DEFAULT_PINCH_SENSITIVITY) {
  if (!Number.isFinite(carry)) carry = 0;
  if (!Number.isFinite(ratio) || ratio <= 0) return { steps: 0, carry };
  const next = carry + Math.log(ratio) * sensitivity;
  const steps = Math.trunc(next);
  return { steps, carry: next - steps };
}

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

function angleOf(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_SLOP = 28;
const TAP_MOVE_SLOP = 18;
// Fingers never keep exactly the same distance, so a small change is not a pinch yet.
const PINCH_SLOP = 0.05;

export function mountTouchGestures({ onDrag, onPan, onPinch, onRotate, onGestureEnd, onDoubleTap } = {}) {
  const pointers = new Map();
  let drag = null;
  let duo = null;
  let lastTap = null;

  function resetGesture() {
    drag = null;
    duo = null;
  }

  function onPointerDown(event) {
    if (!isGesturePointer(event)) return;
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
        pinching: false,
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
      onDrag?.(dx, dy, event.pointerType);
      return;
    }

    if (pointers.size !== 2 || !duo || duo.blocked) return;
    const pts = [...pointers.values()];
    const dist = Math.max(distance(pts[0], pts[1]), 1);
    const center = centroid(pts);
    const ratio = dist / duo.dist;
    const panDx = center.x - duo.x;
    const panDy = center.y - duo.y;
    let turn = angleOf(pts[0], pts[1]) - duo.angle;
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    if (!duo.pinching && Math.abs(Math.log(ratio)) > PINCH_SLOP) {
      duo.pinching = true;
      duo.dist = dist; // start from here, so the picture doesn't jump
    }
    duo.angle = angleOf(pts[0], pts[1]);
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
    if (Math.abs(turn) > 0.01) {
      duo.moved = true;
      onRotate?.((turn * 180) / Math.PI);
    }
  }

  function finishPointer(event) {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    pointers.delete(event.pointerId);

    if (drag && event.pointerId === drag.id) {
      const moved = drag.moved;
      drag = null;
      if (moved || point.blocked) {
        lastTap = null;
        if (moved) onGestureEnd?.('drag');
        return;
      }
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
      const blocked = duo.blocked;
      duo = null;
      drag = null;
      if (moved) onGestureEnd?.('duo');
      // The finger still down goes on dragging.
      const [id, rest] = [...pointers][0] ?? [];
      if (rest && !blocked) {
        drag = { id, x: rest.x, y: rest.y, originX: rest.x, originY: rest.y, moved: true };
      }
    }
  }

  document.addEventListener('pointerdown', onPointerDown, { passive: false });
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerup', finishPointer);
  document.addEventListener('pointercancel', finishPointer);

  return {
    /** True while a finger (or a pressed mouse button) is down. */
    isDown: () => pointers.size > 0,
  };
}
