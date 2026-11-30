import { io } from 'socket.io-client';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';
const INTERP_DELAY_MS = 90;

export class SocketClient {
  constructor() {
    this.socket = io(SERVER_URL, { autoConnect: true });
    this.roomCode = null;
    this.mySlot = null;
    this.token = sessionStorage.getItem('hmh_token') || null;
    this.snapshots = [];
    this.onLobbyUpdate = null;
    this.onGameStarted = null;
    this.onConnectChange = null;
    this.onRtcSignal = null;
    this.onQuickPing = null;
    this.onMemoryCollected = null;
    this.onGameEscaped = null;

    this.socket.on('connect', () => {
      if (this.onConnectChange) this.onConnectChange(true);
      const savedCode = sessionStorage.getItem('hmh_room');
      const savedToken = sessionStorage.getItem('hmh_token');
      if (savedCode && savedToken && !this.roomCode) {
        this.joinRoom(savedCode, sessionStorage.getItem('hmh_name') || '', savedToken);
      }
    });

    this.socket.on('disconnect', () => {
      if (this.onConnectChange) this.onConnectChange(false);
    });

    this.socket.on('lobby_update', (lobby) => {
      if (this.onLobbyUpdate) this.onLobbyUpdate(lobby);
    });

    this.socket.on('game_started', (lobby) => {
      if (this.onGameStarted) this.onGameStarted(lobby);
    });

    this.socket.on('state_snapshot', (snap) => {
      this.snapshots.push(snap);
      if (this.snapshots.length > 20) this.snapshots.shift();
    });

    this.socket.on('rtc_signal', (payload) => {
      if (this.onRtcSignal) this.onRtcSignal(payload);
    });

    this.socket.on('quick_ping', (ping) => {
      if (this.onQuickPing) this.onQuickPing(ping);
    });

    this.socket.on('memory_collected', (data) => {
      if (this.onMemoryCollected) this.onMemoryCollected(data);
    });

    this.socket.on('game_escaped', (data) => {
      if (this.onGameEscaped) this.onGameEscaped(data);
    });
  }

  createRoom(name, difficulty = 'normal') {
    return new Promise((resolve) => {
      this.socket.emit('create_room', { name, difficulty }, (res) => {
        if (res?.ok) {
          this.roomCode = res.code;
          this.mySlot = res.slot;
          this.token = res.token;
          sessionStorage.setItem('hmh_room', res.code);
          sessionStorage.setItem('hmh_token', res.token);
          sessionStorage.setItem('hmh_name', name);
        }
        resolve(res);
      });
    });
  }

  joinRoom(code, name, token = null) {
    return new Promise((resolve) => {
      this.socket.emit('join_room', { code, name, token }, (res) => {
        if (res?.ok) {
          this.roomCode = res.code;
          this.mySlot = res.slot;
          this.token = res.token;
          sessionStorage.setItem('hmh_room', res.code);
          sessionStorage.setItem('hmh_token', res.token);
          if (name) sessionStorage.setItem('hmh_name', name);
        }
        resolve(res);
      });
    });
  }

  setReady(ready) { this.socket.emit('set_ready', { ready }); }
  setDifficulty(difficulty) { this.socket.emit('set_difficulty', { difficulty }); }
  sendInput(input) { this.socket.emit('player_input', input); }
  toggleLantern() { this.socket.emit('toggle_lantern'); }
  toggleDoor(doorId) { this.socket.emit('toggle_door', { doorId }); }
  toggleHide(spotPos) { this.socket.emit('toggle_hide', { spotPos }); }
  interactItem(itemId) { this.socket.emit('interact_item', { itemId }); }
  handoffItem() { this.socket.emit('handoff_item'); }
  setHoldHands(active) { this.socket.emit('set_hold_hands', { active }); }
  setHoldBreath(active) { this.socket.emit('set_hold_breath', { active }); }
  setReviving(active) { this.socket.emit('set_reviving', { active }); }
  sendRtcSignal(payload) { this.socket.emit('rtc_signal', payload); }
  sendPing(text) { this.socket.emit('quick_ping', { text }); }
  sendVoiceNoise() { this.socket.emit('voice_noise'); }
  collectMemory(fragmentId) { this.socket.emit('collect_memory', { fragmentId }); }
  submitChapelCode(code) {
    return new Promise((resolve) => this.socket.emit('submit_chapel_code', { code }, resolve));
  }
  activateAtticAltar() {
    return new Promise((resolve) => this.socket.emit('activate_altar', {}, resolve));
  }

  sampleInterpolatedState() {
    if (this.snapshots.length === 0) return null;
    const renderTime = Date.now() - INTERP_DELAY_MS;

    let prev = this.snapshots[0];
    let next = this.snapshots[this.snapshots.length - 1];
    for (let i = 0; i < this.snapshots.length - 1; i++) {
      if (this.snapshots[i].ts <= renderTime && this.snapshots[i + 1].ts >= renderTime) {
        prev = this.snapshots[i];
        next = this.snapshots[i + 1];
        break;
      }
    }

    const span = Math.max(1, next.ts - prev.ts);
    const alpha = Math.max(0, Math.min(1, (renderTime - prev.ts) / span));

    const players = next.players.map((np) => {
      const pp = prev.players.find((p) => p.slot === np.slot) || np;
      return {
        ...np,
        x: pp.x + (np.x - pp.x) * alpha,
        y: pp.y + (np.y - pp.y) * alpha,
        z: pp.z + (np.z - pp.z) * alpha,
        yaw: lerpAngle(pp.yaw, np.yaw, alpha),
      };
    });

    let ghost = null;
    if (next.ghost) {
      const pg = prev.ghost || next.ghost;
      ghost = {
        x: pg.x + (next.ghost.x - pg.x) * alpha,
        z: pg.z + (next.ghost.z - pg.z) * alpha,
        yaw: lerpAngle(pg.yaw, next.ghost.yaw, alpha),
        state: next.ghost.state,
      };
    }

    return {
      phase: next.phase,
      partnerDisconnected: next.partnerDisconnected,
      openDoors: next.openDoors || [],
      items: next.items || [],
      puzzles: next.puzzles || null,
      checkpointCount: next.checkpointCount || 0,
      ghost,
      players,
    };
  }
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
