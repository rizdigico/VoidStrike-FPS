'use strict';

// --- MAP SYSTEM ---
// Every map registers a builder in MAPS. buildMap(index) tears down the
// previous map (geometry disposed, collidables/mapObjects cleared) and
// builds the selected one. Spawn points live on each map so bot and player
// spawns always match the current arena.

const collidables = [];   // { mesh, box } — used for movement/projectile collision
const mapObjects = [];    // meshes used for raycast (LOS / bullets)
let mapMeshes = [];       // everything added by the active map builder

function addBox(x, y, z, w, h, d, mat, castShadow = true) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  scene.add(mesh);
  mapMeshes.push(mesh);
  collidables.push({ mesh, box: new THREE.Box3().setFromObject(mesh) });
  mapObjects.push(mesh);
  return mesh;
}

// Visual-only prop — never added to collidables / mapObjects, so LOS and
// movement stay byte-stable for existing arenas (and the E2E wall test).
function addDecor(x, y, z, w, h, d, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  mapMeshes.push(mesh);
  return mesh;
}

const MAPS = [
  {
    id: 'nexus',
    name: 'NEXUS ARENA',
    tagline: 'A breached orbital dock. Classic three-lane combat.',
    skyColor: 0x070b18,
    fogColor: 0x070b18,
    fogDensity: 0.007,
    lightColor: 0xccddff,
    accent: 0x00e5ff,
    pickups: [
      [36, 16, 'health'], [-36, -16, 'health'], [58, -46, 'ammo'], [-58, 46, 'ammo'],
      [22, 52, 'damage'], [-22, -52, 'speed'], [76, 26, 'health'], [-76, -26, 'ammo'],
    ],
    spawns: [
      [-80, 1.5, -80], [80, 1.5, -80], [-80, 1.5, 80], [80, 1.5, 80],
      [0, 1.5, -70], [0, 1.5, 70], [-70, 1.5, 0], [70, 1.5, 0],
      [-50, 1.5, 50], [50, 1.5, -50], [-30, 1.5, -60], [30, 1.5, 60],
      [-90, 1.5, -40], [90, 1.5, 40], [-40, 1.5, 90], [40, 1.5, -90],
    ],
    build() {
      // Ground
      const groundGeo = new THREE.PlaneGeometry(200, 200);
      const groundMesh = new THREE.Mesh(groundGeo, matFloor);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);
      mapMeshes.push(groundMesh);

      // Sky dome
      const skyGeo = new THREE.SphereGeometry(200, 16, 16);
      const skyMat = new THREE.MeshBasicMaterial({ color: 0x05070f, side: THREE.BackSide });
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      scene.add(skyMesh);
      mapMeshes.push(skyMesh);

      // Arena walls (outer boundary)
      const wallH = 12, wallT = 1.5;
      addBox(0, wallH / 2, -100, 200, wallH, wallT, matWall);
      addBox(0, wallH / 2, 100, 200, wallH, wallT, matWall);
      addBox(-100, wallH / 2, 0, wallT, wallH, 200, matWall);
      addBox(100, wallH / 2, 0, wallT, wallH, 200, matWall);

      // Inner structures
      addBox(-40, 4, -40, 20, 8, 20, matWall2);
      addBox(-25, 4, -30, 10, 8, 20, matWall2);
      addBox(0, 6, 0, 12, 12, 12, matMetal);
      addBox(0, 12.5, 0, 8, 3, 8, matRed);
      addBox(40, 3, -30, 30, 6, 10, matWall2);
      addBox(-50, 3, 30, 16, 6, 16, matBlue);
      addBox(50, 7, 40, 8, 14, 8, matMetal);
      addBox(50, 14.5, 40, 6, 1, 6, matRed);

      // Crates for cover
      const cratePositions = [
        [-20, 1.5, 15], [20, 1.5, -15], [-30, 1.5, 0], [30, 1.5, 10],
        [10, 1.5, 30], [-10, 1.5, -25], [60, 1.5, -20], [-60, 1.5, 20],
        [0, 1.5, 40], [0, 1.5, -50], [35, 1.5, 50], [-35, 1.5, -55],
        [70, 1.5, 0], [-70, 1.5, 0], [15, 1.5, 60], [-15, 1.5, -65],
        [45, 1.5, -60], [-45, 1.5, 55], [80, 1.5, -40], [-80, 1.5, 35],
      ];
      cratePositions.forEach(([x, y, z]) => addBox(x, y, z, 3, 3, 3, matCrate));

      // Low walls / cover
      addBox(-10, 2, 20, 8, 4, 1, matWall2);
      addBox(15, 2, -10, 1, 4, 8, matWall2);
      addBox(-60, 2, -40, 10, 4, 1, matWall2);
      addBox(60, 2, 40, 1, 4, 10, matWall2);
      addBox(0, 1.5, -70, 12, 3, 1, matWall2);
      addBox(0, 1.5, 70, 12, 3, 1, matWall2);

      // Ramps
      const rampGeo = new THREE.BoxGeometry(6, 0.5, 12);
      const ramp1 = new THREE.Mesh(rampGeo, matMetal);
      ramp1.position.set(-40, 2, -25);
      ramp1.rotation.x = -0.3;
      ramp1.castShadow = true; ramp1.receiveShadow = true;
      scene.add(ramp1);
      mapMeshes.push(ramp1);
      collidables.push({ mesh: ramp1, box: new THREE.Box3().setFromObject(ramp1) });
      mapObjects.push(ramp1);

      // Platforms
      addBox(70, 5, -60, 10, 0.5, 10, matMetal);
      addBox(-70, 5, 60, 10, 0.5, 10, matMetal);
      addBox(0, 3, -35, 14, 0.5, 6, matMetal);

      // Barrels
      const barrelGeo = new THREE.CylinderGeometry(0.6, 0.6, 1.5, 8);
      const barrelMat = new THREE.MeshStandardMaterial({ color: 0x886644, roughness: 0.6 });
      [[-25, 0.75, 5], [25, 0.75, -5], [-5, 0.75, 25], [5, 0.75, -35],
       [55, 0.75, 25], [-55, 0.75, -25], [80, 0.75, 60], [-80, 0.75, -60]].forEach(([x, y, z]) => {
        const b = new THREE.Mesh(barrelGeo, barrelMat);
        b.position.set(x, y, z);
        b.castShadow = true;
        scene.add(b);
        mapMeshes.push(b);
        collidables.push({ mesh: b, box: new THREE.Box3().setFromObject(b) });
        mapObjects.push(b);
      });

      const neon = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 0.9, roughness: 0.3 });
      addDecor(-40, 8.2, -40, 20.2, 0.12, 0.12, neon);
      addDecor(40, 6.2, -30, 30.2, 0.12, 0.12, neon);
      addDecor(0, 12.2, 0, 12.2, 0.12, 12.2, neon);
    },
  },
  {
    id: 'warehouse',
    name: 'WAREHOUSE DEPOT',
    tagline: 'A rusted cargo depot of stacked crates and conveyor lanes.',
    skyColor: 0x1a1408,
    fogColor: 0x1a1408,
    fogDensity: 0.009,
    lightColor: 0xffd9a0,
    accent: 0xffaa33,
    pickups: [
      [32, 18, 'health'], [-32, -18, 'health'], [48, -38, 'ammo'], [-48, 38, 'ammo'],
      [18, 62, 'damage'], [-18, -62, 'speed'], [68, 22, 'health'],
    ],
    spawns: [
      [-75, 1.5, -75], [75, 1.5, -75], [-75, 1.5, 75], [75, 1.5, 75],
      [-40, 1.5, 45], [40, 1.5, -45], [0, 1.5, -40], [0, 1.5, 40],
      [-10, 1.5, 0], [10, 1.5, 0],
    ],
    build() {
      // Ground
      const groundGeo = new THREE.PlaneGeometry(200, 200);
      const groundMesh = new THREE.Mesh(groundGeo, matFloor);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);
      mapMeshes.push(groundMesh);

      // Sky dome
      const skyGeo = new THREE.SphereGeometry(200, 16, 16);
      const skyMat = new THREE.MeshBasicMaterial({ color: 0x1a1408, side: THREE.BackSide });
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      scene.add(skyMesh);
      mapMeshes.push(skyMesh);

      // Theme materials
      const matCrateWarm = new THREE.MeshStandardMaterial({ color: 0x8a5a28, roughness: 0.85 });
      const matConveyor = new THREE.MeshStandardMaterial({ color: 0x3a3226, roughness: 0.7, metalness: 0.3 });
      const matAmber = new THREE.MeshStandardMaterial({ color: 0xffaa33, roughness: 0.4, metalness: 0.3 });

      // Arena walls (outer boundary)
      const wallH = 12, wallT = 1.5;
      addBox(0, wallH / 2, -95, 190, wallH, wallT, matWall);
      addBox(0, wallH / 2, 95, 190, wallH, wallT, matWall);
      addBox(-95, wallH / 2, 0, wallT, wallH, 190, matWall);
      addBox(95, wallH / 2, 0, wallT, wallH, 190, matWall);

      // Big crate stacks
      addBox(-58, 3, -55, 14, 6, 12, matCrateWarm);
      addBox(55, 3, -58, 16, 6, 10, matCrateWarm);
      addBox(-55, 3, 55, 12, 6, 14, matCrateWarm);
      addBox(58, 3, 50, 14, 6, 12, matCrateWarm);

      // Medium crate piles
      [[-35, -25], [30, -30], [-30, 25], [35, 30],
       [-15, -70], [15, 70], [-70, 15], [70, -15]].forEach(([x, z]) => addBox(x, 1.5, z, 6, 3, 6, matCrate));

      // Conveyor walls
      addBox(-42, 2, -12, 18, 4, 1, matConveyor);
      addBox(42, 2, 15, 20, 4, 1, matConveyor);
      addBox(-15, 2, 55, 1, 4, 14, matConveyor);
      addBox(15, 2, -55, 1, 4, 14, matConveyor);

      // Scattered crates
      [[-70, -30], [70, 30], [-28, -48], [28, 48], [-48, 10], [48, -10],
       [-8, 35], [8, -35], [-60, 70], [60, -70], [-30, 80], [30, -80]].forEach(([x, z]) => addBox(x, 1.5, z, 3, 3, 3, matCrate));

      // Low walls
      addBox(-18, 2, -10, 1, 4, 8, matWall2);
      addBox(18, 2, 10, 8, 4, 1, matWall2);
      addBox(-82, 2, -10, 10, 4, 1, matWall2);
      addBox(82, 2, 10, 10, 4, 1, matWall2);

      // Elevated walkway deck (walk-under height) with support posts
      addBox(-20, 1.5, -78, 1.5, 3, 1.5, matMetal);
      addBox(0, 1.5, -78, 1.5, 3, 1.5, matMetal);
      addBox(-10, 4.75, -78, 20, 0.5, 6, matConveyor);

      // Central tower column
      addBox(0, 2.25, -20, 2, 4.5, 2, matMetal);
      addBox(0, 4.75, -20, 3, 0.5, 3, matAmber);

      // Ramps
      const rampGeo = new THREE.BoxGeometry(6, 0.5, 12);
      [[-45, 2, -45, -0.3], [45, 2, 45, 0.3]].forEach(([x, y, z, r]) => {
        const ramp = new THREE.Mesh(rampGeo, matMetal);
        ramp.position.set(x, y, z);
        ramp.rotation.x = r;
        ramp.castShadow = true; ramp.receiveShadow = true;
        scene.add(ramp);
        mapMeshes.push(ramp);
        collidables.push({ mesh: ramp, box: new THREE.Box3().setFromObject(ramp) });
        mapObjects.push(ramp);
      });
    },
  },
  {
    id: 'courtyard',
    name: 'CRYSTAL COURTYARD',
    tagline: 'A terraced plaza ringed by broken pillars.',
    skyColor: 0x081418,
    fogColor: 0x081418,
    fogDensity: 0.006,
    lightColor: 0x9fe8ff,
    accent: 0x00ffcc,
    pickups: [
      [38, 18, 'health'], [-38, -18, 'health'], [48, -42, 'ammo'], [-48, 42, 'ammo'],
      [16, 58, 'damage'], [-16, -58, 'speed'], [62, 28, 'health'],
    ],
    spawns: [
      [-75, 1.5, -75], [75, 1.5, -75], [-75, 1.5, 75], [75, 1.5, 75],
      [-50, 1.5, -50], [50, 1.5, 50], [-50, 1.5, 55], [50, 1.5, -55],
      [0, 1.5, -20], [0, 1.5, 25],
    ],
    build() {
      // Ground
      const groundGeo = new THREE.PlaneGeometry(200, 200);
      const groundMesh = new THREE.Mesh(groundGeo, matFloor);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);
      mapMeshes.push(groundMesh);

      // Sky dome
      const skyGeo = new THREE.SphereGeometry(200, 16, 16);
      const skyMat = new THREE.MeshBasicMaterial({ color: 0x081418, side: THREE.BackSide });
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      scene.add(skyMesh);
      mapMeshes.push(skyMesh);

      // Theme materials
      const matPillar = new THREE.MeshStandardMaterial({ color: 0x2a3a44, roughness: 0.5, metalness: 0.4 });
      const matTeal = new THREE.MeshStandardMaterial({ color: 0x00cfa8, roughness: 0.35, metalness: 0.2 });
      const matStone = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.85 });

      // Arena walls (outer boundary)
      const wallH = 12, wallT = 1.5;
      addBox(0, wallH / 2, -95, 190, wallH, wallT, matWall);
      addBox(0, wallH / 2, 95, 190, wallH, wallT, matWall);
      addBox(-95, wallH / 2, 0, wallT, wallH, 190, matWall);
      addBox(95, wallH / 2, 0, wallT, wallH, 190, matWall);

      // Central dais with teal accents (floating deck is walk-under)
      addBox(0, 0.75, 0, 10, 1.5, 10, matStone);
      addBox(0, 2.25, 0, 4, 1.5, 4, matTeal);
      addBox(0, 4.75, 0, 6, 0.5, 6, matTeal);

      // Broken pillars ringed around the plaza
      [[-34, 0], [40, 8], [10, -34], [-8, 34], [-45, -30], [45, 30],
       [-30, 50], [30, -50], [55, -12], [-55, 12]].forEach(([x, z]) => addBox(x, 4, z, 2, 8, 2, matPillar));

      // Terraced decks (walk-under) with support posts
      addBox(0, 4.75, -70, 26, 0.5, 8, matStone);
      addBox(-10, 1.5, -70, 1.5, 3, 1.5, matPillar);
      addBox(10, 1.5, -70, 1.5, 3, 1.5, matPillar);
      addBox(-8, 4.75, 70, 30, 0.5, 8, matStone);
      addBox(-18, 1.5, 70, 1.5, 3, 1.5, matPillar);
      addBox(8, 1.5, 70, 1.5, 3, 1.5, matPillar);
      addBox(70, 4.75, 10, 8, 0.5, 26, matStone);
      addBox(70, 1.5, 0, 1.5, 3, 1.5, matPillar);
      addBox(70, 1.5, 25, 1.5, 3, 1.5, matPillar);
      addBox(-70, 4.75, -12, 8, 0.5, 26, matStone);
      addBox(-70, 1.5, -25, 1.5, 3, 1.5, matPillar);
      addBox(-70, 1.5, 2, 1.5, 3, 1.5, matPillar);

      // Low walls / cover
      addBox(-20, 2, -18, 8, 4, 1, matStone);
      addBox(22, 2, 18, 1, 4, 8, matStone);
      addBox(-22, 2, 20, 8, 4, 1, matStone);
      addBox(20, 2, -22, 1, 4, 8, matStone);

      // Crates
      [[-35, 20], [35, -20], [-12, 55], [12, -55], [-55, -5], [55, 5],
       [-25, -45], [25, 45], [-65, 40], [65, -40], [-5, 80], [5, -80]].forEach(([x, z]) => addBox(x, 1.5, z, 3, 3, 3, matCrate));

      // Ramps
      const rampGeo = new THREE.BoxGeometry(6, 0.5, 12);
      [[-35, 2, -10, -0.3], [35, 2, 10, 0.3]].forEach(([x, y, z, r]) => {
        const ramp = new THREE.Mesh(rampGeo, matMetal);
        ramp.position.set(x, y, z);
        ramp.rotation.x = r;
        ramp.castShadow = true; ramp.receiveShadow = true;
        scene.add(ramp);
        mapMeshes.push(ramp);
        collidables.push({ mesh: ramp, box: new THREE.Box3().setFromObject(ramp) });
        mapObjects.push(ramp);
      });
    },
  },
  {
    id: 'neon',
    name: 'NEON WARP',
    tagline: 'A holographic maze of glowing ducts and tight lanes.',
    skyColor: 0x1a0512,
    fogColor: 0x1a0512,
    fogDensity: 0.011,
    lightColor: 0xd9a0ff,
    accent: 0xff2d95,
    pickups: [
      [38, 18, 'health'], [-38, -18, 'health'], [52, -44, 'ammo'], [-52, 44, 'ammo'],
      [18, 64, 'damage'], [-18, -64, 'speed'], [72, 28, 'health'],
    ],
    spawns: [
      [-75, 1.5, -75], [75, 1.5, -75], [-75, 1.5, 75], [75, 1.5, 75],
      [-60, 1.5, -40], [60, 1.5, 40], [-60, 1.5, 40], [60, 1.5, -40],
      [-15, 1.5, 20], [15, 1.5, -20],
    ],
    build() {
      // Ground
      const groundGeo = new THREE.PlaneGeometry(200, 200);
      const groundMesh = new THREE.Mesh(groundGeo, matFloor);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);
      mapMeshes.push(groundMesh);

      // Sky dome
      const skyGeo = new THREE.SphereGeometry(200, 16, 16);
      const skyMat = new THREE.MeshBasicMaterial({ color: 0x1a0512, side: THREE.BackSide });
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      scene.add(skyMesh);
      mapMeshes.push(skyMesh);

      // Theme materials
      const matPanel = new THREE.MeshStandardMaterial({ color: 0x1c1028, roughness: 0.6, metalness: 0.5 });
      const matGlowPink = new THREE.MeshStandardMaterial({ color: 0xff2d95, emissive: 0xff2d95, emissiveIntensity: 0.8, roughness: 0.3 });
      const matGlowBlue = new THREE.MeshStandardMaterial({ color: 0x00b3ff, emissive: 0x00b3ff, emissiveIntensity: 0.6, roughness: 0.3 });

      // Arena walls (outer boundary)
      const wallH = 12, wallT = 1.5;
      addBox(0, wallH / 2, -95, 190, wallH, wallT, matWall);
      addBox(0, wallH / 2, 95, 190, wallH, wallT, matWall);
      addBox(-95, wallH / 2, 0, wallT, wallH, 190, matWall);
      addBox(95, wallH / 2, 0, wallT, wallH, 190, matWall);

      // Corridor walls (staggered maze segments)
      addBox(-30, 2, -55, 30, 4, 1.5, matPanel);
      addBox(10, 2, -30, 1.5, 4, 26, matPanel);
      addBox(-30, 2, -5, 30, 4, 1.5, matPanel);
      addBox(10, 2, 20, 1.5, 4, 26, matPanel);
      addBox(-30, 2, 45, 30, 4, 1.5, matPanel);
      addBox(35, 2, -70, 30, 4, 1.5, matPanel);
      addBox(-35, 2, 70, 30, 4, 1.5, matPanel);
      addBox(40, 2, 55, 24, 4, 1.5, matPanel);

      // Crates
      [[0, -60], [0, 60], [-25, -35], [25, 35], [-25, 25], [25, -25],
       [-60, 0], [60, 0], [-45, 15], [-65, -45], [65, 45], [-65, 45], [65, -45],
       [-80, -25], [80, 25]].forEach(([x, z]) => addBox(x, 1.5, z, 3, 3, 3, matCrate));

      // Glowing accent nodes
      addBox(0, 2, -45, 1, 2, 1, matGlowPink);
      addBox(-15, 2, -60, 1, 2, 1, matGlowBlue);
      addBox(15, 2, 60, 1, 2, 1, matGlowBlue);
      addBox(-40, 2, 30, 1, 2, 1, matGlowPink);
      addBox(40, 2, -30, 1, 2, 1, matGlowPink);
      addBox(0, 2, 40, 1, 2, 1, matGlowBlue);
      addBox(-10, 2, -10, 1, 2, 1, matGlowBlue);
      addBox(12, 2, 10, 1, 2, 1, matGlowPink);

      // Mid-field blocks
      addBox(-5, 2, 35, 3, 4, 3, matPanel);
      addBox(5, 2, -35, 3, 4, 3, matPanel);

      // Edge walls
      addBox(-70, 2, -10, 12, 4, 1.5, matPanel);
      addBox(70, 2, 10, 12, 4, 1.5, matPanel);

      // Elevated duct (walk-under) with support posts
      addBox(0, 4.75, 0, 18, 0.5, 6, matPanel);
      addBox(-7, 1.5, 0, 1.5, 3, 1.5, matMetal);
      addBox(7, 1.5, 0, 1.5, 3, 1.5, matMetal);

      // Ramps
      const rampGeo = new THREE.BoxGeometry(6, 0.5, 12);
      [[-20, 2, -25, -0.3], [20, 2, 25, 0.3]].forEach(([x, y, z, r]) => {
        const ramp = new THREE.Mesh(rampGeo, matMetal);
        ramp.position.set(x, y, z);
        ramp.rotation.x = r;
        ramp.castShadow = true; ramp.receiveShadow = true;
        scene.add(ramp);
        mapMeshes.push(ramp);
        collidables.push({ mesh: ramp, box: new THREE.Box3().setFromObject(ramp) });
        mapObjects.push(ramp);
      });
    },
  },
  {
    id: 'towers',
    name: 'SHATTERED TOWERS',
    tagline: 'Broken skyline ruins. Fight across stacked decks.',
    skyColor: 0x0a1410,
    fogColor: 0x0a1410,
    fogDensity: 0.0075,
    lightColor: 0xa8ffc0,
    accent: 0xaa55ff,
    pickups: [
      [34, 16, 'health'], [-34, -16, 'health'], [50, -40, 'ammo'], [-50, 40, 'ammo'],
      [18, 66, 'damage'], [-18, -66, 'speed'], [70, 24, 'health'],
    ],
    spawns: [
      [-75, 1.5, -75], [75, 1.5, -75], [-75, 1.5, 75], [75, 1.5, 75],
      [-50, 1.5, -20], [50, 1.5, 20], [-50, 1.5, 45], [50, 1.5, -45],
      [0, 1.5, 0], [0, 1.5, -30],
    ],
    build() {
      // Ground
      const groundGeo = new THREE.PlaneGeometry(200, 200);
      const groundMesh = new THREE.Mesh(groundGeo, matFloor);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);
      mapMeshes.push(groundMesh);

      // Sky dome
      const skyGeo = new THREE.SphereGeometry(200, 16, 16);
      const skyMat = new THREE.MeshBasicMaterial({ color: 0x0a1410, side: THREE.BackSide });
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      scene.add(skyMesh);
      mapMeshes.push(skyMesh);

      // Theme materials
      const matTower = new THREE.MeshStandardMaterial({ color: 0x1a2b20, roughness: 0.7 });
      const matViolet = new THREE.MeshStandardMaterial({ color: 0x8a55cc, roughness: 0.4, metalness: 0.3 });
      const matDeck = new THREE.MeshStandardMaterial({ color: 0x2e3d31, roughness: 0.6, metalness: 0.3 });

      // Arena walls (outer boundary)
      const wallH = 12, wallT = 1.5;
      addBox(0, wallH / 2, -95, 190, wallH, wallT, matWall);
      addBox(0, wallH / 2, 95, 190, wallH, wallT, matWall);
      addBox(-95, wallH / 2, 0, wallT, wallH, 190, matWall);
      addBox(95, wallH / 2, 0, wallT, wallH, 190, matWall);

      // Multi-level towers (base, upper, crown, beacon)
      addBox(-15, 3, -60, 14, 6, 14, matTower);
      addBox(-15, 7, -60, 10, 2, 10, matTower);
      addBox(-15, 8.25, -60, 8, 0.5, 8, matDeck);
      addBox(-15, 9, -60, 2, 1, 2, matViolet);
      addBox(20, 3, 55, 16, 6, 16, matTower);
      addBox(20, 7, 55, 12, 2, 12, matTower);
      addBox(20, 8.25, 55, 10, 0.5, 10, matDeck);
      addBox(20, 9, 55, 2, 1, 2, matViolet);
      addBox(65, 3, -20, 12, 6, 12, matTower);
      addBox(65, 7, -20, 8, 2, 8, matTower);
      addBox(65, 8.25, -20, 6, 0.5, 6, matDeck);
      addBox(65, 9, -20, 2, 1, 2, matViolet);
      addBox(-60, 3, 25, 12, 6, 12, matTower);
      addBox(-60, 7, 25, 8, 2, 8, matTower);
      addBox(-60, 8.25, 25, 6, 0.5, 6, matDeck);
      addBox(-60, 9, 25, 2, 1, 2, matViolet);

      // Elevated walkways (walk-under) with support posts
      addBox(-40, 4.75, -30, 3, 0.5, 30, matDeck);
      addBox(-40, 1.5, -45, 1.5, 3, 1.5, matMetal);
      addBox(-40, 1.5, -15, 1.5, 3, 1.5, matMetal);
      addBox(40, 4.75, 30, 3, 0.5, 30, matDeck);
      addBox(40, 1.5, 15, 1.5, 3, 1.5, matMetal);
      addBox(40, 1.5, 45, 1.5, 3, 1.5, matMetal);
      addBox(0, 4.75, -10, 30, 0.5, 3, matDeck);
      addBox(-12, 1.5, -10, 1.5, 3, 1.5, matMetal);
      addBox(12, 1.5, -10, 1.5, 3, 1.5, matMetal);

      // Stairs-like stacked platforms ascending toward the towers
      addBox(-10, 0.75, -45, 5, 1.5, 5, matTower);
      addBox(-11, 2.25, -48, 4, 1.5, 4, matTower);
      addBox(-12, 3.75, -51, 3, 1.5, 3, matTower);
      addBox(52, 0.75, -14, 5, 1.5, 5, matTower);
      addBox(56, 2.25, -16, 4, 1.5, 4, matTower);
      addBox(60, 3.75, -18, 3, 1.5, 3, matTower);
      addBox(-52, 0.75, 20, 5, 1.5, 5, matTower);
      addBox(-56, 2.25, 21, 4, 1.5, 4, matTower);
      addBox(-60, 3.75, 22, 3, 1.5, 3, matTower);

      // Crates
      [[-30, 10], [30, -10], [0, 55], [-10, -80], [10, 80],
       [-55, -55], [55, 55], [-80, 10], [80, -10]].forEach(([x, z]) => addBox(x, 1.5, z, 3, 3, 3, matCrate));

      // Low walls
      addBox(-20, 2, 20, 8, 4, 1, matWall2);
      addBox(20, 2, -20, 1, 4, 8, matWall2);
      addBox(-5, 2, 35, 1, 4, 8, matWall2);
      addBox(5, 2, -35, 8, 4, 1, matWall2);

      // Ramps
      const rampGeo = new THREE.BoxGeometry(6, 0.5, 12);
      [[-40, 2, -80, -0.3], [40, 2, 80, 0.3]].forEach(([x, y, z, r]) => {
        const ramp = new THREE.Mesh(rampGeo, matMetal);
        ramp.position.set(x, y, z);
        ramp.rotation.x = r;
        ramp.castShadow = true; ramp.receiveShadow = true;
        scene.add(ramp);
        mapMeshes.push(ramp);
        collidables.push({ mesh: ramp, box: new THREE.Box3().setFromObject(ramp) });
        mapObjects.push(ramp);
      });
    },
  },
  {
    id: 'foundry',
    name: 'ABYSS FOUNDRY',
    tagline: 'A sunken forge. Lava channels, catwalks, and molten cover.',
    skyColor: 0x140806,
    fogColor: 0x140806,
    fogDensity: 0.0085,
    lightColor: 0xffb080,
    accent: 0xff5522,
    pickups: [
      [36, 20, 'health'], [-36, -20, 'health'], [50, -42, 'ammo'], [-50, 42, 'ammo'],
      [20, 60, 'damage'], [-20, -60, 'speed'], [70, 30, 'health'],
    ],
    spawns: [
      [-75, 1.5, -75], [75, 1.5, -75], [-75, 1.5, 75], [75, 1.5, 75],
      [-45, 1.5, -20], [45, 1.5, 20], [-45, 1.5, 40], [45, 1.5, -40],
      [0, 1.5, -50], [0, 1.5, 50],
    ],
    build() {
      const groundGeo = new THREE.PlaneGeometry(200, 200);
      const groundMesh = new THREE.Mesh(groundGeo, matFloor);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);
      mapMeshes.push(groundMesh);

      const skyGeo = new THREE.SphereGeometry(200, 16, 16);
      const skyMat = new THREE.MeshBasicMaterial({ color: 0x140806, side: THREE.BackSide });
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      scene.add(skyMesh);
      mapMeshes.push(skyMesh);

      const matSlag = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.85 });
      const matLava = new THREE.MeshStandardMaterial({ color: 0xff5522, emissive: 0xff3300, emissiveIntensity: 0.9, roughness: 0.4 });
      const matIron = new THREE.MeshStandardMaterial({ color: 0x4a3a32, roughness: 0.45, metalness: 0.7 });

      const wallH = 12, wallT = 1.5;
      addBox(0, wallH / 2, -95, 190, wallH, wallT, matWall);
      addBox(0, wallH / 2, 95, 190, wallH, wallT, matWall);
      addBox(-95, wallH / 2, 0, wallT, wallH, 190, matWall);
      addBox(95, wallH / 2, 0, wallT, wallH, 190, matWall);

      addBox(-50, 3, -50, 18, 6, 18, matSlag);
      addBox(50, 3, 50, 18, 6, 18, matSlag);
      addBox(-50, 3, 50, 14, 6, 14, matIron);
      addBox(50, 3, -50, 14, 6, 14, matIron);

      addBox(0, 0.2, 0, 80, 0.15, 6, matLava);
      addBox(0, 0.2, 0, 6, 0.15, 80, matLava);

      addBox(-20, 2, -15, 10, 4, 1.5, matIron);
      addBox(20, 2, 15, 10, 4, 1.5, matIron);
      addBox(-15, 2, 25, 1.5, 4, 12, matIron);
      addBox(15, 2, -25, 1.5, 4, 12, matIron);

      addBox(0, 4.75, -40, 22, 0.5, 6, matIron);
      addBox(-8, 1.5, -40, 1.5, 3, 1.5, matMetal);
      addBox(8, 1.5, -40, 1.5, 3, 1.5, matMetal);
      addBox(0, 4.75, 40, 22, 0.5, 6, matIron);
      addBox(-8, 1.5, 40, 1.5, 3, 1.5, matMetal);
      addBox(8, 1.5, 40, 1.5, 3, 1.5, matMetal);

      [[-28, 12], [28, -12], [-12, 55], [12, -55], [-62, 10], [62, -10],
       [-70, -30], [70, 30], [-8, 72], [8, -72]].forEach(([x, z]) => addBox(x, 1.5, z, 3, 3, 3, matCrate));

      addDecor(-50, 6.2, -50, 18, 0.1, 0.1, matLava);
      addDecor(50, 6.2, 50, 18, 0.1, 0.1, matLava);

      const rampGeo = new THREE.BoxGeometry(6, 0.5, 12);
      [[-30, 2, -30, -0.3], [30, 2, 30, 0.3]].forEach(([x, y, z, r]) => {
        const ramp = new THREE.Mesh(rampGeo, matMetal);
        ramp.position.set(x, y, z);
        ramp.rotation.x = r;
        ramp.castShadow = true; ramp.receiveShadow = true;
        scene.add(ramp);
        mapMeshes.push(ramp);
        collidables.push({ mesh: ramp, box: new THREE.Box3().setFromObject(ramp) });
        mapObjects.push(ramp);
      });
    },
  },
  {
    id: 'frost',
    name: 'FROST SPIRE',
    tagline: 'A frozen spire field. Long sightlines, icy pillars, high ground.',
    skyColor: 0x071018,
    fogColor: 0x071018,
    fogDensity: 0.0065,
    lightColor: 0xb8e4ff,
    accent: 0x66ddff,
    pickups: [
      [34, 22, 'health'], [-34, -22, 'health'], [48, -48, 'ammo'], [-48, 48, 'ammo'],
      [16, 62, 'damage'], [-16, -62, 'speed'], [66, 18, 'health'],
    ],
    spawns: [
      [-75, 1.5, -75], [75, 1.5, -75], [-75, 1.5, 75], [75, 1.5, 75],
      [-40, 1.5, 10], [40, 1.5, -10], [-40, 1.5, -40], [40, 1.5, 40],
      [0, 1.5, -55], [0, 1.5, 55],
    ],
    build() {
      const groundGeo = new THREE.PlaneGeometry(200, 200);
      const groundMesh = new THREE.Mesh(groundGeo, matFloor);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);
      mapMeshes.push(groundMesh);

      const skyGeo = new THREE.SphereGeometry(200, 16, 16);
      const skyMat = new THREE.MeshBasicMaterial({ color: 0x071018, side: THREE.BackSide });
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      scene.add(skyMesh);
      mapMeshes.push(skyMesh);

      const matIce = new THREE.MeshStandardMaterial({ color: 0x8ec8e8, roughness: 0.25, metalness: 0.45 });
      const matSnow = new THREE.MeshStandardMaterial({ color: 0x9bb4c8, roughness: 0.8 });
      const matGlowIce = new THREE.MeshStandardMaterial({ color: 0x66ddff, emissive: 0x2288aa, emissiveIntensity: 0.7, roughness: 0.3 });

      const wallH = 12, wallT = 1.5;
      addBox(0, wallH / 2, -95, 190, wallH, wallT, matWall);
      addBox(0, wallH / 2, 95, 190, wallH, wallT, matWall);
      addBox(-95, wallH / 2, 0, wallT, wallH, 190, matWall);
      addBox(95, wallH / 2, 0, wallT, wallH, 190, matWall);

      addBox(0, 1, 0, 16, 2, 16, matSnow);
      addBox(0, 3, 0, 6, 2, 6, matIce);
      addBox(0, 6, 0, 2.2, 8, 2.2, matGlowIce);

      [[-28, -28], [28, 28], [-28, 28], [28, -28], [-55, 0], [55, 0],
       [0, -55], [0, 55], [-42, 18], [42, -18]].forEach(([x, z], i) => {
        addBox(x, 3 + (i % 3), z, 2.2, 6 + (i % 3) * 2, 2.2, matIce);
      });

      addBox(-18, 2, 12, 8, 4, 1, matSnow);
      addBox(18, 2, -12, 1, 4, 8, matSnow);
      addBox(-18, 2, -12, 8, 4, 1, matSnow);
      addBox(18, 2, 12, 1, 4, 8, matSnow);

      addBox(0, 4.75, -72, 24, 0.5, 8, matSnow);
      addBox(-8, 1.5, -72, 1.5, 3, 1.5, matIce);
      addBox(8, 1.5, -72, 1.5, 3, 1.5, matIce);
      addBox(0, 4.75, 72, 24, 0.5, 8, matSnow);
      addBox(-8, 1.5, 72, 1.5, 3, 1.5, matIce);
      addBox(8, 1.5, 72, 1.5, 3, 1.5, matIce);

      [[-35, 20], [35, -20], [-12, 48], [12, -48], [-62, -12], [62, 12],
       [-70, 40], [70, -40], [-6, 80], [6, -80]].forEach(([x, z]) => addBox(x, 1.5, z, 3, 3, 3, matCrate));

      const rampGeo = new THREE.BoxGeometry(6, 0.5, 12);
      [[-40, 2, -20, -0.3], [40, 2, 20, 0.3]].forEach(([x, y, z, r]) => {
        const ramp = new THREE.Mesh(rampGeo, matMetal);
        ramp.position.set(x, y, z);
        ramp.rotation.x = r;
        ramp.castShadow = true; ramp.receiveShadow = true;
        scene.add(ramp);
        mapMeshes.push(ramp);
        collidables.push({ mesh: ramp, box: new THREE.Box3().setFromObject(ramp) });
        mapObjects.push(ramp);
      });
    },
  },
];

let currentMapIndex = 0;

function buildMap(index) {
  for (const m of mapMeshes) {
    scene.remove(m);
    if (m.geometry) m.geometry.dispose();
  }
  mapMeshes = [];
  collidables.length = 0;
  mapObjects.length = 0;
  currentMapIndex = index;
  MAPS[index].build();
  if (window.applyAtmosphere) applyAtmosphere(getCurrentMap());
  return MAPS[index];
}

function getCurrentMap() { return MAPS[currentMapIndex]; }
function getMapSpawns() { return getCurrentMap().spawns; }

// Build the default map at load.
buildMap(0);

// Build every other map once at load to catch runtime errors, then restore
// the default. A map that throws logs 'MAP BUILD FAILED' — the E2E
// 'no console errors' check then fails, which is exactly what we want.
for (let i = 1; i < MAPS.length; i++) {
  try { buildMap(i); } catch (err) { console.error('MAP BUILD FAILED: ' + MAPS[i].id, err); }
}
buildMap(0);
