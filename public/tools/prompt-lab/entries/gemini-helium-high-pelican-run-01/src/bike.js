// Precision-engineered vintage seafoam coastal cruiser bicycle
// Local coordinate system: +Z forward, +Y up, +X rider-left, -X rider-right
import * as THREE from 'three';
import {
  createWickerTextures,
  createLeatherTexture,
  createStripeTexture,
  createWoodPlankTextures,
} from './textures.js';

export const WHEEL_R = 0.36;
export const REAR_HUB = new THREE.Vector3(0, WHEEL_R, -0.58);
export const FRONT_HUB = new THREE.Vector3(0, WHEEL_R, 0.58);
export const BB_POS = new THREE.Vector3(0, 0.31, -0.09);
export const SEAT_CLUSTER = new THREE.Vector3(0, 0.78, -0.25);
export const SADDLE_POS = new THREE.Vector3(0, 0.905, -0.295);
export const HEAD_BOTTOM = new THREE.Vector3(0, 0.66, 0.39);
export const HEAD_TOP = new THREE.Vector3(0, 0.86, 0.31);
export const HEAD_MID = HEAD_BOTTOM.clone().add(HEAD_TOP).multiplyScalar(0.5);
export const CRANK_LEN = 0.165;
export const GEAR_RATIO = 2.15;

// Head-tube tilt angle so local +Y points from HEAD_BOTTOM toward HEAD_TOP
const HEAD_VEC = HEAD_TOP.clone().sub(HEAD_BOTTOM);
export const HEAD_TILT_X = Math.atan2(HEAD_VEC.z, HEAD_VEC.y); // negative (~ -0.38 rad)

function makeTube(points, radius, material, radialSegments = 10, tubularSegments = 20) {
  const curve =
    points.length === 2
      ? new THREE.LineCurve3(points[0], points[1])
      : new THREE.CatmullRomCurve3(points);
  const geom = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeWheel(materials) {
  const group = new THREE.Group();

  // Tire outer dark rubber tread
  const tireMat = materials.tireRubber;
  const sidewallMat = materials.tireCream;
  const rimMat = materials.framePaint;
  const chromeMat = materials.chrome;
  const brassMat = materials.brass;

  // Main balloon tire (cream sidewall base)
  const creamGeom = new THREE.TorusGeometry(WHEEL_R - 0.032, 0.031, 16, 48);
  creamGeom.rotateY(Math.PI / 2);
  const creamTire = new THREE.Mesh(creamGeom, sidewallMat);
  creamTire.castShadow = true;
  creamTire.receiveShadow = true;
  group.add(creamTire);

  // Outer darker tread band wrapping the crest of the tire
  const treadGeom = new THREE.TorusGeometry(WHEEL_R - 0.017, 0.0185, 10, 48);
  treadGeom.rotateY(Math.PI / 2);
  treadGeom.scale(1.18, 1.0, 1.0);
  const tread = new THREE.Mesh(treadGeom, tireMat);
  tread.castShadow = true;
  tread.receiveShadow = true;
  group.add(tread);

  // Painted metal rim
  const rimGeom = new THREE.TorusGeometry(WHEEL_R - 0.059, 0.0125, 10, 44);
  rimGeom.rotateY(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeom, rimMat);
  rim.castShadow = true;
  group.add(rim);

  // Thin bright chrome pinstripe inside rim
  const rimEdgeGeom = new THREE.TorusGeometry(WHEEL_R - 0.068, 0.0042, 8, 40);
  rimEdgeGeom.rotateY(Math.PI / 2);
  const rimEdge = new THREE.Mesh(rimEdgeGeom, chromeMat);
  group.add(rimEdge);

  // Hub cylinder + flanges
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.11, 16), chromeMat);
  hub.rotation.z = Math.PI / 2;
  hub.castShadow = true;
  group.add(hub);

  for (const side of [-1, 1]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 18), chromeMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.x = side * 0.036;
    group.add(flange);
  }

  // 20 tangent-crossed stainless wire spokes + brass nipples
  const spokeCount = 20;
  const spokeLen = WHEEL_R - 0.068;
  const spokeGeom = new THREE.CylinderGeometry(0.0019, 0.0019, spokeLen, 5);
  const nippleGeom = new THREE.CylinderGeometry(0.0036, 0.0036, 0.012, 6);

  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const side = i % 2 === 0 ? 1 : -1;
    const tangentOffset = (i % 4 < 2 ? 1 : -1) * 0.24;

    const a = new THREE.Vector3(
      side * 0.036,
      Math.cos(angle + tangentOffset) * 0.028,
      Math.sin(angle + tangentOffset) * 0.028
    );
    const b = new THREE.Vector3(
      0,
      Math.cos(angle) * (WHEEL_R - 0.064),
      Math.sin(angle) * (WHEEL_R - 0.064)
    );
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const dir = b.clone().sub(a);
    const len = dir.length();

    const spoke = new THREE.Mesh(spokeGeom, chromeMat);
    spoke.scale.y = len / spokeLen;
    spoke.position.copy(mid);
    spoke.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(spoke);

    const nip = new THREE.Mesh(nippleGeom, brassMat);
    nip.position.copy(b).lerp(a, 0.02);
    nip.quaternion.copy(spoke.quaternion);
    group.add(nip);
  }

  // Brass valve stem
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.028, 6), brassMat);
  valve.position.set(0, -(WHEEL_R - 0.075), 0);
  group.add(valve);

  return group;
}

