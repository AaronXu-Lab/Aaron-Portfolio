// Exquisitely sculpted articulated Pelican Rider with true 2-bone pedal IK,
// dynamic gular pouch spring physics, fluttering sailor scarf, and handlebar-tracking wings.
import * as THREE from 'three';
import { createFeatherTexture, createStripeTexture } from './textures.js';
import { SADDLE_POS } from './bike.js';

// Analytical 2-bone IK solver in 3D space using a pole vector (knee points forward + slightly out)
function solveTwoBoneIK(root, target, len1, len2, poleDir, outJoint) {
  const dir = target.clone().sub(root);
  const maxReach = len1 + len2 - 0.004;
  const minReach = Math.abs(len1 - len2) + 0.004;
  let d = dir.length();
  if (d < minReach) d = minReach;
  if (d > maxReach) d = maxReach;
  dir.normalize();

  // Law of cosines for angle at root joint
  const cosA = THREE.MathUtils.clamp((len1 * len1 + d * d - len2 * len2) / (2 * len1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Orthonormal bend axis perpendicular to dir pointing toward poleDir
  const bend = poleDir.clone().addScaledVector(dir, -poleDir.dot(dir));
  if (bend.lengthSq() < 1e-6) bend.set(0, 0, 1);
  bend.normalize();

  outJoint.copy(root).addScaledVector(dir, len1 * cosA).addScaledVector(bend, len1 * sinA);
  return d;
}

function orientLimbSegment(mesh, a, b, baseLen = 1) {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a);
  const len = dir.length();
  mesh.position.copy(mid);
  mesh.scale.set(1, len / baseLen, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

// Sculpted upper beak blade curving to the classic pelican downward nail hook
function createUpperBeakGeometry() {
  const len = 0.52;
  const segsU = 22;
  const segsV = 12;
  const verts = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segsU; i++) {
    const t = i / segsU;
    const z = t * len;
    // Half-width tapers gently from base toward slightly spooned tip
    const width = 0.056 * (1 - 0.52 * Math.pow(t, 1.35)) + 0.008 * Math.sin(t * Math.PI);
    // Arch height tapers toward tip
    const height = 0.048 * (1 - 0.72 * t) + 0.006;
    // Slight droop curving into hooked tip
    const yDrop = -0.028 * Math.pow(t, 2.2) - (t > 0.88 ? Math.pow((t - 0.88) / 0.12, 2) * 0.045 : 0);

    for (let j = 0; j <= segsV; j++) {
      const v = j / segsV;
      const phi = v * Math.PI; // 0 (right edge) -> PI/2 (top ridge) -> PI (left edge)
      const x = Math.cos(phi) * width;
      // Flatten underside near 0 so beak closes cleanly over pouch rim
      let y = Math.sin(phi) * height + yDrop;
      // Crisp subtle dorsal ridge
      if (v > 0.36 && v < 0.64) {
        const ridge = 1 - Math.abs(v - 0.5) / 0.14;
        y += ridge * 0.011 * (1 - t * 0.5);
      }
      verts.push(x, y, z);
      uvs.push(t, v);
    }
  }
  const row = segsV + 1;
  for (let i = 0; i < segsU; i++) {
    for (let j = 0; j < segsV; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      // Outward UP/SIDE normals: (b - a) x (c - a) points outward from beak surface
      indices.push(a, b, c, b, d, c);
    }
  }
  // Underside closing strip so it reads solid from low camera angles (normal = -Y)
  const baseIdx = verts.length / 3;
  for (let i = 0; i <= segsU; i++) {
    const t = i / segsU;
    const z = t * len;
    const width = 0.056 * (1 - 0.52 * Math.pow(t, 1.35)) + 0.008 * Math.sin(t * Math.PI);
    const yDrop = -0.028 * Math.pow(t, 2.2) - (t > 0.88 ? Math.pow((t - 0.88) / 0.12, 2) * 0.045 : 0);
    verts.push(width, yDrop, z);
    uvs.push(t, 0);
    verts.push(-width, yDrop, z);
    uvs.push(t, 1);
  }
  for (let i = 0; i < segsU; i++) {
    const a = baseIdx + i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Parametric deformable gular pouch hanging below the lower mandible rim
function createPouchGeometry() {
  const segsU = 18;
  const segsV = 14;
  const len = 0.49;
  const geo = new THREE.BufferGeometry();
  const count = (segsU + 1) * (segsV + 1);
  const pos = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const indices = [];

  for (let i = 0; i <= segsU; i++) {
    const t = i / segsU;
    for (let j = 0; j <= segsV; j++) {
      const v = j / segsV;
      uvs[(i * (segsV + 1) + j) * 2] = t;
      uvs[(i * (segsV + 1) + j) * 2 + 1] = v;
    }
  }
  const row = segsV + 1;
  for (let i = 0; i < segsU; i++) {
    for (let j = 0; j < segsV; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      // Outward DOWN/SIDE normals for sunlit coral-peach gular pouch!
      indices.push(a, c, b, b, c, d);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  function deform(puff, swayX, fishBulge) {
    let idx = 0;
    for (let i = 0; i <= segsU; i++) {
      const t = i / segsU;
      const z = t * len;
      const width = 0.055 * (1 - 0.50 * Math.pow(t, 1.35)) + 0.008 * Math.sin(t * Math.PI);
      const yDrop = -0.025 * Math.pow(t, 2.2);
      // Iconic pouch belly curve — fuller near the throat/mid-beak
      const bellyEnv = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const fishEnv = Math.exp(-Math.pow((t - 0.36) / 0.22, 2));
      const depth = (0.115 + puff * 0.075) * bellyEnv + fishBulge * 0.085 * fishEnv;
      const bulgeW = 1 + puff * 0.22 * bellyEnv + fishBulge * 0.42 * fishEnv;

      for (let j = 0; j <= segsV; j++) {
        const v = j / segsV;
        const phi = v * Math.PI; // 0 right rim -> PI/2 bottom keel -> PI left rim
        const sag = Math.sin(phi);
        const x = Math.cos(phi) * width * (1 + (bulgeW - 1) * sag) + swayX * sag * bellyEnv;
        const y = yDrop - sag * depth;
        pos[idx * 3] = x;
        pos[idx * 3 + 1] = y;
        pos[idx * 3 + 2] = z;
        idx++;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }
  deform(0, 0, 0);
  return { geo, deform };
}

function createWebbedFoot(matOrange, matWeb) {
  const foot = new THREE.Group();
  // Three forward toes splayed naturally + subtle webbing fan between them
  const toeAngles = [-0.42, 0, 0.42];
  const toeLens = [0.115, 0.135, 0.115];

  toeAngles.forEach((ang, idx) => {
    const l = toeLens[idx];
    const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.014, l, 7), matOrange);
    toe.rotation.x = Math.PI / 2;
    toe.rotation.z = -ang;
    toe.position.set(Math.sin(ang) * l * 0.5, 0.012, Math.cos(ang) * l * 0.5 - 0.015);
    toe.castShadow = true;
    foot.add(toe);

    // Cute rounded claw tip
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 7, 7), matOrange);
    tip.scale.set(1, 0.7, 1.3);
    tip.position.set(Math.sin(ang) * l, 0.009, Math.cos(ang) * l - 0.015);
    foot.add(tip);
  });

  // Webbed fan triangle joining all 3 toes
  const webShape = new THREE.Shape();
  webShape.moveTo(0, -0.015);
  webShape.lineTo(Math.sin(-0.42) * 0.105, Math.cos(-0.42) * 0.105 - 0.015);
  webShape.quadraticCurveTo(Math.sin(-0.21) * 0.095, Math.cos(-0.21) * 0.095 - 0.01, 0, 0.115);
  webShape.quadraticCurveTo(Math.sin(0.21) * 0.095, Math.cos(0.21) * 0.095 - 0.01, Math.sin(0.42) * 0.105, Math.cos(0.42) * 0.105 - 0.015);
  webShape.closePath();

  const webGeo = new THREE.ExtrudeGeometry(webShape, { depth: 0.007, bevelEnabled: false });
  webGeo.rotateX(Math.PI / 2);
  const web = new THREE.Mesh(webGeo, matWeb);
  web.position.y = 0.011;
  web.castShadow = true;
  foot.add(web);

  // Small heel pad behind ankle
  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), matOrange);
  heel.scale.set(1.1, 0.65, 1.5);
  heel.position.set(0, 0.015, -0.02);
  foot.add(heel);

  return foot;
}

function createWing(side, matCream, matSlate) {
  // Wing root sits at shoulder (0,0,0) and reaches accurately to (0, 0.56, 0) in local +Y,
  // so orienting +Y -> (grip - shoulder) and scaling Y = dist / 0.56 lands wingtips right on BOTH grips!
  const root = new THREE.Group();

  // Soft shoulder blend puff
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), matCream);
  shoulderCap.scale.set(0.75, 0.95, 1.05);
  shoulderCap.position.set(0, 0.04, -0.01);
  shoulderCap.castShadow = true;
  root.add(shoulderCap);

  // Sleek curved upper wing (cream plumage)
  const upperGeo = new THREE.CapsuleGeometry(0.068, 0.24, 6, 12);
  upperGeo.scale(0.68, 1.0, 1.25);
  const upper = new THREE.Mesh(upperGeo, matCream);
  upper.position.set(side * 0.01, 0.20, -0.01);
  upper.castShadow = true;
  upper.receiveShadow = true;
  root.add(upper);

  // Layered trailing covert feathers nestled neatly along the underside/back edge
  for (let i = 0; i < 3; i++) {
    const fGeo = new THREE.SphereGeometry(0.048, 9, 8);
    fGeo.scale(0.32, 1.45, 0.85);
    const f = new THREE.Mesh(fGeo, i === 2 ? matSlate : matCream);
    f.position.set(side * 0.018, 0.16 + i * 0.11, -0.062 - i * 0.006);
    f.rotation.x = -0.18;
    f.castShadow = true;
    root.add(f);
  }

  // Tapered slate forearm reaching cleanly to grip at y = 0.56
  const foreGeo = new THREE.CapsuleGeometry(0.046, 0.20, 6, 10);
  foreGeo.scale(0.66, 1.0, 1.05);
  const fore = new THREE.Mesh(foreGeo, matSlate);
  fore.position.set(0, 0.41, 0);
  fore.castShadow = true;
  root.add(fore);

  // Neat curled primary feathers wrapping around the caramel leather handlebar grip
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.055, 4, 6), matSlate);
    p.position.set((i - 1) * 0.018, 0.548, 0.008 - Math.abs(i - 1) * 0.006);
    p.rotation.x = 0.45;
    p.castShadow = true;
    root.add(p);
  }

  return root;
}

