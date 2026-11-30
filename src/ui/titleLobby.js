import story from '../../config/story.json';

export function createTitleLobby({ socketClient }) {
  const root = document.getElementById('lobby-screen');
  const nameInput = document.getElementById('player-name');
  const codeInput = document.getElementById('room-code-input');
  const createBtn = document.getElementById('create-room-btn');
  const joinBtn = document.getElementById('join-room-btn');
  const roomPanel = document.getElementById('room-panel');
  const setupPanel = document.getElementById('setup-panel');
  const codeDisplay = document.getElementById('room-code-display');
  const copyCodeBtn = document.getElementById('copy-code-btn');
  const playersList = document.getElementById('lobby-players');
  const readyBtn = document.getElementById('ready-btn');
  const diffSelect = document.getElementById('difficulty-select');
  const errorEl = document.getElementById('lobby-error');
  const connBadge = document.getElementById('conn-badge');

  document.getElementById('game-title').textContent = story.gameTitle;
  document.getElementById('game-subtitle').textContent = story.subtitle;
  nameInput.value = sessionStorage.getItem('hmh_name') || story.defaultPlayers.player1;

  let isReady = false;

  socketClient.onConnectChange = (connected) => {
    connBadge.textContent = connected ? 'Server Connected' : 'Connecting to server...';
    connBadge.className = connected ? 'badge ok' : 'badge warn';
  };
  if (socketClient.socket.connected) {
    socketClient.onConnectChange(true);
  }

  createBtn.addEventListener('click', async () => {
    errorEl.textContent = '';
    const name = nameInput.value.trim() || story.defaultPlayers.player1;
    const res = await socketClient.createRoom(name, diffSelect.value);
    if (!res?.ok) {
      errorEl.textContent = res?.error || 'Could not create room.';
      return;
    }
    showRoom(res.lobby);
  });

  joinBtn.addEventListener('click', async () => {
    errorEl.textContent = '';
    const code = codeInput.value.trim().toUpperCase();
    if (code.length !== 4) {
      errorEl.textContent = 'Enter a valid 4-letter room code.';
      return;
    }
    const name = nameInput.value.trim() || story.defaultPlayers.player2;
    const res = await socketClient.joinRoom(code, name);
    if (!res?.ok) {
      errorEl.textContent = res?.error || 'Could not join room.';
      return;
    }
    showRoom(res.lobby);
  });

  copyCodeBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(codeDisplay.textContent);
      copyCodeBtn.textContent = 'Copied!';
      setTimeout(() => (copyCodeBtn.textContent = 'Copy'), 1400);
    } catch {
      // Clipboard fallback ignored
    }
  });

  diffSelect.addEventListener('change', () => {
    socketClient.setDifficulty(diffSelect.value);
  });

  readyBtn.addEventListener('click', () => {
    isReady = !isReady;
    readyBtn.textContent = isReady ? '♥ Ready!' : '♡ Ready Up';
    readyBtn.classList.toggle('ready-active', isReady);
    socketClient.setReady(isReady);
  });

  function showRoom(lobby) {
    setupPanel.style.display = 'none';
    roomPanel.style.display = 'flex';
    renderLobby(lobby);
  }

  function renderLobby(lobby) {
    if (!lobby) return;
    codeDisplay.textContent = lobby.code;
    diffSelect.value = lobby.difficulty;
    diffSelect.disabled = socketClient.mySlot !== 0;

    playersList.innerHTML = '';
    for (let slot = 0; slot < 2; slot++) {
      const p = lobby.players.find((pl) => pl.slot === slot);
      const row = document.createElement('div');
      row.className = 'player-slot';
      if (!p) {
        row.innerHTML = `<span class="slot-name muted">Waiting for partner...</span><span class="heart">♡</span>`;
      } else {
        const status = p.connected ? (p.ready ? '♥ Ready' : '♡ Waiting') : 'Disconnected';
        row.innerHTML = `<span class="slot-name">${escapeHtml(p.name)}</span><span class="heart ${p.ready ? 'on' : ''}">${status}</span>`;
      }
      playersList.appendChild(row);
    }
  }

  socketClient.onLobbyUpdate = (lobby) => {
    if (socketClient.roomCode) {
      showRoom(lobby);
    }
  };

  return {
    hide() {
      root.style.display = 'none';
    },
    show() {
      root.style.display = 'flex';
    },
  };
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