function makeFender(center, startAngle, endAngle, radius, mat, stayMat) {
  const grp = new THREE.Group();
  const segs = 22;
  const width = 0.078;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = startAngle + (i / segs) * (endAngle - startAngle);
    pts.push(new THREE.Vector3(0, center.y + Math.cos(a) * radius, center.z + Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  // Build custom curved arch ribbon for clean fender cross-section
  const geo = new THREE.BufferGeometry();
  const verts = [];
  const uvs = [];
  const indices = [];
  const arcSegs = 6;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const out = new THREE.Vector3().crossVectors(new THREE.Vector3(1, 0, 0), tangent).normalize();
    for (let j = 0; j <= arcSegs; j++) {
      const v = j / arcSegs;
      const phi = (v - 0.5) * Math.PI * 0.92;
      const x = Math.sin(phi) * width * 0.56;
      const radialDrop = -(1 - Math.cos(phi)) * 0.02;
      verts.push(p.x + x, p.y + out.y * radialDrop, p.z + out.z * radialDrop);
      uvs.push(t, v);
    }
  }
  const row = arcSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < arcSegs; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  grp.add(mesh);

  // Wire fender stays to hub
  const stayAngles = [startAngle + 0.14, endAngle - 0.14];
  for (const sa of stayAngles) {
    const tip = new THREE.Vector3(0, center.y + Math.cos(sa) * (radius - 0.01), center.z + Math.sin(sa) * (radius - 0.01));
    for (const side of [-1, 1]) {
      const start = new THREE.Vector3(side * 0.048, center.y, center.z);
      const end = new THREE.Vector3(side * 0.036, tip.y, tip.z);
      grp.add(makeTube([start, end], 0.0032, stayMat, 6, 4));
    }
  }

  return grp;
}

function makeSilverFish(matBody, matFin) {
  const f = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.03);
  shape.quadraticCurveTo(0.06, 0.032, 0.105, 0.004);
  shape.quadraticCurveTo(0.06, -0.028, 0, -0.026);
  shape.quadraticCurveTo(-0.045, -0.02, -0.075, -0.002);
  shape.quadraticCurveTo(-0.045, 0.024, 0, 0.03);

  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3 }),
    matBody
  );
  body.position.z = -0.009;
  body.castShadow = true;
  f.add(body);

  // Tail fin
  const tailGeo = new THREE.ConeGeometry(0.026, 0.045, 4);
  tailGeo.rotateZ(-Math.PI / 2);
  tailGeo.scale(1, 1.15, 0.25);
  const tail = new THREE.Mesh(tailGeo, matFin);
  tail.position.set(-0.088, 0.001, 0);
  f.add(tail);

  // Little eye
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x18212b, roughness: 0.2 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 8), eyeMat);
    eye.position.set(0.074, 0.008, s * 0.013);
    f.add(eye);
  }
  return f;
}

