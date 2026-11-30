const STORAGE_KEY = 'hmh_settings_v1';

const TIPS = [
  'Tip: Hold hands (Space) when close to calm your fear and restore peace.',
  'Tip: Sprinting and slamming doors alert The Waiting One—walk softly or crouch.',
  'Tip: One partner can shine the Lantern in the Library while the other enters the code in the Chapel.',
  'Tip: When hiding in a bed or wardrobe, hold Space to steady your breath.',
  'Tip: If your partner goes down, reach them and hold R (or Revive) while the ghost is away.',
];

export function loadSettings(isMobile) {
  const defaults = {
    volume: 0.8,
    sensitivity: 0.0022,
    quality: isMobile ? 'low' : 'med',
    subtitles: true,
    scareIntensity: 0.85,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function showLoadingScreen(durationMs = 1300) {
  const el = document.getElementById('loading-screen');
  const tipEl = document.getElementById('loading-tip');
  if (!el) return;
  if (tipEl) tipEl.textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
  el.style.display = 'flex';
  setTimeout(() => {
    el.style.display = 'none';
  }, durationMs);
}

export function createSettingsMenu({ settings, onChange }) {
  const pauseModal = document.getElementById('pause-modal');
  const pauseBtn = document.getElementById('pause-btn');
  const resumeBtn = document.getElementById('resume-btn');
  const volInput = document.getElementById('set-volume');
  const sensInput = document.getElementById('set-sens');
  const qualSelect = document.getElementById('set-quality');
  const subCheck = document.getElementById('set-subtitles');
  const scareInput = document.getElementById('set-scare');

  if (volInput) volInput.value = String(Math.round(settings.volume * 100));
  if (sensInput) sensInput.value = String(Math.round((settings.sensitivity / 0.004) * 100));
  if (qualSelect) qualSelect.value = settings.quality;
  if (subCheck) subCheck.checked = settings.subtitles;
  if (scareInput) scareInput.value = String(Math.round(settings.scareIntensity * 100));

  function togglePause(force) {
    if (!pauseModal) return;
    const show = typeof force === 'boolean' ? force : pauseModal.style.display !== 'flex';
    pauseModal.style.display = show ? 'flex' : 'none';
    if (show && document.pointerLockElement) document.exitPointerLock();
  }

  if (pauseBtn) pauseBtn.addEventListener('click', () => togglePause(true));
  if (resumeBtn) resumeBtn.addEventListener('click', () => togglePause(false));

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') togglePause();
  });

  const emit = () => {
    saveSettings(settings);
    onChange(settings);
  };

  if (volInput) volInput.addEventListener('input', () => { settings.volume = Number(volInput.value) / 100; emit(); });
  if (sensInput) sensInput.addEventListener('input', () => { settings.sensitivity = (Number(sensInput.value) / 100) * 0.004; emit(); });
  if (qualSelect) qualSelect.addEventListener('change', () => { settings.quality = qualSelect.value; emit(); });
  if (subCheck) subCheck.addEventListener('change', () => { settings.subtitles = subCheck.checked; emit(); });
  if (scareInput) scareInput.addEventListener('input', () => { settings.scareIntensity = Number(scareInput.value) / 100; emit(); });

  return { togglePause };
}