export function createPelican() {
  const featherTex = createFeatherTexture();
  const scarfTex = createStripeTexture('#244769', '#f7f1e3', 8, true);

  const matCream = new THREE.MeshStandardMaterial({
    map: featherTex,
    color: 0xfffbf2,
    roughness: 0.78,
    metalness: 0.02,
  });
  const matCreamWarm = new THREE.MeshStandardMaterial({
    map: featherTex,
    color: 0xf4ead6,
    roughness: 0.82,
  });
  const matSlate = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.74,
    metalness: 0.04,
  });
  const matBeakUpper = new THREE.MeshPhysicalMaterial({
    color: 0xfab24c,
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.25,
  });
  const matBeakNail = new THREE.MeshStandardMaterial({
    color: 0xe36c52,
    roughness: 0.32,
  });
  const matPouch = new THREE.MeshPhysicalMaterial({
    color: 0xfca57e,
    roughness: 0.46,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xffdac4),
    side: THREE.DoubleSide,
  });
  const matOrange = new THREE.MeshStandardMaterial({
    color: 0xf08c32,
    roughness: 0.55,
  });
  const matWeb = new THREE.MeshStandardMaterial({
    color: 0xf49d4c,
    roughness: 0.52,
  });
  const matNavy = new THREE.MeshStandardMaterial({ color: 0x203a56, roughness: 0.72 });
  const matScarf = new THREE.MeshStandardMaterial({ map: scarfTex, roughness: 0.82, side: THREE.DoubleSide });
  const matBrass = new THREE.MeshStandardMaterial({ color: 0xe3b852, roughness: 0.25, metalness: 0.85 });

  const group = new THREE.Group();
  group.name = 'pelican';

  // --- Torso Root (sits right on SADDLE_POS with gentle riding bob/sway) ---
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, SADDLE_POS.y + 0.145, SADDLE_POS.z + 0.045);
  group.add(bodyPivot);

  // Sculpted plump pear-shaped body via LatheGeometry
  const lathePts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20; // 0 bottom rump -> 1 top chest/neck base
    const y = (t - 0.35) * 0.58;
    const r =
      0.001 +
      0.205 * Math.pow(Math.sin(t * Math.PI), 0.74) * (1.16 - 0.34 * t) +
      0.02 * Math.sin(t * Math.PI * 2);
    lathePts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  const torsoGeo = new THREE.LatheGeometry(lathePts, 24);
  torsoGeo.scale(0.95, 1.0, 1.15);
  const torso = new THREE.Mesh(torsoGeo, matCream);
  torso.rotation.x = 0.42; // leans gracefully forward toward handlebars
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Soft warm fluffy belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), matCreamWarm);
  belly.scale.set(0.92, 1.15, 0.96);
  belly.position.set(0, -0.02, 0.09);
  bodyPivot.add(belly);

  // Cute slate-edged upturned tail feather fan
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.0, -0.24);
  tailGroup.rotation.x = 0.42;
  for (let i = -2; i <= 2; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), Math.abs(i) === 2 ? matSlate : matCream);
    f.scale.set(0.75, 0.25, 2.25 - Math.abs(i) * 0.22);
    f.position.set(i * 0.032, 0.015, -0.075);
    f.rotation.y = -i * 0.22;
    f.castShadow = true;
    tailGroup.add(f);
  }
  bodyPivot.add(tailGroup);

  // Subtle shoulder mantle feathers
  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), matCreamWarm);
  mantle.scale.set(1.18, 0.65, 1.0);
  mantle.position.set(0, 0.20, 0.05);
  mantle.rotation.x = 0.35;
  bodyPivot.add(mantle);

  // --- Graceful S-Curved Neck ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.24, 0.125);
  bodyPivot.add(neckPivot);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, -0.02),
    new THREE.Vector3(0, 0.09, -0.05),
    new THREE.Vector3(0, 0.24, 0.02),
    new THREE.Vector3(0, 0.37, 0.085),
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 18, 0.082, 14, false);
  // Gently taper neck narrower as it rises to head
  const nPos = neckGeo.attributes.position;
  const tmpP = new THREE.Vector3();
  for (let i = 0; i < nPos.count; i++) {
    const seg = Math.floor(i / 15);
    const t = seg / 18;
    const center = neckCurve.getPoint(t);
    tmpP.fromBufferAttribute(nPos, i).sub(center);
    const scale = 1.08 - 0.36 * t;
    tmpP.multiplyScalar(scale).add(center);
    nPos.setXYZ(i, tmpP.x, tmpP.y, tmpP.z);
  }
  neckGeo.computeVertexNormals();
  const neckMesh = new THREE.Mesh(neckGeo, matCream);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  neckPivot.add(neckMesh);

  // --- Striped Sailor Neckerchief + Fluttering Trailing Scarf ---
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.028, 10, 22), matScarf);
  collar.position.set(0, 0.03, -0.015);
  collar.rotation.x = Math.PI / 2 + 0.35;
  collar.castShadow = true;
  neckPivot.add(collar);

  const scarfKnot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), matNavy);
  scarfKnot.position.set(0, 0.005, -0.105);
  neckPivot.add(scarfKnot);

  // 2 fluttering trailing ribbon tails extending BACKWARD (-Z) behind the neck
  const scarfTails = [];
  for (const tailIdx of [0, 1]) {
    const segs = 10;
    const geo = new THREE.PlaneGeometry(0.072, 0.44, 2, segs);
    geo.translate(0, -0.22, 0);
    // +PI/2 maps (0, -y, 0) -> (0, 0, -y) trailing cleanly behind the pelican!
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, matScarf);
    mesh.position.set(tailIdx === 0 ? -0.026 : 0.026, 0.01, -0.105);
    mesh.castShadow = true;
    neckPivot.add(mesh);
    scarfTails.push({ mesh, geo, base: geo.attributes.position.array.slice(), phase: tailIdx * 1.4 });
  }

  // --- Expressive Head, Crest Tufts, Sailor Cap, Eyes, Beak & Deformable Pouch ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.39, 0.095);
  neckPivot.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 22, 18), matCream);
  skull.scale.set(0.92, 0.96, 1.12);
  skull.castShadow = true;
  skull.receiveShadow = true;
  headGroup.add(skull);

  // Soft pale-yellow lore/cheek patch around beak base
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xfbe5b2, roughness: 0.72 });
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), cheekMat);
    cheek.scale.set(0.6, 0.75, 1.1);
    cheek.position.set(s * 0.062, -0.01, 0.075);
    headGroup.add(cheek);
  }

  // Swept-back crest feather tufts
  for (let i = 0; i < 4; i++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.11 - i * 0.012, 6), matCreamWarm);
    tuft.rotation.x = -Math.PI * 0.52 - i * 0.12;
    tuft.position.set((i % 2 === 0 ? -1 : 1) * 0.014, 0.065 - i * 0.022, -0.125 - i * 0.008);
    tuft.castShadow = true;
    headGroup.add(tuft);
  }

  // Jaunty navy & cream Sailor Cap tilted slightly back
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.092, -0.008);
  capGroup.rotation.set(-0.22, 0.08, -0.08);
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.082, 0.032, 22), matNavy);
  capBand.castShadow = true;
  capGroup.add(capBand);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.086, 0.042, 22), matCream);
  capTop.position.y = 0.034;
  capTop.castShadow = true;
  capGroup.add(capTop);
  const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.098, 0.008, 22, 1, false, -Math.PI * 0.36, Math.PI * 0.72), matNavy);
  capBrim.position.set(0, -0.013, 0.042);
  capBrim.rotation.x = 0.12;
  capGroup.add(capBrim);
  const capPin = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 12), matBrass);
  capPin.rotation.x = Math.PI / 2;
  capPin.position.set(0, 0.006, 0.086);
  capGroup.add(capPin);
  headGroup.add(capGroup);

  // Expressive Eyes with amber iris ring, glossy catchlight & animated eyelids!
  const eyelids = [];
  const matIris = new THREE.MeshStandardMaterial({ color: 0xe39e38, roughness: 0.25 });
  const matPupil = new THREE.MeshStandardMaterial({ color: 0x11161c, roughness: 0.08, metalness: 0.1 });
  const matSpark = new THREE.MeshBasicMaterial({ color: 0xffffff });

  for (const side of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(side * 0.082, 0.032, 0.056);
    eyeGrp.rotation.y = side * 0.38;

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.025, 14, 12), matIris);
    iris.scale.set(0.65, 1, 1);
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0185, 12, 10), matPupil);
    pupil.scale.set(0.6, 1, 1);
    pupil.position.x = side * 0.009;
    eyeGrp.add(pupil);

    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), matSpark);
    spark.position.set(side * 0.019, 0.008, 0.007);
    eyeGrp.add(spark);

    // Animated upper eyelid hemisphere
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      matCreamWarm
    );
    lid.scale.set(0.75, 1, 1.05);
    lid.rotation.z = side * 1.15; // rotated back when open
    eyeGrp.add(lid);
    eyelids.push({ lid, side });

    headGroup.add(eyeGrp);
  }

  // Upper beak mandible
  const beakBase = new THREE.Group();
  beakBase.position.set(0, -0.004, 0.092);
  headGroup.add(beakBase);

  const upperBeak = new THREE.Mesh(createUpperBeakGeometry(), matBeakUpper);
  upperBeak.castShadow = true;
  upperBeak.receiveShadow = true;
  beakBase.add(upperBeak);

  // Pinkish-coral hooked nail at very tip of beak
  const nail = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.068, 10), matBeakNail);
  nail.rotation.x = Math.PI - 0.35;
  nail.position.set(0, -0.062, 0.515);
  nail.scale.set(0.82, 1, 1.15);
  nail.castShadow = true;
  beakBase.add(nail);

  // Hinged Lower Jaw + Soft Deformable Gular Pouch!
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.012, 0.0);
  beakBase.add(jawPivot);

  // Thin curved orange lower rim bordering the pouch
  const rimPts = [];
  for (let i = -8; i <= 8; i++) {
    const u = i / 8;
    const t = 1 - Math.abs(u);
    const z = t * 0.485;
    const w = 0.056 * (1 - 0.48 * Math.pow(t, 1.3)) * Math.sign(u);
    rimPts.push(new THREE.Vector3(w, -0.022 * Math.pow(t, 2.2), z));
  }
  const rimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts), 24, 0.009, 8, false);
  const rimMesh = new THREE.Mesh(rimGeo, matBeakUpper);
  rimMesh.castShadow = true;
  jawPivot.add(rimMesh);

  const pouchSystem = createPouchGeometry();
  const pouchMesh = new THREE.Mesh(pouchSystem.geo, matPouch);
  pouchMesh.castShadow = true;
  pouchMesh.receiveShadow = true;
  jawPivot.add(pouchMesh);

  // Helper target anchor inside the open beak for tossed fish catch!
  const mouthTarget = new THREE.Object3D();
  mouthTarget.position.set(0, -0.06, 0.24);
  jawPivot.add(mouthTarget);

  // --- Articulated Wings (reaching smoothly to handlebars!) ---
  const leftShoulderLocal = new THREE.Vector3(0.175, 0.16, 0.045);
  const rightShoulderLocal = new THREE.Vector3(-0.175, 0.16, 0.045);

  const leftWing = createWing(1, matCream, matSlate);
  const rightWing = createWing(-1, matCream, matSlate);
  bodyPivot.add(leftWing);
  bodyPivot.add(rightWing);

  // --- True 2-Bone IK Legs & Webbed Feet ---
  const THIGH_LEN = 0.44;
  const SHIN_LEN = 0.44;

  function makeLegSide() {
    // Plump tapered feathered drumstick blending smoothly out of the cream body
    const thighGeo = new THREE.SphereGeometry(0.075, 12, 12);
    const tPos = thighGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const y = tPos.getY(i); // -0.075 bottom (knee) .. +0.075 top (hip)
      const norm = (y + 0.075) / 0.15; // 0 knee -> 1 hip
      const taper = 0.56 + 0.72 * Math.sin(norm * Math.PI * 0.65);
      tPos.setX(i, tPos.getX(i) * taper * 0.88);
      tPos.setZ(i, tPos.getZ(i) * taper * 1.08);
    }
    thighGeo.computeVertexNormals();
    const thigh = new THREE.Mesh(thighGeo, matCream);
    thigh.castShadow = true;
    thigh.receiveShadow = true;

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, SHIN_LEN, 10), matOrange);
    shin.castShadow = true;

    // Small cream plumage cuff + warm orange knee joint overlapping cleanly
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), matOrange);
    const foot = createWebbedFoot(matOrange, matWeb);

    group.add(thigh, shin, kneeCap, foot);
    return { thigh, shin, kneeCap, foot };
  }

  const leftLeg = makeLegSide();
  const rightLeg = makeLegSide();

  // Dynamic spring state for pouch wobble, blinks, and wing gestures
  let pouchPuff = 0;
  let pouchVel = 0;
  let pouchSway = 0;
  let pouchSwayVel = 0;
  let fishBulge = 0;
  let blinkTimer = 2.6;
  let blinkProg = 0;

  const tmpHipL = new THREE.Vector3();
  const tmpHipR = new THREE.Vector3();
  const tmpFootL = new THREE.Vector3();
  const tmpFootR = new THREE.Vector3();
  const tmpKneeL = new THREE.Vector3();
  const tmpKneeR = new THREE.Vector3();
  const tmpGripL = new THREE.Vector3();
  const tmpGripR = new THREE.Vector3();
  const tmpBell = new THREE.Vector3();
  const tmpShoulder = new THREE.Vector3();
  const tmpToTarget = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpPoleL = new THREE.Vector3(0.32, 0.25, 1.0).normalize();
  const tmpPoleR = new THREE.Vector3(-0.32, 0.25, 1.0).normalize();
  const upY = new THREE.Vector3(0, 1, 0);

  function update(dt, state, bike) {
    const {
      crankAngle,
      speed,
      steerAngle,
      time,
      isAirborne,
      jumpVel,
      honkAmount,
      bellWave,
      fishOpen,
      fishGulp,
      boostAmount,
      steerInput,
    } = state;

    const normSpeed = Math.min(1, speed / 9);
    const cadenceWave = Math.sin(crankAngle);
    const doubleCadence = Math.cos(crankAngle * 2);

    // Subtle organic body riding bob, forward lean on boost, and hip rocking
    bodyPivot.position.set(
      Math.sin(crankAngle) * 0.016,
      SADDLE_POS.y + 0.145 + doubleCadence * 0.016 * normSpeed - (isAirborne ? 0.025 : 0),
      SADDLE_POS.z + 0.045 + boostAmount * 0.055
    );
    bodyPivot.rotation.set(
      boostAmount * 0.16 + Math.sin(crankAngle * 2) * 0.025 * normSpeed + (isAirborne ? -jumpVel * 0.02 : 0),
      -steerInput * 0.14 + Math.sin(crankAngle) * 0.03,
      -steerInput * 0.12 - Math.sin(crankAngle) * 0.042 * normSpeed
    );

    // Graceful neck & head stabilization + joyful bobbing
    neckPivot.rotation.x = -0.14 - doubleCadence * 0.045 * normSpeed - honkAmount * 0.18 + fishOpen * 0.14;
    neckPivot.rotation.y = steerAngle * 0.45 + Math.sin(time * 0.85) * 0.08;
    headGroup.rotation.x =
      0.08 +
      doubleCadence * 0.035 * normSpeed -
      honkAmount * 0.25 -
      fishOpen * 0.42 +
      bellWave * -0.14 +
      (isAirborne ? -0.15 : 0);
    headGroup.rotation.z = -steerInput * 0.08 + Math.sin(time * 1.1) * 0.04;
    headGroup.rotation.y = steerAngle * 0.55;

    // Blink naturally every 3-5 seconds + squint on happy honk/gulp
    blinkTimer -= dt;
    if (blinkTimer <= 0 && blinkProg === 0) {
      blinkProg = 0.001;
      blinkTimer = 2.8 + Math.random() * 2.8;
    }
    let eyeClose = Math.max(honkAmount * 0.65, fishGulp * 0.72);
    if (blinkProg > 0) {
      blinkProg += dt * 7.2;
      if (blinkProg >= 1) blinkProg = 0;
      else eyeClose = Math.max(eyeClose, Math.sin(blinkProg * Math.PI));
    }
    for (const e of eyelids) {
      // open -> tilted back behind eye; closed -> covers iris
      e.lid.rotation.z = e.side * THREE.MathUtils.lerp(1.18, -0.05, eyeClose);
    }

    // Jaw opening & gular pouch spring-damper physics!
    const targetPuff = honkAmount * 0.95 + fishGulp * 1.15 + Math.abs(cadenceWave) * 0.14 * normSpeed + boostAmount * 0.18;
    const puffForce = (targetPuff - pouchPuff) * 78 - pouchVel * 6.2;
    pouchVel += puffForce * dt;
    pouchPuff = THREE.MathUtils.clamp(pouchPuff + pouchVel * dt, -0.12, 1.35);

    const targetSway = -steerInput * 0.025 + Math.sin(crankAngle) * 0.012 * normSpeed;
    const swayForce = (targetSway - pouchSway) * 55 - pouchSwayVel * 4.8;
    pouchSwayVel += swayForce * dt;
    pouchSway += pouchSwayVel * dt;

    fishBulge = THREE.MathUtils.lerp(fishBulge, fishGulp > 0.05 ? Math.sin(fishGulp * Math.PI) : 0, 1 - Math.exp(-dt * 12));

    const jawOpen = Math.max(honkAmount * 0.52, fishOpen * 0.82, boostAmount * 0.09 + 0.03 * normSpeed);
    jawPivot.rotation.x = jawOpen;
    pouchSystem.deform(pouchPuff, pouchSway, fishBulge);

    // Fluttering striped sailor scarf simulation
    const windPower = 0.25 + normSpeed * 0.85 + boostAmount * 0.7;
    for (const tail of scarfTails) {
      const posAttr = tail.geo.attributes.position;
      const base = tail.base;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];
        const dist = Math.max(0, -bz) / 0.42; // 0 at knot -> 1 at tip
        const wave = Math.sin(time * (7 + windPower * 9) - dist * 6.2 + tail.phase) * 0.06 * dist * windPower;
        const lift = (0.04 + boostAmount * 0.05) * dist + Math.cos(time * 5.2 - dist * 4.5 + tail.phase) * 0.025 * dist * windPower;
        const driftX = wave + steerInput * dist * 0.09;
        posAttr.setXYZ(i, bx + driftX, by + lift, bz);
      }
      posAttr.needsUpdate = true;
      tail.geo.computeVertexNormals();
    }

    // Update matrices so IK target world->local conversions are exact!
    group.updateMatrixWorld(true);
    bike.group.updateMatrixWorld(true);

    // --- Legs 2-Bone Analytical IK strictly locked to pedals ---
    // Compute hip sockets tucked snugly inside torso converted to pelican group local space
    tmpHipL.set(0.095, -0.09, 0.055);
    tmpHipR.set(-0.095, -0.09, 0.055);
    bodyPivot.localToWorld(tmpHipL);
    bodyPivot.localToWorld(tmpHipR);
    group.worldToLocal(tmpHipL);
    group.worldToLocal(tmpHipR);

    bike.leftFootAnchor.getWorldPosition(tmpFootL);
    bike.rightFootAnchor.getWorldPosition(tmpFootR);
    group.worldToLocal(tmpFootL);
    group.worldToLocal(tmpFootR);

    solveTwoBoneIK(tmpHipL, tmpFootL, THIGH_LEN, SHIN_LEN, tmpPoleL, tmpKneeL);
    solveTwoBoneIK(tmpHipR, tmpFootR, THIGH_LEN, SHIN_LEN, tmpPoleR, tmpKneeR);

    orientLimbSegment(leftLeg.thigh, tmpHipL, tmpKneeL, 0.15);
    orientLimbSegment(leftLeg.shin, tmpKneeL, tmpFootL, SHIN_LEN);
    leftLeg.kneeCap.position.copy(tmpKneeL);
    leftLeg.foot.position.copy(tmpFootL);
    leftLeg.foot.rotation.set(Math.sin(crankAngle) * 0.24 - 0.04, 0.06, 0);

    orientLimbSegment(rightLeg.thigh, tmpHipR, tmpKneeR, 0.15);
    orientLimbSegment(rightLeg.shin, tmpKneeR, tmpFootR, SHIN_LEN);
    rightLeg.kneeCap.position.copy(tmpKneeR);
    rightLeg.foot.position.copy(tmpFootR);
    rightLeg.foot.rotation.set(Math.sin(crankAngle + Math.PI) * 0.24 - 0.04, -0.06, 0);

    // --- Wings tracking handlebar grips (both wingtips land accurately on BOTH grips!) ---
    bike.leftGripAnchor.getWorldPosition(tmpGripL);
    bike.rightGripAnchor.getWorldPosition(tmpGripR);
    bodyPivot.worldToLocal(tmpGripL);
    bodyPivot.worldToLocal(tmpGripR);

    // If ringing bell, left wing sweeps toward bell smoothly!
    if (bellWave > 0.02) {
      bike.bellWorldRef.getWorldPosition(tmpBell);
      bodyPivot.worldToLocal(tmpBell);
      tmpBell.y += 0.04 + Math.sin(bellWave * Math.PI * 3) * 0.025;
      tmpGripL.lerp(tmpBell, Math.min(1, bellWave * 1.4));
    }

    // Joyous wing flap during honk or airborne jump!
    const flapLift = honkAmount * 0.16 + (isAirborne ? 0.12 : 0);
    if (flapLift > 0.005) {
      const f = Math.sin(time * 18) * flapLift;
      tmpGripL.y += flapLift + f * 0.5;
      tmpGripL.x += flapLift * 0.85;
      tmpGripR.y += flapLift - f * 0.5;
      tmpGripR.x -= flapLift * 0.85;
    }

    for (const [wing, shoulder, target] of [
      [leftWing, leftShoulderLocal, tmpGripL],
      [rightWing, rightShoulderLocal, tmpGripR],
    ]) {
      tmpShoulder.copy(shoulder);
      wing.position.copy(tmpShoulder);
      tmpToTarget.copy(target).sub(tmpShoulder);
      const dist = tmpToTarget.length();
      tmpDir.copy(tmpToTarget).normalize();
      wing.quaternion.setFromUnitVectors(upY, tmpDir);
      wing.scale.set(1, THREE.MathUtils.clamp(dist / 0.56, 0.72, 1.32), 1);
    }
  }

  return {
    group,
    bodyPivot,
    headGroup,
    mouthTarget,
    pouchMesh,
    update,
  };
}
