'use strict';
const WEAPONS = [
  { name: 'KNIFE',            type: 'hitscan',  damage: 55,  fireRate: 0.5,  magSize: Infinity, reserve: Infinity, range: 3,   spread: 0,     speed: 0, auto: false, pellets: 1, reloadTime: 0,    color: 0xcccccc, moveSpeed: 1.3, melee: true },
  { name: 'PISTOL',           type: 'hitscan',  damage: 25,  fireRate: 0.25, magSize: 15, reserve: 60,  range: 100, spread: 0.02,  speed: 0, auto: false, pellets: 1, reloadTime: 1.5,  color: 0x888888, moveSpeed: 1.0 },
  { name: 'SMG',              type: 'hitscan',  damage: 18,  fireRate: 0.08, magSize: 30, reserve: 120, range: 80,  spread: 0.04,  speed: 0, auto: true,  pellets: 1, reloadTime: 2.0,  color: 0x44aa44, moveSpeed: 1.05 },
  { name: 'SHOTGUN',          type: 'hitscan',  damage: 14,  fireRate: 0.8,  magSize: 6,  reserve: 30,  range: 25,  spread: 0.08,  speed: 0, auto: false, pellets: 8, reloadTime: 2.5,  color: 0xaa6622, moveSpeed: 0.9 },
  { name: 'RIFLE',            type: 'hitscan',  damage: 28,  fireRate: 0.12, magSize: 25, reserve: 100, range: 120, spread: 0.025, speed: 0, auto: true,  pellets: 1, reloadTime: 2.2,  color: 0x4466aa, moveSpeed: 0.95 },
  { name: 'SNIPER',           type: 'hitscan',  damage: 95,  fireRate: 1.2,  magSize: 5,  reserve: 20,  range: 200, spread: 0.005, speed: 0, auto: false, pellets: 1, reloadTime: 3.0,  color: 0x664488, moveSpeed: 0.85 },
  { name: 'CROSSBOW',         type: 'projectile', damage: 110, fireRate: 0.9, magSize: 4,  reserve: 24,  range: 200, spread: 0.004, speed: 70, auto: false, pellets: 1, reloadTime: 1.8,  color: 0x8a6d3b, moveSpeed: 0.9,  splash: false },
  { name: 'ROCKET LAUNCHER',  type: 'projectile', damage: 110, fireRate: 1.1, magSize: 1,  reserve: 8,   range: 250, spread: 0.008, speed: 45, auto: false, pellets: 1, reloadTime: 2.8,  color: 0xdd5533, moveSpeed: 0.8,  splash: true, splashRadius: 7 },
  { name: 'MINIGUN',          type: 'hitscan',  damage: 15,  fireRate: 0.06, magSize: 100, reserve: 300, range: 90,  spread: 0.09,  speed: 0, auto: true,  pellets: 1, reloadTime: 3.5,  color: 0x999999, moveSpeed: 0.85, flashColor: 0xffaa33 },
  { name: 'PLASMA RIFLE',     type: 'projectile', damage: 60, fireRate: 0.35, magSize: 12, reserve: 60,  range: 200, spread: 0.006, speed: 50, auto: false, pellets: 1, reloadTime: 2.0,  color: 0x00ffcc, moveSpeed: 0.95, splash: true, splashRadius: 3.5, flashColor: 0x00ffcc },
  { name: 'GRENADE LAUNCHER', type: 'projectile', damage: 90, fireRate: 0.9,  magSize: 4,  reserve: 16,  range: 180, spread: 0.05,  speed: 32, auto: false, pellets: 1, reloadTime: 2.6,  color: 0x66cc33, moveSpeed: 0.9,  splash: true, splashRadius: 8, flashColor: 0x66cc33 },
  { name: 'RAILGUN',          type: 'hitscan',  damage: 125, fireRate: 1.35, magSize: 3,  reserve: 12,  range: 260, spread: 0.001, speed: 0, auto: false, pellets: 1, reloadTime: 2.4,  color: 0x66aaff, moveSpeed: 0.88, flashColor: 0x88ccff },
  { name: 'FLAMETHROWER',     type: 'hitscan',  damage: 8,   fireRate: 0.05, magSize: 80, reserve: 160, range: 14,  spread: 0.12,  speed: 0, auto: true,  pellets: 1, reloadTime: 2.8,  color: 0xff6622, moveSpeed: 0.92, flashColor: 0xff6622 },
  { name: 'GOLDEN BLADE',     type: 'melee',    damage: 100, fireRate: 0.4,  magSize: Infinity, reserve: Infinity, range: 4,   spread: 0,     speed: 0, auto: false, pellets: 1, reloadTime: 0,    color: 0xffd700, moveSpeed: 1.4, melee: true },
];
