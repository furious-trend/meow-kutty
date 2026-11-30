import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ARENA_BOUNDS, TICK_MS } from '../../shared/constants.js';
import { cellToWorld } from '../../shared/houseMap.js';
import story from '../../config/story.json';
import { buildGhostMesh, buildMansion, buildPartnerMesh } from '../levels/mansionBuilder.js';
import { createPlayerController } from './playerController.js';
import { createHud } from '../ui/hud.js';
import { createStoryModals } from '../ui/modals.js';
import { createSettingsMenu, loadSettings, showLoadingScreen } from '../ui/settings.js';
import { AudioEngine } from '../audio/audioEngine.js';
import { VoiceChat } from '../network/voiceChat.js';

export function startPhase1Arena({ socketClient }) {
  const canvas = document.getElementById('game-canvas');
  const gameScreen = document.getElementById('game-screen');
  const disconnectOverlay = document.getElementById('disconnect-overlay');
  const audioOverlay = document.getElementById('audio-unlock-overlay');
  const unlockBtn = document.getElementById('audio-unlock-btn');
  const voiceStatusEl = document.getElementById('voice-status');
  const muteBtn = document.getElementById('mute-btn');
  const pttBtn = document.getElementById('ptt-btn');
  const subtitleEl = document.getElementById('subtitle-box');
  const pingToastEl = document.getElementById('ping-toast');

  gameScreen.style.display = 'block';
  showLoadingScreen(1100);

  const isMobileDevice =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    new URLSearchParams(window.location.search).get('mobile') === '1';
  const settings = loadSettings(isMobileDevice);
  const fearVignetteEl = document.getElementById('fear-vignette');

  const audio = new AudioEngine();
  audio.setVolume(settings.volume);
  const voice = new VoiceChat({
    socketClient,
    onStatusChange: (s) => {
      if (voiceStatusEl) voiceStatusEl.textContent = s;
    },
  });

  let subtitleTimer = 0;
  audio.onSubtitle = (text) => {
    if (!subtitleEl || !settings.subtitles) return;
    subtitleEl.textContent = `“${text}”`;
    subtitleEl.style.display = 'block';
    subtitleTimer = 3.5;
  };

  let pingTimer = 0;
  socketClient.onQuickPing = ({ fromName, text }) => {
    audio.playPingChime();
    if (pingToastEl) {
      pingToastEl.textContent = `${fromName}: ${text}`;
      pingToastEl.style.display = 'block';
      pingTimer = 3.2;
    }
  };

  for (const btn of document.querySelectorAll('.ping-btn')) {
    btn.addEventListener('click', () => socketClient.sendPing(btn.dataset.ping));
  }

  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      const m = voice.toggleMute();
      muteBtn.textContent = m ? 'Mic: Muted' : 'Mic: On';
    });
  }
  if (pttBtn) {
    pttBtn.addEventListener('click', () => {
      const ptt = voice.togglePttMode();
      pttBtn.textContent = ptt ? 'PTT: On (V)' : 'PTT: Off';
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyV') voice.setPttHeld(true);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyV') voice.setPttHeld(false);
  });

  if (unlockBtn && audioOverlay) {
    unlockBtn.addEventListener('click', async () => {
      audio.unlock();
      audioOverlay.style.display = 'none';
      await voice.start({ isCaller: socketClient.mySlot === 0 });
    });
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== 'low' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.48;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0a14);
  scene.fog = new THREE.FogExp2(0x0b0a14, 0.032);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0x7c93b8, 0x3b261c, 1.85));

  // Tuned PBR Lantern SpotLight
  const lantern = new THREE.SpotLight(0xffe8c2, 42, 22, Math.PI / 3.8, 0.65, 1.2);
  camera.add(lantern);
  camera.add(lantern.target);
  lantern.target.position.set(0, 0, -5);
  scene.add(camera);

  // Post-processing Composer (UnrealBloom + OutputPass)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.26, // subtle bloom only on emissive lights/hearts
    0.45,
    0.90
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const mansion = buildMansion(scene, settings.quality);
  const ghostMesh = buildGhostMesh();
  scene.add(ghostMesh);

  const partnerRig = buildPartnerMesh();
  partnerRig.group.visible = false;
  scene.add(partnerRig.group);
  let partnerNameSet = false;

  let usePostProcessing = settings.quality !== 'low';

  function applyQuality(q) {
    const cap = q === 'high' ? 1.5 : q === 'med' ? 1.25 : 1.0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
    renderer.shadowMap.enabled = q === 'high';
    lantern.castShadow = q === 'high';
    usePostProcessing = q !== 'low';
    if (mansion.dustPoints) {
      mansion.dustPoints.geometry.setDrawRange(0, q === 'high' ? 450 : q === 'med' ? 220 : 80);
    }
  }
  applyQuality(settings.quality);

  createSettingsMenu({
    settings,
    onChange: (s) => {
      audio.setVolume(s.volume);
      controller.setSensitivity(s.sensitivity);
      applyQuality(s.quality);
    },
  });

  // Love thread light connecting Shafiq & Afreen
  const threadGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 1.0, 0),
    new THREE.Vector3(0, 1.0, 0),
  ]);
  const threadMat = new THREE.LineBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.55 });
  const threadLine = new THREE.Line(threadGeo, threadMat);
  threadLine.visible = false;
  scene.add(threadLine);

  const hud = createHud();
  const modals = createStoryModals({ socketClient });
  let dawnCutscene = false;

  socketClient.onMemoryCollected = ({ fragmentId }) => {
    audio.playPingChime();
    modals.showMemory(fragmentId);
  };

  socketClient.onGameEscaped = () => {
    dawnCutscene = true;
    audio.playPingChime();
    setTimeout(() => modals.showDawnEnding(), 2600);
  };

  const raycaster = new THREE.Raycaster();
  const centerNDC = new THREE.Vector2(0, 0);

  function getLookInteractable() {
    raycaster.setFromCamera(centerNDC, camera);
    raycaster.far = 3.2;
    const hits = raycaster.intersectObjects(
      mansion.interactables.filter((o) => o.visible),
      false
    );
    return hits.length > 0 ? hits[0].object : null;
  }

  let latestMe = null;
  let prevOpenDoors = new Set();
  let myStepAccum = 0;
  let partnerStepAccum = 0;
  let prevPartnerPos = null;
  let prevGhostPos = null;
  let ghostStepAccum = 0;
  let lastCheckpoint = 0;
  let voiceNoiseCooldown = 0;
  let headBobPhase = 0;
  let lowFpsTimer = 0;

  const controller = createPlayerController({
    canvas,
    initialYaw: socketClient.mySlot === 0 ? -Math.PI / 2 : Math.PI / 2,
    onAction: (action, value) => {
      if (action === 'lantern') socketClient.toggleLantern();
      else if (action === 'handoff') socketClient.handoffItem();
      else if (action === 'holdHands') socketClient.setHoldHands(value);
      else if (action === 'holdBreath') socketClient.setHoldBreath(value);
      else if (action === 'revive') socketClient.setReviving(value);
      else if (action === 'interact') {
        if (latestMe?.hidden) {
          socketClient.toggleHide(null);
          return;
        }
        const target = getLookInteractable();
        if (!target) return;
        const d = target.userData;
        if (d.kind === 'door') socketClient.toggleDoor(d.doorId);
        else if (d.kind === 'hide') socketClient.toggleHide(d.spotPos);
        else if (d.kind === 'item') socketClient.interactItem(d.itemId);
        else if (d.kind === 'memory') socketClient.collectMemory(d.fragmentId);
        else if (d.kind === 'note') modals.showNote(d.noteId);
        else if (d.kind === 'keypad') modals.openKeypad();
        else if (d.kind === 'altar') {
          socketClient.activateAtticAltar().then((res) => {
            if (res && !res.ok && pingToastEl) {
              pingToastEl.textContent = res.reason;
              pingToastEl.style.display = 'block';
              pingTimer = 3.0;
            }
          });
        }
      }
    },
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  });

  setInterval(() => {
    socketClient.sendInput(controller.getInput());
  }, TICK_MS);

  const timer = new THREE.Timer();
  timer.connect(document);

  renderer.setAnimationLoop(() => {
    timer.update();
    const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1);

    // Auto-FPS downgrade if sustained < 26 FPS
    if (dt > 1 / 26 && settings.quality !== 'low') {
      lowFpsTimer += dt;
      if (lowFpsTimer > 3.0) {
        lowFpsTimer = 0;
        settings.quality = settings.quality === 'high' ? 'med' : 'low';
        applyQuality(settings.quality);
      }
    } else {
      lowFpsTimer = Math.max(0, lowFpsTimer - dt * 0.5);
    }

    if (subtitleTimer > 0) {
      subtitleTimer -= dt;
      if (subtitleTimer <= 0 && subtitleEl) subtitleEl.style.display = 'none';
    }
    if (pingTimer > 0) {
      pingTimer -= dt;
      if (pingTimer <= 0 && pingToastEl) pingToastEl.style.display = 'none';
    }

    camera.rotation.order = 'YXZ';
    camera.rotation.y = controller.getYaw();
    camera.rotation.x = controller.getPitch();

    const inp = controller.getInput();
    const moving = Math.abs(inp.forward) > 0.1 || Math.abs(inp.strafe) > 0.1;

    // Sprint FOV punch
    const targetFov = inp.sprint && moving ? 78 : 72;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
      camera.updateProjectionMatrix();
    }

    const state = socketClient.sampleInterpolatedState();
    if (state) {
      disconnectOverlay.style.display = state.partnerDisconnected ? 'flex' : 'none';

      const openSet = new Set(state.openDoors);
      for (const id of openSet) {
        if (!prevOpenDoors.has(id)) {
          const [c, r] = id.split(',').map(Number);
          audio.playDoorCreak(cellToWorld(c, r), true);
        }
      }
      for (const id of prevOpenDoors) {
        if (!openSet.has(id)) {
          const [c, r] = id.split(',').map(Number);
          audio.playDoorCreak(cellToWorld(c, r), false);
        }
      }
      prevOpenDoors = openSet;

      for (const [id, pivot] of mansion.doors.entries()) {
        const targetRot = openSet.has(id) ? Math.PI * 0.48 : 0;
        pivot.rotation.y += (targetRot - pivot.rotation.y) * Math.min(1, dt * 10);
      }

      for (const item of state.items) {
        const mesh = mansion.itemMeshes.get(item.id);
        if (!mesh) continue;
        mesh.visible = item.holderSlot === null;
        if (mesh.visible) {
          mesh.position.set(item.x, 0.58 + Math.sin(performance.now() * 0.003) * 0.06, item.z);
          mesh.rotation.y += dt * 1.4;
        }
      }

      if (state.puzzles) {
        const collected = new Set(state.puzzles.memoriesCollected || []);
        for (const [id, heart] of mansion.memoryMeshes.entries()) {
          heart.visible = !collected.has(id);
          if (heart.visible) heart.rotation.y += dt * 1.8;
        }
        for (const plate of mansion.plateMeshes) {
          plate.material.emissiveIntensity = state.puzzles.greenhouseUnlocked ? 1.4 : 0.55;
        }
      }

      const me = state.players.find((p) => p.slot === socketClient.mySlot);
      const partner = state.players.find((p) => p.slot !== socketClient.mySlot);
      latestMe = me || null;

      if (mansion.librarySign && me) {
        const distToSign = Math.hypot(
          mansion.librarySign.position.x - me.x,
          mansion.librarySign.position.z - me.z
        );
        const pDistToSign = partner
          ? Math.hypot(mansion.librarySign.position.x - partner.x, mansion.librarySign.position.z - partner.z)
          : 99;
        const lit = (me.lanternOn && distToSign < 4.8) || (partner?.lanternOn && pDistToSign < 4.8);
        mansion.librarySign.material.opacity = lit ? 0.95 : 0.06;
      }

      if (dawnCutscene) {
        scene.background.lerp(new THREE.Color(0xfdba74), dt * 0.7);
        scene.fog.color.lerp(new THREE.Color(0xfdba74), dt * 0.7);
        scene.fog.density = Math.max(0.01, scene.fog.density - dt * 0.025);
        ghostMesh.position.y += dt * 1.2;
        ghostMesh.visible = ghostMesh.position.y < 3.5;
      }

      if (me) {
        lantern.visible = me.lanternOn && !me.downed;
        // Camera head-bob & idle breathing
        if (!me.hidden && !me.downed && moving) {
          headBobPhase += dt * (me.sprinting ? 13 : 8.5);
        } else {
          headBobPhase += dt * 1.8;
        }
        const bobY = !me.hidden && !me.downed && moving
          ? Math.sin(headBobPhase) * (me.sprinting ? 0.055 : 0.032)
          : Math.sin(headBobPhase) * 0.008;

        // Subtle lantern sway
        lantern.target.position.x = Math.cos(headBobPhase * 0.5) * 0.14;
        lantern.target.position.y = Math.sin(headBobPhase) * 0.09;

        const baseEyeY = me.downed ? 0.45 : me.hidden ? 0.6 : me.crouch ? ARENA_BOUNDS.crouchEyeHeight : ARENA_BOUNDS.eyeHeight;
        camera.position.x += (me.x - camera.position.x) * Math.min(1, dt * 16);
        camera.position.z += (me.z - camera.position.z) * Math.min(1, dt * 16);
        camera.position.y += (baseEyeY + bobY - camera.position.y) * Math.min(1, dt * 12);

        audio.updateListener(camera.position.x, camera.position.y, camera.position.z, controller.getYaw());

        if (!me.hidden && moving) {
          myStepAccum += dt * (me.sprinting ? 2.8 : 1.7);
          if (myStepAccum >= 1) {
            myStepAccum = 0;
            const surface = me.area?.includes('Basement') || me.area?.includes('Chapel') ? 'stone' : 'wood';
            audio.playFootstep({ x: me.x, y: 0.1, z: me.z }, { surface, loud: me.sprinting });
          }
        }

        voiceNoiseCooldown = Math.max(0, voiceNoiseCooldown - dt);
        if (voice.getMicLoudness() > 0.28 && voiceNoiseCooldown <= 0) {
          voiceNoiseCooldown = 1.2;
          socketClient.sendVoiceNoise();
        }
      }

      let partnerDist = 99;
      if (partner) {
        if (!partnerNameSet && partner.name) {
          partnerRig.setPartnerName(partner.name);
          partnerNameSet = true;
        }
        partnerRig.group.visible = !partner.hidden;
        partnerRig.group.position.set(partner.x, partner.crouch ? -0.4 : 0, partner.z);
        partnerRig.group.rotation.y = partner.yaw;
        partnerRig.partnerLight.visible = partner.lanternOn;

        if (prevPartnerPos && !partner.hidden) {
          const moved = Math.hypot(partner.x - prevPartnerPos.x, partner.z - prevPartnerPos.z);
          if (moved > 0.01) {
            partnerStepAccum += moved * 0.7;
            if (partnerStepAccum >= 1) {
              partnerStepAccum = 0;
              audio.playFootstep({ x: partner.x, y: 0.1, z: partner.z }, { loud: partner.sprinting });
            }
          }
        }
        prevPartnerPos = { x: partner.x, z: partner.z };

        if (me) {
          partnerDist = Math.hypot(partner.x - me.x, partner.z - me.z);
          voice.setPartnerDistance(partnerDist);
          threadLine.visible = true;
          threadMat.opacity = Math.max(0.2, Math.min(0.88, 1 - partnerDist / 28));
          const posAttr = threadGeo.attributes.position;
          posAttr.setXYZ(0, me.x, 1.0, me.z);
          posAttr.setXYZ(1, partner.x, 1.0, partner.z);
          posAttr.needsUpdate = true;
        }
      }

      let ghostDist = 99;
      if (state.ghost) {
        ghostMesh.position.set(state.ghost.x, Math.sin(performance.now() * 0.004) * 0.09, state.ghost.z);
        ghostMesh.rotation.y = state.ghost.yaw;
        if (prevGhostPos) {
          const gm = Math.hypot(state.ghost.x - prevGhostPos.x, state.ghost.z - prevGhostPos.z);
          if (gm > 0.01) {
            ghostStepAccum += gm * 0.65;
            if (ghostStepAccum >= 1) {
              ghostStepAccum = 0;
              audio.playFootstep({ x: state.ghost.x, y: 0.2, z: state.ghost.z }, { surface: 'stone', loud: true });
            }
          }
        }
        prevGhostPos = { x: state.ghost.x, z: state.ghost.z };
        if (me) ghostDist = Math.hypot(state.ghost.x - me.x, state.ghost.z - me.z);
      }

      if (state.checkpointCount > lastCheckpoint) {
        lastCheckpoint = state.checkpointCount;
        audio.playThunder();
        if (controller.mobile.enabled) controller.mobile.vibrate(120);
        if (pingToastEl) {
          pingToastEl.textContent = 'Both downed — Returned to Checkpoint!';
          pingToastEl.style.display = 'block';
          pingTimer = 3.5;
        }
      }

      audio.stepDynamicAudio(dt, { me, partnerDist, ghostDist, whispers: story.whispers });
      hud.update({ me, partner, puzzles: state.puzzles });

      // Flickering sconces (cap dynamic lights on Low mobile quality)
      const tNow = performance.now() * 0.001;
      for (let i = 0; i < mansion.sconces.length; i++) {
        const sc = mansion.sconces[i];
        if (settings.quality === 'low' && me) {
          sc.visible = Math.hypot(sc.position.x - me.x, sc.position.z - me.z) < 12;
        } else {
          sc.visible = true;
        }
        sc.intensity = 13.0 + Math.sin(tNow * 6.5 + i * 2.1) * 1.4;
      }
      if (mansion.dustPoints) {
        mansion.dustPoints.rotation.y += dt * 0.015;
      }

      if (fearVignetteEl && me) {
        const fearRatio = Math.min(1, Math.max(me.fear / 100, Math.max(0, 1 - ghostDist / 10))) * settings.scareIntensity;
        fearVignetteEl.style.background = `radial-gradient(circle, transparent ${Math.round(52 - fearRatio * 24)}%, rgba(160, 12, 32, ${(fearRatio * 0.72).toFixed(2)}) 100%)`;
        canvas.style.filter = fearRatio > 0.45 ? `contrast(${(1 + (fearRatio - 0.45) * 0.3).toFixed(2)}) saturate(${(1 - (fearRatio - 0.45) * 0.35).toFixed(2)})` : 'none';
      }

      if (me?.hidden) {
        hud.setPrompt('[E] Exit hiding spot');
      } else {
        const target = getLookInteractable();
        if (target) {
          const d = target.userData;
          hud.setPrompt(
            d.kind === 'door'
              ? `[E] ${openSet.has(d.doorId) ? 'Close' : 'Open'} Door`
              : d.kind === 'hide'
                ? `[E] Hide in ${d.label}`
                : `[E] ${d.label}`
          );
        } else {
          hud.setPrompt('');
        }
      }
    }

    if (usePostProcessing) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  });

  Object.assign(window, { renderer, scene, camera, audio, voice });
}
