// Main application controller: scene, tracking shadows, physics, camera presets,
// touch & keyboard interactions, particle FX, fish-toss arc, and minimal HUD sync.
import * as THREE from 'three';
import { sampleTrack, wrapS, TRACK_LENGTH, TRACK_HALF_WIDTH } from './track.js';
import { createBicycle, WHEEL_R, GEAR_RATIO } from './bike.js';
import { createPelican } from './pelican.js';
import { createWorld, MOODS, MOOD_ORDER } from './world.js';
import { SoundEngine } from './audio.js';

const CAMERA_PRESETS = [
  { key: 'hero', label: '主视', yaw: 0.76, pitch: 0.22, dist: 4.55, targetY: 1.06 },
  { key: 'side', label: '侧影', yaw: 1.56, pitch: 0.14, dist: 4.65, targetY: 1.04 },
  { key: 'chase', label: '跟拍', yaw: 3.12, pitch: 0.26, dist: 4.75, targetY: 1.12 },
  { key: 'scenic', label: '全景', yaw: 0.95, pitch: 0.42, dist: 8.8, targetY: 1.25 },
];

const STORAGE_KEY = 'gemini-helium-high-pelican-run-01:prefs';

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function savePrefs(p) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore quota / private mode
  }
}

function init() {
  const canvas = document.getElementById('scene');
  const fallback = document.getElementById('webgl-fallback');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    if (fallback) fallback.hidden = false;
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(MOODS.sunny.fogColor, MOODS.sunny.fogDensity);

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 400);

  // Lighting
  const hemi = new THREE.HemisphereLight(MOODS.sunny.hemiSky, MOODS.sunny.hemiGround, MOODS.sunny.hemiIntensity);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(MOODS.sunny.sunColor, MOODS.sunny.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 48;
  sun.shadow.camera.left = -8.5;
  sun.shadow.camera.right = 8.5;
  sun.shadow.camera.top = 8.5;
  sun.shadow.camera.bottom = -8.5;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  scene.add(sun.target);

  // Build world, bicycle, and pelican
  const world = createWorld(scene);
  const rigRoot = new THREE.Group();
  const rigTilt = new THREE.Group();
  rigRoot.add(rigTilt);
  scene.add(rigRoot);

  const bike = createBicycle();
  const pelican = createPelican();
  rigTilt.add(bike.group);
  rigTilt.add(pelican.group);

  // Soft grounding contact shadow blob right under tires (works nicely even between shadow texels)
  const blobCanvas = document.createElement('canvas');
  blobCanvas.width = 128;
  blobCanvas.height = 128;
  const bctx = blobCanvas.getContext('2d');
  const grad = bctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(20, 26, 32, 0.36)');
  grad.addColorStop(0.55, 'rgba(20, 26, 32, 0.16)');
  grad.addColorStop(1, 'rgba(20, 26, 32, 0.0)');
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, 128, 128);
  const blobTex = new THREE.CanvasTexture(blobCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 2.25),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.9 })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  rigRoot.add(contactShadow);

  // Sound engine
  const audio = new SoundEngine();
  const prefs = loadPrefs();
  if (prefs.muted) audio.setMuted(true);

  // --- FX Systems: Bell Sound Rings, Dust/Sparkle Particles, Tossed Fish Arc, Breeze Lines ---
  const bellRings = [];
  const bellRingGeo = new THREE.TorusGeometry(0.16, 0.012, 8, 28);
  const bellRingMatBase = new THREE.MeshBasicMaterial({
    color: 0xffe48c,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  function spawnBellRings() {
    const pos = new THREE.Vector3();
    bike.bellWorldRef.getWorldPosition(pos);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(bellRingGeo, bellRingMatBase.clone());
      m.position.copy(pos);
      m.position.y += 0.04;
      scene.add(m);
      bellRings.push({ mesh: m, age: -i * 0.14, maxAge: 0.85 });
    }
  }

  const particles = [];
  const pGeo = new THREE.SphereGeometry(0.055, 6, 6);
  function spawnBurst(pos, color, count = 8, speed = 2.2, life = 0.65) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        pGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, depthWrite: false })
      );
      m.position.copy(pos);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.75) * speed;
      const vel = new THREE.Vector3(Math.cos(ang) * spd, (0.5 + Math.random() * 0.85) * speed, Math.sin(ang) * spd);
      scene.add(m);
      particles.push({ mesh: m, vel, age: 0, maxAge: life * (0.7 + Math.random() * 0.5) });
    }
  }

  // Tossed flying fish arc mesh
  const flyingFish = new THREE.Group();
  const ffBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.025, 0.12, 4, 8),
    new THREE.MeshPhysicalMaterial({ color: 0xcfe4f5, metalness: 0.78, roughness: 0.18 })
  );
  ffBody.rotation.x = Math.PI / 2;
  flyingFish.add(ffBody);
  const ffTail = new THREE.Mesh(
    new THREE.ConeGeometry(0.032, 0.055, 4),
    new THREE.MeshStandardMaterial({ color: 0x729ab5, roughness: 0.35 })
  );
  ffTail.rotation.x = -Math.PI / 2;
  ffTail.position.z = -0.085;
  ffTail.scale.set(0.35, 1, 1);
  flyingFish.add(ffTail);
  flyingFish.visible = false;
  scene.add(flyingFish);

  // Subtle sprint wind ribbons in rig space
  const windRibbons = [];
  const windMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  for (let i = 0; i < 8; i++) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.85 + Math.random() * 0.5, 4), windMat.clone());
    r.rotation.x = Math.PI / 2;
    r.userData = {
      x: (Math.random() - 0.5) * 1.9,
      y: 0.45 + Math.random() * 1.55,
      z: (Math.random() - 0.5) * 3.0,
      speed: 4.5 + Math.random() * 3.5,
    };
    rigRoot.add(r);
    windRibbons.push(r);
  }

  // --- Simulation State ---
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = {
    s: 12.0, // start at a picturesque boardwalk curve with windmill & lighthouse in frame!
    lane: 0.0,
    laneVel: 0.0,
    baseSpeed: 5.2,
    speed: 5.2,
    distance: 0.0,
    wheelAngle: 0.0,
    crankAngle: 0.0,
    chainPhase: 0.0,
    steerInput: 0.0,
    steerAngle: 0.0,
    jumpY: 0.0,
    jumpVel: 0.0,
    isAirborne: false,
    paused: false,
    boosting: false,
    boostAmount: 0.0,
    bellTimer: 0.0,
    honkTimer: 0.0,
    fishState: 0, // 0 idle, 1 flying arc, 2 swallowing gulp
    fishTimer: 0.0,
    fishStart: new THREE.Vector3(),
    ringsCollected: 0,
    fishFed: 0,
    moodIndex: prefs.moodIndex >= 0 && prefs.moodIndex < MOOD_ORDER.length ? prefs.moodIndex : 0,
    camIndex: prefs.camIndex >= 0 && prefs.camIndex < CAMERA_PRESETS.length ? prefs.camIndex : 0,
    time: 0.0,
  };

  world.setMood(MOOD_ORDER[state.moodIndex]);

  // Camera orbit offset (smoothly tracks user drag & pinch zoom)
  let camYaw = CAMERA_PRESETS[state.camIndex].yaw;
  let camPitch = CAMERA_PRESETS[state.camIndex].pitch;
  let camDist = CAMERA_PRESETS[state.camIndex].dist;
  let targetCamYaw = camYaw;
  let targetCamPitch = camPitch;
  let targetCamDist = camDist;
  let camYawVel = 0;
  let camPitchVel = 0;
  const smoothLook = new THREE.Vector3();
  const smoothPos = new THREE.Vector3();
  let cameraInitialized = false;

  // Responsive framing adjustment for narrow mobile screens (320-430px)
  function getAspectZoomFactor() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.58) return 1.62; // ultra-tall portrait phones (390x844, 430x932)
    if (aspect < 0.74) return 1.46; // compact portrait phones (320x640)
    if (aspect < 0.96) return 1.22;
    return 1.0;
  }

  function applyCameraPreset(idx) {
    state.camIndex = ((idx % CAMERA_PRESETS.length) + CAMERA_PRESETS.length) % CAMERA_PRESETS.length;
    const p = CAMERA_PRESETS[state.camIndex];
    targetCamYaw = p.yaw;
    targetCamPitch = p.pitch;
    targetCamDist = p.dist;
    camYawVel = 0;
    camPitchVel = 0;
    savePrefs({ ...loadPrefs(), camIndex: state.camIndex });
    updateHudLabels();
  }

  // --- User Actions ---
  function triggerBell() {
    state.bellTimer = 0.75;
    audio.playBell();
    spawnBellRings();
    showToast('叮铃铃～');
  }

  function triggerHonk() {
    state.honkTimer = 0.65;
    audio.playHonk();
    showToast('嘎呀～');
  }

  function triggerFish() {
    if (state.fishState === 1) return;
    state.fishState = 1;
    state.fishTimer = 0.0;
    bike.basketFishAnchor.getWorldPosition(state.fishStart);
    flyingFish.visible = true;
    audio.playFishToss();
    showToast('投喂鲜鱼！');
  }

  function triggerJump() {
    if (state.isAirborne) return;
    state.isAirborne = true;
    state.jumpVel = 5.4;
    audio.playJump();
    const footPos = rigRoot.position.clone();
    footPos.y += 0.1;
    spawnBurst(footPos, 0xeadfc8, 8, 1.8, 0.45);
  }

  function cycleMood() {
    state.moodIndex = (state.moodIndex + 1) % MOOD_ORDER.length;
    world.setMood(MOOD_ORDER[state.moodIndex]);
    savePrefs({ ...loadPrefs(), moodIndex: state.moodIndex });
    updateHudLabels();
    showToast(`天色：${MOODS[MOOD_ORDER[state.moodIndex]].label}`);
  }

  function togglePause() {
    state.paused = !state.paused;
    updateHudLabels();
    showToast(state.paused ? '已暂停骑行' : '继续骑行');
  }

  function toggleMute() {
    audio.unlock();
    audio.setMuted(!audio.muted);
    savePrefs({ ...loadPrefs(), muted: audio.muted });
    updateHudLabels();
    showToast(audio.muted ? '已静音' : '音效已开启');
  }

  function resetView() {
    state.lane = 0;
    state.laneVel = 0;
    state.baseSpeed = 5.2;
    state.paused = false;
    applyCameraPreset(0);
    showToast('已重置视角');
  }

  // --- HUD Binding ---
  const elSpeed = document.getElementById('hud-speed');
  const elRings = document.getElementById('hud-rings');
  const elRingsPill = document.getElementById('hud-rings-pill');
  const elBtnCam = document.getElementById('btn-cam');
  const elBtnMood = document.getElementById('btn-mood');
  const elBtnSound = document.getElementById('btn-sound');
  const elBtnPause = document.getElementById('btn-pause');
  const elBtnHelp = document.getElementById('btn-help');
  const elHelpSheet = document.getElementById('help-sheet');
  const elHelpClose = document.getElementById('help-close');
  const elToast = document.getElementById('hud-toast');
  const elBtnBell = document.getElementById('btn-bell');
  const elBtnFish = document.getElementById('btn-fish');
  const elBtnJump = document.getElementById('btn-jump');
  const elBtnBoost = document.getElementById('btn-boost');
  const elBtnLeft = document.getElementById('btn-left');
  const elBtnRight = document.getElementById('btn-right');

  let toastTimer = 0;
  function showToast(msg) {
    if (!elToast) return;
    elToast.textContent = msg;
    elToast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove('is-visible'), 1200);
  }

  function updateHudLabels() {
    if (elBtnCam) {
      elBtnCam.setAttribute('aria-label', `切换视角：${CAMERA_PRESETS[state.camIndex].label}（C）`);
      elBtnCam.title = `视角：${CAMERA_PRESETS[state.camIndex].label} (C)`;
    }
    if (elBtnMood) {
      const m = MOODS[MOOD_ORDER[state.moodIndex]].label;
      elBtnMood.setAttribute('aria-label', `切换天色：${m}（T）`);
      elBtnMood.title = `天色：${m} (T)`;
    }
    if (elBtnSound) {
      elBtnSound.classList.toggle('is-muted', audio.muted);
      elBtnSound.setAttribute('aria-label', audio.muted ? '开启音效（M）' : '静音（M）');
      elBtnSound.title = audio.muted ? '开启音效 (M)' : '静音 (M)';
    }
    if (elBtnPause) {
      elBtnPause.classList.toggle('is-active', state.paused);
      elBtnPause.setAttribute('aria-label', state.paused ? '继续骑行（P）' : '暂停骑行（P）');
      elBtnPause.title = state.paused ? '继续 (P)' : '暂停 (P)';
    }
  }
  updateHudLabels();

  // Button listeners
  elBtnCam?.addEventListener('click', () => { audio.unlock(); applyCameraPreset(state.camIndex + 1); });
  elBtnMood?.addEventListener('click', () => { audio.unlock(); cycleMood(); });
  elBtnSound?.addEventListener('click', () => toggleMute());
  elBtnPause?.addEventListener('click', () => { audio.unlock(); togglePause(); });
  elBtnBell?.addEventListener('click', () => triggerBell());
  elBtnFish?.addEventListener('click', () => triggerFish());
  elBtnJump?.addEventListener('click', () => triggerJump());

  function toggleHelp(force) {
    if (!elHelpSheet) return;
    const open = typeof force === 'boolean' ? force : elHelpSheet.hidden;
    elHelpSheet.hidden = !open;
    elBtnHelp?.classList.toggle('is-active', open);
  }
  elBtnHelp?.addEventListener('click', () => toggleHelp());
  elHelpClose?.addEventListener('click', () => toggleHelp(false));
  elHelpSheet?.addEventListener('click', (e) => {
    if (e.target === elHelpSheet) toggleHelp(false);
  });

  // Hold-to-boost & hold-to-steer buttons (works smoothly with touch & mouse)
  const holdFlags = { left: false, right: false, boost: false, up: false, down: false };
  function bindHoldButton(el, flag) {
    if (!el) return;
    const on = (e) => {
      e.preventDefault();
      audio.unlock();
      holdFlags[flag] = true;
      el.classList.add('is-pressed');
    };
    const off = () => {
      holdFlags[flag] = false;
      el.classList.remove('is-pressed');
    };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }
  bindHoldButton(elBtnBoost, 'boost');
  bindHoldButton(elBtnLeft, 'left');
  bindHoldButton(elBtnRight, 'right');

  // --- Keyboard Shortcuts ---
  const keys = new Set();
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    keys.add(k);

    if (k === ' ' || k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
      e.preventDefault();
    }
    if (e.repeat) return;

    audio.unlock();
    if (k === ' ') triggerJump();
    else if (k === 'b') triggerBell();
    else if (k === 'f') triggerFish();
    else if (k === 'h') triggerHonk();
    else if (k === 'c') applyCameraPreset(state.camIndex + 1);
    else if (k === 't') cycleMood();
    else if (k === 'p') togglePause();
    else if (k === 'm') toggleMute();
    else if (k === 'r') resetView();
    else if (k === '?' || k === '/') toggleHelp();
    else if (k === 'escape') toggleHelp(false);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
  });

  // --- Touch & Mouse Orbit + Pinch Zoom + Direct 3D Tap Raycast ---
  const pointers = new Map();
  let lastPinchDist = 0;
  let tapStart = null;
  let isDragging = false;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
      isDragging = false;
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1) {
      if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 6) {
        isDragging = true;
      }
      const sensitivity = 0.0075;
      targetCamYaw -= dx * sensitivity;
      targetCamPitch = THREE.MathUtils.clamp(targetCamPitch + dy * sensitivity, 0.06, 1.15);
      camYawVel = -dx * sensitivity * 16;
      camPitchVel = dy * sensitivity * 10;
    } else if (pointers.size === 2) {
      isDragging = true;
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 0) {
        const scale = lastPinchDist / Math.max(10, d);
        targetCamDist = THREE.MathUtils.clamp(targetCamDist * scale, 2.35, 13.5);
      }
      lastPinchDist = d;
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = 0;

    if (!isDragging && tapStart && performance.now() - tapStart.t < 320 && pointers.size === 0) {
      // Quick tap: raycast pelican or basket!
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const basketHits = raycaster.intersectObject(bike.basketGroup, true);
      if (basketHits.length > 0) {
        triggerFish();
      } else {
        const pelicanHits = raycaster.intersectObject(pelican.group, true);
        if (pelicanHits.length > 0) {
          triggerHonk();
          spawnBellRings();
        }
      }
    }
    if (pointers.size === 0) tapStart = null;
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      targetCamDist = THREE.MathUtils.clamp(targetCamDist + e.deltaY * 0.0045, 2.35, 13.5);
    },
    { passive: false }
  );

  // Resize listener
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  // Basis helpers for aligning bike to track tangent & road slope
  const mBasis = new THREE.Matrix4();
  const vLeft = new THREE.Vector3();
  const vUp = new THREE.Vector3();
  const vFwd = new THREE.Vector3();
  const tmpWorldPos = new THREE.Vector3();
  const tmpMouth = new THREE.Vector3();
  const tmpDesiredCam = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  let prevTime = performance.now();
  let hudTick = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = (now - prevTime) / 1000;
    prevTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    state.time += dt;

    // Input aggregation
    const steerLeft = holdFlags.left || keys.has('arrowleft') || keys.has('a');
    const steerRight = holdFlags.right || keys.has('arrowright') || keys.has('d');
    const speedUp = keys.has('arrowup') || keys.has('w');
    const speedDown = keys.has('arrowdown') || keys.has('s');
    const boostKey = holdFlags.boost || keys.has('shift');

    const steerTarget = (steerLeft ? 1 : 0) - (steerRight ? 1 : 0);
    state.steerInput = THREE.MathUtils.lerp(state.steerInput, steerTarget, 1 - Math.exp(-dt * 9.0));

    if (!state.paused) {
      if (speedUp) state.baseSpeed = Math.min(8.4, state.baseSpeed + dt * 3.8);
      if (speedDown) state.baseSpeed = Math.max(0.0, state.baseSpeed - dt * 4.2);

      state.boosting = boostKey;
      const targetSpeed = boostKey ? Math.max(state.baseSpeed + 3.4, 9.6) : state.baseSpeed;
      state.speed = THREE.MathUtils.lerp(state.speed, targetSpeed, 1 - Math.exp(-dt * 3.5));
      state.boostAmount = THREE.MathUtils.lerp(state.boostAmount, boostKey ? 1.0 : 0.0, 1 - Math.exp(-dt * 5.0));

      // Advance smoothly along boardwalk arc-length
      const ds = state.speed * dt;
      state.s = wrapS(state.s + ds);
      state.distance += ds;

      // Exact wheel / crank / chain coupling (zero slip!)
      const dWheel = ds / WHEEL_R;
      state.wheelAngle += dWheel;
      const isCoasting = speedDown && state.speed > 1.5;
      if (!isCoasting) {
        const dCrank = dWheel / GEAR_RATIO;
        state.crankAngle += dCrank;
        state.chainPhase += dCrank / (Math.PI * 2);
      }

      // Smooth lane carving across boardwalk width
      const maxLane = TRACK_HALF_WIDTH - 0.72;
      const laneForce = state.steerInput * 3.6;
      state.laneVel = THREE.MathUtils.lerp(state.laneVel, laneForce, 1 - Math.exp(-dt * 6.5));
      state.lane += state.laneVel * dt;
      if (Math.abs(state.lane) > maxLane) {
        state.lane = Math.sign(state.lane) * maxLane;
        state.laneVel *= 0.2;
      }

      // Jump physics (springy bunny-hop!)
      if (state.isAirborne) {
        state.jumpVel -= 15.2 * dt;
        state.jumpY += state.jumpVel * dt;
        if (state.jumpY <= 0) {
          state.jumpY = 0;
          state.jumpVel = 0;
          state.isAirborne = false;
          audio.playLand();
          const landPos = rigRoot.position.clone();
          landPos.y += 0.08;
          spawnBurst(landPos, 0xe8dcc2, 7, 1.5, 0.38);
        }
      }
    } else {
      state.boostAmount = THREE.MathUtils.lerp(state.boostAmount, 0, 1 - Math.exp(-dt * 6));
    }

    // Decay action timers
    state.bellTimer = Math.max(0, state.bellTimer - dt);
    state.honkTimer = Math.max(0, state.honkTimer - dt);

    // Sample track position, slope tangent & curvature lean
    const tr = sampleTrack(state.s);
    const roadX = tr.x + tr.lx * state.lane;
    const roadZ = tr.z + tr.lz * state.lane;
    rigRoot.position.set(roadX, tr.y + state.jumpY, roadZ);

    // Contact shadow stays pinned on the boardwalk deck and shrinks softly when jumping
    contactShadow.position.y = -state.jumpY + 0.025;
    const shadowScale = THREE.MathUtils.clamp(1 - state.jumpY * 0.28, 0.52, 1.0);
    contactShadow.scale.setScalar(shadowScale);
    contactShadow.material.opacity = 0.85 * shadowScale;

    // Align bike frame cleanly along road tangent & slope (+Z forward, +X left)
    vFwd.set(tr.tx, tr.ty, tr.tz).normalize();
    vLeft.set(tr.lx, 0, tr.lz).normalize();
    vUp.crossVectors(vFwd, vLeft).normalize();
    vLeft.crossVectors(vUp, vFwd).normalize();
    mBasis.makeBasis(vLeft, vUp, vFwd);
    rigRoot.quaternion.setFromRotationMatrix(mBasis);

    // Natural leaning into lane steers & coastal curve centripetal force
    const steerAngleTarget = THREE.MathUtils.clamp(
      state.steerInput * 0.32 + tr.curvature * 1.15,
      -0.42,
      0.42
    );
    state.steerAngle = THREE.MathUtils.lerp(state.steerAngle, steerAngleTarget, 1 - Math.exp(-dt * 9.0));
    const leanRoll = THREE.MathUtils.clamp(
      -state.steerInput * 0.14 * Math.min(1, state.speed / 4.5) - tr.curvature * state.speed * 0.14,
      -0.24,
      0.24
    );
    const wheeliePitch = state.isAirborne ? THREE.MathUtils.clamp(-state.jumpVel * 0.045, -0.22, 0.18) : 0;
    rigTilt.rotation.set(wheeliePitch, state.steerInput * 0.07, leanRoll);

    // Update world mood, lighting, ocean, gulls, windmill, lighthouse & lanterns
    const mood = world.update(dt, state.time, { sun, hemi });

    // Tightly follow the pelican with the directional sunlight shadow frustum!
    sun.position.copy(rigRoot.position).addScaledVector(mood.sunDir, 22);
    sun.target.position.copy(rigRoot.position);
    sun.target.updateMatrixWorld();

    // Update bicycle mechanics
    bike.update({
      wheelAngle: state.wheelAngle,
      crankAngle: state.crankAngle,
      steerAngle: state.steerAngle,
      bellShake: state.bellTimer > 0 ? Math.sin((state.bellTimer / 0.75) * Math.PI) : 0,
      nightFactor: mood.nightFactor,
      chainPhase: state.chainPhase,
    });

    // Fish toss parabolic flight from wicker basket into open beak/pouch!
    let fishOpen = 0;
    let fishGulp = 0;
    if (state.fishState === 1) {
      state.fishTimer += dt * 1.75;
      const t = Math.min(1, state.fishTimer);
      pelican.mouthTarget.getWorldPosition(tmpMouth);
      flyingFish.position.lerpVectors(state.fishStart, tmpMouth, t);
      flyingFish.position.y += Math.sin(t * Math.PI) * 0.85;
      flyingFish.rotation.set(t * Math.PI * 3.5, Math.atan2(tr.fx, tr.fz), 0);
      fishOpen = Math.sin(Math.min(1, t * 1.25) * Math.PI);
      if (t >= 1) {
        flyingFish.visible = false;
        state.fishState = 2;
        state.fishTimer = 1.0;
        state.fishFed += 1;
        audio.playFishCatch();
        spawnBurst(tmpMouth, 0x9ce3ff, 9, 2.0, 0.55);
      }
    } else if (state.fishState === 2) {
      state.fishTimer -= dt * 1.3;
      fishGulp = Math.max(0, state.fishTimer);
      if (state.fishTimer <= 0) state.fishState = 0;
    }

    // Update pelican anatomy, 2-bone pedal IK, gular pouch spring & fluttering scarf
    pelican.update(
      dt,
      {
        crankAngle: state.crankAngle,
        speed: state.paused ? 0 : state.speed,
        steerAngle: state.steerAngle,
        time: state.time,
        isAirborne: state.isAirborne,
        jumpVel: state.jumpVel,
        honkAmount: state.honkTimer > 0 ? Math.sin((state.honkTimer / 0.65) * Math.PI) : 0,
        bellWave: state.bellTimer > 0 ? Math.sin((state.bellTimer / 0.75) * Math.PI) : 0,
        fishOpen,
        fishGulp,
        boostAmount: state.boostAmount,
        steerInput: state.steerInput,
      },
      bike
    );

    // Check optional collectible golden sea-rings along track
    if (!state.paused) {
      for (const col of world.collectibles) {
        if (col.cooldown > 0) continue;
        col.group.getWorldPosition(tmpWorldPos);
        if (tmpWorldPos.distanceTo(rigRoot.position) < 1.35) {
          col.cooldown = 16.0;
          col.group.visible = false;
          state.ringsCollected += 1;
          audio.playCollect();
          spawnBurst(tmpWorldPos, 0xffe07d, 12, 2.8, 0.65);
          if (elRings && elRingsPill) {
            elRings.textContent = String(state.ringsCollected);
            elRingsPill.hidden = false;
          }
        }
      }
    }

    // Update bell rings & burst particles
    for (let i = bellRings.length - 1; i >= 0; i--) {
      const br = bellRings[i];
      br.age += dt;
      if (br.age < 0) {
        br.mesh.visible = false;
        continue;
      }
      br.mesh.visible = true;
      const p = br.age / br.maxAge;
      if (p >= 1) {
        scene.remove(br.mesh);
        br.mesh.material.dispose();
        bellRings.splice(i, 1);
      } else {
        br.mesh.scale.setScalar(1 + p * 4.5);
        br.mesh.lookAt(camera.position);
        br.mesh.material.opacity = (1 - p) * 0.85;
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.age += dt;
      if (pt.age >= pt.maxAge) {
        scene.remove(pt.mesh);
        pt.mesh.material.dispose();
        particles.splice(i, 1);
      } else {
        pt.vel.y -= 5.8 * dt;
        pt.mesh.position.addScaledVector(pt.vel, dt);
        const life = 1 - pt.age / pt.maxAge;
        pt.mesh.scale.setScalar(life);
        pt.mesh.material.opacity = life * 0.9;
      }
    }

    // Sprint breeze lines (disabled in reduced-motion mode)
    const showWind = reducedMotion ? 0 : state.boostAmount;
    for (const r of windRibbons) {
      r.material.opacity = showWind * 0.36;
      if (showWind > 0.02) {
        r.userData.z -= r.userData.speed * dt * (0.6 + showWind);
        if (r.userData.z < -2.2) r.userData.z = 2.4;
        r.position.set(r.userData.x, r.userData.y, r.userData.z);
      }
    }

    // --- Smooth Follow-Orbit Camera ---
    if (!isDragging && pointers.size === 0) {
      camYawVel *= Math.exp(-dt * 5.2);
      camPitchVel *= Math.exp(-dt * 5.2);
      targetCamYaw += camYawVel * dt;
      targetCamPitch = THREE.MathUtils.clamp(targetCamPitch + camPitchVel * dt, 0.06, 1.15);
    }
    const ck = 1 - Math.exp(-dt * 7.5);
    camYaw = THREE.MathUtils.lerp(camYaw, targetCamYaw, ck);
    camPitch = THREE.MathUtils.lerp(camPitch, targetCamPitch, ck);
    camDist = THREE.MathUtils.lerp(camDist, targetCamDist * getAspectZoomFactor(), ck);

    const bikeHeading = Math.atan2(tr.fx, tr.fz);
    const worldAngle = bikeHeading + camYaw;
    const presetTargetY = CAMERA_PRESETS[state.camIndex].targetY;
    tmpLook.copy(rigRoot.position);
    tmpLook.y += presetTargetY - state.jumpY * 0.35;
    // Slight forward framing center so pelican + front basket sit balanced in both portrait & landscape
    tmpLook.x += tr.fx * 0.08;
    tmpLook.z += tr.fz * 0.08;

    const horiz = Math.cos(camPitch) * camDist;
    const vert = Math.sin(camPitch) * camDist;
    tmpDesiredCam.set(
      tmpLook.x + Math.sin(worldAngle) * horiz,
      Math.max(tr.y + 0.55, tmpLook.y + vert),
      tmpLook.z + Math.cos(worldAngle) * horiz
    );

    if (!cameraInitialized) {
      smoothPos.copy(tmpDesiredCam);
      smoothLook.copy(tmpLook);
      cameraInitialized = true;
    } else {
      const followK = 1 - Math.exp(-dt * 9.5);
      smoothPos.lerp(tmpDesiredCam, followK);
      smoothLook.lerp(tmpLook, followK);
    }
    camera.position.copy(smoothPos);
    camera.up.copy(worldUp);
    camera.lookAt(smoothLook);

    // Subtle ocean & freehub audio update
    audio.updateAmbient(dt, state.speed, speedDown && state.speed > 1.5, state.paused, state.time);

    // Update compact speedometer readout
    hudTick += dt;
    if (hudTick > 0.14 && elSpeed) {
      hudTick = 0;
      const kmh = state.paused ? 0 : Math.round(state.speed * 3.1);
      elSpeed.textContent = String(kmh);
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}

init();
