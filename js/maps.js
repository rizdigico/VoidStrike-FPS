'use strict';

// --- MAP SYSTEM ---
// Designed arenas (lanes, landmarks, readable cover) rather than crate scatter.
// Nexus central tower stays byte-stable for the E2E wall-LOS test.

const collidables = [];
const mapObjects = [];
let mapMeshes = [];

function addBox(x, y, z, w, h, d, mat, castShadow) {
  if (castShadow === undefined) castShadow = true;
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

function addDecor(x, y, z, w, h, d, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  mapMeshes.push(mesh);
  return mesh;
}

function addGround(mat) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  mapMeshes.push(ground);
  return ground;
}

function addSky(hex) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(200, 24, 16),
    new THREE.MeshBasicMaterial({ color: hex, side: THREE.BackSide })
  );
  scene.add(sky);
  mapMeshes.push(sky);
  return sky;
}

function addBounds(half, wallH, wallT, mat) {
  addBox(0, wallH / 2, -half, half * 2, wallH, wallT, mat);
  addBox(0, wallH / 2, half, half * 2, wallH, wallT, mat);
  addBox(-half, wallH / 2, 0, wallT, wallH, half * 2, mat);
  addBox(half, wallH / 2, 0, wallT, wallH, half * 2, mat);
}

function addTrim(x, y, z, w, d, mat) {
  return addDecor(x, y, z, w, 0.12, d, mat);
}

function addLamp(x, y, z, color) {
  const mat = new THREE.MeshStandardMaterial({ color: color, emissive: color, emissiveIntensity: 1.1, roughness: 0.3 });
  addDecor(x, y, z, 0.35, 0.18, 2.4, mat);
}

function addCrate(x, z, mat) {
  return addBox(x, 1.5, z, 3, 3, 3, mat);
}

function addStack(x, z, tiers, mat) {
  for (let i = 0; i < tiers; i++) addBox(x, 1.5 + i * 3, z, 3, 3, 3, mat);
}

function addStairs(x, z, dirX, dirZ, steps, mat) {
  for (let i = 0; i < steps; i++) {
    addBox(x + dirX * i * 1.4, 0.45 + i * 0.7, z + dirZ * i * 1.4, 3.2, 0.7, 3.2, mat);
  }
}