export function createBicycle() {
  const wickerTex = createWickerTextures();
  const leatherTex = createLeatherTexture();
  const towelTex = createStripeTexture('#2b6f8e', '#f8f2e6', 8, true);
  const woodTex = createWoodPlankTextures();

  const materials = {
    framePaint: new THREE.MeshPhysicalMaterial({
      color: 0x2f9b98, // vintage coastal seafoam teal
      roughness: 0.24,
      metalness: 0.16,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    }),
    frameDark: new THREE.MeshStandardMaterial({ color: 0x1e6d6b, roughness: 0.35, metalness: 0.25 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe6ebee, roughness: 0.14, metalness: 0.94 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x454d52, roughness: 0.42, metalness: 0.82 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9a94b, roughness: 0.22, metalness: 0.88 }),
    leather: new THREE.MeshStandardMaterial({
      map: leatherTex,
      roughness: 0.62,
      metalness: 0.04,
    }),
    tireRubber: new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.88, metalness: 0.02 }),
    tireCream: new THREE.MeshStandardMaterial({ color: 0xf1e7d2, roughness: 0.78, metalness: 0.02 }),
    wicker: new THREE.MeshStandardMaterial({
      map: wickerTex.map,
      bumpMap: wickerTex.bumpMap,
      bumpScale: 0.014,
      roughness: 0.85,
    }),
    rackWood: new THREE.MeshStandardMaterial({
      map: woodTex.map,
      color: 0xe6caa2,
      roughness: 0.72,
    }),
    towel: new THREE.MeshStandardMaterial({ map: towelTex, roughness: 0.9 }),
    fishBody: new THREE.MeshPhysicalMaterial({
      color: 0xc2d7e6,
      metalness: 0.72,
      roughness: 0.2,
      clearcoat: 0.6,
    }),
    fishFin: new THREE.MeshStandardMaterial({ color: 0x6f96ad, roughness: 0.4, metalness: 0.35 }),
    headlightGlass: new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffd17a,
      emissiveIntensity: 0.35,
      roughness: 0.15,
    }),
    tailLightGlass: new THREE.MeshStandardMaterial({
      color: 0xe8483c,
      emissive: 0xff3b2f,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    }),
  };

  const group = new THREE.Group();
  const { framePaint, chrome, steel, brass, leather } = materials;

  // --- Rear Wheel & Fender ---
  const rearWheel = makeWheel(materials);
  rearWheel.position.copy(REAR_HUB);
  group.add(rearWheel);

  const rearFender = makeFender(REAR_HUB, -Math.PI * 0.68, Math.PI * 0.48, WHEEL_R + 0.026, framePaint, chrome);
  group.add(rearFender);

  // Rear red fender reflector/light
  const tailHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.028, 12), chrome);
  tailHousing.rotation.x = Math.PI / 2 - 0.35;
  tailHousing.position.set(0, REAR_HUB.y + 0.19, REAR_HUB.z - 0.34);
  group.add(tailHousing);

  const tailLens = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 12), materials.tailLightGlass);
  tailLens.scale.set(1, 1, 0.6);
  tailLens.position.set(0, REAR_HUB.y + 0.185, REAR_HUB.z - 0.356);
  group.add(tailLens);

  // --- Cruiser Frame ---
  // Bottom bracket shell
  const bbShell = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.095, 16), framePaint);
  bbShell.rotation.z = Math.PI / 2;
  bbShell.position.copy(BB_POS);
  bbShell.castShadow = true;
  group.add(bbShell);

  // Head tube + brass head badge
  group.add(makeTube([HEAD_BOTTOM, HEAD_TOP], 0.022, framePaint, 12, 6));
  const cupTop = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.024, 0.016, 14), chrome);
  cupTop.position.copy(HEAD_TOP);
  cupTop.rotation.x = HEAD_TILT_X;
  group.add(cupTop);
  const cupBot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.016, 14), chrome);
  cupBot.position.copy(HEAD_BOTTOM);
  cupBot.rotation.x = HEAD_TILT_X;
  group.add(cupBot);

  // Brass emblem on front of head tube
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.006, 14), brass);
  badge.position.copy(HEAD_MID).add(new THREE.Vector3(0, 0, 0.023));
  badge.rotation.x = Math.PI / 2 + HEAD_TILT_X;
  group.add(badge);

  // Seat tube
  group.add(makeTube([BB_POS, SEAT_CLUSTER], 0.0185, framePaint, 12, 8));
  const seatClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.026, 12), chrome);
  seatClamp.position.copy(SEAT_CLUSTER);
  seatClamp.rotation.x = -0.32;
  group.add(seatClamp);

  // Graceful twin curved cruiser tubes (top tube + lower swooping step-through tube + down tube)
  group.add(
    makeTube(
      [
        HEAD_TOP.clone().add(new THREE.Vector3(0, -0.025, -0.01)),
        new THREE.Vector3(0, 0.72, 0.09),
        new THREE.Vector3(0, 0.69, -0.10),
        SEAT_CLUSTER.clone().add(new THREE.Vector3(0, -0.025, 0.01)),
      ],
      0.016,
      framePaint,
      10,
      20
    )
  );
  group.add(
    makeTube(
      [
        HEAD_BOTTOM.clone().add(new THREE.Vector3(0, 0.055, -0.01)),
        new THREE.Vector3(0, 0.56, 0.14),
        new THREE.Vector3(0, 0.49, -0.06),
        SEAT_CLUSTER.clone().add(new THREE.Vector3(0, -0.22, 0.07)),
      ],
      0.0135,
      framePaint,
      10,
      18
    )
  );
  // Main down tube
  group.add(
    makeTube(
      [
        HEAD_BOTTOM.clone().add(new THREE.Vector3(0, 0.02, -0.005)),
        new THREE.Vector3(0, 0.46, 0.18),
        BB_POS.clone().add(new THREE.Vector3(0, 0.01, 0.01)),
      ],
      0.018,
      framePaint,
      10,
      16
    )
  );

  // Chainstays & seatstays (forking cleanly around rear wheel)
  for (const side of [-1, 1]) {
    const dropout = new THREE.Vector3(side * 0.064, REAR_HUB.y, REAR_HUB.z);
    group.add(
      makeTube(
        [
          new THREE.Vector3(side * 0.036, BB_POS.y, BB_POS.z - 0.01),
          new THREE.Vector3(side * 0.062, BB_POS.y + 0.018, BB_POS.z - 0.24),
          dropout,
        ],
        0.011,
        framePaint,
        8,
        12
      )
    );
    group.add(
      makeTube(
        [
          new THREE.Vector3(side * 0.022, SEAT_CLUSTER.y - 0.025, SEAT_CLUSTER.z - 0.01),
          new THREE.Vector3(side * 0.058, 0.59, -0.43),
          dropout,
        ],
        0.010,
        framePaint,
        8,
        12
      )
    );
    // Dropout plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.04, 0.045), chrome);
    plate.position.copy(dropout);
    group.add(plate);
  }

  // --- Rear Wooden-Slat Pannier Rack ---
  const rackY = REAR_HUB.y + WHEEL_R + 0.075;
  for (const side of [-1, 1]) {
    // Support struts from dropouts up to rack
    group.add(
      makeTube(
        [new THREE.Vector3(side * 0.068, REAR_HUB.y + 0.02, REAR_HUB.z), new THREE.Vector3(side * 0.075, rackY, REAR_HUB.z - 0.14)],
        0.0055,
        chrome,
        6,
        6
      )
    );
    group.add(
      makeTube(
        [new THREE.Vector3(side * 0.03, SEAT_CLUSTER.y - 0.05, SEAT_CLUSTER.z - 0.01), new THREE.Vector3(side * 0.075, rackY, REAR_HUB.z + 0.16)],
        0.0055,
        chrome,
        6,
        6
      )
    );
    // Outer rack rail
    group.add(
      makeTube(
        [new THREE.Vector3(side * 0.08, rackY, REAR_HUB.z + 0.18), new THREE.Vector3(side * 0.08, rackY, REAR_HUB.z - 0.19)],
        0.006,
        chrome,
        6,
        6
      )
    );
  }
  for (const dx of [-0.055, 0, 0.055]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.011, 0.35), materials.rackWood);
    slat.position.set(dx, rackY + 0.008, REAR_HUB.z - 0.005);
    slat.castShadow = true;
    slat.receiveShadow = true;
    group.add(slat);
  }
  // Tiny canvas coastal satchel strapped on rear rack
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xd98f52, roughness: 0.85 });
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.085, 0.16), bagMat);
  bag.position.set(0, rackY + 0.056, REAR_HUB.z - 0.06);
  bag.castShadow = true;
  group.add(bag);
  const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.154, 0.04, 0.164), materials.leather);
  bagFlap.position.set(0, rackY + 0.086, REAR_HUB.z - 0.06);
  group.add(bagFlap);
  const brassClasp = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.012), brass);
  brassClasp.position.set(0, rackY + 0.068, REAR_HUB.z - 0.145);
  group.add(brassClasp);

  // --- Chrome Seatpost & Sprung Caramel Leather Saddle ---
  group.add(makeTube([SEAT_CLUSTER, SADDLE_POS.clone().add(new THREE.Vector3(0, -0.02, 0))], 0.0125, chrome, 10, 6));

  const saddleGroup = new THREE.Group();
  saddleGroup.position.copy(SADDLE_POS);
  // Sculpted leather saddle profile
  const saddleShape = new THREE.Shape();
  saddleShape.moveTo(0, 0.135); // nose (+Z via rotation)
  saddleShape.quadraticCurveTo(0.032, 0.05, 0.072, -0.02);
  saddleShape.quadraticCurveTo(0.115, -0.085, 0.085, -0.125);
  saddleShape.quadraticCurveTo(0, -0.145, -0.085, -0.125);
  saddleShape.quadraticCurveTo(-0.115, -0.085, -0.072, -0.02);
  saddleShape.quadraticCurveTo(-0.032, 0.05, 0, 0.135);

  const saddleGeo = new THREE.ExtrudeGeometry(saddleShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 4,
  });
  saddleGeo.rotateX(Math.PI / 2);
  const saddleMesh = new THREE.Mesh(saddleGeo, leather);
  saddleMesh.position.y = 0.018;
  saddleMesh.castShadow = true;
  saddleMesh.receiveShadow = true;
  saddleGroup.add(saddleMesh);

  // Twin chrome coil springs underneath rear of saddle
  for (const sx of [-0.045, 0.045]) {
    const springPts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const a = t * Math.PI * 2 * 3.5;
      springPts.push(new THREE.Vector3(sx + Math.cos(a) * 0.015, -0.04 + t * 0.048, -0.075 + Math.sin(a) * 0.015));
    }
    saddleGroup.add(makeTube(springPts, 0.0038, chrome, 6, 28));
  }
  group.add(saddleGroup);

  // --- Drivetrain (rider's RIGHT side = -X!) ---
  const crankPivot = new THREE.Group();
  crankPivot.position.copy(BB_POS);
  group.add(crankPivot);

  const chainX = -0.068;
  const ringR = 0.098;
  const cogR = 0.044;

  // Front chainring with spoked cutouts
  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(ringR - 0.008, 0.009, 8, 36), chrome);
  ringOuter.rotation.y = Math.PI / 2;
  ringOuter.position.x = chainX;
  crankPivot.add(ringOuter);

  const ringTeeth = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.006, 0.014, 0.008),
    steel,
    26
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    dummy.position.set(chainX, Math.cos(a) * ringR, Math.sin(a) * ringR);
    dummy.rotation.set(a, 0, 0);
    dummy.updateMatrix();
    ringTeeth.setMatrixAt(i, dummy.matrix);
  }
  crankPivot.add(ringTeeth);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.007, ringR * 0.9, 0.014), chrome);
    arm.position.set(chainX - 0.002, Math.cos(a) * ringR * 0.45, Math.sin(a) * ringR * 0.45);
    arm.rotation.x = a;
    crankPivot.add(arm);
  }

  // Painted curved vintage half chainguard
  const guardPts = [];
  for (let i = 0; i <= 14; i++) {
    const a = -0.4 + (i / 14) * Math.PI * 1.15;
    guardPts.push(new THREE.Vector3(chainX - 0.018, BB_POS.y + Math.sin(a) * 0.118, BB_POS.z + Math.cos(a) * 0.118));
  }
  guardPts.push(new THREE.Vector3(chainX - 0.018, REAR_HUB.y + 0.056, REAR_HUB.z + 0.04));
  group.add(makeTube(guardPts, 0.012, framePaint, 8, 22));

  // Rear cog spinning on rear hub (rider's right = -X)
  const rearCog = new THREE.Group();
  rearCog.position.set(chainX, REAR_HUB.y, REAR_HUB.z);
  const cogDisc = new THREE.Mesh(new THREE.CylinderGeometry(cogR, cogR, 0.01, 20), steel);
  cogDisc.rotation.z = Math.PI / 2;
  rearCog.add(cogDisc);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.012, 0.008), steel);
    t.position.set(0, Math.cos(a) * (cogR + 0.004), Math.sin(a) * (cogR + 0.004));
    t.rotation.x = a;
    rearCog.add(t);
  }
  group.add(rearCog);

  // Moving bicycle chain links along exact tangent oval path between ring and cog
  const chainLoopPts = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * 0.5 - (i / 16) * Math.PI;
    chainLoopPts.push(new THREE.Vector3(chainX, BB_POS.y + Math.sin(a) * ringR, BB_POS.z + Math.cos(a) * ringR));
  }
  for (let i = 0; i <= 16; i++) {
    const a = -Math.PI * 0.5 - (i / 16) * Math.PI;
    chainLoopPts.push(new THREE.Vector3(chainX, REAR_HUB.y + Math.sin(a) * cogR, REAR_HUB.z + Math.cos(a) * cogR));
  }
  const chainCurve = new THREE.CatmullRomCurve3(chainLoopPts, true);
  const LINK_COUNT = 54;
  const chainLinks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.01, 0.011, 0.022), steel, LINK_COUNT);
  group.add(chainLinks);

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  function updateChain(phase) {
    for (let i = 0; i < LINK_COUNT; i++) {
      const u = ((i / LINK_COUNT + phase) % 1 + 1) % 1;
      chainCurve.getPointAt(u, tmpPos);
      chainCurve.getTangentAt(u, tmpTan);
      dummy.position.copy(tmpPos);
      dummy.lookAt(tmpPos.x + tmpTan.x, tmpPos.y + tmpTan.y, tmpPos.z + tmpTan.z);
      dummy.updateMatrix();
      chainLinks.setMatrixAt(i, dummy.matrix);
    }
    chainLinks.instanceMatrix.needsUpdate = true;
  }
  updateChain(0);

  // Left (+X) & Right (-X) Crank arms + counter-rotating platform pedals
  function buildCrankSide(side, angleOffset) {
    const armGroup = new THREE.Group();
    armGroup.rotation.x = angleOffset;

    const armX = side * 0.078;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, CRANK_LEN + 0.025, 0.024), chrome);
    arm.position.set(armX, CRANK_LEN * 0.5, 0);
    arm.castShadow = true;
    armGroup.add(arm);

    // Center cap bolt
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 12), brass);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(armX + side * 0.008, 0, 0);
    armGroup.add(cap);

    // Pedal pivot stays level with ground
    const pedalPivot = new THREE.Group();
    pedalPivot.position.set(armX + side * 0.045, CRANK_LEN, 0);
    armGroup.add(pedalPivot);

    // Spindle
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.095, 8), steel);
    spindle.rotation.z = Math.PI / 2;
    spindle.position.x = -side * 0.018;
    pedalPivot.add(spindle);

    // Rubber/steel vintage block pedal
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.022, 0.078), materials.tireRubber);
    block.castShadow = true;
    pedalPivot.add(block);
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.01, 0.082), chrome);
    pedalPivot.add(sideTrim);

    // Small amber pedal reflector
    const refMat = new THREE.MeshStandardMaterial({ color: 0xf4a028, emissive: 0x6b3d00, roughness: 0.3 });
    for (const fz of [-0.042, 0.042]) {
      const ref = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.004), refMat);
      ref.position.z = fz;
      pedalPivot.add(ref);
    }

    // Foot anchor slightly on top surface of pedal
    const footAnchor = new THREE.Object3D();
    footAnchor.position.set(0, 0.016, 0.005);
    pedalPivot.add(footAnchor);

    return { armGroup, pedalPivot, footAnchor };
  }

  // Left pedal at +X starts forward/up, right pedal at -X opposite (180 deg)
  const leftCrank = buildCrankSide(1, 0);
  const rightCrank = buildCrankSide(-1, Math.PI);
  crankPivot.add(leftCrank.armGroup);
  crankPivot.add(rightCrank.armGroup);

  // --- Front Steering Assembly (pivoted strictly along HEAD_MID axis!) ---
  const steeringGroup = new THREE.Group();
  steeringGroup.position.copy(HEAD_MID);
  steeringGroup.rotation.x = HEAD_TILT_X;
  group.add(steeringGroup);

  // Inner counter-rotated child so all front parts can still be specified in natural bike-space offsets from HEAD_MID!
  const steerContent = new THREE.Group();
  steerContent.rotation.x = -HEAD_TILT_X;
  steeringGroup.add(steerContent);

  const rel = (v) => v.clone().sub(HEAD_MID);

  // Front wheel
  const frontWheel = makeWheel(materials);
  frontWheel.position.copy(rel(FRONT_HUB));
  steerContent.add(frontWheel);

  // Front fender (rotates with fork!)
  const frontFender = makeFender(rel(FRONT_HUB), -Math.PI * 0.85, Math.PI * 0.25, WHEEL_R + 0.026, framePaint, chrome);
  steerContent.add(frontFender);

  // Fork crown & gracefully curved twin fork blades down to front hub
  const crownPos = rel(HEAD_BOTTOM.clone().add(new THREE.Vector3(0, -0.02, 0.008)));
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.044), chrome);
  crown.position.copy(crownPos);
  crown.rotation.x = HEAD_TILT_X;
  steerContent.add(crown);

  for (const side of [-1, 1]) {
    steerContent.add(
      makeTube(
        [
          crownPos.clone().add(new THREE.Vector3(side * 0.045, 0, 0)),
          rel(new THREE.Vector3(side * 0.056, 0.50, 0.45)),
          rel(new THREE.Vector3(side * 0.056, FRONT_HUB.y, FRONT_HUB.z)),
        ],
        0.0125,
        framePaint,
        8,
        14
      )
    );
  }

  // Chrome quill stem rising out of head tube
  const stemTop = rel(new THREE.Vector3(0, 1.03, 0.27));
  const stemFwd = rel(new THREE.Vector3(0, 1.035, 0.34));
  steerContent.add(makeTube([rel(HEAD_TOP), stemTop, stemFwd], 0.013, chrome, 10, 10));

  // Swept-back coastal cruiser handlebars
  const leftGripCenter = rel(new THREE.Vector3(0.30, 1.06, 0.16));
  const rightGripCenter = rel(new THREE.Vector3(-0.30, 1.06, 0.16));

  steerContent.add(
    makeTube(
      [
        stemFwd,
        rel(new THREE.Vector3(0.14, 1.055, 0.34)),
        rel(new THREE.Vector3(0.26, 1.065, 0.28)),
        leftGripCenter,
      ],
      0.0125,
      chrome,
      10,
      16
    )
  );
  steerContent.add(
    makeTube(
      [
        stemFwd,
        rel(new THREE.Vector3(-0.14, 1.055, 0.34)),
        rel(new THREE.Vector3(-0.26, 1.065, 0.28)),
        rightGripCenter,
      ],
      0.0125,
      chrome,
      10,
      16
    )
  );

  // Caramel leather grips + brass bar-end caps + hand anchors for pelican wings
  const leftGripAnchor = new THREE.Object3D();
  const rightGripAnchor = new THREE.Object3D();

  for (const [side, gc, anchor] of [
    [1, leftGripCenter, leftGripAnchor],
    [-1, rightGripCenter, rightGripAnchor],
  ]) {
    const dir = new THREE.Vector3(side * 0.04, -0.006, -0.11).normalize();
    const gripEnd = gc.clone().addScaledVector(dir, 0.12);
    steerContent.add(makeTube([gc, gripEnd], 0.0185, leather, 12, 6));

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 10, 10), brass);
    cap.position.copy(gripEnd);
    steerContent.add(cap);

    // Brake lever
    const leverBase = gc.clone().add(new THREE.Vector3(-side * 0.03, -0.008, 0.025));
    steerContent.add(
      makeTube(
        [
          leverBase,
          leverBase.clone().add(new THREE.Vector3(side * 0.02, -0.016, 0.045)),
          leverBase.clone().add(new THREE.Vector3(side * 0.075, -0.012, 0.025)),
        ],
        0.0045,
        chrome,
        6,
        8
      )
    );

    anchor.position.copy(gc).addScaledVector(dir, 0.055).add(new THREE.Vector3(0, 0.015, 0));
    steerContent.add(anchor);
  }

  // --- Vintage Brass Dome Bell (rider's LEFT = +X handlebar!) ---
  const bellGroup = new THREE.Group();
  bellGroup.position.copy(rel(new THREE.Vector3(0.20, 1.095, 0.32)));
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.016, 16), steel);
  bellGroup.add(bellBase);
  const bellDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.033, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    brass
  );
  bellDome.position.y = 0.006;
  bellDome.castShadow = true;
  bellGroup.add(bellDome);
  const bellFinial = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), brass);
  bellFinial.position.y = 0.041;
  bellGroup.add(bellFinial);

  const bellHammer = new THREE.Group();
  bellHammer.position.set(-0.028, 0.012, -0.018);
  const striker = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.012), chrome);
  striker.position.set(-0.008, 0, -0.01);
  bellHammer.add(striker);
  bellGroup.add(bellHammer);
  steerContent.add(bellGroup);

  // --- Woven Honey Wicker Front Basket (with 3 silver sardines & striped towel!) ---
  const basketGroup = new THREE.Group();
  basketGroup.name = 'basket';
  basketGroup.position.copy(rel(new THREE.Vector3(0, 0.89, 0.50)));

  const bOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.132, 0.21, 18, 1, true), materials.wicker);
  bOuter.scale.set(1.22, 1, 0.82);
  bOuter.castShadow = true;
  bOuter.receiveShadow = true;
  basketGroup.add(bOuter);

  const bInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.126, 0.205, 18, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x8f5d32, roughness: 0.92, side: THREE.BackSide })
  );
  bInner.scale.set(1.22, 1, 0.82);
  basketGroup.add(bInner);

  const bBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.016, 18), materials.wicker);
  bBottom.scale.set(1.22, 1, 0.82);
  bBottom.position.y = -0.10;
  basketGroup.add(bBottom);

  const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.014, 10, 28), new THREE.MeshStandardMaterial({ color: 0xb97c43, roughness: 0.65 }));
  rimTorus.rotation.x = Math.PI / 2;
  rimTorus.scale.set(1.22, 0.82, 1);
  rimTorus.position.y = 0.105;
  basketGroup.add(rimTorus);

  // Two leather straps securing basket to handlebars
  for (const sx of [-0.085, 0.085]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.08, 0.09), leather);
    strap.position.set(sx, 0.11, -0.14);
    strap.rotation.x = -0.45;
    basketGroup.add(strap);
  }

  // Rolled striped coastal beach towel inside basket
  const towelRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.26, 16), materials.towel);
  towelRoll.rotation.z = Math.PI / 2 - 0.12;
  towelRoll.position.set(-0.02, 0.055, -0.025);
  towelRoll.castShadow = true;
  basketGroup.add(towelRoll);

  // 3 Gleaming silver sardines peeking out of basket
  const fishConfigs = [
    { pos: [0.06, 0.105, 0.03], rot: [0.15, -0.5, 0.92] },
    { pos: [0.01, 0.095, 0.04], rot: [-0.1, 0.35, 1.05] },
    { pos: [-0.065, 0.09, 0.02], rot: [0.22, -0.15, 0.82] },
  ];
  for (const fc of fishConfigs) {
    const fish = makeSilverFish(materials.fishBody, materials.fishFin);
    fish.position.set(...fc.pos);
    fish.rotation.set(...fc.rot);
    fish.scale.setScalar(1.05);
    basketGroup.add(fish);
  }

  // Basket anchor for fish tossing animation
  const basketFishAnchor = new THREE.Object3D();
  basketFishAnchor.position.set(0.04, 0.13, 0.02);
  basketGroup.add(basketFishAnchor);

  steerContent.add(basketGroup);

  // --- Chrome Bullet Headlight on fork crown (clears front fender cleanly) ---
  const lightGroup = new THREE.Group();
  lightGroup.position.copy(rel(new THREE.Vector3(0, 0.775, 0.59)));
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.03, 0.088, 16), chrome);
  shell.rotation.x = Math.PI / 2;
  shell.castShadow = true;
  lightGroup.add(shell);
  const backCap = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), chrome);
  backCap.position.z = -0.044;
  lightGroup.add(backCap);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), materials.headlightGlass);
  lens.scale.set(1, 1, 0.36);
  lens.position.z = 0.044;
  lightGroup.add(lens);

  // Bracket to head tube
  steerContent.add(
    makeTube(
      [rel(new THREE.Vector3(0, 0.68, 0.42)), rel(new THREE.Vector3(0, 0.70, 0.52))],
      0.006,
      chrome,
      6,
      6
    )
  );

  // Soft volumetric headlight glow cone (visible at dusk/night)
  const coneGeo = new THREE.ConeGeometry(1.15, 4.6, 20, 1, true);
  coneGeo.translate(0, -2.3, 0);
  coneGeo.rotateX(-Math.PI / 2 + 0.16);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a1,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const beamCone = new THREE.Mesh(coneGeo, coneMat);
  beamCone.position.z = 0.05;
  lightGroup.add(beamCone);

  // Real subtle PointLight casting warm headlight wash on boardwalk at night
  const headlightPoint = new THREE.PointLight(0xffd788, 0, 9, 1.8);
  headlightPoint.position.set(0, -0.05, 1.4);
  lightGroup.add(headlightPoint);

  steerContent.add(lightGroup);

  // Update helper
  function update({ wheelAngle, crankAngle, steerAngle, bellShake, nightFactor, chainPhase }) {
    frontWheel.rotation.x = wheelAngle;
    rearWheel.rotation.x = wheelAngle;
    crankPivot.rotation.x = crankAngle;
    rearCog.rotation.x = wheelAngle;

    // Keep both platform pedals horizontally level (slight heel/toe natural tilt added by rider)
    leftCrank.pedalPivot.rotation.x = -crankAngle;
    rightCrank.pedalPivot.rotation.x = -(crankAngle + Math.PI);

    // Steering around exact head-tube axis
    steeringGroup.rotation.y = steerAngle;

    // Animated bicycle chain synced to crank rotation
    updateChain(chainPhase);

    // Brass bell vibration + striker bounce
    bellHammer.rotation.y = -Math.abs(Math.sin(bellShake * 18)) * bellShake * 0.65;
    bellDome.position.x = Math.sin(bellShake * 55) * bellShake * 0.002;

    // Headlight & tail light glow dynamically at sunset/night
    materials.headlightGlass.emissiveIntensity = 0.25 + nightFactor * 2.8;
    materials.tailLightGlass.emissiveIntensity = 0.35 + nightFactor * 2.4;
    coneMat.opacity = nightFactor * 0.16;
    headlightPoint.intensity = nightFactor * 4.2;
  }

  return {
    group,
    steeringGroup,
    frontWheel,
    rearWheel,
    crankPivot,
    leftFootAnchor: leftCrank.footAnchor,
    rightFootAnchor: rightCrank.footAnchor,
    leftGripAnchor,
    rightGripAnchor,
    basketGroup,
    basketFishAnchor,
    bellWorldRef: bellGroup,
    update,
  };
}
