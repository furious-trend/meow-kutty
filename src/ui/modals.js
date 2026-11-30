import story from '../../config/story.json';

export function createStoryModals({ socketClient }) {
  const modalEl = document.getElementById('story-modal');
  const titleEl = document.getElementById('modal-title');
  const subEl = document.getElementById('modal-sub');
  const bodyEl = document.getElementById('modal-body');
  const closeBtn = document.getElementById('modal-close-btn');

  const keypadModal = document.getElementById('keypad-modal');
  const keypadInput = document.getElementById('keypad-input');
  const keypadSubmit = document.getElementById('keypad-submit');
  const keypadCancel = document.getElementById('keypad-cancel');
  const keypadErr = document.getElementById('keypad-err');

  const endingScreen = document.getElementById('ending-screen');
  const endingHeading = document.getElementById('ending-heading');
  const endingBody = document.getElementById('ending-body');
  const endingSign = document.getElementById('ending-sign');

  if (closeBtn && modalEl) {
    closeBtn.addEventListener('click', () => {
      modalEl.style.display = 'none';
    });
  }

  if (keypadCancel && keypadModal) {
    keypadCancel.addEventListener('click', () => {
      keypadModal.style.display = 'none';
    });
  }

  if (keypadSubmit && keypadModal) {
    keypadSubmit.addEventListener('click', async () => {
      const res = await socketClient.submitChapelCode(keypadInput.value);
      if (res?.ok) {
        keypadErr.textContent = '';
        keypadModal.style.display = 'none';
      } else {
        keypadErr.textContent = 'Incorrect code. Shine a lantern in the Library!';
      }
    });
  }

  return {
    showMemory(fragmentId) {
      const frag = story.memoryFragments.find((m) => m.id === fragmentId);
      if (!frag || !modalEl) return;
      if (document.pointerLockElement) document.exitPointerLock();
      titleEl.textContent = `Memory Fragment: ${frag.title}`;
      subEl.textContent = frag.area;
      bodyEl.textContent = frag.text;
      modalEl.style.display = 'flex';
    },
    showNote(noteId) {
      const note = story.notes.find((n) => n.id === noteId);
      if (!note || !modalEl) return;
      if (document.pointerLockElement) document.exitPointerLock();
      titleEl.textContent = note.title;
      subEl.textContent = note.area;
      bodyEl.textContent = note.text;
      modalEl.style.display = 'flex';
    },
    openKeypad() {
      if (!keypadModal) return;
      if (document.pointerLockElement) document.exitPointerLock();
      keypadInput.value = '';
      keypadErr.textContent = '';
      keypadModal.style.display = 'flex';
    },
    showDawnEnding() {
      if (!endingScreen) return;
      if (document.pointerLockElement) document.exitPointerLock();
      endingHeading.textContent = story.endingLoveLetter.heading;
      endingBody.innerHTML = story.endingLoveLetter.paragraphs
        .map((p) => `<p>${p}</p>`)
        .join('');
      endingSign.textContent = story.endingLoveLetter.signOff;
      endingScreen.style.display = 'flex';
    },
  };
}