function addColonnade(cx, cz, radius, count, h, mat) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    addBox(cx + Math.cos(a) * radius, h / 2, cz + Math.sin(a) * radius, 2.2, h, 2.2, mat);
  }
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
      const floor = (typeof matFrom === 'function') ? matFrom('concrete', 0x7a8799, 10, 10) : matFloor;
      const wall = (typeof matFrom === 'function') ? matFrom('metal', 0x7a88a0, 4, 2) : matWall;
      const hangar = (typeof matFrom === 'function') ? matFrom('metal', 0x667788, 2, 1) : matWall2;
      const crate = (typeof matFrom === 'function') ? matFrom('crate', 0xc9a06a, 1, 1) : matCrate;
      const metal = (typeof matFrom === 'function') ? matFrom('metal', 0x99aacc, 1, 1, { metalness: 0.7, roughness: 0.35 }) : matMetal;
      const neon = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.15, roughness: 0.25 });
      const stripe = (typeof matFrom === 'function') ? matFrom('warning', 0xddcc44, 3, 1) : matRed;

      addGround(floor);
      addSky(0x05070f);
      addBounds(100, 12, 1.5, wall);

      // West hangar block — left lane hard cover
      addBox(-40, 4, -40, 20, 8, 20, hangar);
      addBox(-25, 4, -30, 10, 8, 20, hangar);
      addTrim(-40, 8.15, -40, 20.4, 20.4, neon);
      addLamp(-40, 8.4, -32, 0x00e5ff);

      // HARD: central command tower — E2E LOS fixture (do not move / resize)
      addBox(0, 6, 0, 12, 12, 12, metal);
      addBox(0, 12.5, 0, 8, 3, 8, matRed);
      addTrim(0, 12.2, 0, 12.3, 12.3, neon);

      // East cargo hall — right lane
      addBox(40, 3, -30, 30, 6, 10, hangar);
      addTrim(40, 6.15, -30, 30.3, 10.3, neon);

      // North comms bunker
      addBox(-50, 3, 30, 16, 6, 16, matBlue);
      addBox(50, 7, 40, 8, 14, 8, metal);
      addBox(50, 14.5, 40, 6, 1, 6, matRed);

      // Designed cover — lane chokes, not random scatter
      addCrate(-20, 15, crate); addCrate(20, -15, crate);
      addStack(-30, 0, 2, crate); addStack(30, 10, 2, crate);
      addCrate(10, 30, crate); addCrate(-10, -25, crate);
      addCrate(60, -20, crate); addCrate(-60, 20, crate);
      addBox(0, 1.5, 40, 6, 3, 3, crate);
      addBox(0, 1.5, -50, 6, 3, 3, crate);
      addCrate(35, 50, crate); addCrate(-35, -55, crate);
      addCrate(70, 0, crate); addCrate(-70, 0, crate);
      addCrate(15, 60, crate); addCrate(-15, -65, crate);
      addCrate(45, -60, crate); addCrate(-45, 55, crate);
      addCrate(80, -40, crate); addCrate(-80, 35, crate);

      // Low sandbags / lane walls
      addBox(-10, 2, 20, 8, 4, 1, hangar);
      addBox(15, 2, -10, 1, 4, 8, hangar);
      addBox(-60, 2, -40, 10, 4, 1, hangar);
      addBox(60, 2, 40, 1, 4, 10, hangar);
      addBox(0, 1.5, -70, 12, 3, 1, hangar);
      addBox(0, 1.5, 70, 12, 3, 1, hangar);

      // Lane paint (visual only)
      addDecor(0, 0.03, -50, 4, 0.04, 36, stripe);
      addDecor(0, 0.03, 50, 4, 0.04, 36, stripe);

      const rampGeo = new THREE.BoxGeometry(6, 0.5, 12);
      const ramp1 = new THREE.Mesh(rampGeo, metal);
      ramp1.position.set(-40, 2, -25);
      ramp1.rotation.x = -0.3;
      ramp1.castShadow = true; ramp1.receiveShadow = true;
      scene.add(ramp1);
      mapMeshes.push(ramp1);
      collidables.push({ mesh: ramp1, box: new THREE.Box3().setFromObject(ramp1) });
      mapObjects.push(ramp1);

      addBox(70, 5, -60, 10, 0.5, 10, metal);
      addBox(-70, 5, 60, 10, 0.5, 10, metal);
      addBox(0, 3, -35, 14, 0.5, 6, metal);

      const barrelGeo = new THREE.CylinderGeometry(0.6, 0.6, 1.5, 10);
      const barrelMat = (typeof matFrom === 'function') ? matFrom('rust', 0xaa6633, 1, 1) : new THREE.MeshStandardMaterial({ color: 0x886644, roughness: 0.6 });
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
    },
  },
  {
    id: 'warehouse',
    name: 'WAREHOUSE DEPOT',
    tagline: 'Four cargo aisles, loading docks, and a supervisor loft.',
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
      const floor = (typeof matFrom === 'function') ? matFrom('concrete', 0x8a7a60, 10, 10) : matFloor;
      const wall = (typeof matFrom === 'function') ? matFrom('rust', 0x8a6a40, 3, 2) : matWall;
      const crate = (typeof matFrom === 'function') ? matFrom('crate', 0xc9a06a, 1, 1) : matCrate;
      const warm = (typeof matFrom === 'function') ? matFrom('crate', 0x8a5a28, 2, 1) : matCrate;
      const conv = (typeof matFrom === 'function') ? matFrom('metal', 0x4a4030, 3, 1, { metalness: 0.35 }) : matMetal;
      const amber = new THREE.MeshStandardMaterial({ color: 0xffaa33, emissive: 0xaa6600, emissiveIntensity: 0.45, roughness: 0.4 });

      addGround(floor);
      addSky(0x1a1408);
      addBounds(95, 12, 1.5, wall);

      // Four long aisle racks (real warehouse language)
      [-48, -16, 16, 48].forEach((x) => {
        addBox(x, 3, -40, 10, 6, 28, warm);
        addBox(x, 3, 40, 10, 6, 28, warm);
      });

      // Center conveyor spine — walk around, not through
      addBox(-42, 2, -12, 18, 4, 1, conv);
      addBox(42, 2, 15, 20, 4, 1, conv);
      addBox(-15, 2, 55, 1, 4, 14, conv);
      addBox(15, 2, -55, 1, 4, 14, conv);

      // Loading-dock lips
      addBox(-82, 1.2, 0, 12, 2.4, 28, conv);
      addBox(82, 1.2, 0, 12, 2.4, 28, conv);

      // Supervisor loft at south
      addBox(-20, 1.5, -78, 1.5, 3, 1.5, matMetal);
      addBox(0, 1.5, -78, 1.5, 3, 1.5, matMetal);
      addBox(-10, 4.75, -78, 20, 0.5, 6, conv);
      addStairs(-10, -70, 0, 1, 5, conv);

      addBox(0, 2.25, -20, 2, 4.5, 2, matMetal);
      addBox(0, 4.75, -20, 3, 0.5, 3, amber);
      addLamp(0, 8, 0, 0xffaa33);
      addLamp(-48, 8, 0, 0xffaa33);
      addLamp(48, 8, 0, 0xffaa33);

      // Aisle-end pallets only (not random fill)
      [[-70, -30], [70, 30], [-28, -48], [28, 48], [-8, 35], [8, -35]].forEach(([x, z]) => addCrate(x, z, crate));

      addBox(-18, 2, -10, 1, 4, 8, matWall2);
      addBox(18, 2, 10, 8, 4, 1, matWall2);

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
    tagline: 'A formal plaza: colonnade, dais, and four sniper terraces.',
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
      const floor = (typeof matFrom === 'function') ? matFrom('stone', 0x88a0aa, 8, 8) : matFloor;
      const wall = (typeof matFrom === 'function') ? matFrom('stone', 0x667788, 3, 2) : matWall;
      const pillar = (typeof matFrom === 'function') ? matFrom('stone', 0x2a3a44, 1, 2, { metalness: 0.25 }) : matWall2;
      const teal = new THREE.MeshStandardMaterial({ color: 0x00cfa8, emissive: 0x007766, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.25 });
      const crate = (typeof matFrom === 'function') ? matFrom('crate', 0xc9a06a, 1, 1) : matCrate;

      addGround(floor);
      addSky(0x081418);
      addBounds(95, 12, 1.5, wall);

      // Formal dais
      addBox(0, 0.75, 0, 16, 1.5, 16, pillar);
      addBox(0, 2.25, 0, 6, 1.5, 6, teal);
      addBox(0, 4.75, 0, 8, 0.5, 8, teal);

      addColonnade(0, 0, 38, 12, 8, pillar);

      // Cardinal terraces
      [[0, -70], [0, 70]].forEach(([x, z]) => {
        addBox(x, 4.75, z, 28, 0.5, 8, pillar);
        addBox(x - 10, 1.5, z, 1.5, 3, 1.5, pillar);
        addBox(x + 10, 1.5, z, 1.5, 3, 1.5, pillar);
      });
      [[70, 10], [-70, -12]].forEach(([x, z]) => {
        addBox(x, 4.75, z, 8, 0.5, 26, pillar);
        addBox(x, 1.5, z - 10, 1.5, 3, 1.5, pillar);
        addBox(x, 1.5, z + 10, 1.5, 3, 1.5, pillar);
      });

      // Stone benches as low cover
      addBox(-20, 1.1, -18, 10, 2.2, 1.4, pillar);
      addBox(22, 1.1, 18, 1.4, 2.2, 10, pillar);
      addBox(-22, 1.1, 20, 10, 2.2, 1.4, pillar);
      addBox(20, 1.1, -22, 1.4, 2.2, 10, pillar);

      [[-35, 20], [35, -20], [-12, 55], [12, -55], [-65, 40], [65, -40]].forEach(([x, z]) => addCrate(x, z, crate));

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
    tagline: 'An H-shaped night market: two longs, a cross-street, rooftop duct.',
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
      const floor = (typeof matFrom === 'function') ? matFrom('neon', 0x221018, 8, 8) : matFloor;
      const wall = (typeof matFrom === 'function') ? matFrom('metal', 0x1c1028, 3, 2, { metalness: 0.45 }) : matWall;
      const panel = (typeof matFrom === 'function') ? matFrom('metal', 0x1c1028, 2, 1, { metalness: 0.5 }) : matWall2;
      const pink = new THREE.MeshStandardMaterial({ color: 0xff2d95, emissive: 0xff2d95, emissiveIntensity: 1.1, roughness: 0.25 });
      const blue = new THREE.MeshStandardMaterial({ color: 0x00b3ff, emissive: 0x00b3ff, emissiveIntensity: 0.9, roughness: 0.25 });
      const crate = (typeof matFrom === 'function') ? matFrom('crate', 0xc9a06a, 1, 1) : matCrate;

      addGround(floor);
      addSky(0x1a0512);
      addBounds(95, 12, 1.5, wall);

      // H-plan: two north-south streets + one cross street
      addBox(-22, 4, -20, 4, 8, 70, panel);
      addBox(22, 4, 20, 4, 8, 70, panel);
      addBox(0, 4, 0, 36, 8, 4, panel);
      // Doorway cuts are implied by leaving gaps: extra wing walls
      addBox(-50, 4, -55, 24, 8, 3, panel);
      addBox(50, 4, 55, 24, 8, 3, panel);
      addBox(-50, 4, 55, 24, 8, 3, panel);
      addBox(50, 4, -55, 24, 8, 3, panel);

      addTrim(-22, 8.15, -20, 4.2, 70.2, pink);
      addTrim(22, 8.15, 20, 4.2, 70.2, blue);
      addTrim(0, 8.15, 0, 36.2, 4.2, pink);

      addLamp(0, 6, -45, 0xff2d95);
      addLamp(-15, 6, -60, 0x00b3ff);
      addLamp(15, 6, 60, 0x00b3ff);
      addLamp(-40, 6, 30, 0xff2d95);
      addLamp(40, 6, -30, 0xff2d95);

      addBox(0, 4.75, 0, 18, 0.5, 6, panel);
      addBox(-7, 1.5, 0, 1.5, 3, 1.5, matMetal);
      addBox(7, 1.5, 0, 1.5, 3, 1.5, matMetal);

      [[0, -60], [0, 60], [-60, 0], [60, 0], [-65, -45], [65, 45]].forEach(([x, z]) => addCrate(x, z, crate));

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
    tagline: 'Four keeps, stairs, and a ruined courtyard mid.',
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
      const floor = (typeof matFrom === 'function') ? matFrom('stone', 0x3a4a38, 8, 8) : matFloor;
      const wall = (typeof matFrom === 'function') ? matFrom('stone', 0x1a2b20, 3, 2) : matWall;
      const tower = (typeof matFrom === 'function') ? matFrom('stone', 0x1a2b20, 1, 2) : matWall2;
      const deck = (typeof matFrom === 'function') ? matFrom('metal', 0x2e3d31, 2, 1, { metalness: 0.3 }) : matMetal;
      const violet = new THREE.MeshStandardMaterial({ color: 0x8a55cc, emissive: 0x442266, emissiveIntensity: 0.55, roughness: 0.35 });
      const crate = (typeof matFrom === 'function') ? matFrom('crate', 0xc9a06a, 1, 1) : matCrate;

      addGround(floor);
      addSky(0x0a1410);
      addBounds(95, 12, 1.5, wall);

      function keep(x, z, w) {
        addBox(x, 3, z, w, 6, w, tower);
        addBox(x, 7, z, w - 4, 2, w - 4, tower);
        addBox(x, 8.25, z, w - 6, 0.5, w - 6, deck);
        addBox(x, 9, z, 2, 1, 2, violet);
      }
      keep(-15, -60, 14);
      keep(20, 55, 16);
      keep(65, -20, 12);
      keep(-60, 25, 12);

      addBox(-40, 4.75, -30, 3, 0.5, 30, deck);
      addBox(-40, 1.5, -45, 1.5, 3, 1.5, matMetal);
      addBox(-40, 1.5, -15, 1.5, 3, 1.5, matMetal);
      addBox(40, 4.75, 30, 3, 0.5, 30, deck);
      addBox(40, 1.5, 15, 1.5, 3, 1.5, matMetal);
      addBox(40, 1.5, 45, 1.5, 3, 1.5, matMetal);
      addBox(0, 4.75, -10, 30, 0.5, 3, deck);
      addBox(-12, 1.5, -10, 1.5, 3, 1.5, matMetal);
      addBox(12, 1.5, -10, 1.5, 3, 1.5, matMetal);

      addStairs(-10, -45, -0.4, -1, 5, tower);
      addStairs(52, -14, 1, -0.4, 5, tower);
      addStairs(-52, 20, -1, 0.3, 5, tower);

      addBox(-20, 2, 20, 8, 4, 1, matWall2);
      addBox(20, 2, -20, 1, 4, 8, matWall2);
      addBox(-5, 2, 35, 1, 4, 8, matWall2);
      addBox(5, 2, -35, 8, 4, 1, matWall2);

      [[-30, 10], [30, -10], [0, 55], [-55, -55], [55, 55]].forEach(([x, z]) => addCrate(x, z, crate));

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
    tagline: 'Twin furnaces, a slag cross, and iron catwalks.',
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
      const floor = (typeof matFrom === 'function') ? matFrom('lava', 0x4a3020, 7, 7) : matFloor;
      const wall = (typeof matFrom === 'function') ? matFrom('rust', 0x4a3a32, 3, 2) : matWall;
      const slag = (typeof matFrom === 'function') ? matFrom('rust', 0x3a2418, 2, 1) : matWall2;
      const iron = (typeof matFrom === 'function') ? matFrom('metal', 0x4a3a32, 2, 1, { metalness: 0.65 }) : matMetal;
      const lava = new THREE.MeshStandardMaterial({ color: 0xff5522, emissive: 0xff3300, emissiveIntensity: 1.05, roughness: 0.4 });
      const crate = (typeof matFrom === 'function') ? matFrom('crate', 0xc9a06a, 1, 1) : matCrate;

      addGround(floor);
      addSky(0x140806);
      addBounds(95, 12, 1.5, wall);

      // Twin furnaces
      addBox(-50, 4, -50, 22, 8, 22, slag);
      addBox(50, 4, 50, 22, 8, 22, slag);
      addBox(-50, 4, 50, 16, 8, 16, iron);
      addBox(50, 4, -50, 16, 8, 16, iron);
      addDecor(-50, 8.3, -50, 22, 0.12, 22, lava);
      addDecor(50, 8.3, 50, 22, 0.12, 22, lava);

      // Slag cross — thin so you fight beside it, not on a random floor
      addBox(0, 0.18, 0, 86, 0.2, 5, lava);
      addBox(0, 0.18, 0, 5, 0.2, 86, lava);

      addBox(-20, 2, -15, 12, 4, 1.6, iron);
      addBox(20, 2, 15, 12, 4, 1.6, iron);
      addBox(-15, 2, 25, 1.6, 4, 14, iron);
      addBox(15, 2, -25, 1.6, 4, 14, iron);

      addBox(0, 4.75, -40, 24, 0.5, 6, iron);
      addBox(-8, 1.5, -40, 1.5, 3, 1.5, matMetal);
      addBox(8, 1.5, -40, 1.5, 3, 1.5, matMetal);
      addBox(0, 4.75, 40, 24, 0.5, 6, iron);
      addBox(-8, 1.5, 40, 1.5, 3, 1.5, matMetal);
      addBox(8, 1.5, 40, 1.5, 3, 1.5, matMetal);

      [[-28, 12], [28, -12], [-70, -30], [70, 30]].forEach(([x, z]) => addCrate(x, z, crate));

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
    tagline: 'A frozen keep: gatehouses, battlements, and a crystal core.',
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
      [0, 1.5, -55], [12, 1.5, 12],
    ],
    build() {
      const floor = (typeof matFrom === 'function') ? matFrom('ice', 0xb8d4e8, 8, 8) : matFloor;
      const wall = (typeof matFrom === 'function') ? matFrom('ice', 0x7aa0b8, 3, 2) : matWall;
      const ice = (typeof matFrom === 'function') ? matFrom('ice', 0x8ec8e8, 1, 2, { metalness: 0.4, roughness: 0.28 }) : matMetal;
      const snow = (typeof matFrom === 'function') ? matFrom('ice', 0x9bb4c8, 2, 1, { roughness: 0.85 }) : matWall2;
      const glow = new THREE.MeshStandardMaterial({ color: 0x66ddff, emissive: 0x2288aa, emissiveIntensity: 0.85, roughness: 0.28 });
      const crate = (typeof matFrom === 'function') ? matFrom('crate', 0xc9a06a, 1, 1) : matCrate;

      addGround(floor);
      addSky(0x071018);
      addBounds(95, 12, 1.5, wall);

      // Keep
      addBox(0, 1.2, 0, 20, 2.4, 20, snow);
      addBox(0, 3.4, 0, 8, 2, 8, ice);
      addBox(0, 7.2, 0, 2.6, 9, 2.6, glow);

      // Gatehouses N/S
      addBox(0, 4, -72, 18, 8, 10, ice);
      addBox(0, 4, 72, 18, 8, 10, ice);
      addBox(-72, 4, 0, 10, 8, 18, ice);
      addBox(72, 4, 0, 10, 8, 18, ice);

      // Inner bailey walls with gate gaps
      addBox(-28, 2.5, -28, 20, 5, 2, snow);
      addBox(28, 2.5, 28, 20, 5, 2, snow);
      addBox(-28, 2.5, 28, 2, 5, 20, snow);
      addBox(28, 2.5, -28, 2, 5, 20, snow);

      addColonnade(0, 0, 48, 8, 7, ice);

      addBox(0, 4.75, -58, 16, 0.5, 6, snow);
      addBox(0, 4.75, 58, 16, 0.5, 6, snow);

      [[-35, 20], [35, -20], [-12, 48], [12, -48]].forEach(([x, z]) => addCrate(x, z, crate));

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

buildMap(0);
for (let i = 1; i < MAPS.length; i++) {
  try { buildMap(i); } catch (err) { console.error('MAP BUILD FAILED: ' + MAPS[i].id, err); }
}
buildMap(0);
