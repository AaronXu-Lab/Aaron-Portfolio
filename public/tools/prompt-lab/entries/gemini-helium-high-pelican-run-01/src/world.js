// Windmill Pier — miniature sunlit coastal island world, custom GLSL ocean & sky,
// boardwalk causeway with pilings & lanterns, lighthouse, windmill, cottages, sailboats & gulls.
import * as THREE from 'three';
import {
  sampleTrack,
  TRACK_LENGTH,
  TRACK_HALF_WIDTH,
  distToTrack,
} from './track.js';
import {
  createWoodPlankTextures,
  createLighthouseTexture,
  createRoofTileTexture,
  createWindowTexture,
  createStripeTexture,
  createGrassTexture,
  createSandTexture,
} from './textures.js';

export const MOODS = {
  sunny: {
    label: '晴昼',
    skyTop: 0x3b86c9,
    skyHorizon: 0xd9f0fb,
    fogColor: 0xcbe8f6,
    fogDensity: 0.0046,
    sunColor: 0xfff4dd,
    sunIntensity: 2.35,
    sunDir: new THREE.Vector3(0.58, 0.72, 0.38).normalize(),
    hemiSky: 0x9ed6ff,
    hemiGround: 0x8d8267,
    hemiIntensity: 1.15,
    waterShallow: 0x3bbec2,
    waterDeep: 0x16698e,
    waterGlint: 0xfff7dc,
    starAlpha: 0.0,
    nightFactor: 0.0,
    moonAlpha: 0.0,
  },
  golden: {
    label: '金昏',
    skyTop: 0x4569a0,
    skyHorizon: 0xffcfa0,
    fogColor: 0xf4cfa7,
    fogDensity: 0.0052,
    sunColor: 0xffcf88,
    sunIntensity: 2.65,
    sunDir: new THREE.Vector3(-0.76, 0.34, 0.55).normalize(),
    hemiSky: 0xffd7b0,
    hemiGround: 0x6f5544,
    hemiIntensity: 0.95,
    waterShallow: 0x4ca6a8,
    waterDeep: 0x1b4e6e,
    waterGlint: 0xffd896,
    starAlpha: 0.08,
    nightFactor: 0.32,
    moonAlpha: 0.15,
  },
  sunset: {
    label: '暮色',
    skyTop: 0x323b6e,
    skyHorizon: 0xf28c74,
    fogColor: 0xba7c7a,
    fogDensity: 0.0058,
    sunColor: 0xff9d6c,
    sunIntensity: 1.85,
    sunDir: new THREE.Vector3(-0.88, 0.16, -0.45).normalize(),
    hemiSky: 0xc88d9c,
    hemiGround: 0x413244,
    hemiIntensity: 0.72,
    waterShallow: 0x4e7a93,
    waterDeep: 0x1d2f52,
    waterGlint: 0xffa676,
    starAlpha: 0.52,
    nightFactor: 0.72,
    moonAlpha: 0.55,
  },
  night: {
    label: '星夜',
    skyTop: 0x0b1630,
    skyHorizon: 0x203a62,
    fogColor: 0x16294a,
    fogDensity: 0.0062,
    sunColor: 0x9ec0f5,
    sunIntensity: 0.95,
    sunDir: new THREE.Vector3(0.45, 0.58, -0.68).normalize(),
    hemiSky: 0x3a5d94,
    hemiGround: 0x1a2230,
    hemiIntensity: 0.62,
    waterShallow: 0x1b4d68,
    waterDeep: 0x0b1e36,
    waterGlint: 0xbfd8ff,
    starAlpha: 1.0,
    nightFactor: 1.0,
    moonAlpha: 1.0,
  },
};

export const MOOD_ORDER = ['sunny', 'golden', 'sunset', 'night'];

