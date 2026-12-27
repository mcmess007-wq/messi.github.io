// Licht: Umgebungskarte aus selbst gebauten Softboxen (image based lighting, PMREM), Hauptlicht mit Schatten, farbige Kantenlichter
import * as THREE from '../lib/three.module.min.js';
export function umgebung(r, o) { // o.boxen: [Farbe, Stärke, x, y, z, breit, hoch]
  const s = new THREE.Scene(), M = []; s.background = new THREE.Color(o.grund); for (const [f, k, x, y, z, w, h] of o.boxen) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(f).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); M.push(m); } const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, .025); p.dispose(); M.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); return t;
}
export const STUDIO = { grund: '#20262c', boxen: [['#ffffff', 9, -5, 5, 5, 3, 5], ['#cfe4ff', 5, 6, 3, 4, 1.4, 6], ['#ffd9a8', 4, 0, 8, -2, 7, 3], ['#7fb4ff', 3, -7, 1, -5, 2, 6], ['#ff9a5c', 3, 7, 1, -5, 2, 6], ['#39424a', 1, 0, -6, 0, 14, 14]] };
export class Licht {
  constructor(gfx, o) { this.g = gfx; const S = gfx.scene, G = this.grp = new THREE.Group(); this.env = umgebung(gfx.r, o.env || STUDIO); S.environment = this.env.texture; S.environmentIntensity = o.envI ?? .8; const h = new THREE.HemisphereLight(o.oben || '#dfeaff', o.unten || '#4a4038', o.hemi ?? .7); const k = this.haupt = new THREE.DirectionalLight(o.haupt || '#fff1dd', o.hauptI ?? 2.6); k.position.set(...(o.von || [-3.5, 8, 6])); k.castShadow = true; const q = gfx.q.schatten || 512; k.shadow.mapSize.set(q, q); const c = k.shadow.camera; c.left = -7; c.right = 7; c.top = 5; c.bottom = -2.5; c.near = 1; c.far = 22; k.shadow.bias = -.0006; k.shadow.normalBias = .03; k.shadow.radius = 5; G.add(h, k, k.target); this.kante = (o.kanten || [['#7fc4ff', 2.2, -6, 3.5, -5], ['#ffb070', 2.2, 6, 3.5, -5]]).map(([f, i, x, y, z]) => { const l = new THREE.DirectionalLight(f, i); l.position.set(x, y, z); G.add(l); return l; }); S.add(G); }
  folgt(x) { this.haupt.target.position.x = x * .6; this.haupt.position.x = (this.vx ??= this.haupt.position.x) + x * .6; }
  weg() { this.grp.removeFromParent(); this.haupt.shadow.map?.dispose(); this.env.dispose(); }
}
export const studio = (g) => new Licht(g, {});
