// Android / Mobile touch controls: left virtual joystick, right look pad, thumb-friendly action buttons.

export function createMobileControls({ onAction, onLookDelta }) {
  const isTouch =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    new URLSearchParams(window.location.search).get('mobile') === '1';

  const container = document.getElementById('mobile-controls');
  if (!isTouch || !container) {
    return { enabled: false, getMove: () => ({ forward: 0, strafe: 0 }), isSprinting: () => false, isCrouching: () => false, isHoldingHands: () => false };
  }

  container.style.display = 'block';

  // Attempt landscape lock when supported
  if (screen.orientation && screen.orientation.lock) {
    screen.orientation.lock('landscape').catch(() => {});
  }

  const joyZone = document.getElementById('joy-zone');
  const joyKnob = document.getElementById('joy-knob');
  const lookZone = document.getElementById('look-zone');

  let joyTouchId = null;
  let joyOrigin = { x: 0, y: 0 };
  let move = { forward: 0, strafe: 0 };

  let lookTouchId = null;
  let lastLook = { x: 0, y: 0 };

  let sprinting = false;
  let crouching = false;
  let holdingHands = false;

  const vibrate = (ms = 20) => {
    if (navigator.vibrate) navigator.vibrate(ms);
  };

  joyZone.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    joyTouchId = t.identifier;
    const rect = joyZone.getBoundingClientRect();
    joyOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(t.clientX, t.clientY);
  }, { passive: true });

  joyZone.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) updateJoy(t.clientX, t.clientY);
    }
  }, { passive: true });

  const resetJoy = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        joyTouchId = null;
        move = { forward: 0, strafe: 0 };
        joyKnob.style.transform = 'translate(-50%, -50%)';
      }
    }
  };
  joyZone.addEventListener('touchend', resetJoy, { passive: true });
  joyZone.addEventListener('touchcancel', resetJoy, { passive: true });

  function updateJoy(cx, cy) {
    const maxR = 46;
    let dx = cx - joyOrigin.x;
    let dy = cy - joyOrigin.y;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    move = {
      strafe: Number((dx / maxR).toFixed(2)),
      forward: Number((-dy / maxR).toFixed(2)),
    };
  }

  lookZone.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    lookTouchId = t.identifier;
    lastLook = { x: t.clientX, y: t.clientY };
  }, { passive: true });

  lookZone.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) {
        onLookDelta(t.clientX - lastLook.x, t.clientY - lastLook.y);
        lastLook = { x: t.clientX, y: t.clientY };
      }
    }
  }, { passive: true });

  const endLook = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) lookTouchId = null;
    }
  };
  lookZone.addEventListener('touchend', endLook, { passive: true });
  lookZone.addEventListener('touchcancel', endLook, { passive: true });

  const bindBtn = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      vibrate(20);
      fn(el);
    });
  };

  bindBtn('mb-interact', () => onAction('interact'));
  bindBtn('mb-lantern', () => onAction('lantern'));
  bindBtn('mb-handoff', () => onAction('handoff'));
  bindBtn('mb-sprint', (el) => {
    sprinting = !sprinting;
    el.classList.toggle('active', sprinting);
  });
  bindBtn('mb-crouch', (el) => {
    crouching = !crouching;
    el.classList.toggle('active', crouching);
  });
  bindBtn('mb-hand', (el) => {
    holdingHands = !holdingHands;
    el.classList.toggle('active', holdingHands);
    onAction('holdHands', holdingHands);
    onAction('holdBreath', holdingHands);
  });
  const revBtn = document.getElementById('mb-revive');
  if (revBtn) {
    revBtn.addEventListener('touchstart', (e) => { e.preventDefault(); vibrate(20); onAction('revive', true); });
    revBtn.addEventListener('touchend', () => onAction('revive', false));
  }

  return {
    enabled: true,
    vibrate,
    getMove: () => move,
    isSprinting: () => sprinting,
    isCrouching: () => crouching,
    isHoldingHands: () => holdingHands,
  };
}