function createSkyDome() {
  const geo = new THREE.SphereGeometry(280, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(MOODS.sunny.skyTop) },
      uHorizonColor: { value: new THREE.Color(MOODS.sunny.skyHorizon) },
      uSunDir: { value: MOODS.sunny.sunDir.clone() },
      uSunColor: { value: new THREE.Color(MOODS.sunny.sunColor) },
      uStarAlpha: { value: 0.0 },
      uMoonAlpha: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uStarAlpha;
      uniform float uMoonAlpha;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        float grad = smoothstep(0.46, 0.96, h);
        vec3 col = mix(uHorizonColor, uTopColor, pow(grad, 0.72));

        // Warm atmospheric horizon band
        float horizonGlow = exp(-abs(d.y) * 9.0);
        col = mix(col, mix(uHorizonColor, uSunColor, 0.35), horizonGlow * 0.42);

        // Sun / Moon disc + soft halo
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sd, 10.0) * 0.38 + pow(sd, 64.0) * 0.5;
        float disc = smoothstep(0.9968, 0.9988, sd);
        vec3 discCol = mix(uSunColor, vec3(1.0, 0.98, 0.92), 0.55);
        col += uSunColor * halo * (1.0 - uMoonAlpha * 0.55);
        col = mix(col, discCol, disc * 0.95);

        // Subtle crisp twinkling stars at dusk/night
        if (uStarAlpha > 0.01 && d.y > 0.04) {
          vec2 uv = d.xz / (d.y + 0.25) * 42.0;
          vec2 cell = floor(uv);
          vec2 local = fract(uv) - 0.5;
          float rnd = hash(cell);
          if (rnd > 0.965) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.6 + rnd * 90.0);
            float star = smoothstep(0.18, 0.02, length(local));
            col += vec3(0.92, 0.95, 1.0) * star * twinkle * uStarAlpha * smoothstep(0.04, 0.28, d.y);
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function createOcean() {
  const geo = new THREE.PlaneGeometry(520, 520, 96, 96);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(MOODS.sunny.waterShallow) },
      uDeep: { value: new THREE.Color(MOODS.sunny.waterDeep) },
      uSkyHorizon: { value: new THREE.Color(MOODS.sunny.skyHorizon) },
      uGlintColor: { value: new THREE.Color(MOODS.sunny.waterGlint) },
      uSunDir: { value: MOODS.sunny.sunDir.clone() },
      uFogColor: { value: new THREE.Color(MOODS.sunny.fogColor) },
      uFogDensity: { value: MOODS.sunny.fogDensity },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWaveH;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.085 + uTime * 1.15) * cos(p.z * 0.075 + uTime * 0.92);
        float w2 = sin(p.x * 0.16 - p.z * 0.14 + uTime * 1.75) * 0.45;
        p.y += (w1 + w2) * 0.22;
        vWaveH = w1 + w2;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSkyHorizon;
      uniform vec3 uGlintColor;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying float vWaveH;

      void main() {
        float distFromCenter = length(vWorldPos.xz);
        // Turquoise shallows around the inner lagoon & causeway
        float shallowMask = smoothstep(56.0, 22.0, distFromCenter);
        vec3 base = mix(uDeep, uShallow, shallowMask * 0.85);

        // Animated fine wave normal perturbation for sparkling glints
        float n1 = sin(vWorldPos.x * 0.95 + uTime * 1.8 + sin(vWorldPos.z * 0.45) * 2.0);
        float n2 = cos(vWorldPos.z * 1.15 - uTime * 1.45 + cos(vWorldPos.x * 0.5) * 1.8);
        vec3 N = normalize(vec3(n1 * 0.09, 1.0, n2 * 0.09));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Fresnel sky blend
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
        vec3 col = mix(base, uSkyHorizon, fresnel * 0.48);

        // Sunlit specular sparkle ribbon across the water
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 68.0) * 0.95;
        float glitter = pow(max(dot(N, H), 0.0), 16.0) * 0.16;
        col += uGlintColor * (spec + glitter);

        // Soft animated coastal foam ring around center island (~27m-31m)
        float foamEdge = abs(distFromCenter - 26.8 + sin(atan(vWorldPos.z, vWorldPos.x) * 7.0 + uTime * 0.6) * 2.1);
        float foam = smoothstep(1.35, 0.25, foamEdge) * (0.48 + 0.25 * sin(uTime * 2.2 + distFromCenter * 1.8));
        col = mix(col, vec3(0.95, 0.98, 1.0), clamp(foam, 0.0, 0.62));

        // Exponential distance fog blending smoothly into horizon
        float d = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(d * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.0;
  mesh.receiveShadow = true;
  return mesh;
}

