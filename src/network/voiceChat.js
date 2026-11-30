// Built-in WebRTC Peer-to-Peer Voice Chat with Push-to-Talk, distance attenuation, and loudness detection.

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export class VoiceChat {
  constructor({ socketClient, onStatusChange }) {
    this.socketClient = socketClient;
    this.onStatusChange = onStatusChange;
    this.pc = null;
    this.localStream = null;
    this.remoteAudio = new Audio();
    this.remoteAudio.autoplay = true;
    this.muted = false;
    this.pttMode = false;
    this.pttHeld = false;
    this.micAnalyser = null;
    this.micData = null;

    this.socketClient.onRtcSignal = (payload) => this.handleSignal(payload);
  }

  async start({ isCaller }) {
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      this.applyMicEnabled();
      this.setupLoudnessMeter();
      if (this.onStatusChange) this.onStatusChange('Voice: Mic Ready');
    } catch {
      if (this.onStatusChange) this.onStatusChange('Voice: Text/Emoji Ping Mode (No Mic)');
      return false;
    }

    this.createPeer();
    for (const track of this.localStream.getTracks()) {
      this.pc.addTrack(track, this.localStream);
    }

    if (isCaller) {
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      this.socketClient.sendRtcSignal({ type: 'offer', sdp: offer });
    }
    return true;
  }

  createPeer() {
    if (this.pc) return;
    this.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    this.pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.socketClient.sendRtcSignal({ type: 'ice', candidate: e.candidate });
      }
    };

    this.pc.ontrack = (e) => {
      this.remoteAudio.srcObject = e.streams[0];
      this.remoteAudio.play().catch(() => {});
      if (this.onStatusChange) this.onStatusChange('Voice: Connected ♥');
    };
  }

  async handleSignal(payload) {
    if (!payload) return;
    if (!this.pc) {
      this.createPeer();
      if (this.localStream) {
        for (const track of this.localStream.getTracks()) {
          this.pc.addTrack(track, this.localStream);
        }
      }
    }

    if (payload.type === 'offer') {
      await this.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      this.socketClient.sendRtcSignal({ type: 'answer', sdp: answer });
    } else if (payload.type === 'answer') {
      await this.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
    } else if (payload.type === 'ice' && payload.candidate) {
      await this.pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
    }
  }

  setupLoudnessMeter() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const src = ctx.createMediaStreamSource(this.localStream);
      this.micAnalyser = ctx.createAnalyser();
      this.micAnalyser.fftSize = 256;
      src.connect(this.micAnalyser);
      this.micData = new Uint8Array(this.micAnalyser.frequencyBinCount);
    } catch {
      this.micAnalyser = null;
    }
  }

  getMicLoudness() {
    if (!this.micAnalyser || !this.micData || !this.isTransmitting()) return 0;
    this.micAnalyser.getByteFrequencyData(this.micData);
    let sum = 0;
    for (let i = 0; i < this.micData.length; i++) sum += this.micData[i];
    return sum / (this.micData.length * 255);
  }

  isTransmitting() {
    if (this.muted) return false;
    return this.pttMode ? this.pttHeld : true;
  }

  applyMicEnabled() {
    if (!this.localStream) return;
    const enabled = this.isTransmitting();
    for (const t of this.localStream.getAudioTracks()) t.enabled = enabled;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.applyMicEnabled();
    return this.muted;
  }

  togglePttMode() {
    this.pttMode = !this.pttMode;
    this.applyMicEnabled();
    return this.pttMode;
  }

  setPttHeld(held) {
    this.pttHeld = Boolean(held);
    this.applyMicEnabled();
  }

  /**
   * Attenuates partner voice smoothly based on 3D distance (1.0 close -> 0.15 far).
   */
  setPartnerDistance(dist) {
    const vol = Math.max(0.15, Math.min(1.0, 1.05 - dist / 24));
    this.remoteAudio.volume = vol;
  }
}
