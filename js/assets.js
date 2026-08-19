'use strict';
// --- TEXTURE / MATERIAL BANK ---
// Loads generated albedo maps from assets/tex and builds canvas sprites for
// muzzle / explosion / bullet-hole / logo so FX never depend on extra files.

var TEX = {};
var SPRITE = {};

function _repeat(tex, u, v) {
  if (!tex) return tex;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(u, v);
  tex.anisotropy = (renderer.capabilities.getMaxAnisotropy && renderer.capabilities.getMaxAnisotropy()) || 4;
  tex.needsUpdate = true;
  return tex;
}

function loadTex(key, url, repeatU, repeatV) {
  const loader = new THREE.TextureLoader();
  loader.load(url, (tex) => {
    TEX[key] = _repeat(tex, repeatU || 1, repeatV || 1);
    if (typeof applyLoadedTextures === 'function') applyLoadedTextures();
  }, undefined, () => { /* keep solid-color fallback */ });
}

function canvasTex(size, draw) {
  try {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext && c.getContext('2d');
    if (g) draw(g, size);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  } catch (e) {
    return null;
  }
}

SPRITE.muzzle = canvasTex(128, (g, s) => {
  const cx = s / 2, cy = s / 2;
  const grd = g.createRadialGradient(cx, cy, 2, cx, cy, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(180,255,255,0.95)');
  grd.addColorStop(0.4, 'rgba(0,200,255,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(255,255,220,0.85)';
  g.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
    g.lineTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
    g.stroke();
  }
});

SPRITE.explode = canvasTex(128, (g, s) => {
  const cx = s / 2, cy = s / 2;
  const grd = g.createRadialGradient(cx, cy, 4, cx, cy, s / 2);
  grd.addColorStop(0, 'rgba(255,255,220,1)');
  grd.addColorStop(0.22, 'rgba(255,170,40,0.95)');
  grd.addColorStop(0.55, 'rgba(255,60,20,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
});

SPRITE.hole = canvasTex(64, (g, s) => {
  g.fillStyle = 'rgba(0,0,0,0.85)';
  g.beginPath(); g.arc(s / 2, s / 2, s * 0.28, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(40,40,40,0.9)';
  g.lineWidth = 3;
  g.beginPath(); g.arc(s / 2, s / 2, s * 0.34, 0, Math.PI * 2); g.stroke();
});

SPRITE.logo = canvasTex(512, (g, s) => {
  g.fillStyle = '#04060f';
  g.fillRect(0, 0, s, s);
  g.font = '900 92px Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,229,255,0.85)';
  g.shadowBlur = 22;
  g.fillStyle = '#eaffff';
  g.fillText('VOID', s * 0.32, s * 0.52);
  g.shadowColor = 'rgba(255,45,149,0.85)';
  g.fillStyle = '#ff2d95';
  g.fillText('STRIKE', s * 0.72, s * 0.52);
});

loadTex('concrete', 'assets/tex/concrete.jpg', 8, 8);
loadTex('metal', 'assets/tex/metal_panel.jpg', 3, 2);
loadTex('crate', 'assets/tex/crate.jpg', 1, 1);
loadTex('rust', 'assets/tex/rust.jpg', 2, 2);
loadTex('neon', 'assets/tex/neon_grid.jpg', 10, 10);
loadTex('ice', 'assets/tex/ice.jpg', 6, 6);
loadTex('lava', 'assets/tex/lava.jpg', 5, 5);
loadTex('stone', 'assets/tex/stone.jpg', 6, 6);
loadTex('warning', 'assets/tex/warning.jpg', 2, 1);
loadTex('armor', 'assets/tex/armor.jpg', 2, 2);

function applyLoadedTextures() {
  function paint(mat, key, color) {
    if (!TEX[key] || !mat) return;
    mat.map = TEX[key];
    if (color) mat.color.setHex(color);
    mat.needsUpdate = true;
  }
  paint(matFloor, 'concrete', 0x8899aa);
  paint(matWall, 'metal', 0x8899bb);
  paint(matWall2, 'metal', 0x7788aa);
  paint(matCrate, 'crate', 0xccaa77);
  paint(matMetal, 'metal', 0xaabbcc);
}

(function bindLogo() {
  const img = document.getElementById('brandLogo');
  if (!img || !SPRITE.logo || !SPRITE.logo.image) return;
  try { img.src = SPRITE.logo.image.toDataURL('image/png'); img.style.display = 'block'; } catch (e) { /* ignore */ }
})();

function matFrom(key, color, repeatU, repeatV, extras) {
  const opt = Object.assign({ color: color || 0xffffff, roughness: 0.75, metalness: 0.15 }, extras || {});
  if (TEX[key]) {
    const map = TEX[key].clone();
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatU || 1, repeatV || 1);
    map.needsUpdate = true;
    opt.map = map;
  }
  return new THREE.MeshStandardMaterial(opt);
}