function buildBoardwalk(woodTex) {
  const grp = new THREE.Group();
  const segs = 220;
  const hw = TRACK_HALF_WIDTH;

  // Deck top surface ribbon along closed loop
  const topVerts = [];
  const topUvs = [];
  const topIndices = [];
  const sideVerts = [];
  const sideIndices = [];

  for (let i = 0; i <= segs; i++) {
    const s = (i / segs) * TRACK_LENGTH;
    const tr = sampleTrack(s);
    const lX = tr.x + tr.lx * hw;
    const lZ = tr.z + tr.lz * hw;
    const rX = tr.x - tr.lx * hw;
    const rZ = tr.z - tr.lz * hw;

    // Deck top
    topVerts.push(lX, tr.y, lZ, rX, tr.y, rZ);
    const vCoord = s * 0.55;
    topUvs.push(0, vCoord, 1, vCoord);

    // Side apron skirt down 0.42m
    const dy = tr.y - 0.42;
    sideVerts.push(lX, tr.y, lZ, lX, dy, lZ, rX, tr.y, rZ, rX, dy, rZ);

    if (i < segs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      // Right-handed outward UP (+Y) winding: (b - a) x (c - a) = right x forward = +Y
      topIndices.push(a, b, c, b, d, c);

      const sa = i * 4;
      const sb = sa + 4;
      // Left skirt (outward +lx)
      sideIndices.push(sa, sb, sa + 1, sb, sb + 1, sa + 1);
      // Right skirt (outward -lx)
      sideIndices.push(sa + 2, sa + 3, sb + 2, sb + 2, sa + 3, sb + 3);
    }
  }

  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(topVerts, 3));
  deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUvs, 2));
  deckGeo.setIndex(topIndices);
  deckGeo.computeVertexNormals();

  const deckMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.036,
    color: 0xfaf0df,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.receiveShadow = true;
  grp.add(deckMesh);

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(sideVerts, 3));
  skirtGeo.setIndex(sideIndices);
  skirtGeo.computeVertexNormals();
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x7c5c41, roughness: 0.92, side: THREE.DoubleSide });
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.receiveShadow = true;
  skirtMesh.castShadow = true;
  grp.add(skirtMesh);

  // Railing posts, wooden pilings under deck, rope swags & glowing glass pier lanterns!
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.75 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x6f8b96, roughness: 0.55 });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x624c38, roughness: 0.95 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x383f45, roughness: 0.5, metalness: 0.6 });
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: 0xffb84d,
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });

  const POST_COUNT = 56;
  const postGeo = new THREE.BoxGeometry(0.14, 0.96, 0.14);
  const capGeo = new THREE.BoxGeometry(0.19, 0.06, 0.19);
  const pilingGeo = new THREE.CylinderGeometry(0.18, 0.21, 3.8, 8);

  const postMesh = new THREE.InstancedMesh(postGeo, postMat, POST_COUNT * 2);
  const capMesh = new THREE.InstancedMesh(capGeo, capMat, POST_COUNT * 2);
  const pilingMesh = new THREE.InstancedMesh(pilingGeo, pilingMat, POST_COUNT * 2);
  postMesh.castShadow = true;
  pilingMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd9c29c, roughness: 0.95 });
  const lanternLights = [];
  let idx = 0;

  const outerPosts = [];
  const innerPosts = [];

  for (let i = 0; i < POST_COUNT; i++) {
    const s = (i / POST_COUNT) * TRACK_LENGTH;
    const tr = sampleTrack(s);
    const angle = Math.atan2(tr.fx, tr.fz);

    for (const side of [-1, 1]) {
      const offset = hw + 0.06;
      const px = tr.x + tr.lx * side * offset;
      const pz = tr.z + tr.lz * side * offset;

      dummy.position.set(px, tr.y + 0.44, pz);
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      postMesh.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(px, tr.y + 0.94, pz);
      dummy.updateMatrix();
      capMesh.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(px - tr.lx * side * 0.28, tr.y - 2.32, pz - tr.lz * side * 0.28);
      dummy.updateMatrix();
      pilingMesh.setMatrixAt(idx, dummy.matrix);

      const topPt = new THREE.Vector3(px, tr.y + 0.78, pz);
      if (side === 1) outerPosts.push(topPt);
      else innerPosts.push(topPt);
      idx++;
    }

    // Place coastal pier lanterns on the INNER (island-side) railing so they never block the seaside camera!
    if (i % 4 === 0) {
      const lx = tr.x - tr.lx * (hw + 0.06);
      const lz = tr.z - tr.lz * (hw + 0.06);
      const lGrp = new THREE.Group();
      lGrp.position.set(lx, tr.y + 0.95, lz);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.78, 8), ironMat);
      pole.position.y = 0.39;
      pole.castShadow = true;
      lGrp.add(pole);

      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.22, 6), lanternGlassMat);
      housing.position.y = 0.86;
      lGrp.add(housing);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.13, 6), ironMat);
      roof.position.y = 1.03;
      lGrp.add(roof);

      const glowHalo = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 10),
        new THREE.MeshBasicMaterial({
          color: 0xffd07a,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      glowHalo.position.y = 0.86;
      lGrp.add(glowHalo);
      lanternLights.push(glowHalo);

      grp.add(lGrp);
    }
  }
  grp.add(postMesh, capMesh, pilingMesh);

  // Gently sagging hemp ropes connecting consecutive railing posts
  for (const list of [outerPosts, innerPosts]) {
    const pts = [];
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const b = list[(i + 1) % list.length];
      pts.push(a);
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 0.16;
      pts.push(mid);
    }
    const ropeCurve = new THREE.CatmullRomCurve3(pts, true);
    const ropeGeo = new THREE.TubeGeometry(ropeCurve, POST_COUNT * 4, 0.032, 5, true);
    const ropeMesh = new THREE.Mesh(ropeGeo, ropeMat);
    ropeMesh.castShadow = true;
    grp.add(ropeMesh);
  }

  return { group: grp, lanternGlassMat, lanternLights };
}

function makePineTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7),
    new THREE.MeshStandardMaterial({ color: 0x73533a, roughness: 0.92 })
  );
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  g.add(trunk);

  const leafColors = [0x4c7c4d, 0x5c8d55, 0x6ea060];
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.45 - i * 0.34, 1.95 - i * 0.25, 8),
      new THREE.MeshStandardMaterial({ color: leafColors[i], roughness: 0.85, flatShading: true })
    );
    cone.position.y = 1.9 + i * 0.98;
    cone.rotation.y = i * 0.7;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  return g;
}

