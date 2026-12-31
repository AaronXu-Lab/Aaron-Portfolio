import * as THREE from 'three';
import { V, TAU, clamp, lerp, smooth, damp } from './util.js';
import { Track, roadHeight, groundHeight, WATER_Y } from './track.js';
import { Sky, TIMES } from './sky.js';
import { World } from './world.js';
import { Bike, WHEEL_R, GEAR } from './bike.js';
import { Pelican } from './pelican.js';
import { FishSchool, Ducks, Nest, Effects } from './critters.js';
import { Sound } from './audio.js';
import { createInput } from './input.js';

const ID = 'sonnet-5-6-high-pelican-run-01';
const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(`${ID}:${k}`);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(`${ID}:${k}`, JSON.stringify(v));
    } catch {
      /* 隐私模式下忽略 */
    }
  },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function boot() {
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.15, 900);
  const shared = { uTime: { value: 0 } };
  const track = new Track();
  const sky = new Sky(scene, shared);
  const world = new World(scene, track, shared);
  const bike = new Bike();
  const pelican = new Pelican();
  const rig = new THREE.Group();
  const tilt = new THREE.Group();
  rig.add(tilt);
  tilt.add(bike.group, pelican.group);
  scene.add(rig);
  const fx = new Effects(scene, shared);
  const fish = new FishSchool(scene, track, fx);
  const ducks = new Ducks(scene, track, fx);
  const nest = new Nest(scene, track, world, fx);
  const sound = new Sound(store.get('muted', false));

  const ride = {
    s: world.nestS - 80,
    d: 0,
    vd: 0,
    speed: 3.6,
    wheel: 0,
    phase: 0.6,
    jump: 0,
    vy: 0,
    glide: 0,
    count: 0,
    fed: store.get('fed', 0),
    wobble: 0,
    happy: 0,
    honk: 0,
    mouthS: 0,
    mouthY: 2,
    spread: 0,
    flapPhase: 0,
  };

  sky.set(store.get('time', 0));
  sky.apply(1e3);

  // ---------------- 界面 ----------------
  const slots = $('slots');
  slots.innerHTML = '<i></i>'.repeat(6);
  let toastTimer = 0;
  function toast(text, ms = 2200) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }
  let shownCount = -1;
  let shownFed = -1;
  function syncHud() {
    if (ride.count !== shownCount) {
      shownCount = ride.count;
      [...slots.children].forEach((el, i) => el.classList.toggle('full', i < ride.count));
      $('pouch').setAttribute('aria-label', `喉囊里有 ${ride.count} 条鱼`);
    }
    if (ride.fed !== shownFed) {
      shownFed = ride.fed;
      $('fed').textContent = ride.fed;
    }
  }

  const CAMS = ['跟随', '侧拍', '迎面', '高空'];
  let camMode = 0;
  let paused = false;
  let started = false;
  const orbit = { yaw: 0, pitch: 0, idle: 9 };

  const actions = {
    jump() {
      if (paused) return;
      if (ride.jump <= 0.001) {
        ride.vy = 4.35;
        ride.jump = 0.002;
        sound.hop();
        fx.splash(rig.position, 0);
      }
    },
    bell() {
      if (paused) return;
      sound.bell();
      ride.honk = 0.55;
      setTimeout(() => sound.honk(), 260);
      fx.ring(_v.copy(rig.position).setY(rig.position.y + 0.15));
      bellKick = 1;
      if (ducks.scare(ride.s)) {
        setTimeout(() => sound.quack(), 320);
        toast('小鸭子听到啦，快步让路');
      } else if (Math.abs(track.delta(ride.s, nest.s)) < 26) {
        setTimeout(() => sound.cheep(), 320);
      }
    },
    camera() {
      camMode = (camMode + 1) % CAMS.length;
      orbit.yaw = orbit.pitch = 0;
      input.look.zoom = 1;
      toast(`视角：${CAMS[camMode]}`, 1300);
    },
    time() {
      sky.set(sky.index + 1);
      store.set('time', sky.index);
      toast(`天色：${TIMES[sky.index].name}`, 1300);
    },
    pause() {
      paused = !paused;
      $('pause').setAttribute('aria-pressed', paused);
      document.body.classList.toggle('photo', paused);
      input.clear();
      toast(paused ? '定格了。拖动环视，双指缩放' : '继续骑行');
    },
    mute() {
      sound.setMuted(!sound.muted);
      sound.unlock();
      store.set('muted', sound.muted);
      $('mute').setAttribute('aria-pressed', sound.muted);
      toast(sound.muted ? '已静音' : '声音已打开', 1200);
    },
    help() {
      const el = $('help');
      el.hidden = !el.hidden;
      if (!el.hidden) {
        input.clear();
        $('help-close').focus();
      } else canvas.focus();
    },
    close() {
      if (!$('help').hidden) actions.help();
      else if (paused) actions.pause();
    },
    resetView() {
      orbit.yaw = orbit.pitch = 0;
      input.look.zoom = 1;
    },
  };
  let bellKick = 0;

  const input = createInput({
    canvas,
    stick: $('stick'),
    knob: $('knob'),
    pedal: $('pedal'),
    jump: $('jump'),
    actions,
    unlock: () => {
      // 嵌在展示台 iframe 里时，点按控件后键盘也要能用
      window.focus();
      sound.unlock();
      if (!started) {
        started = true;
        document.body.classList.add('started');
      }
    },
  });
  for (const [id, fn] of [['bell', actions.bell], ['cam', actions.camera], ['time', actions.time], ['pause', actions.pause], ['mute', actions.mute], ['helpBtn', actions.help], ['help-close', actions.help]]) {
    $(id).addEventListener('click', () => {
      sound.unlock();
      fn();
    });
  }
  $('mute').setAttribute('aria-pressed', sound.muted);
  $('help').addEventListener('click', (e) => e.target === $('help') && actions.help());

  // ---------------- 小地图 ----------------
  const map = $('map');
  const mg = map.getContext('2d');
  const MAP = 76;
  map.width = map.height = MAP * 2;
  const toMap = (p) => [MAP + p.x * 0.78, MAP + p.z * 0.78];
  const mapBase = document.createElement('canvas');
  mapBase.width = mapBase.height = MAP * 2;
  {
    const g = mapBase.getContext('2d');
    g.fillStyle = '#5fb3c4';
    g.beginPath();
    g.arc(MAP, MAP, 41 * 0.78, 0, TAU);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.beginPath();
    track.pts.forEach((p, i) => (i ? g.lineTo(...toMap(p)) : g.moveTo(...toMap(p))));
    g.closePath();
    g.stroke();
  }
  function drawMap() {
    mg.clearRect(0, 0, MAP * 2, MAP * 2);
    mg.drawImage(mapBase, 0, 0);
    const [nx, ny] = toMap(world.nestPos);
    mg.fillStyle = '#ffcf3f';
    mg.strokeStyle = '#5a3a18';
    mg.lineWidth = 3;
    mg.beginPath();
    mg.arc(nx, ny, 8 + (ride.count ? Math.sin(shared.uTime.value * 5) * 2 : 0), 0, TAU);
    mg.fill();
    mg.stroke();
    const [x, y] = toMap(rig.position);
    mg.fillStyle = '#e8483c';
    mg.strokeStyle = '#fff';
    mg.beginPath();
    mg.arc(x, y, 7, 0, TAU);
    mg.fill();
    mg.stroke();
    let dist = track.wrap(nest.s - ride.s);
    if (dist > track.length - 8) dist = 0;
    $('dist').textContent = dist < 8 ? '到鸟窝啦' : `鸟窝 ${Math.round(dist)} 米`;
    $('speed').textContent = Math.round(ride.speed * 3.6);
  }

  // ---------------- 尺寸 ----------------
  let W = 1;
  let H = 1;
  function resize() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = camera.aspect < 0.7 ? 58 : camera.aspect < 1.1 ? 52 : 46;
    camera.updateProjectionMatrix();
    fx.scale.value = (H * pixelRatio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // ---------------- 模拟 ----------------
  const grips = [V(), V()];
  const pedals = [V(), V()];
  const mouthLocal = V();
  const mouthWorld = V();
  let time = 0;
  let steerAngle = 0;
  let lean = 0;
  let yawOff = 0;
  let pedaling = 0;
  let coasting = false;
  let flapWas = 0;
  let fullWarn = 0;
  let nestHint = false;

  function step(dt) {
    time += dt;
    shared.uTime.value = time;
    const t0 = track.tangent(ride.s, _v);
    const ahead = track.tangent(ride.s + 3, _w);
    const curvature = (t0.z * ahead.x - t0.x * ahead.z) / 3; // 正值向左弯
    const h0 = track.road(ride.s - 0.6, ride.d, _a).y;
    const h1 = track.road(ride.s + 0.6, ride.d, _b).y;
    const slope = (h1 - h0) / 1.2;

    // 速度
    const wantsPedal = input.pedal && !input.brake;
    const target = input.brake ? 0 : wantsPedal ? 8.6 : 3.9;
    let accel = (target - ride.speed) * (input.brake ? 2.6 : wantsPedal ? 0.95 : 0.55);
    accel -= slope * (input.brake ? 0 : 7.5);
    ride.speed = clamp(ride.speed + accel * dt, 0, 11.5);
    if (input.brake && ride.speed < 0.15) ride.speed = 0;
    ride.s = track.wrap(ride.s + ride.speed * dt);
    ride.wheel += (ride.speed / WHEEL_R) * dt;

    // 踩踏：下坡松开时滑行，飞轮空转
    coasting = input.brake || (!wantsPedal && (slope < -0.03 || ride.speed > 5)) || ride.jump > 0;
    pedaling = damp(pedaling, coasting ? 0 : 1, 6, dt);
    ride.phase += (ride.speed / WHEEL_R / GEAR) * pedaling * dt;
    const effort = smooth(3.6, 8, ride.speed) * (wantsPedal ? 1 : 0.35);

    // 转向
    const grip = smooth(0, 2, ride.speed);
    ride.vd = damp(ride.vd, input.steer * 2.5 * grip, 7, dt);
    ride.d += ride.vd * dt;
    if (Math.abs(ride.d) > 1.55) {
      ride.d = clamp(ride.d, -1.55, 1.55);
      ride.vd = 0;
    }

    // 跳跃与滑翔
    if (ride.jump > 0) {
      const gliding = input.jumpHeld && ride.vy < 0.4 && ride.glide < 1.7;
      if (gliding) {
        ride.glide += dt;
        ride.vy = damp(ride.vy, -0.35, 8, dt);
      } else ride.vy -= 10.5 * dt;
      ride.jump += ride.vy * dt;
      if (ride.jump <= 0) {
        ride.jump = 0;
        if (ride.vy < -1) {
          sound.land();
          for (let i = 0; i < 14; i++) fx.dust(rig.position, 0, 0);
        }
        ride.vy = 0;
        ride.glide = 0;
        landKick = 1;
      }
    }
    const air = smooth(0.05, 0.4, ride.jump);
    ride.spread = air;
    ride.flapPhase += dt * (ride.vy > 0 ? 17 : ride.glide > 0 ? 7 : 12) * (air > 0.01 ? 1 : 0);
    const flap = air > 0.01 ? Math.sin(ride.flapPhase) * (ride.glide > 0 ? 0.5 : 1) : 0;
    if (air > 0.3 && flapWas >= 0 && flap < 0) sound.flap();
    flapWas = flap;
    landKick = Math.max(0, landKick - dt * 4);

    // 车身位置与姿态
    track.road(ride.s, ride.d, rig.position);
    rig.position.y += ride.jump;
    yawOff = damp(yawOff, -Math.atan2(ride.vd, Math.max(ride.speed, 2.5)), 8, dt);
    rig.rotation.set(0, track.yaw(ride.s) + yawOff, 0);
    ride.wobble = Math.max(0, ride.wobble - dt);
    const leanTarget = clamp(-curvature * ride.speed * ride.speed * 0.11 + ride.vd * 0.085, -0.3, 0.3);
    lean = damp(lean, leanTarget, 5, dt);
    const wob = Math.sin(ride.wobble * 22) * ride.wobble * 0.22 + Math.sin(ride.phase) * 0.014 * effort;
    tilt.rotation.set(-Math.atan(slope) - air * 0.12 * clamp(ride.vy / 3, -1, 1) + landKick * 0.02, 0, lean * (1 - air * 0.6) + wob);
    steerAngle = damp(steerAngle, clamp(-ride.vd * 0.16 + curvature * 1.3, -0.4, 0.4) + Math.sin(time * 2.3) * 0.012, 10, dt);
    bike.update(ride.wheel, ride.phase, steerAngle, sky.glow);
    bellKick = Math.max(0, bellKick - dt * 2.5);
    bike.bell.rotation.z = Math.sin(time * 50) * 0.35 * bellKick;
    bike.bouquet.rotation.z = Math.sin(time * 6) * 0.012 * grip + landKick * 0.04;

    // 鱼、鸭、鸟窝
    ride.happy = Math.max(0, ride.happy - dt);
    ride.honk = Math.max(0, ride.honk - dt);
    const nestGap = track.delta(ride.s, nest.s);
    fish.timer -= dt * clamp(ride.speed / 4, 0, 1.3);
    if (fish.timer <= 0) {
      fish.timer = 1.7 + Math.random() * 1.8;
      if (ride.count < 6 && !(nestGap > -4 && nestGap < 24)) fish.spawn(ride.s, ride.speed, () => sound.splash());
    }
    pelican.mouth(mouthLocal);
    mouthWorld.copy(mouthLocal);
    tilt.updateWorldMatrix(true, false);
    tilt.localToWorld(mouthWorld);
    ride.mouthS = ride.s + mouthLocal.z;
    ride.mouthY = mouthLocal.y + ride.jump;
    const got = fish.update(dt, time, ride);
    if (got) {
      sound.gulp();
      pelican.gulp();
      ride.happy = 0.7;
      if (ride.count === 6) toast('喉囊装满啦，快回鸟窝喂雏鸟', 3000);
      else if (ride.count === 1 && ride.fed === 0) toast('吃到鱼啦！骑回鸟窝喂雏鸟', 3000);
    }
    if (ride.count === 6) {
      fullWarn -= dt;
      if (fullWarn <= 0) {
        fullWarn = 18;
        toast(`喉囊满了，鸟窝还有 ${Math.round(track.wrap(nest.s - ride.s))} 米`);
      }
    }
    ducks.timer -= dt;
    if (ducks.timer <= 0 && !ducks.active && ride.speed > 1.5 && Math.abs(nestGap) > 45) {
      ducks.spawn(ride.s);
      ducks.timer = 24 + Math.random() * 14;
      toast('前方有鸭子过路，按铃或跳过去');
    }
    if (ducks.update(dt, time, ride)) {
      ride.speed *= 0.4;
      ride.wobble = 0.9;
      sound.quack();
      toast('嘎！差点撞上小鸭子');
    }
    nest.update(dt, time, ride, mouthWorld, () => {
      ride.fed++;
      ride.happy = 1;
      store.set('fed', ride.fed);
      sound.cheep();
      if (ride.count === 0 && nest.flying.length === 0) {
        sound.chime();
        toast(`雏鸟吃饱啦！累计喂了 ${ride.fed} 条鱼`, 3200);
      }
    });
    if (nestGap > 8 && nestGap < 30 && ride.count > 0 && !nestHint) {
      nestHint = true;
      toast('前面就是鸟窝，经过时会自动投喂');
    } else if (nestGap < 0) nestHint = false;

    // 鹈鹕
    const target2 = fish.nearest(ride);
    let lookYaw = Math.sin(time * 0.43) * Math.sin(time * 0.17) * 0.45 - yawOff * 0.5 + input.steer * -0.18;
    let lookPitch = 0;
    let open = ride.honk > 0 ? 0.8 * Math.abs(Math.sin(ride.honk * 12)) + 0.2 : 0;
    if (target2 && target2.ds < 9) {
      const near = 1 - clamp(target2.ds / 9, 0, 1);
      lookYaw = clamp((ride.d - target2.fish.d) * 0.3, -0.45, 0.45);
      lookPitch = -clamp((target2.fish.h - 1.93) * 0.3, 0, 0.3) * near;
      if (Math.abs(target2.fish.d - ride.d) < 1 && ride.count < 6) open = Math.max(open, smooth(5.5, 1.2, target2.ds));
    }
    if (Math.abs(nestGap) < 9) lookYaw = 0.55;
    if (ride.speed < 0.3) lookYaw += Math.sin(time * 1.3) * 0.35;

    bike.gripPos(0, grips[0]);
    bike.gripPos(1, grips[1]);
    bike.pedalPos(1, ride.phase, pedals[0]);
    bike.pedalPos(-1, ride.phase, pedals[1]);
    pelican.update(dt, {
      time, phase: ride.phase, speed: ride.speed, spreadTarget: ride.spread, flap, open, count: ride.count,
      lookYaw, lookPitch, grips, pedals, effort, airborne: air, happy: ride.happy,
    });

    // 扬尘
    if (ride.jump === 0 && ride.speed > 4.5 && Math.random() < dt * ride.speed * 2.5) {
      const t = track.tangent(ride.s, _v);
      _a.copy(rig.position).addScaledVector(t, -0.75);
      fx.dust(_a, -t.x * 0.7, -t.z * 0.7);
    }
    const grove = ride.s > world.groveS[0] - 10 && ride.s < world.groveS[1] + 5 ? 1 : 0;
    petalK = damp(petalK, grove, 1.5, dt);
    sound.update(dt, ride.speed, sky.glow, coasting && ride.jump === 0);
  }
  let landKick = 0;
  let petalK = 0;

  // ---------------- 镜头 ----------------
  const camPos = V();
  const camLook = V();
  let camReady = false;
  let intro = calm ? 1 : 0;

  function updateCamera(dt) {
    const look = input.look;
    if (look.dx || look.dy) {
      orbit.yaw -= (look.dx / Math.max(320, W)) * 4.6;
      orbit.pitch = clamp(orbit.pitch + (look.dy / Math.max(560, H)) * 2.4, -0.7, 1.1);
      orbit.idle = 0;
      look.dx = look.dy = 0;
    }
    orbit.idle = look.dragging ? 0 : orbit.idle + dt;
    // 松手几秒后镜头回正（定格时保持）
    if (!paused && orbit.idle > 3.5) {
      orbit.yaw = damp(orbit.yaw, Math.round(orbit.yaw / TAU) * TAU, 2, dt);
      orbit.pitch = damp(orbit.pitch, 0, 2, dt);
    }

    // [相对车头的方位角（0 为正后方，向右为正）, 俯角, 距离, 注视前移, 注视高度]
    const portrait = camera.aspect < 0.8;
    const p = [
      [portrait ? -0.62 : -0.56, 0.26, portrait ? 5.3 : 5.2, portrait ? 0.45 : 0.8, portrait ? 1.18 : 0.92],
      [-Math.PI / 2, 0.15, portrait ? 4.8 : 3.6, 0.1, 1.1],
      [Math.PI + 0.5, 0.13, portrait ? 4.5 : 3.7, 0.2, 1.28],
      [-0.25, 0.92, portrait ? 13 : 11, 3, 0.6],
    ][camMode];
    let [az, el, dist, fwd, height] = p;
    intro = Math.min(1, intro + dt / 2.8);
    const k = smooth(0, 1, intro);
    az = lerp(Math.PI + 0.9, az, k);
    el = lerp(0.1, el, k);
    dist = lerp(3.3, dist, k);
    fwd = lerp(0.25, fwd, k);
    az += orbit.yaw;
    el = clamp(el + orbit.pitch, -0.02, 1.45);
    dist *= look.zoom;

    const yaw = track.yaw(ride.s) + yawOff * 0.3;
    const fx_ = Math.sin(yaw);
    const fz = Math.cos(yaw);
    // 右方向为 (-fz, fx)
    const bx = -fx_ * Math.cos(az) + -fz * Math.sin(az);
    const bz = -fz * Math.cos(az) + fx_ * Math.sin(az);
    const base = _a.copy(rig.position);
    base.y -= ride.jump * 0.45;
    _b.set(base.x + fx_ * fwd, base.y + height, base.z + fz * fwd);
    _c.set(_b.x + bx * Math.cos(el) * dist, _b.y + Math.sin(el) * dist, _b.z + bz * Math.cos(el) * dist);
    _c.y = Math.max(_c.y, Math.max(groundHeight(_c.x, _c.z), WATER_Y) + 0.35);
    if (!camReady) {
      camPos.copy(_c);
      camLook.copy(_b);
      camReady = true;
    }
    // 以车为参照做平滑，避免高速时掉队
    _v.copy(_c).sub(rig.position);
    _w.copy(camPos).sub(prevRig).lerp(_v, 1 - Math.exp(-(look.dragging ? 22 : 7) * dt));
    camPos.copy(rig.position).add(_w);
    _v.copy(_b).sub(rig.position);
    _w.copy(camLook).sub(prevRig).lerp(_v, 1 - Math.exp(-10 * dt));
    camLook.copy(rig.position).add(_w);
    prevRig.copy(rig.position);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }
  const prevRig = V();

  // ---------------- 主循环 ----------------
  let last = performance.now();
  let slow = 0;
  let frames = 0;
  let hudAt = 0;

  function frame(now) {
    const raw = (now - last) / 1000;
    last = now;
    const dt = clamp(raw, 0, 0.05);
    const helpOpen = !$('help').hidden;
    if (!paused && !helpOpen) step(dt);
    updateCamera(dt);
    sky.update(paused ? 0 : dt, camera, rig.position);
    pelican.rim.value.copy(sky.u.uHorizon.value).multiplyScalar(0.3);
    const live = paused || helpOpen ? 0 : dt;
    world.update(time, live, sky);
    fx.update(live, time, camLook, smooth(0.55, 1, sky.glow), petalK, camera.position);
    syncHud();
    if ((hudAt -= dt) <= 0) {
      hudAt = 0.1;
      drawMap();
    }
    renderer.render(scene, camera);

    // 帧率吃紧时降一档分辨率
    if (raw < 0.2) {
      frames++;
      slow += raw;
      if (frames >= 120) {
        if (slow / frames > 0.028 && pixelRatio > 1) {
          pixelRatio = Math.max(1, pixelRatio - 0.35);
          resize();
        }
        frames = slow = 0;
      }
    }
    requestAnimationFrame(frame);
  }

  step(0.016);
  prevRig.copy(rig.position);
  requestAnimationFrame((now) => {
    last = now;
    document.body.classList.add('ready');
    requestAnimationFrame(frame);
  });
  setTimeout(() => toast('左手摇杆转向，右手蹬车，拖动画面环视', 4200), 900);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    toast('画面暂时丢失，正在恢复', 4000);
  });

  // 仅用于本地验证
  if (new URLSearchParams(location.search).has('debug')) {
    window.__ride = { ride, renderer, scene, camera, track, world, sky, fish, ducks, nest, actions, input };
  }
}

const _v = V();
const _w = V();
const _a = V();
const _b = V();
const _c = V();

try {
  boot();
} catch (err) {
  console.error(err);
  $('fail').hidden = false;
}
