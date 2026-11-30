export function createHud() {
  const areaEl = document.getElementById('hud-area');
  const partnerEl = document.getElementById('partner-dist');
  const fearFillEl = document.getElementById('fear-fill');
  const batteryFillEl = document.getElementById('battery-fill');
  const itemEl = document.getElementById('hud-item');
  const promptEl = document.getElementById('hud-prompt');
  const lockHintEl = document.getElementById('lock-hint');
  const breathWrapEl = document.getElementById('breath-wrap');
  const breathFillEl = document.getElementById('breath-fill');
  const statusBannerEl = document.getElementById('status-banner');
  const progMemEl = document.getElementById('prog-memories');
  const progGreenEl = document.getElementById('prog-greenhouse');
  const progChapelEl = document.getElementById('prog-chapel');

  const ITEM_NAMES = {
    brass_key: 'Brass Key',
    uv_lens: 'UV Prism',
    music_box_crank: 'Music Box Crank',
    silver_locket: 'Silver Locket',
  };

  document.addEventListener('pointerlockchange', () => {
    if (lockHintEl) {
      lockHintEl.style.display = document.pointerLockElement ? 'none' : 'block';
    }
  });

  return {
    setPrompt(text) {
      if (!promptEl) return;
      if (text) {
        promptEl.textContent = text;
        promptEl.style.display = 'block';
      } else {
        promptEl.style.display = 'none';
      }
    },
    update({ me, partner, puzzles }) {
      if (!me) return;
      if (areaEl) areaEl.textContent = `📍 ${me.area || 'Mansion'}`;
      if (puzzles) {
        const memCount = (puzzles.memoriesCollected || []).length;
        if (progMemEl) progMemEl.textContent = `♥ Memories: ${memCount} / 4`;
        if (progGreenEl) {
          progGreenEl.textContent = `${puzzles.greenhouseUnlocked ? '☑' : '☐'} Greenhouse Plates`;
          progGreenEl.style.color = puzzles.greenhouseUnlocked ? '#6ee7b7' : '#cbd5e1';
        }
        if (progChapelEl) {
          progChapelEl.textContent = `${puzzles.chapelUnlocked ? '☑' : '☐'} Chapel Code`;
          progChapelEl.style.color = puzzles.chapelUnlocked ? '#6ee7b7' : '#cbd5e1';
        }
      }
      if (fearFillEl) fearFillEl.style.width = `${me.fear}%`;
      if (batteryFillEl) batteryFillEl.style.width = `${me.lanternBattery}%`;
      if (breathWrapEl && breathFillEl) {
        breathWrapEl.style.display = me.hidden ? 'block' : 'none';
        breathFillEl.style.width = `${me.breath}%`;
      }
      if (statusBannerEl) {
        if (me.downed) {
          statusBannerEl.textContent = `YOU ARE DOWNED! Wait for partner to revive (${me.reviveProgress}%)`;
          statusBannerEl.style.display = 'block';
        } else if (partner?.downed) {
          statusBannerEl.textContent = `${partner.name} IS DOWNED! Reach them & hold R (or Revive) (${partner.reviveProgress}%)`;
          statusBannerEl.style.display = 'block';
        } else {
          statusBannerEl.style.display = 'none';
        }
      }
      if (itemEl) {
        itemEl.textContent = me.heldItemId ? `Item: ${ITEM_NAMES[me.heldItemId] || me.heldItemId} (Q: Give)` : 'Item: Empty';
      }
      if (partnerEl) {
        if (!partner) {
          partnerEl.textContent = 'Waiting for partner...';
        } else {
          const dist = Math.hypot(partner.x - me.x, partner.z - me.z);
          const handText = me.holdingHands ? ' ♥ Holding Hands' : dist <= 2.6 ? ' (Space: Hold Hands)' : '';
          partnerEl.textContent = `${partner.name}: ${dist.toFixed(1)}m${handText}`;
        }
      }
    },
  };
}