function makePalmTree(scale = 1) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.45, 2.0, 0.15),
    new THREE.Vector3(0.85, 3.9, 0.05),
    new THREE.Vector3(0.95, 4.9, -0.1),
  ]);
  const trunk = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 12, 0.18, 7, false),
    new THREE.MeshStandardMaterial({ color: 0x8f6b4a, roughness: 0.9 })
  );
  trunk.castShadow = true;
  g.add(trunk);

  const frondMat = new THREE.MeshStandardMaterial({ color: 0x5a914c, roughness: 0.8, side: THREE.DoubleSide });
  const top = new THREE.Vector3(0.95, 4.9, -0.1);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.SphereGeometry(0.42, 7, 5), frondMat);
    frond.scale.set(0.42, 0.18, 2.6);
    frond.position.set(top.x + Math.sin(a) * 0.95, top.y - 0.15, top.z + Math.cos(a) * 0.95);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = a;
    frond.rotation.x = 0.42;
    frond.castShadow = true;
    g.add(frond);
  }
  g.scale.setScalar(scale);
  return g;
}

function makeCottage(wallColor, roofTex, winLitTex, scale = 1) {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.78 });
  const winMat = new THREE.MeshStandardMaterial({
    map: winLitTex,
    emissive: 0xffc668,
    emissiveMap: winLitTex,
    emissiveIntensity: 0.12,
    roughness: 0.5,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.9, 3.1), wallMat);
  body.position.y = 1.45;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Pitched terracotta roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.95, 1.85, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.08, 1, 0.94);
  roof.position.y = 3.72;
  roof.castShadow = true;
  g.add(roof);

  // Chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.1, 0.48), wallMat);
  chim.position.set(1.05, 4.05, -0.55);
  chim.castShadow = true;
  g.add(chim);

  // Painted windows on front and back
  for (const z of [-1.57, 1.57]) {
    for (const x of [-0.9, 0.9]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.05), winMat);
      w.position.set(x, 1.75, z);
      if (z < 0) w.rotation.y = Math.PI;
      g.add(w);
    }
  }
  g.scale.setScalar(scale);
  return { group: g, winMat };
}

function makeWindmill(sailTex, roofTex) {
  const g = new THREE.Group();
  const plaster = new THREE.MeshStandardMaterial({ color: 0xf6f0e6, roughness: 0.86 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x6f4b32, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, color: 0xc26a48, roughness: 0.78 });
  const sailMat = new THREE.MeshStandardMaterial({ map: sailTex, roughness: 0.85, side: THREE.DoubleSide });

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.85, 9.6, 16), plaster);
  tower.position.y = 4.8;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.2, 0.35, 16), woodDark);
  balcony.position.y = 6.9;
  g.add(balcony);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.15, 2.6, 16), roofMat);
  cap.position.y = 10.9;
  cap.castShadow = true;
  g.add(cap);

  // Rotating wooden canvas sails!
  const rotor = new THREE.Group();
  rotor.position.set(0, 8.9, 2.05);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.65, 12), woodDark);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Group();
    blade.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.2, 0.14), woodDark);
    spar.position.y = 3.1;
    spar.castShadow = true;
    blade.add(spar);

    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 4.9), sailMat);
    canvas.position.set(0.75, 3.55, 0.06);
    canvas.rotation.y = 0.16;
    canvas.castShadow = true;
    blade.add(canvas);
    rotor.add(blade);
  }
  g.add(rotor);

  return { group: g, rotor };
}

function makeLighthouse(lhTex) {
  const g = new THREE.Group();
  const baseRock = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 6.2, 4.6, 10),
    new THREE.MeshStandardMaterial({ color: 0x8e867a, roughness: 0.94, flatShading: true })
  );
  baseRock.position.y = 1.6;
  baseRock.receiveShadow = true;
  baseRock.castShadow = true;
  g.add(baseRock);

  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 2.25, 13.5, 18),
    new THREE.MeshStandardMaterial({ map: lhTex, roughness: 0.78 })
  );
  tower.position.y = 10.2;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  const gallery = new THREE.Mesh(
    new THREE.CylinderGeometry(2.05, 1.85, 0.45, 18),
    new THREE.MeshStandardMaterial({ color: 0x2f3b44, roughness: 0.55, metalness: 0.4 })
  );
  gallery.position.y = 17.0;
  g.add(gallery);

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfff5cf,
    emissive: 0xffd274,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.1, 14), glassMat);
  lantern.position.y = 18.25;
  g.add(lantern);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.32, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: 0xc84839, roughness: 0.55 })
  );
  dome.position.y = 19.2;
  g.add(dome);

  // Rotating volumetric light beams visible at sunset/night!
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 18.25;
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe49c,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  for (const dir of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 28, 16, 1, true), beamMat);
    cone.rotation.z = dir * (Math.PI / 2);
    cone.position.x = dir * 14;
    beamPivot.add(cone);
  }
  g.add(beamPivot);

  return { group: g, beamPivot, beamMat, glassMat };
}

