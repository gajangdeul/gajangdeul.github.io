/** A horizontal gesture commits once, on release; vertical/pinch gestures do not. */
export function createWorksSwipeTracker({ distance = 40, dominance = 1.35, intent = 8 } = {}) {
  let gesture = null;
  const move = (id, x, y) => {
    if (!gesture || gesture.id !== id) return false;
    gesture.dx = x - gesture.x;
    gesture.dy = y - gesture.y;
    const ax = Math.abs(gesture.dx), ay = Math.abs(gesture.dy);
    if (!gesture.axis && Math.max(ax, ay) >= intent) {
      if (ax > ay * 1.2) gesture.axis = 'x';
      else if (ay > ax * 1.2) gesture.axis = 'y';
    }
    return gesture.axis === 'x';
  };
  return {
    start(id, x, y) { gesture = { id, x, y, dx: 0, dy: 0, axis: null }; },
    move,
    finish(id, x, y) {
      if (!gesture || gesture.id !== id) return 0;
      move(id, x, y);
      const { dx, dy, axis } = gesture;
      gesture = null;
      return axis === 'x' && Math.abs(dx) >= distance && Math.abs(dx) > Math.abs(dy) * dominance
        ? (dx < 0 ? 1 : -1) : 0;
    },
    cancel() { gesture = null; },
  };
}

/**
 * Bind above the CSS3D iframe, never inside it. Use PointerEvent OR TouchEvent,
 * so a phone emitting compatibility events cannot select the next item twice.
 */
export function bindWorksSwipe(surface, { isEnabled, onStep, allowMouse = false }) {
  const doc = surface.ownerDocument, win = doc.defaultView;
  const tracker = createWorksSwipeTracker();
  const listeners = [], pointerIds = new Set();
  let activeId = null, capturedId = null, consumeNextClick = false;
  const listen = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    listeners.push(() => target.removeEventListener(type, handler, options));
  };
  const consume = event => {
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
  };
  const release = () => {
    const id = capturedId;
    capturedId = null;
    if (id !== null) {
      try { if (surface.hasPointerCapture?.(id)) surface.releasePointerCapture(id); } catch { /* Detached surface. */ }
    }
  };
  const cancel = () => { tracker.cancel(); activeId = null; release(); };
  const reset = () => { cancel(); pointerIds.clear(); };
  const begin = (event, id, x, y, capture) => {
    if (!isEnabled() || event.target?.closest?.('button,a,input,select,textarea,[role="button"]')) return;
    consumeNextClick = false;
    activeId = id;
    tracker.start(id, x, y);
    if (capture) {
      try { surface.setPointerCapture(id); capturedId = id; } catch { /* Window listeners still receive the gesture. */ }
    }
    // The swipe surface is UI; do not also start the city's camera drag.
    event.stopPropagation();
  };
  const move = (event, id, x, y) => {
    if (activeId !== id) return;
    if (!isEnabled()) { cancel(); return; }
    if (tracker.move(id, x, y)) consume(event);
  };
  const finish = (event, id, x, y) => {
    if (activeId !== id) return;
    if (!isEnabled()) { cancel(); return; }
    const step = tracker.finish(id, x, y);
    activeId = null;
    release();
    if (step) {
      consumeNextClick = true;
      consume(event);
      onStep(step);
    }
  };
  const pointerInput = typeof win.PointerEvent === 'function';
  const input = pointerInput ? 'pointer' : 'touch';
  surface.dataset.swipeInput = input;
  if (pointerInput) {
    const accepted = event => event.pointerType !== 'mouse' || allowMouse;
    listen(win, 'pointerdown', event => {
      if (!accepted(event) || !isEnabled()) return;
      pointerIds.add(event.pointerId);
      // A second finger anywhere cancels the first, including outside the board.
      if (pointerIds.size > 1) cancel();
    }, true);
    listen(surface, 'pointerdown', event => {
      if (!accepted(event) || pointerIds.size !== 1 ||
          (event.pointerType === 'mouse' && event.button !== 0)) return;
      begin(event, event.pointerId, event.clientX, event.clientY, true);
    });
    listen(win, 'pointermove', event => move(event, event.pointerId, event.clientX, event.clientY), { capture: true, passive: false });
    listen(win, 'pointerup', event => {
      finish(event, event.pointerId, event.clientX, event.clientY);
      pointerIds.delete(event.pointerId);
    }, true);
    listen(win, 'pointercancel', event => {
      cancel(); pointerIds.delete(event.pointerId);
    }, true);
    listen(surface, 'lostpointercapture', event => {
      if (event.pointerId === activeId) cancel();
    });
  } else {
    const point = (list, id) => Array.from(list).find(touch => touch.identifier === id);
    listen(win, 'touchstart', event => { if (event.touches.length !== 1) cancel(); }, true);
    listen(surface, 'touchstart', event => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      begin(event, touch.identifier, touch.clientX, touch.clientY, false);
    }, { passive: true });
    listen(win, 'touchmove', event => {
      if (event.touches.length !== 1) { cancel(); return; }
      const touch = point(event.touches, activeId);
      if (touch) move(event, touch.identifier, touch.clientX, touch.clientY);
    }, { capture: true, passive: false });
    listen(win, 'touchend', event => {
      const touch = point(event.changedTouches, activeId);
      if (touch) finish(event, touch.identifier, touch.clientX, touch.clientY);
    }, { capture: true, passive: false });
    listen(win, 'touchcancel', cancel, true);
  }
  listen(surface, 'click', event => {
    if (consumeNextClick) { consumeNextClick = false; consume(event); }
  }, true);
  listen(win, 'blur', reset);
  listen(doc, 'visibilitychange', () => { if (doc.hidden) reset(); });
  return { input, cancel: reset, destroy() { reset(); listeners.splice(0).forEach(remove => remove()); } };
}
