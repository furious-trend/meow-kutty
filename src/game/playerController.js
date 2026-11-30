import { createMobileControls } from '../ui/mobileControls.js';

export function createPlayerController({ canvas, initialYaw = 0, onAction }) {
  let yaw = initialYaw;
  let pitch = 0;
  let sensitivity = 0.0022;
  let crouching = false;
  let holdingHands = false;
  const keys = new Set();

  const mobile = createMobileControls({
    onAction,
    onLookDelta: (dx, dy) => {
      yaw -= dx * sensitivity * 1.8;
      pitch = Math.max(-1.35, Math.min(1.35, pitch - dy * sensitivity * 1.8));
    },
  });

  if (!mobile.enabled) {
    canvas.addEventListener('click', () => {
      if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
        canvas.requestPointerLock();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas) return;
      yaw -= e.movementX * sensitivity;
      pitch = Math.max(-1.35, Math.min(1.35, pitch - e.movementY * sensitivity));
    });
  }

  window.addEventListener('keydown', (e) => {
    if (!keys.has(e.code)) {
      keys.add(e.code);
      if (e.code === 'KeyE') onAction('interact');
      else if (e.code === 'KeyF') onAction('lantern');
      else if (e.code === 'KeyQ') onAction('handoff');
      else if (e.code === 'KeyR') onAction('revive', true);
      else if (e.code === 'KeyC' || e.code === 'ControlLeft') {
        crouching = !crouching;
      } else if (e.code === 'Space') {
        holdingHands = true;
        onAction('holdHands', true);
        onAction('holdBreath', true);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'Space') {
      holdingHands = false;
      onAction('holdHands', false);
      onAction('holdBreath', false);
    } else if (e.code === 'KeyR') {
      onAction('revive', false);
    }
  });

  return {
    mobile,
    getYaw: () => yaw,
    getPitch: () => pitch,
    setSensitivity: (v) => { sensitivity = v; },
    getInput: () => {
      if (mobile.enabled) {
        const m = mobile.getMove();
        return {
          forward: m.forward,
          strafe: m.strafe,
          yaw,
          pitch,
          sprint: mobile.isSprinting(),
          crouch: mobile.isCrouching(),
        };
      }
      const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const strafe = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      return {
        forward,
        strafe,
        yaw,
        pitch,
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        crouch: crouching,
      };
    },
  };
}