function makeSailboat(sailColor) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.72, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.5 })
  );
  hull.scale.set(1, 1, 1);
  hull.position.y = 0.22;
  hull.castShadow = true;
  g.add(hull);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.16, 4.64),
    new THREE.MeshStandardMaterial({ color: 0x2c6e8f, roughness: 0.55 })
  );
  stripe.position.y = 0.34;
  g.add(stripe);

  const bow = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 1.8, 4),
    new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.5 })
  );
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.22, 3.05);
  g.add(bow);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 5.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x7a5436, roughness: 0.8 })
  );
  mast.position.set(0, 3.0, 0.1);
  mast.castShadow = true;
  g.add(mast);

  // Billowing main sail triangle
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(0, 4.4);
  sailShape.quadraticCurveTo(1.2, 2.2, 2.25, 0.15);
  sailShape.closePath();
  const sail = new THREE.Mesh(
    new THREE.ShapeGeometry(sailShape, 8),
    new THREE.MeshStandardMaterial({ color: sailColor, roughness: 0.85, side: THREE.DoubleSide })
  );
  sail.position.set(0, 0.9, 0.0);
  sail.rotation.y = Math.PI / 2 + 0.14;
  sail.castShadow = true;
  g.add(sail);

  return g;
}

function makeSeagull() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.7 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x4f5a66, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.36, 4, 8), bodyMat);
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const leftPivot = new THREE.Group();
  const rightPivot = new THREE.Group();
  for (const [piv, s] of [
    [leftPivot, 1],
    [rightPivot, -1],
  ]) {
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.18), bodyMat);
    inner.position.x = s * 0.23;
    piv.add(inner);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.13), tipMat);
    outer.position.set(s * 0.56, 0, -0.04);
    outer.rotation.y = s * -0.25;
    piv.add(outer);
    g.add(piv);
  }
  return { group: g, leftPivot, rightPivot };
}

function makeCloud() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0 });
  const puffs = [
    [0, 0, 0, 2.8],
    [-2.4, -0.35, 0.2, 2.1],
    [2.3, -0.25, -0.2, 2.2],
    [0.8, 0.7, 0.4, 1.9],
    [-1.1, 0.5, -0.3, 1.8],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    m.position.set(x, y, z);
    m.scale.y = 0.62;
    g.add(m);
  }
  return g;
}

export function createWorld(scene) {
  const woodTex = createWoodPlankTextures();
  const grassTex = createGrassTexture();
  const sandTex = createSandTexture();
  const roofTex = createRoofTileTexture();
  const lhTex = createLighthouseTexture();
  const winLitTex = createWindowTexture(true);
  const sailStripeTex = createStripeTexture('#f4ece0', '#e3d5bf', 6, false);
  const parasolRedTex = createStripeTexture('#de6452', '#fff7eb', 8, true);
  const parasolBlueTex = createStripeTexture('#3c89a8', '#fff7eb', 8, true);

  // --- Sky & Ocean ---
  const sky = createSkyDome();
  scene.add(sky);

  const ocean = createOcean();
  scene.add(ocean);

  // --- Boardwalk Causeway Loop ---
  const boardwalk = buildBoardwalk(woodTex);
  scene.add(boardwalk.group);

  // --- Sculpted Central Coastal Island (inside loop, zero road clip!) ---
  const islandGroup = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.94 });
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x9b9282, roughness: 0.95, flatShading: true });

  // Sandy beach base plateau
  const beach = new THREE.Mesh(new THREE.CylinderGeometry(24.5, 29.5, 2.2, 28), sandMat);
  beach.position.set(0, 0.35, 0);
  beach.receiveShadow = true;
  islandGroup.add(beach);

  // Lush rolling grass hills
  const mainHill = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 23.8, 3.2, 24), grassMat);
  mainHill.position.set(-1.5, 2.3, -2.5);
  mainHill.receiveShadow = true;
  islandGroup.add(mainHill);

  const windmillHill = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 14.5, 3.6, 20), grassMat);
  windmillHill.position.set(5.5, 4.4, -3.5);
  windmillHill.receiveShadow = true;
  islandGroup.add(windmillHill);

  const cottageTerrace = new THREE.Mesh(new THREE.CylinderGeometry(9.8, 12.6, 2.4, 18), grassMat);
  cottageTerrace.position.set(-8.5, 3.6, 3.5);
  cottageTerrace.receiveShadow = true;
  islandGroup.add(cottageTerrace);

  // Coastal boulders around island rim
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.2;
    const rad = 25.5 + Math.sin(i * 3.1) * 2.2;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + (i % 3) * 0.45, 0), rockMat);
    b.position.set(Math.cos(a) * rad, 0.25 + (i % 2) * 0.2, Math.sin(a) * rad);
    b.scale.set(1.2, 0.65, 1.0);
    b.rotation.set(i * 0.5, i * 1.1, 0);
    b.receiveShadow = true;
    islandGroup.add(b);
  }
  scene.add(islandGroup);

  // --- Hero Landmarks ---
  // 1) Whitewashed Windmill on the eastern grassy knoll (proportioned cleanly inside hero/side views)
  const windmill = makeWindmill(sailStripeTex, roofTex);
  windmill.group.position.set(5.5, 5.95, -3.5);
  windmill.group.scale.setScalar(0.86);
  windmill.group.rotation.y = 0.55;
  scene.add(windmill.group);

  // 2) Mediterranean Harbor Cottages (seated cleanly on top of hill terraces, zero clipping!)
  const cottageWindows = [];
  const cottageConfigs = [
    { pos: [-10.2, 4.82, 2.2], rot: 0.45, color: 0xf7eee0, scale: 0.96 },
    { pos: [-5.8, 4.82, 5.8], rot: -0.65, color: 0xf0be9c, scale: 0.84 },
    { pos: [-11.5, 3.92, -5.2], rot: 1.25, color: 0xc8d9df, scale: 0.82 },
    { pos: [1.5, 3.92, -11.5], rot: -0.15, color: 0xf2d99e, scale: 0.88 },
  ];
  for (const cfg of cottageConfigs) {
    const cot = makeCottage(cfg.color, roofTex, winLitTex, cfg.scale);
    cot.group.position.set(...cfg.pos);
    cot.group.rotation.y = cfg.rot;
    scene.add(cot.group);
    cottageWindows.push(cot.winMat);
  }

  // 3) Red-and-White Striped Lighthouse on outer rocky headland
  const lighthouse = makeLighthouse(lhTex);
  lighthouse.group.position.set(-22, 0.0, -60);
  lighthouse.group.rotation.y = 0.4;
  scene.add(lighthouse.group);

  // Outer coastal rocky islets for horizon depth (guaranteed outside track!)
  const isletDefs = [
    { x: 64, z: -34, r: 9.5, h: 6.2 },
    { x: -66, z: 22, r: 11.2, h: 7.4 },
    { x: 52, z: 54, r: 8.4, h: 5.0 },
    { x: -58, z: -48, r: 10.5, h: 6.8 },
  ];
  for (const def of isletDefs) {
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(def.r * 0.58, def.r, def.h, 9), rockMat);
    rock.position.set(def.x, def.h * 0.25, def.z);
    rock.receiveShadow = true;
    scene.add(rock);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(def.r * 0.48, def.r * 0.62, 1.4, 9), grassMat);
    cap.position.set(def.x, def.h * 0.72, def.z);
    scene.add(cap);
    const t = makePineTree(1.25);
    t.position.set(def.x + 1.1, def.h * 0.78, def.z - 0.6);
    scene.add(t);
  }

  // 4) Striped Beach Parasols on the sandy cove shore
  const parasolDefs = [
    { x: 16.5, z: 14.5, tex: parasolRedTex },
    { x: 13.2, z: 17.8, tex: parasolBlueTex },
    { x: -16.2, z: 15.6, tex: parasolRedTex },
  ];
  for (const p of parasolDefs) {
    const pg = new THREE.Group();
    pg.position.set(p.x, 1.35, p.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6), new THREE.MeshStandardMaterial({ color: 0xeae1d2 }));
    pole.position.y = 1.35;
    pg.add(pole);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 0.72, 10),
      new THREE.MeshStandardMaterial({ map: p.tex, roughness: 0.85, side: THREE.DoubleSide })
    );
    canopy.position.y = 2.65;
    canopy.rotation.z = 0.14;
    canopy.castShadow = true;
    pg.add(canopy);
    scene.add(pg);
  }

  // 5) Swaying Coastal Pines & Palm Trees on central island
  const swayingTrees = [];
  const treeCoords = [
    [13.5, 3.6, -7.8, 'pine', 1.15],
    [11.2, 3.6, -12.2, 'pine', 0.92],
    [-4.8, 3.8, -14.0, 'pine', 1.2],
    [-16.2, 3.2, -1.8, 'pine', 1.05],
    [0.2, 3.8, 12.2, 'pine', 0.95],
    [-2.5, 4.2, 1.2, 'pine', 1.1],
    [15.8, 1.4, 8.2, 'palm', 0.96],
    [18.8, 1.4, 1.5, 'palm', 0.85],
    [-18.8, 1.4, 11.2, 'palm', 0.92],
    [9.4, 1.4, 19.6, 'palm', 0.88],
  ];
  for (const [x, y, z, type, sc] of treeCoords) {
    if (distToTrack(x, z).dist < 6.5) continue;
    const t = type === 'palm' ? makePalmTree(sc) : makePineTree(sc);
    t.position.set(x, y, z);
    t.rotation.y = x * 0.4 + z * 0.3;
    scene.add(t);
    swayingTrees.push({ obj: t, phase: x * 0.3 + z * 0.5 });
  }

  // 6) Bobbing Wooden Sailboats in the turquoise sea
  const sailboats = [];
  const boatDefs = [
    { x: 30, z: -64, rot: 0.9, color: 0xfef8ec },
    { x: -64, z: -12, rot: 2.3, color: 0xffe4ce },
  ];
  for (let i = 0; i < boatDefs.length; i++) {
    const bd = boatDefs[i];
    const sb = makeSailboat(bd.color);
    sb.position.set(bd.x, 0.08, bd.z);
    sb.rotation.y = bd.rot;
    scene.add(sb);
    sailboats.push({ obj: sb, phase: i * 2.1, baseY: 0.08 });
  }

  // 7) Flock of Animated Seagulls gliding over the cove
  const seagulls = [];
  for (let i = 0; i < 8; i++) {
    const sg = makeSeagull();
    scene.add(sg.group);
    seagulls.push({
      ...sg,
      radius: 16 + (i % 4) * 11,
      height: 14 + (i % 3) * 4.5,
      speed: 0.14 + (i % 3) * 0.045,
      phase: (i / 8) * Math.PI * 2,
      flapFreq: 4.2 + (i % 3) * 0.8,
      centerX: i % 2 === 0 ? 4 : -14,
      centerZ: i % 2 === 0 ? -4 : -26,
    });
  }

  // 8) Fluffy Sculpted Clouds drifting lazily around the sky
  const clouds = [];
  for (let i = 0; i < 12; i++) {
    const cl = makeCloud();
    const ang = (i / 12) * Math.PI * 2;
    const dist = 78 + (i % 3) * 28;
    cl.position.set(Math.cos(ang) * dist, 34 + (i % 4) * 6.5, Math.sin(ang) * dist);
    cl.scale.setScalar(1.1 + (i % 3) * 0.48);
    scene.add(cl);
    clouds.push({ obj: cl, angle: ang, dist, y: cl.position.y, speed: 0.012 + (i % 3) * 0.004 });
  }

  // 9) Optional Collectible Floating Golden Sea-Rings along the lane!
  const collectibles = [];
  const ringMat = new THREE.MeshPhysicalMaterial({
    color: 0xffcf5a,
    emissive: 0xff9e2c,
    emissiveIntensity: 0.45,
    metalness: 0.72,
    roughness: 0.22,
  });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0xfff6cf });
  const RING_COUNT = 12;
  for (let i = 0; i < RING_COUNT; i++) {
    const s = ((i + 0.6) / RING_COUNT) * TRACK_LENGTH;
    const tr = sampleTrack(s);
    const laneOffset = Math.sin(i * 1.9) * 1.35;
    const grp = new THREE.Group();
    grp.position.set(tr.x + tr.lx * laneOffset, tr.y + 1.05, tr.z + tr.lz * laneOffset);

    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 10, 24), ringMat);
    grp.add(torus);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), gemMat);
    grp.add(star);
    scene.add(grp);
    collectibles.push({
      group: grp,
      baseY: tr.y + 1.05,
      s,
      laneOffset,
      cooldown: 0,
      phase: i * 0.7,
    });
  }

  // Mood transition state (smooth lerp across palettes!)
  let currentMood = {
    skyTop: new THREE.Color(MOODS.sunny.skyTop),
    skyHorizon: new THREE.Color(MOODS.sunny.skyHorizon),
    fogColor: new THREE.Color(MOODS.sunny.fogColor),
    sunColor: new THREE.Color(MOODS.sunny.sunColor),
    sunDir: MOODS.sunny.sunDir.clone(),
    hemiSky: new THREE.Color(MOODS.sunny.hemiSky),
    hemiGround: new THREE.Color(MOODS.sunny.hemiGround),
    waterShallow: new THREE.Color(MOODS.sunny.waterShallow),
    waterDeep: new THREE.Color(MOODS.sunny.waterDeep),
    waterGlint: new THREE.Color(MOODS.sunny.waterGlint),
    fogDensity: MOODS.sunny.fogDensity,
    sunIntensity: MOODS.sunny.sunIntensity,
    hemiIntensity: MOODS.sunny.hemiIntensity,
    starAlpha: MOODS.sunny.starAlpha,
    nightFactor: MOODS.sunny.nightFactor,
    moonAlpha: MOODS.sunny.moonAlpha,
  };
  let targetMoodKey = 'sunny';

  function setMood(key) {
    if (MOODS[key]) targetMoodKey = key;
  }

  function update(dt, time, lights) {
    const tgt = MOODS[targetMoodKey];
    const k = 1 - Math.exp(-dt * 2.4);

    currentMood.skyTop.lerp(new THREE.Color(tgt.skyTop), k);
    currentMood.skyHorizon.lerp(new THREE.Color(tgt.skyHorizon), k);
    currentMood.fogColor.lerp(new THREE.Color(tgt.fogColor), k);
    currentMood.sunColor.lerp(new THREE.Color(tgt.sunColor), k);
    currentMood.sunDir.lerp(tgt.sunDir, k).normalize();
    currentMood.hemiSky.lerp(new THREE.Color(tgt.hemiSky), k);
    currentMood.hemiGround.lerp(new THREE.Color(tgt.hemiGround), k);
    currentMood.waterShallow.lerp(new THREE.Color(tgt.waterShallow), k);
    currentMood.waterDeep.lerp(new THREE.Color(tgt.waterDeep), k);
    currentMood.waterGlint.lerp(new THREE.Color(tgt.waterGlint), k);
    currentMood.fogDensity = THREE.MathUtils.lerp(currentMood.fogDensity, tgt.fogDensity, k);
    currentMood.sunIntensity = THREE.MathUtils.lerp(currentMood.sunIntensity, tgt.sunIntensity, k);
    currentMood.hemiIntensity = THREE.MathUtils.lerp(currentMood.hemiIntensity, tgt.hemiIntensity, k);
    currentMood.starAlpha = THREE.MathUtils.lerp(currentMood.starAlpha, tgt.starAlpha, k);
    currentMood.nightFactor = THREE.MathUtils.lerp(currentMood.nightFactor, tgt.nightFactor, k);
    currentMood.moonAlpha = THREE.MathUtils.lerp(currentMood.moonAlpha, tgt.moonAlpha, k);

    // Apply sky uniforms
    sky.material.uniforms.uTopColor.value.copy(currentMood.skyTop);
    sky.material.uniforms.uHorizonColor.value.copy(currentMood.skyHorizon);
    sky.material.uniforms.uSunDir.value.copy(currentMood.sunDir);
    sky.material.uniforms.uSunColor.value.copy(currentMood.sunColor);
    sky.material.uniforms.uStarAlpha.value = currentMood.starAlpha;
    sky.material.uniforms.uMoonAlpha.value = currentMood.moonAlpha;
    sky.material.uniforms.uTime.value = time;

    // Apply ocean uniforms
    ocean.material.uniforms.uTime.value = time;
    ocean.material.uniforms.uShallow.value.copy(currentMood.waterShallow);
    ocean.material.uniforms.uDeep.value.copy(currentMood.waterDeep);
    ocean.material.uniforms.uSkyHorizon.value.copy(currentMood.skyHorizon);
    ocean.material.uniforms.uGlintColor.value.copy(currentMood.waterGlint);
    ocean.material.uniforms.uSunDir.value.copy(currentMood.sunDir);
    ocean.material.uniforms.uFogColor.value.copy(currentMood.fogColor);
    ocean.material.uniforms.uFogDensity.value = currentMood.fogDensity;

    // Fog & scene lights
    scene.fog.color.copy(currentMood.fogColor);
    scene.fog.density = currentMood.fogDensity;
    lights.sun.color.copy(currentMood.sunColor);
    lights.sun.intensity = currentMood.sunIntensity;
    lights.hemi.color.copy(currentMood.hemiSky);
    lights.hemi.groundColor.copy(currentMood.hemiGround);
    lights.hemi.intensity = currentMood.hemiIntensity;

    // Pier lanterns, lighthouse beam & cottage windows come alive at dusk/night!
    const nf = currentMood.nightFactor;
    boardwalk.lanternGlassMat.emissiveIntensity = 0.25 + nf * 2.9;
    for (const halo of boardwalk.lanternLights) {
      halo.material.opacity = nf * 0.34;
    }
    for (const wm of cottageWindows) {
      wm.emissiveIntensity = 0.08 + nf * 1.45;
    }
    lighthouse.beamPivot.rotation.y = time * 0.55;
    lighthouse.beamMat.opacity = nf * 0.22;
    lighthouse.glassMat.emissiveIntensity = 0.6 + nf * 2.5;

    // Rotate windmill sails smoothly in the coastal breeze
    windmill.rotor.rotation.z = -time * 0.62;

    // Gently bob sailboats
    for (const sb of sailboats) {
      sb.obj.position.y = sb.baseY + Math.sin(time * 1.3 + sb.phase) * 0.14;
      sb.obj.rotation.z = Math.sin(time * 0.95 + sb.phase) * 0.045;
      sb.obj.rotation.x = Math.cos(time * 0.8 + sb.phase) * 0.03;
    }

    // Gently sway trees
    for (const tr of swayingTrees) {
      tr.obj.rotation.z = Math.sin(time * 1.1 + tr.phase) * 0.028;
    }

    // Soaring seagulls
    for (const sg of seagulls) {
      const a = time * sg.speed + sg.phase;
      const nx = sg.centerX + Math.cos(a) * sg.radius;
      const nz = sg.centerZ + Math.sin(a) * sg.radius;
      const ny = sg.height + Math.sin(time * 0.8 + sg.phase) * 1.1;
      sg.group.position.set(nx, ny, nz);
      sg.group.rotation.y = -a;
      sg.group.rotation.z = 0.18;
      const flap = Math.sin(time * sg.flapFreq + sg.phase) * 0.55;
      sg.leftPivot.rotation.z = flap;
      sg.rightPivot.rotation.z = -flap;
    }

    // Drift fluffy clouds
    for (const cl of clouds) {
      cl.angle += cl.speed * dt;
      cl.obj.position.set(Math.cos(cl.angle) * cl.dist, cl.y, Math.sin(cl.angle) * cl.dist);
      cl.obj.lookAt(0, cl.y, 0);
    }

    // Animate collectible golden sea-rings
    for (const col of collectibles) {
      if (col.cooldown > 0) {
        col.cooldown -= dt;
        col.group.visible = col.cooldown <= 0;
        continue;
      }
      col.group.visible = true;
      col.group.position.y = col.baseY + Math.sin(time * 2.4 + col.phase) * 0.18;
      col.group.rotation.y = time * 1.6 + col.phase;
    }

    return currentMood;
  }

  return {
    setMood,
    getCurrentMood: () => currentMood,
    getMoodKey: () => targetMoodKey,
    collectibles,
    update,
  };
}
