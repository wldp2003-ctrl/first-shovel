// 첫 삽 v15 — 근로자 눈높이(1.6m) 3D 위험 장면 (three.js). 단면 그림 대신 "현장에 서서 본 모습"
// makeScene3D(id, { on }) → { canvas, areas(), setOn(ids), render(), pairs(), dispose() } | null (WebGL 없으면 null → 그림으로)
//  - 위험마다 위험한 모습(bad) / 안전한 모습(good) 두 벌을 만들어 켜고 끈다 (무작위 출제, 비교 그림)
//  - areas(): 위험·함정 위치를 화면(400×300 좌표)에 투영 → 누를 곳 (반지름 30 = 휴대전화에서 지름 약 54px)
//  - pairs(): 위험마다 같은 장면을 가까이 찍은 두 장(위험 켬/끔) → dataURL
// 색은 css/tokens.css 토큰(그림 팔레트 --art-* 포함)에서만. 글자·로고·실존 인물 없음.
import * as Pr from './props3d.js';
import { loadKit, MODELS } from './materials.js';
import { makeWorker } from './models/worker.js';
import * as SF from './models/safety.js';
import { makeConstructionHoist, makeCage, makeEnclosureDoor } from './models/constructionHoist.js';
let THREE = null, KIT = null, RB = null;
// v18: 하나의 PBR 재질 세트(materials.js) + 하늘 HDRI 환경광 + 모서리 베벨 + CC0 모델(Kenney) + 코드 근로자(models/worker.js)
const tok = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888888';
export async function load3d() {
  if (!THREE) {
    const T = await import('../../vendor/three.module.js');
    try { RB = (await import('../../vendor/addons/geometries/RoundedBoxGeometry.js')).RoundedBoxGeometry; } catch { RB = null; }
    KIT = await loadKit(T); await KIT.preload(MODELS);
    THREE = T;
  }
  return THREE;
}
export function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }

/* ---------------- 재질 (캔버스 무늬) ---------------- */
const texCache = new Map();
function shade(hex, k) { const n = parseInt(hex.replace('#', ''), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
function canvasTex(key, draw, rep = 1) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d'), 256);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t); return t;
}
function texSpeckle(name) { return { pbr: '--' + name }; } // v18: 캔버스 점무늬 대신 PBR 재질 (흙·자갈·콘크리트)
function texSpeckleOld(name, rep, amount, spread) { return canvasTex(name + rep, (g, s) => { const hex = tok('--' + name); g.fillStyle = hex; g.fillRect(0, 0, s, s); for (let i = 0; i < amount; i++) { g.fillStyle = shade(hex, 1 + (Math.random() - 0.5) * spread * 2); const r = Math.random() * 4 + 0.6; g.fillRect(Math.random() * s, Math.random() * s, r, r); } for (let i = 0; i < 6; i++) { g.fillStyle = shade(hex, 0.93); g.globalAlpha = 0.25; g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 20 + Math.random() * 40, 0, 7); g.fill(); g.globalAlpha = 1; } }, rep); }
function texPlywood() { return { pbr: 'plywood' }; }
function texPlywoodOld(rep = 1) { return canvasTex('ply' + rep, (g, s) => { const hex = tok('--art-wood'); g.fillStyle = hex; g.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 3) { g.strokeStyle = shade(hex, 0.86 + Math.random() * 0.2); g.lineWidth = 1 + Math.random(); g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x / 30 + y) * 2); g.stroke(); } }, rep); }
function texStripes() { return canvasTex('stripes', (g, s) => { g.fillStyle = tok('--brand'); g.fillRect(0, 0, s, s); g.fillStyle = tok('--asphalt'); for (let k = -s; k < s * 2; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 32, 0); g.lineTo(k + 32 - s, s); g.lineTo(k - s, s); g.fill(); } }, 1); }
function texFacade(rep = 1) { return canvasTex('fac' + rep, (g, s) => { g.fillStyle = tok('--art-wall'); g.fillRect(0, 0, s, s); for (let y = 16; y < s; y += 64) for (let x = 12; x < s; x += 64) { g.fillStyle = tok('--art-concrete-dark'); g.fillRect(x - 3, y - 3, 46, 38); g.fillStyle = tok('--art-glass'); g.fillRect(x, y, 40, 32); g.fillStyle = shade(tok('--art-glass'), 1.12); g.fillRect(x + 2, y + 2, 14, 28); } }, rep); }
function texVest() { return canvasTex('vest', (g, s) => { g.fillStyle = tok('--vest'); g.fillRect(0, 0, s, s); g.fillStyle = tok('--art-wall'); g.fillRect(0, s * 0.42, s, s * 0.09); g.fillRect(0, s * 0.62, s, s * 0.09); }, 1); }
function texSky() { return canvasTex('sky', (g, s) => { const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, tok('--art-glass')); gr.addColorStop(0.75, tok('--art-sky')); gr.addColorStop(1, tok('--bg')); g.fillStyle = gr; g.fillRect(0, 0, s, s); }, 1); }

/* ---------------- 조립 도구 ---------------- */
function kit(root) {
  const mats = new Map();
  const M = (c, opt = {}) => KIT.mat(c, opt);
  const T = (map) => { if (map.pbr) return KIT.mat(map.pbr); const k = 'tex' + map.uuid; if (!mats.has(k)) { const m = new THREE.MeshStandardMaterial({ map, roughness: 0.6 }); m.userData.kind = 'paint'; mats.set(k, m); } return mats.get(k); }; // 캔버스 무늬(건물 창·줄무늬) = paint 의 무늬
  // 모서리 베벨: 작은 상자만 (큰 판은 그대로)
  const bgeo = (w, h, d) => (RB && Math.max(w, h, d) <= 4 && Math.min(w, h, d) >= 0.012 ? new RB(w, h, d, 2, Math.min(0.025, Math.min(w, h, d) * 0.25)) : new THREE.BoxGeometry(w, h, d));
  let cur = root;
  const put = (mesh, x, y, z, ry = 0) => { mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.castShadow = true; mesh.receiveShadow = true; cur.add(mesh); return mesh; };
  const K = {
    M, T, get cur() { return cur; },
    box: (w, h, d, m, x, y, z, ry) => put(new THREE.Mesh(bgeo(w, h, d), typeof m === 'string' ? M(m) : m), x, y + h / 2, z, ry),
    cyl: (r, h, m, x, y, z, seg = 10) => put(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), typeof m === 'string' ? M(m) : m), x, y + h / 2, z),
    rod: (a, b, r, m) => { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), len = A.distanceTo(Bv); const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), typeof m === 'string' ? M(m) : m); mesh.position.copy(A).add(Bv).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); mesh.castShadow = true; cur.add(mesh); return mesh; },
    cone: (r, h, m, x, y, z) => put(new THREE.Mesh(new THREE.ConeGeometry(r, h, 16), typeof m === 'string' ? M(m) : m), x, y + h / 2, z),
    // CC0 모델 (tools/import-cc0.mjs → assets/models/<name>.json). 없으면 null → 코드 모델로
    model: (name, x, y, z, ry = 0, s = 1) => { const parts = KIT.parts(name); if (!parts) return null; const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); for (const p of parts) { const m = new THREE.Mesh(p.geo, KIT.mat(p.key)); m.castShadow = true; m.receiveShadow = true; g.add(m); } cur.add(g); return g; },
    group: (fn, x = 0, y = 0, z = 0, ry = 0, rx = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0, 'YXZ'); const prev = cur; cur.add(g); cur = g; fn(); cur = prev; return g; },
    // v23: 흙더미(불규칙한 둔덕) — 반구를 늘리고 울퉁불퉁하게. 원뿔 흙더미는 실제와 달라 보여서
    mound: (rx, rz, h, m, x, y, z, seed = 1) => { const g = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const vx = P.getX(i), vy = P.getY(i), vz = P.getZ(i), a = Math.atan2(vz, vx); const n = 1 + 0.13 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 7 + seed * 2.3) + 0.05 * Math.sin(vy * 9 + a * 5 + seed); P.setXYZ(i, vx * rx * n, Math.pow(Math.max(vy, 0), 0.8) * h * (1 + 0.08 * Math.sin(a * 4 + seed * 1.7)), vz * rz * n); } g.computeVertexNormals(); return put(new THREE.Mesh(g, typeof m === 'string' ? M(m) : m), x, y, z); },
    // v23: 파낸 흙벽(거친 면) — 칸을 잘게 나눈 상자에 작은 요철
    rough: (w, h, d, m, x, y, z, amp = 0.05, seed = 1) => { const g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w * 6)), Math.max(2, Math.round(h * 6)), Math.max(1, Math.round(d * 6))); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const vx = P.getX(i), vy = P.getY(i), vz = P.getZ(i); const n = amp * (Math.sin(vx * 7.1 + seed) * Math.cos(vy * 5.3 + seed * 1.3) + 0.6 * Math.sin(vx * 17 + vy * 13 + vz * 11 + seed * 2)); P.setXYZ(i, vx + (w < d ? n : 0), vy, vz + (w >= d ? n : 0)); } g.computeVertexNormals(); return put(new THREE.Mesh(g, typeof m === 'string' ? M(m) : m), x, y + h / 2, z); },
  };
  return K;
}

/* ---------------- 사람 (키 1.7m) ---------------- */
// o: { helmet: true|false|'white', strap: true|false, vest: true, harness: false, shoes: 'boot'|'sneaker', pose: 'stand'|'walk'|'carry'|'crouch'|'lie'|'weld'|'flag'|'point'|'sit', ry, hair: false }
function person(K, x, z, o = {}, y = 0) {
  // v18: 코드 근로자 (보호구 부품 교체) — strap→chinStrap, shoes:'sneaker'→boots:false
  const w = { ...o, chinStrap: o.strap, boots: o.shoes !== 'sneaker' };
  // hookW: 죔줄 고리를 건 곳(장면 좌표) → 몸 기준 좌표로 바꿔 넘김 (안전대 + 죔줄 + 고리)
  if (o.hookW) { const g0 = makeWorker(THREE, KIT.mat, { ...w, harness: false }, RB); const v = new THREE.Vector3(o.hookW[0] - x, o.hookW[1] - y - g0.position.y, o.hookW[2] - z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -g0.rotation.y); w.harness = true; w.hook = [v.x, v.y, v.z]; g0.traverse((m) => m.geometry?.dispose()); }
  const g = makeWorker(THREE, KIT.mat, w, RB);
  g.position.set(x, y + g.position.y, z); K.cur.add(g); return g;
}

/* ---------------- 장면 공통 ---------------- */
function baseScene(K, scene, { ground = 'art-ground', size = 60, sky = true, hole = null } = {}) {
  const mat = K.T(texSpeckle(ground, size / 4, 2600, 0.1));
  const plane = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 3), Math.ceil((z1 - z0) / 3)), mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); return m; };
  const h = size / 2;
  let gr;
  if (!hole) gr = plane(-h, h, -h, h);
  else { const [x0, x1, z0, z1] = hole; gr = plane(-h, x0, -h, h); plane(x1, h, -h, h); plane(x0, x1, -h, z0); plane(x0, x1, z1, h); } // 구덩이 자리만 비움
  if (sky) scene.background = texSky();
  return gr;
}
// 위험 자리 하나: bad/good 두 벌을 그룹으로 만들어 둔다. anchor=null 이면 위험한 모습 물체의 경계 상자 중심으로 자동 (누를 곳이 물체 위에 오게, v16)
function hz(K, list, id, anchor, bad, good, close) {
  const gb = K.group(bad), gg = K.group(good); gg.visible = false;
  list[id] = { anchor, bad: gb, good: gg, close };
}

/* ---------------- v19 번호 표식: 상황 문장의 굵은 사물(①②…)이 그림 속 어디인지 (3D 위치, 굵은 말 순서대로) ---------------- */
// 두 모습(위험/안전)에 모두 있는 사물만 가리킨다 — 표식이 답을 알려 주지 않게. 위치가 화면 밖이면 그 표식은 빠짐
const MARKS = {
  '0-1': [[-2.4, 1.45, 0]], '0-2': [[-0.8, 1.38, 0.12], [-0.8, 1.82, 0]], '0-3': [[1.0, 0.08, 0.4]],
  '1-1': [[-2.8, 0.05, 2.0]], '1-2': [[1.5, 0.05, -7.95]], '1-3': [[7.8, 1.6, -7.7]], '1-4': [[-1.0, 0.08, 3.3]], '1-5': [[-5.6, 1.0, -4.6]],
  '2-4': [[4.7, 5.3, 0.7]], '2-5': [[-5.9, 0.45, 5.05]],
  '3-1': [[0, 4.85, -2]], '3-2': [[4.4, 8.0, -3]], '3-4': [[4.4, 1.9, 3.2]],
  '4-1': [[-4.2, 2.6, -1.6]], '4-2': [[3.2, 2.4, -6], [7.6, 2.6, -5]], '4-3': [[10.4, 1.3, -1.6]], '4-4': [[6.6, -0.6, 3.1]],
  '5-1': [[-3, 2.4, 1]], '5-5': [[-9.5, 1.4, 0.6]], '5-4': [[14.9, 3.4, -2], [9, 11.9, -7.5]],
  '6-1': [[-3.8, 1.2, -0.4]], '6-2': [[1.4, 0.1, 1.2]], '6-3': [[0.6, 0.55, 2.8]], '6-4': [[5, 1.1, -1.6]],
};

/* ---------------- 장면 7곳 (단위 m, y 위) ---------------- */
const SCENES = {
  // 0. 출근·TBM: 사무실 컨테이너 앞에 줄 선 4명
  tbm(K, H, S) {
    baseScene(K, K.scene, { ground: 'art-ground' });
    // v18: 컨테이너 사무실 2동 (CC0 몸체 + 코드 창·문) · 콘크리트 방호벽·경고등(CC0)
    Pr.container(K, -3.4, -4.6, 0); Pr.container(K, 2.8, -4.6, 0); Pr.jersey(K, 9.6, -6.3, 0.1); Pr.jersey(K, -9.8, -6.1, -0.1); Pr.warnLight(K, 8.5, -5.5);
    // v17: 지도(site3d)와 같은 소품 — TBM 게시판, 보호구 표지, 식수대, 가림막, 자재, 콘 (props3d.js). 사람 앞(가운데)은 비워 둠
    Pr.board(K, 3.9, -1.7, -0.35); Pr.sign(K, -4.3, -1.6, 'mandatory', 0.25); Pr.sign(K, 5.6, -2.6, 'caution', -0.4);
    Pr.water(K, -4.8, 0.3); Pr.toilet(K, 7.2, -4.6, -0.3); Pr.extinguisher(K, 2.9, -2.2);
    Pr.fence(K, -12, -8, 12, -8); Pr.pallet(K, -5.6, -2.8, 0.3); Pr.rebar(K, 4.2, 1.4, -0.5, 2.6); Pr.lumber(K, -3.6, 1.7, 0.35);
    for (const [x, z] of [[-2.7, 2.6], [2.9, 2.5], [-4.6, 1.2]]) Pr.cone(K, x, z); Pr.barrow(K, 6.0, -0.6, 2.4);
    for (const [x, c] of [[-6, '--art-concrete'], [7, '--art-wall']]) K.box(4, 6, 4, K.T(texFacade(2)), x, 0, -14);
    Pr.towerCrane(K, -11, -16, 0.6, 18, 14, 9, 8);
    hz(K, H, '0-1', [-2.4, 1.62, 0], () => person(K, -2.4, 0, { helmet: false }), () => person(K, -2.4, 0, {}), { pos: [-2.2, 1.75, 1.9], look: [-2.4, 1.35, 0] });
    hz(K, H, '0-2', [-0.8, 1.62, 0], () => person(K, -0.8, 0, { strap: false }), () => person(K, -0.8, 0, {}), { pos: [-0.8, 1.7, 1.1], look: [-0.8, 1.6, 0] });
    hz(K, H, '0-3', [0.8, 0.12, 0], () => person(K, 0.8, 0, { shoes: 'sneaker' }), () => person(K, 0.8, 0, {}), { pos: [0.8, 0.7, 1.6], look: [0.8, 0.2, 0] });
    person(K, 2.4, 0, { helmet: 'white', pose: 'point', ry: -0.3 }); S['0-s1'] = [2.4, 1.2, 0];
    // 바닥의 철근 토막·못 박힌 각재 — 안전화를 신어야 하는 이유가 보이게 (v16)
    K.rod([0.5, 0.03, 0.45], [1.3, 0.03, 0.75], 0.02, '--art-rebar'); K.box(0.9, 0.06, 0.12, K.T(texPlywood()), 1.0, 0, 0.35, 0.4); for (let i = 0; i < 3; i++) K.cyl(0.006, 0.07, '--art-steel', 0.75 + i * 0.22, 0.06, 0.27 + i * 0.09);
    return { cam: [0, 1.7, 6.3], look: [0, 0.95, -0.8], fov: 58 };
  },
  // 1. 골조 층 바닥: 3층 슬래브 위에 서서 앞을 봄. 앞쪽 끝 아래로 땅이 보임
  floor(K, H, S) {
    const gnd = baseScene(K, K.scene, { ground: 'art-grass', size: 120 });
    gnd.position.y = -9;
    const con = K.T(texSpeckle('art-concrete', 4, 2600, 0.12));
    // 슬래브 (18×14) — v18: 1-1 개구부 자리(1.3×1.3)를 실제로 비워 둠 → 구멍 아래로 땅이 보임
    K.box(18, 0.3, 9.35, con, 0, -0.3, -3.325); K.box(18, 0.3, 3.35, con, 0, -0.3, 4.325); K.box(5.55, 0.3, 1.3, con, -6.225, -0.3, 2.0); K.box(11.15, 0.3, 1.3, con, 3.425, -0.3, 2.0);
    for (const [x, z] of [[-8, -7], [8, -7], [-8, 5], [8, 5], [0, -7], [0, 5]]) K.box(0.5, 9, 0.5, '--art-concrete-dark', x, -9.3, z);
    for (const [x, z] of [[-8, -7], [8, -7], [0, -7], [-8, 5]]) K.box(0.5, 2.6, 0.5, '--art-concrete-dark', x, 0, z); // 위층 기둥
    SF.guardrail(K, [-9, -8], [-9, 6]); SF.guardrail(K, [9, -8], [9, 6]); // v18 코드 안전난간 (models/safety.js)
    K.box(14, 0.06, 0.5, '--bg', -2, 0, 3.3); // 통로 표시
    for (const [x, z] of [[-18, -26], [14, -30], [-4, -34]]) K.box(7, 14, 7, K.T(texFacade(3)), x, -9, z);
    K.rod([3, 9, -10], [3, 4.2, -10], 0.02, '--asphalt'); K.box(0.3, 0.3, 0.3, '--asphalt', 3, 3.9, -10);
    // 1-1: 구멍은 같고 덮개(노랑·검정 표시)만 바꿈
    hz(K, H, '1-1', [-2.8, 0.02, 2.0], () => SF.opening(K, -2.8, 2.0, 1.3, 1.3, { cover: false }), () => SF.opening(K, -2.8, 2.0, 1.3, 1.3, { cover: true, mesh: true }), { pos: [-2.0, 1.6, 4.8], look: [-2.8, 0, 2.0] });
    // 1-2: 사람은 같고 안전난간(상부·중간 난간대 + 발끝막이판)만 바꿈
    hz(K, H, '1-2', [1.5, 0.9, -7.4], () => person(K, 1.5, -7.35, { ry: Math.PI, pose: 'point' }), () => { SF.guardrail(K, [-3, -7.9], [6, -7.9]); person(K, 1.5, -7.35, { ry: Math.PI, pose: 'point' }); }, { pos: [3.1, 1.6, -4.9], look: [1.4, 0.8, -7.7] });
    // v23.4 1-3: 난간이 없는 슬래브 끝을 따라 수평 생명줄(노란 지지대 2개, 바닥에 고정) — 아래로 3층 높이가 보이게 가까이 찍음
    //  위험 = 안전대는 찼지만 고리를 안 걸고 걸음(죔줄이 허리에 늘어짐) / 안전 = 고리를 생명줄에 걸고 걸음 (기본서 51쪽: 안전대 부착설비 설치, 안전대 걸고 이동 · 안전보건규칙 제44조)
    K.rod([3.4, 1.6, -7.7], [8.7, 1.6, -7.7], 0.016, '--art-steel'); for (const x of [3.4, 8.7]) { K.box(0.12, 1.66, 0.12, 'paint:--pbr-yellow', x, 0, -7.7); K.box(0.45, 0.04, 0.45, '--art-steel', x, 0, -7.7); }
    hz(K, H, '1-3', null, () => person(K, 6.6, -7.1, { pose: 'carry', ry: Math.PI / 2, harness: true, hookLoose: true }), () => person(K, 6.6, -7.1, { pose: 'carry', ry: Math.PI / 2, hookW: [6.3, 1.6, -7.7] }), { pos: [4.0, 2.2, -2.6], look: [7.0, -0.9, -9.6] });
    hz(K, H, '1-4', [1.0, 0.35, 3.2], () => { K.box(2.4, 0.18, 1.2, K.T(texPlywood()), 1.2, 0, 3.3, 0.2); K.box(2.4, 0.18, 1.2, K.T(texPlywood()), 1.3, 0.18, 3.2, -0.1); for (let i = 0; i < 4; i++) K.rod([0, 0.42, 2.6 + i * 0.12], [2.6, 0.42, 3.4 + i * 0.12], 0.03, '--art-steel'); person(K, -1.2, 3.3, { pose: 'carry', ry: Math.PI / 2 }); },
      () => { K.box(2.4, 0.18, 1.2, K.T(texPlywood()), 3.4, 0, 4.7); K.box(2.4, 0.18, 1.2, K.T(texPlywood()), 3.4, 0.18, 4.7); person(K, -1.2, 3.3, { pose: 'carry', ry: Math.PI / 2 }); }, { pos: [-0.4, 2.0, 7.2], look: [1.2, 0.3, 3.4] });
    hz(K, H, '1-5', [-5.6, 0.9, -4.6], () => { for (let i = 0; i < 6; i++) K.cyl(0.02, 1.3, '--art-rebar', -6 + (i % 3) * 0.35, 0, -4.8 + Math.floor(i / 3) * 0.35); },
      () => { for (let i = 0; i < 6; i++) { K.cyl(0.02, 1.25, '--art-rebar', -6 + (i % 3) * 0.35, 0, -4.8 + Math.floor(i / 3) * 0.35); K.cyl(0.06, 0.1, '--vest', -6 + (i % 3) * 0.35, 1.24, -4.8 + Math.floor(i / 3) * 0.35); } }, { pos: [-4.6, 1.5, -2.6], look: [-5.6, 0.9, -4.6] });
    SF.opening(K, 4.6, 0.6, 1.2, 1.2, { cover: true, coverMat: K.T(texStripes()) }); S['1-s1'] = [4.6, 0.03, 0.6];
    // v17 지도와 같은 소품 (위험 자리는 비움)
    Pr.rebar(K, -6.6, 0.8, 0.3, 3); Pr.pallet(K, -6.9, -2.2, 0.2); Pr.pipes(K, 6.8, 3.4, 0.2); Pr.drum(K, 7.6, -1.4, '--mandatory'); Pr.cone(K, 6.2, 1.8);
    K.group(() => Pr.towerCrane(K, 0, 0, 0.5, 26, 14, 8, 14), -18, -9, -24); K.group(() => Pr.mixer(K, 0, 0, 0.4), 10, -9, -16);
    return { cam: [0, 1.6, 7.5], look: [0, 0.2, -3.4], fov: 56 };
  },
  // 2. 외부 비계·고소작업대: 땅에서 건물 외벽 쪽을 올려다봄
  scaffold(K, H, S) {
    baseScene(K, K.scene, { ground: 'art-ground' });
    K.box(24, 13, 3, K.T(texFacade(3)), 0, 0, -3.5);
    // v18 시스템 비계 코드 모델: 4칸(2.4m) × 3단(2.4·4.8·7.2), 바깥쪽 안전난간. 2-1 자리(가운데 칸 2단) 발판만 위험/안전으로 바꿈
    const SC = { n: 4, bayW: 2.4, depth: 1.2, lifts: [2.4, 4.8, 7.2], skip: [[2, 1]] };
    SF.systemScaffold(K, -8, -1.7, SC);
    hz(K, H, '2-1', [-2, 4.85, -1.1], () => person(K, -0.2, -1.1, { ry: -1.2, pose: 'carry' }, 4.845), () => { SF.deck(K, -8, -1.7, 2, 4.8, 2.4, 1.2); person(K, -0.2, -1.1, { ry: -1.2, pose: 'carry' }, 4.845); }, { pos: [-5.6, 6.45, -1.05], look: [-1.0, 4.55, -1.15], marks: [[-3.5, 4.87, -1.35]], diff: [-2.0, 4.85, -1.1] });
    hz(K, H, '2-2', null, () => person(K, -6.6, -1.1, { ry: 0.2 }, 7.245), () => person(K, -6.6, -1.1, { ry: 0.2, hookW: [-6.3, 8.25, -0.47] }, 7.245), { pos: [-5.6, 8.8, 2.0], look: [-6.6, 8.1, -1.1], marks: [[-6.6, 7.95, -1.1]] });
    person(K, 0.6, -1.1, { pose: 'crouch', hookW: [0.85, 3.45, -0.47] }, 2.445); S['2-s1'] = [0.6, 3.1, -1.1];
    Pr.pipes(K, 10.6, 6.2, 0.1); Pr.cone(K, 9.0, 5.6); Pr.sign(K, -10.8, 0.8, 'mandatory', 0.4); Pr.plywood(K, 9.4, 4.0, -0.3); Pr.barrow(K, 11.8, 4.2, 0.6); // v19: 2-3 구도 앞을 비움 Pr.container(K, 13, -0.6, -0.2);
    hz(K, H, '2-3', null, () => person(K, -3.6, 0.4, { pose: 'walk', ry: 1.4 }), () => { person(K, -6.6, 3.4, { pose: 'walk', ry: 1.4 }); for (let x = -8; x <= 1.6; x += 1.2) K.cone(0.16, 0.5, '--vest', x, 0, 0.8); K.rod([-8, 0.45, 0.8], [1.6, 0.45, 0.8], 0.015, '--danger'); }, { pos: [-2.0, 1.55, 3.3], look: [-3.8, 2.3, 0.1], marks: [[-4.6, 3.0, -0.5]], focus: [-3.7, 1.9, -0.1], fr: 1.5, diff: [-3.6, 1.2, 0.4] });
    // 고소작업대
    K.group(() => { K.box(2.6, 0.6, 1.4, '--vest', 6.6, 0.25, 0.8); for (const [x, z] of [[5.6, 0.2], [7.6, 0.2], [5.6, 1.4], [7.6, 1.4]]) K.cyl(0.22, 0.2, '--asphalt', x, 0.05, z);
    K.rod([6.6, 0.8, 0.8], [6.1, 4.8, 0.2], 0.12, '--art-steel'); K.box(1.6, 0.1, 1, '--art-steel', 6.1, 4.8, 0.2);
    for (const [x, z] of [[5.3, -0.3], [6.9, -0.3], [5.3, 0.7], [6.9, 0.7]]) K.box(0.05, 1.1, 0.05, '--art-helmet', x, 4.9, z); K.box(1.6, 0.05, 1, '--art-helmet', 6.1, 5.95, 0.2); }, -1.4, 0, 0);
    hz(K, H, '2-4', null, () => person(K, 4.7, 0.2, { ry: -0.4 }, 4.9), () => person(K, 4.7, 0.2, { ry: -0.4, hookW: [4.0, 5.97, -0.3] }, 4.9), { pos: [3.8, 6.5, 2.3], look: [4.7, 5.7, 0.2] });
    // 이동식 비계 (코드): 아웃트리거는 두 모습 모두, 바퀴 잠금(브레이크 + 고임목)만 바꿈
    const tower = (locked) => { SF.mobileTower(K, -5.9, 4.4, { locked, h: 3.65 }); person(K, -5.9, 4.4, {}, 3.7); };
    hz(K, H, '2-5', [-5.9, 0.4, 4.4], () => tower(false), () => tower(true), { pos: [-4.7, 0.9, 6.5], look: [-5.9, 0.25, 4.4] });
    return { cam: [-1.2, 1.6, 11.5], look: [-1.2, 4.0, -1], fov: 62 };
  },
  // 3. 양중·크레인·리프트
  // v21 시험 전용(교육 장면에 없음): 전이 문항 3개 — 같은 위험 종류를 다른 장소·물체로. 사전·사후 그림 점검에만 쓰고 7구역에는 넣지 않는다
  //  x-1 개구부(1-1과 같은 종류, 다른 층·작은 구멍·자재 든 사람) · x-2 안전대(2-2 비계 → 철골 보) · x-3 매단 짐(3-1 철근 묶음 → 파이프 묶음)
  xfer(K, H, S) {
    const gnd = baseScene(K, K.scene, { ground: 'art-ground', size: 90 }); gnd.position.y = -3.2;
    const con = K.T(texSpeckle('art-concrete', 4, 2600, 0.12));
    // 2층 슬래브(위면 y=0), x-1 구멍 자리(1.0×1.0, 중심 -3, 2)만 비움
    K.box(30, 0.3, 16.5, con, 0, -0.3, -6.75); K.box(30, 0.3, 5.5, con, 0, -0.3, 5.25); K.box(11.5, 0.3, 1, con, -9.25, -0.3, 2); K.box(17.5, 0.3, 1, con, 6.25, -0.3, 2);
    for (const [x, z] of [[-14, -14], [14, -14], [-14, 7], [14, 7]]) K.box(0.5, 3.2, 0.5, '--art-concrete-dark', x, -3.2, z);
    SF.guardrail(K, [-15, 8], [15, 8]); SF.guardrail(K, [-15, -15], [-15, 8]);
    Pr.pallet(K, -7, -2, 0.3); Pr.lumber(K, 9, 3, -0.4); Pr.plywood(K, -9, 5, 0.2, 4); Pr.cone(K, 2.5, 5);
    for (const [x, c] of [[-8, '--art-wall'], [6, '--art-concrete']]) K.box(5, 7, 4, K.T(texFacade(2)), x, -3.2, -24);
    // x-1 구멍: 자재를 든 사람이 구멍 쪽으로 걸어옴(두 모습 모두)
    person(K, -3.1, 4.3, { pose: 'carry', ry: Math.PI });
    hz(K, H, 'x-1', [-3, 0.02, 2], () => SF.opening(K, -3, 2, 1.0, 1.0, { cover: false }), () => SF.opening(K, -3, 2, 1.0, 1.0, { cover: true, mesh: true }), { pos: [-1.3, 2.9, 7.2], look: [-3, 0.4, 2.6] });
    // x-2 철골 보(위면 y=3.5) 위에서 일하는 사람 · 생명줄은 두 모습 모두
    for (const x of [3.6, 8.4]) K.box(0.35, 3.5, 0.35, '--art-steel', x, 0, -4);
    K.box(5.2, 0.3, 0.3, '--art-steel', 6, 3.2, -4); K.rod([3.6, 5.1, -4.25], [8.4, 5.1, -4.25], 0.02, '--asphalt');
    for (const x of [3.6, 8.4]) K.rod([x, 3.5, -4.25], [x, 5.2, -4.25], 0.04, '--art-steel');
    hz(K, H, 'x-2', null, () => person(K, 6, -4, { ry: 0.4, pose: 'point' }, 3.5), () => person(K, 6, -4, { ry: 0.4, pose: 'point', hookW: [6.2, 5.1, -4.25] }, 3.5), { pos: [4.9, 4.7, -1.6], look: [6, 4.3, -4], marks: [[6, 3.4, -4]] });
    // x-3 매단 파이프 묶음 + 아래 통행
    Pr.towerCrane(K, 11, -13, 0, 17, 0, 0, 0);
    K.rod([0, 19, -8], [0, 5.6, -8], 0.02, '--asphalt'); K.box(0.36, 0.36, 0.36, '--asphalt', 0, 5.3, -8);
    K.rod([0, 5.3, -8], [-1.3, 4.7, -8], 0.015, '--asphalt'); K.rod([0, 5.3, -8], [1.3, 4.7, -8], 0.015, '--asphalt');
    K.group(() => Pr.pipes(K, 0, 0, 0), 0, 4.45, -8);
    hz(K, H, 'x-3', null, () => person(K, 0.2, -7.8, { pose: 'walk', ry: 1.5 }), () => { person(K, 2.9, -5.7, { pose: 'walk', ry: 1.5 }); for (let a = 0; a < 6.28; a += 0.7) K.cone(0.16, 0.5, '--vest', Math.cos(a) * 2.3, 0, -8 + Math.sin(a) * 2.3); }, { pos: [1.4, 1.7, -1.6], look: [0.6, 2.5, -8] });
    return { cam: [0, 6, 12], look: [0, 1, -3], fov: 56 };
  },
  // v22.2 용어 카드용 그림(교육 장면 아님): 맞는 자유 라이선스 사진을 못 찾은 말을 국내 현장 모습을 보고 3D로 — tools/render-xfer.mjs 가 assets/terms/ 로 저장
  termart(K, H, S) {
    const gnd = baseScene(K, K.scene, { ground: 'art-concrete', size: 70, hole: [-3.6, -2.4, -0.6, 0.6] });
    // 개구부: 슬래브에 뚫린 구멍(왼쪽) + 같은 크기 구멍을 주황 철망 덮개로 덮은 모습(오른쪽)
    K.box(1.2, 2.5, 1.2, '--art-dark', -3.0, -2.6, 0); SF.opening(K, -3.0, 0, 1.2, 1.2, { cover: false });
    SF.opening(K, -0.6, 0.2, 1.2, 1.2, { cover: true, mesh: true });
    Pr.lumber(K, -5.4, -2.2, 0.3); Pr.cone(K, 1.4, 1.6);
    hz(K, H, 't-opening', [-1.8, 0, 0], () => {}, () => {}, { pos: [-1.6, 2.2, 3.1], look: [-1.8, 0, 0] });
    // 이동식 비계: 2단 틀비계 + 위에서 일하는 사람
    SF.mobileTower(K, 8, -1, { locked: true, h: 3.65, ry: 0.35 }); person(K, 8, -1, { ry: 0.6 }, 3.7);
    K.box(10, 6, 0.3, '--art-wall', 8, 0, -3.2);
    hz(K, H, 't-mobile', [8, 2, -1], () => {}, () => {}, { pos: [11.6, 2.8, 5.8], look: [8.0, 2.25, -1] });
    return { cam: [3, 4, 10], look: [3, 0, 0], fov: 56 };
  },
  lifting(K, H, S) {
    baseScene(K, K.scene, { ground: 'art-ground' });
    // v19.1: 짓고 있는 건물 골조 (슬래브 3m 간격, 앞면 z=-3) — 리프트가 붙을 층과 슬래브 끝이 보이게
    const con = K.T(texSpeckle('art-concrete'));
    for (const y of [3, 6, 9, 12, 15]) K.box(12, 0.25, 6, con, -7, y - 0.25, -6);
    for (const x of [-12.8, -7, -1.2]) for (const z of [-3.2, -8.8]) K.box(0.45, 15, 0.45, '--art-concrete-dark', x, 0, z); // 기둥은 리프트 발판을 피해서
    K.box(12, 15, 0.2, K.T(texFacade(3)), -7, 0, -9.0); // 뒤쪽 외벽
    // 타워크레인 (v18 CC0 모델, 지브 아랫면 약 21.6m): 기둥 (8.3, -3.9), 지브가 두 짐 (0,-2)·(4.4,-3) 위를 지남
    Pr.towerCrane(K, 8.3, -3.9, -2.918, 22.3, 0, 0, 0);
    // 매단 짐 + 아래 통행
    K.rod([0, 21.6, -2], [0, 6.2, -2], 0.02, '--asphalt'); K.box(0.4, 0.4, 0.4, '--asphalt', 0, 5.9, -2);
    K.rod([0, 5.9, -2], [-0.9, 4.9, -2], 0.015, '--asphalt'); K.rod([0, 5.9, -2], [0.9, 4.9, -2], 0.015, '--asphalt');
    for (let i = 0; i < 5; i++) K.rod([-1.1, 4.75 + i * 0.07, -2.2 + i * 0.1], [1.1, 4.75 + i * 0.07, -2.2 + i * 0.1], 0.03, '--art-rebar');
    hz(K, H, '3-1', null, () => person(K, 0, -1.8, { pose: 'walk', ry: 1.5 }), () => { person(K, 3.8, 0.8, { pose: 'walk', ry: 1.5 }); for (let a = 0; a < 6.28; a += 0.7) K.cone(0.16, 0.5, '--vest', Math.cos(a) * 2.2, 0, -2 + Math.sin(a) * 2.2); }, { pos: [0.5, 1.3, 6.4], look: [-0.2, 2.75, -1.9] });
    hz(K, H, '3-2', [4.4, 8.6, -3], () => { K.rod([4.4, 21.6, -3], [4.4, 9.5, -3], 0.02, '--asphalt'); K.rod([4.4, 9.5, -3], [3.6, 8.4, -3], 0.015, '--asphalt'); K.box(2.4, 0.4, 0.6, K.T(texPlywood()), 4.4, 7.7, -3).rotation.z = -0.6; },
      () => { K.rod([4.4, 21.6, -3], [4.4, 9.8, -3], 0.02, '--asphalt'); K.rod([4.4, 9.8, -3], [3.5, 8.6, -3], 0.015, '--asphalt'); K.rod([4.4, 9.8, -3], [5.3, 8.6, -3], 0.015, '--asphalt'); K.box(2.4, 0.4, 0.6, K.T(texPlywood()), 4.4, 8.3, -3); }, { pos: [3, 9.6, 2], look: [4.4, 8.6, -3] });
    // 건설용 리프트 (v19.1 랙앤피니언식, models/constructionHoist.js): 마스트 x=-7, 건물 앞면 z=-3. 오른쪽 운반구가 3-3 의 대상
    const HO = { floors: [3, 6, 9, 12], top: 16.5, bridge: 1.2 };
    const hoist = makeConstructionHoist(THREE, KIT.mat, { ...HO, cages: [null, null], gates: { '1:1': true, '-1:0': true } }, RB); hoist.position.set(-7, 0, -3); K.cur.add(hoist);
    // 슬래브 끝 안전난간 (리프트 발판 자리만 비움) — 장면의 판단 대상은 리프트 출입문 하나
    for (const y of [3, 6, 9, 12]) { SF.guardrail(K, [-12.9, -2.95], [-10.1, -2.95], {}, y); SF.guardrail(K, [-7.8, -2.95], [-6.2, -2.95], {}, y); SF.guardrail(K, [-3.9, -2.95], [-1.1, -2.95], {}, y); }
    const hu = hoist.userData, cageX = -7 + hu.cx(1), cageZ = -3 + hu.cageZ;
    const cageAt = (y, frontOpen = false) => { const c = makeCage(THREE, KIT.mat, { side: -1, frontOpen }, RB); c.position.set(cageX, y, cageZ); K.cur.add(c); K.rod([cageX + 0.6, y - 0.3, cageZ + 0.5], [cageX + 0.6, 0.7, cageZ + 0.55], 0.028, 'rubber'); return c; }; // 운반구 + 아래로 늘어진 전원 케이블
    // 3-3: 3층(슬래브 6m) 출입문은 열려 있고 근로자가 손수레를 밀고 다가감 — 위험: 운반구는 한 층 위(9m, 바닥과 케이블이 빈 승강로 위로 보임) / 안전: 운반구가 이 층에 도착(문 열림)
    person(K, cageX - 0.95, -3.95, { pose: 'walk', ry: 0.05 }, 6); K.group(() => Pr.barrow(K, 0, 0, 0.05), cageX - 0.9, 6, -2.8);
    hz(K, H, '3-3', [cageX, 7.0, -1.8], () => cageAt(9), () => cageAt(6, true), { pos: [cageX + 0.3, 7.7, -6.1], look: [cageX + 0.05, 7.1, -1.8], marks: [[cageX, 8.3, -1.8]] });
    // 3-5 과적재: 왼쪽 운반구가 2층(슬래브 3m)에 도착, 앞문(경사로)이 내려와 있음. 위험: 시멘트 포대를 지붕 가까이까지 가득 / 안전: 팔레트 하나
    const LX = -7 + hu.cx(-1);
    { const c = makeCage(THREE, KIT.mat, { side: 1, frontOpen: true }, RB); c.position.set(LX, 3, cageZ); K.cur.add(c); K.rod([LX - 0.6, 2.7, cageZ + 0.5], [LX - 0.6, 0.7, cageZ + 0.55], 0.028, 'rubber'); }
    const bags = (x, z, n) => { K.box(1.0, 0.14, 0.9, '--art-wood', x, 3, z); for (let k = 0; k < n; k++) for (const dx of [-0.24, 0.24]) K.box(0.46, 0.15, 0.86, '--art-wall', x + dx, 3.14 + k * 0.155, z); };
    person(K, LX - 0.8, -3.75, { pose: 'stand', ry: 0.15 }, 3);
    hz(K, H, '3-5', [LX, 4.2, cageZ], () => { for (const dx of [-0.95, 0.15, 1.05]) bags(LX + dx, cageZ + 0.05, 11); }, () => bags(LX, cageZ + 0.05, 3),
      { pos: [LX + 0.55, 4.6, -6.0], look: [LX, 4.0, cageZ], marks: [[LX + 1.1, 5.35, cageZ - 0.7]], diff: [LX, 4.3, cageZ] });
    // 3-6 하부 방호울: 위험: 방호울 문이 열려 있고 근로자가 운반구 아래(완충기 옆)에 들어가 서 있음 / 안전: 문 닫힘, 근로자는 울 밖
    const ED = hu.encDoor, edX = -7 + ED.x0 + 0.04, edZ = -3 + ED.z; hoist.getObjectByName('base_enclosure_door').visible = false;
    const door = (open) => { const d = makeEnclosureDoor(THREE, KIT.mat, { w: ED.w, h: ED.h, open }, RB); d.position.set(edX, 0.05, edZ); K.cur.add(d); };
    hz(K, H, '3-6', [LX + 0.4, 1.0, cageZ + 0.1], () => { door(true); person(K, LX + 0.5, cageZ + 0.15, { pose: 'stand', ry: 0.4 }); }, () => { door(false); person(K, edX + 2.6, edZ + 1.5, { pose: 'stand', ry: 0.4 }); },
      { pos: [-6.2, 1.6, 5.2], look: [-7.9, 1.2, -0.6], marks: [[-9.6, 1.4, edZ]], diff: [LX + 0.5, 1.0, cageZ + 0.15] });
    // 지게차
    const fork = () => { K.box(1.2, 0.9, 2, '--vest', 4.4, 0.35, 3.2); K.box(1.1, 1.2, 0.9, '--asphalt-2', 4.4, 1.25, 3.6); K.box(0.08, 2.2, 0.08, '--art-steel', 4.0, 0.2, 2.1); K.box(0.08, 2.2, 0.08, '--art-steel', 4.8, 0.2, 2.1); K.box(1, 0.06, 1, '--art-steel', 4.4, 0.35, 1.6); K.box(1, 0.6, 1, K.T(texPlywood()), 4.4, 0.42, 1.6); for (const [x, z] of [[3.8, 2.6], [5, 2.6], [3.8, 3.9], [5, 3.9]]) K.cyl(0.28, 0.25, '--asphalt', x, 0.05, z); };
    hz(K, H, '3-4', [4.4, 1.1, 2.6], () => { fork(); person(K, 2.6, 2.2, { pose: 'walk', ry: -1.5 }); }, () => { fork(); person(K, 2.4, 3.6, { pose: 'flag', ry: 1.2 }); }, { pos: [3.2, 2.2, 7], look: [4.4, 0.9, 2.6] });
    person(K, -2.2, 7.4, { pose: 'flag', ry: 0.4 }); S['3-s1'] = [-2.2, 1.2, 7.4];
    Pr.pallet(K, -2.2, 4.2, 0.2); Pr.lumber(K, -3.4, 5.6, 0.1); Pr.rebar(K, 7.8, 5.2, 0.4, 3); Pr.sign(K, -8.6, 3.4, 'caution', 0.4); Pr.drum(K, 7.4, -1.6, '--art-steel'); Pr.drum(K, 8.1, -1.1, '--art-steel'); Pr.fence(K, -14, -10, 14, -10);
    return { cam: [-1.5, 1.6, 11], look: [-1.5, 4.2, -2], fov: 66 };
  },
  // 4. 장비·토공사
  equip(K, H, S) {
    baseScene(K, K.scene, { ground: 'art-dirt', hole: [3.0, 10.0, 2.4, 3.8] }); // v22: 오른쪽 앞에 하수관을 묻는 좁고 긴 구덩이(도랑, 깊이 2m)
    // v18: 굴착기(CC0, Iacox)·덤프트럭(CC0, Majadroid) — props3d 의 excavator()·dump()
    Pr.excavator(K, -4.2, -1.6, 0.4 + Math.PI); K.group(() => { for (let a = -1.2; a <= 1.4; a += 0.2) K.box(0.25, 0.04, 0.08, '--danger', Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6); }, -4.2, 0.02, -1.6);
    hz(K, H, '4-1', null, () => person(K, -1.4, -0.3, { ry: 0.5 }), () => { person(K, 0.9, 2.2, { pose: 'flag', ry: 0.5 }); for (let a = -1.2; a <= 1.4; a += 0.4) K.cone(0.16, 0.5, '--vest', -4.2 + Math.cos(a) * 5, 0, -1.6 + Math.sin(a) * 5); }, { pos: [0.6, 2.4, 3.6], look: [-2.2, 1.0, -0.8] });
    // 덤프(세로) 와 굴착기(세로, 팔은 뒤쪽) 사이 좁은 틈 — 4-2 사람이 그 틈에 섬 (앞 카메라에서 보이게)
    Pr.dump(K, 3.2, -6, Math.PI / 2); Pr.excavator(K, 7.6, -5.0, -Math.PI / 2, 0, 0.8);
    hz(K, H, '4-2', null, () => person(K, 5.6, -4.4, { ry: 0.3 }), () => person(K, 2.6, 4.8, { pose: 'flag', ry: 0.3 }), { pos: [5.6, 2.6, 2.4], look: [5.6, 1.0, -4.6] });
    const roller = () => K.group(() => { K.box(1.8, 0.9, 1.4, '--art-helmet', 0.6, 0.55, 0); K.cyl(0.6, 1.4, '--art-steel', -0.9, 0, 0).rotation.x = Math.PI / 2; K.box(0.9, 0.9, 1, '--asphalt-2', 0.8, 1.45, 0); for (const zz of [-0.7, 0.7]) K.cyl(0.5, 0.3, '--asphalt', 1.2, 0.0, zz).rotation.x = Math.PI / 2; }, 10.4, 0, -1.6, Math.PI / 2);
    roller();
    // v22 4-3: 롤러가 후진하고 유도자(깃발)가 멈추라고 신호 — 두 모습 모두 같음. 위험 = 빗자루 든 근로자가 신호를 무시하고 롤러 바로 뒤를 가로지름 /
    //  안전 = 같은 근로자가 원뿔 밖 유도자 옆에서 기다림 (도로 포장 중 청소하던 근로자가 후진 롤러에 치인 사고 — 기본서 PDF 62쪽 도로 포장 작업, 67쪽 사례)
    for (const [cx, cz] of [[8.6, 0.7], [9.8, 1.0], [11.2, 1.0], [12.3, 0.7]]) K.cone(0.16, 0.5, '--vest', cx, 0, cz);
    K.box(0.22, 0.14, 0.22, K.M('--caution', { emissive: '--caution', glow: 1.0 }), 10.9, 2.35, -1.6); // 후진 경광등
    person(K, 12.9, 2.0, { pose: 'flag', ry: -0.9 });
    const broom = (bx, bz, r) => K.group(() => { K.rod([0.28, 1.0, 0.1], [0.55, 0.06, 0.42], 0.022, '--art-wood'); K.box(0.5, 0.08, 0.12, '--art-dark', 0.56, 0, 0.44, 0.5); }, bx, 0, bz, r);
    hz(K, H, '4-3', null, () => { person(K, 10.3, 0.2, { pose: 'walk', ry: Math.PI / 2 }); broom(10.3, 0.2, Math.PI / 2); },
      () => { person(K, 13.9, 3.1, { ry: -0.5 }); broom(13.9, 3.1, -0.5); }, { pos: [7.4, 2.4, 6.2], look: [11.2, 0.8, 0.2] });
    // v23 4-4: 하수관을 묻을 도랑(깊이 2m, 폭 1.4m) 바닥을 삽으로 고르는 사람 — 공단 재해사례(2020.10 대구 달성 오수관로: "터파기 바닥면 고르기 작업 중 … 사면의 토사가 붕괴")·기본서 62쪽.
    //  관 연결은 배관공 일이지만 바닥 고르기·정리는 처음 온 사람(보통인부)도 맡는 일. 위험 = 흙막이 없이 수직으로 판 벽 + 벽의 금 + 벽 바로 위 흙더미 / 안전 = 흙막이(강판·띠장·버팀보), 흙더미는 멀리, 사다리·난간
    const D = 2.0, X0 = 3.0, X1 = 10.0, Z0 = 2.4, Z1 = 3.8, ZM = (Z0 + Z1) / 2, XM = (X0 + X1) / 2, dirt = K.T(texSpeckle('art-dirt', 1, 2200, 0.2));
    K.box(X1 - X0, 0.05, Z1 - Z0, '--art-dirt-dark', XM, -D, ZM); K.box(X1 - X0 - 0.4, 0.12, 0.8, 'concrete:--art-tan', XM, -D + 0.05, ZM); // 바닥 + 모래 받침
    K.rough(X1 - X0, D, 0.12, dirt, XM, -D, Z0 - 0.06, 0.05, 1); K.rough(X1 - X0, D, 0.12, dirt, XM, -D, Z1 + 0.06, 0.05, 2); K.rough(0.12, D, Z1 - Z0, dirt, X0 - 0.06, -D, ZM, 0.05, 3); K.rough(0.12, D, Z1 - Z0, dirt, X1 + 0.06, -D, ZM, 0.05, 4); // v23 거친 흙벽
    const pipe = (px, py, pz, len) => K.group(() => K.cyl(0.3, len, 'concrete:--art-concrete', 0, -len / 2, 0, 22), px, py, pz, Math.PI / 2, Math.PI / 2);
    pipe(6.6, 0.3, Z0 - 1.7, 2.4); pipe(4.0, 0.3, Z0 - 1.9, 2.4); // 위에서 기다리는 관 (아직 놓지 않음)
    const trench = (shored) => {
      person(K, 6.6, ZM, { ry: Math.PI / 2 + 0.4, pose: 'point' }, -D);
      K.rod([6.35, -D + 0.95, ZM + 0.25], [5.75, -D + 0.08, ZM - 0.05], 0.025, '--art-wood'); K.box(0.26, 0.03, 0.3, 'steel', 5.72, -D + 0.07, ZM - 0.06, 0.4); // 바닥을 고르는 삽
      if (!shored) {
        for (const [x, y] of [[5.6, -0.6], [7.4, -1.0], [8.9, -0.5]]) K.box(0.9, 0.03, 0.03, '--art-dirt-dark', x, y, Z0 + 0.01).rotation.z = 0.5; // 벽의 금
        K.mound(1.9, 1.1, 1.0, dirt, 7.4, 0, Z0 - 1.05, 1); K.mound(1.2, 0.85, 0.7, dirt, 9.2, 0, Z0 - 0.85, 4); // 벽 바로 위 흙더미 (v23 둔덕)
      } else {
        for (const z of [Z0 + 0.04, Z1 - 0.04]) { K.box(X1 - X0 - 0.2, D - 0.1, 0.05, 'steel', XM, -D + 0.05, z); for (const y of [-0.55, -1.45]) K.box(X1 - X0 - 0.3, 0.18, 0.12, 'paint:--pbr-yellow', XM, y, z + (z < ZM ? 0.09 : -0.09)); }
        for (const x of [3.6, 5.2, 8.0, 9.5]) K.rod([x, -0.46, Z0 + 0.15], [x, -0.46, Z1 - 0.15], 0.07, 'paint:--pbr-yellow'); // 버팀보 (머리 위)
        K.mound(1.9, 1.1, 1.0, dirt, 7.4, 0, Z0 - 3.4, 1); // 흙더미는 멀리
        K.rod([9.6, -D, Z1 - 0.25], [9.9, 1.0, Z1 - 0.15], 0.03, '--art-steel'); K.rod([9.6, -D, Z1 - 0.65], [9.9, 1.0, Z1 - 0.55], 0.03, '--art-steel');
        for (let y = -1.8; y < 0.9; y += 0.35) K.rod([9.6 + (y + D) * 0.1, y, Z1 - 0.25], [9.6 + (y + D) * 0.1, y, Z1 - 0.65], 0.02, '--art-steel'); // 사다리
        SF.guardrail(K, [X0, Z0 - 0.5], [X1, Z0 - 0.5]);
      }
    };
    hz(K, H, '4-4', [6.6, -0.9, ZM], () => trench(false), () => trench(true), { pos: [11.9, 1.9, 4.3], look: [6.4, -1.3, ZM - 0.1] });
    person(K, -5, 2, { pose: 'flag', ry: 0.6 }); S['4-s1'] = [-5, 1.2, 2];
    Pr.barrier(K, -1.4, 5.8, 0.2); Pr.drum(K, -8.4, 3.4, '--danger'); Pr.drum(K, -9.0, 4.0, '--mandatory'); Pr.container(K, -10, -9, 0.3); Pr.toilet(K, 12, -8, -0.4); Pr.fence(K, -16, -12, 16, -12);
    return { cam: [3.0, 6.6, 13.6], look: [3.2, -0.4, -0.4], fov: 62 };
  },
  // 5. 타설·동바리: 거푸집 아래와 위가 함께 보임
  pour(K, H, S) {
    baseScene(K, K.scene, { ground: 'art-concrete' });
    // v18 코드 동바리 (models/safety.js): 파이프 서포트 6×2 + 멍에·장선 + 거푸집 합판. 위험 자리 두 곳은 hz 에서 그림
    const top = SF.shoring(K, -5, -3, { nx: 6, nz: 2, sx: 2, sz: 4, h: 3.2, skip: [[1, 1]], over: 1.0 });
    // 5-1: 사람은 같고 동바리 하나가 휨 / 곧음
    hz(K, H, '5-1', null, () => { SF.pipeSupport(K, -3, 1, 3.2, { bent: true }); person(K, -3.4, 1.6, { ry: 0.5 }); },
      () => { SF.pipeSupport(K, -3, 1, 3.2); person(K, -3.4, 1.6, { ry: 0.5 }); }, { pos: [-2.2, 1.6, 3.6], look: [-3.1, 1.6, 1.2] });
    // v22: 5-2(한곳에 쌓인 콘크리트)·5-3(이어 세운 동바리) 삭제 — 타설공·형틀목공이 하는 일이라 처음 온 사람이 할 수 있는 행동이 없음, 5-3은 법령(제332조의2: 2개까지 이음 허용)과도 어긋남
    // v22 5-5: 겨울철 보온 양생 — 천막 안 갈탄 난로. 일산화탄소는 색·냄새가 없다(콘크리트공사 표준안전작업지침 제18조 제1호: 출입금지 표지, 관리감독자 허가 없이 들어가지 않음)
    //  위험 = 출입금지 표지를 지나 천막 안으로 들어가는 사람 / 안전 = 같은 사람이 천막 밖에서 멈춤
    { const TARP = 'fabric:--mandatory', x0 = -12.0, x1 = -7.0, z0 = -3.4, z1 = 0.6, hg = 2.4, xm = (x0 + x1) / 2;
      K.box(x1 - x0, hg, 0.05, TARP, xm, 0, z0); K.box(0.05, hg, z1 - z0, TARP, x0, 0, (z0 + z1) / 2); K.box(0.05, hg, z1 - z0, TARP, x1, 0, (z0 + z1) / 2); K.box(x1 - x0 + 0.1, 0.05, z1 - z0 + 0.1, TARP, xm, hg, (z0 + z1) / 2);
      K.box(1.9, hg, 0.05, TARP, x0 + 0.95, 0, z1); K.box(1.9, hg, 0.05, TARP, x1 - 0.95, 0, z1); K.box(1.2, 0.7, 0.05, TARP, xm, hg - 0.7, z1); // 앞: 가운데 입구만
      Pr.sign(K, xm + 1.0, z1 + 0.35, 'prohibit', 0);
      // v23.4: 지침(고시 제2025-78호 제18조)은 보온양생에 열풍기가 원칙, 갈탄·숯탄 같은 고체연료는 불가피할 때만
      //  위험 = 천막 안에 숯탄 난로 2개를 피우고 사람이 들어감 / 안전 = 천막 밖 열풍기가 덕트로 더운 바람을 넣고, 사람은 출입금지 표지 앞에서 멈춤
      const stoves = () => { for (const sx of [xm - 1.4, xm + 1.4]) { K.cyl(0.3, 0.72, '--art-dark', sx, 0, -1.6, 16); K.cyl(0.25, 0.05, K.M('--danger', { emissive: '--caution', glow: 1.4 }), sx, 0.72, -1.6, 16); K.rod([sx, 0.77, -1.6], [sx, hg - 0.05, -1.6], 0.06, '--art-steel'); } K.box(0.8, 0.5, 0.6, '--art-dark', xm, 0, -2.6); };
      const blower = () => { K.box(1.1, 0.62, 0.55, 'paint:--pbr-yellow', x1 + 1.0, 0.18, -0.5); for (const dz of [-0.2, 0.2]) K.cyl(0.07, 0.18, '--asphalt', x1 + 1.0, 0, -0.5 + dz, 10); K.rod([x1 + 0.45, 0.5, -0.5], [x1 - 0.1, 0.5, -0.5], 0.2, '--art-dark'); };
      hz(K, H, '5-5', [xm, 1.2, z1], () => { stoves(); person(K, xm, z1 - 0.15, { pose: 'walk', ry: Math.PI }); }, () => { blower(); person(K, xm - 0.3, z1 + 2.2, { ry: Math.PI - 0.25 }); }, { pos: [xm + 3.4, 2.1, z1 + 5.4], look: [xm + 0.4, 1.0, z1 - 0.6] }); }
    // v22 5-4: 펌프카(실제 장비 비례로 다시 만듦) + 전신주·전선. 위험 = 붐을 전선 쪽으로 펴서 끝이 전선에 닿을 듯 / 안전 = 붐을 전선 반대쪽 거푸집 위로
    // v23.4: 전선은 현장 가림막 바깥 도로변 전신주(배전선)에 — 가림막 바로 밖 인도·도로 위로 전선이 지나감 (안전보건규칙 제322조: 충전전로 인근 차량·기계 300cm 이상 이격, 감시인 배치)
    K.box(60, 0.02, 7, '--asphalt', 4, 0, -11); K.box(60, 0.12, 1.4, 'concrete:--art-concrete', 4, 0, -7.9);
    for (const px of [24, -14]) { K.box(0.36, 12.2, 0.36, 'concrete:--art-concrete', px, 0, -7.5); K.box(0.16, 0.16, 2.0, '--art-dark', px, 11.6, -7.5); for (const dz of [-0.8, 0, 0.8]) K.cyl(0.06, 0.18, 'paint:--bg', px, 11.76, -7.5 + dz, 8); }
    for (const dz of [-0.8, 0, 0.8]) K.rod([-14, 11.92, -7.5 + dz], [24, 11.92, -7.5 + dz], 0.025, '--asphalt');
    hz(K, H, '5-4', [14.9, 6, -2], () => Pr.pumpTruck2(K, 13, -2.0, 0, { slew: -Math.PI / 2 + 0.5, a: [1.25, 0.85, 1.9, 0.3], hose: 2.4 }),
      () => { Pr.pumpTruck2(K, 13, -2.0, 0, { slew: 0.12, a: [0.95, 1.35, 0.35, 0.6], hose: 3.0 }); person(K, 9.4, 2.4, { pose: 'flag', ry: 0.5 }); }, { pos: [5.5, 5.0, 12.5], look: [12.0, 7.0, -3.5] });
    person(K, 5.6, 3.2, { ry: -0.4, pose: 'point' }); S['5-s1'] = [5.6, 1.2, 3.2];
    Pr.rebar(K, -6.6, 4.6, 0.3, 3); Pr.plywood(K, -6.8, 6.2, 0.2); Pr.barrow(K, 7.8, 4.8, -0.6); Pr.cone(K, 3.2, 5.8); Pr.cone(K, -1.4, 6.0); K.group(() => Pr.mixer(K, 0, 0, 0.05), -1.5, 0, -5.2); Pr.fence(K, -16, -6.9, 16, -6.9);
    return { cam: [0.6, 4.4, 16.2], look: [0.6, 2.9, -2.0], fov: 64 };
  },
  // 6. 용접·밀폐공간·폭염
  hot(K, H, S) {
    baseScene(K, K.scene, { ground: 'art-concrete' });
    K.box(16, 5, 0.3, K.T(texFacade(2)), 0, 0, -6);
    const sparks = (x, y, z, n = 14, sx = 0.9) => { for (let i = 0; i < n; i++) K.box(0.05, 0.05, 0.05, K.M('--vest', { emissive: new THREE.Color(tok('--brand')) }), x + Math.random() * sx, y + Math.random() * 0.5, z + Math.random() * 0.6); };
    // 땡볕: 하늘의 해 (v16)
    const sunm = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(tok('--brand')) })); sunm.position.set(8, 14, -17); K.scene.add(sunm);
    person(K, -3.8, -0.4, { pose: 'weld', ry: -0.6 }); K.box(1.2, 0.5, 0.8, '--art-steel', -3.1, 0, -1.1); sparks(-3, 0.5, -1.0);
    hz(K, H, '6-1', [-2.1, 0.35, -0.2], () => { sparks(-2.9, 0.1, -0.7, 30, 1.0); K.cyl(0.18, 0.5, '--danger', -2.3, 0, -0.1); K.cyl(0.18, 0.5, '--art-shirt', -1.85, 0, 0.05); K.cyl(0.18, 0.45, '--bg', -2.05, 0, 0.42); K.box(0.7, 0.45, 0.5, '--bg', -1.4, 0, -0.45); },
      () => { K.box(0.05, 1.6, 1.8, '--art-tan', -2.5, 0, -0.4); K.cyl(0.12, 0.6, '--danger', -1.7, 0, 0.3); K.box(0.14, 0.14, 0.14, '--asphalt', -1.7, 0.6, 0.3); }, { pos: [-0.6, 1.2, 2.2], look: [-2.5, 0.35, -0.5] });
    // v23.4 지하 저수조(물탱크) 점검구: 건축 현장에서 처음 온 사람이 들어가는 밀폐공간은 도로 맨홀보다 지하 저수조·집수정·피트(방수·청소·양수 작업)
    //  네모난 콘크리트 턱 + 세워 연 강판 뚜껑 + 어두운 입구 + 밖으로 나온 사다리 (기본서 57쪽 방수공사: 산소·가스 농도 측정, 환기시설 설치 / 93쪽: 지하피트 등 밀폐공간)
    const manhole = () => { for (const [dx, dz, w, d] of [[0, -0.55, 1.3, 0.2], [0, 0.55, 1.3, 0.2], [-0.55, 0, 0.2, 0.9], [0.55, 0, 0.2, 0.9]]) K.box(w, 0.22, d, '--art-concrete-dark', 1.4 + dx, 0, 1.2 + dz);
      K.box(0.9, 0.02, 0.9, '--art-dark', 1.4, 0.04, 1.2); K.box(0.95, 0.95, 0.04, '--art-steel', 1.4, 0.22, 0.6).rotation.x = -0.2; for (const dx of [-0.3, 0.3]) K.box(0.04, 0.06, 0.12, '--art-dark', 1.4 + dx, 0.22, 0.62);
      for (const dx of [-0.17, 0.17]) K.box(0.04, 1.05, 0.04, '--art-steel', 1.4 + dx, -0.05, 1.5); for (let k = 0; k < 3; k++) K.box(0.34, 0.03, 0.03, '--art-steel', 1.4, 0.3 + k * 0.28, 1.5); };
    hz(K, H, '6-2', [1.4, 0.45, 1.2], () => { manhole(); person(K, 1.4, 1.1, { pose: 'climb', ry: Math.PI }, -1.15); },
      () => { manhole(); K.rod([1.4, 1.9, 1.2], [0.6, 0, 0.7], 0.035, '--art-steel'); K.rod([1.4, 1.9, 1.2], [2.2, 0, 0.7], 0.035, '--art-steel'); K.rod([1.4, 1.9, 1.2], [1.4, 0, 2.1], 0.035, '--art-steel');
        K.box(0.6, 0.6, 0.6, '--art-steel', 2.9, 0, 0.1); K.rod([2.9, 0.4, 0.4], [1.6, 0.1, 1.0], 0.1, '--art-dark'); K.rod([1.6, 0.1, 1.0], [1.4, -1.2, 1.2], 0.1, '--art-dark');
        person(K, 0.2, 2.0, { ry: 0.9, pose: 'point' }); K.box(0.14, 0.22, 0.08, '--brand', 0.45, 1.05, 1.75); K.rod([0.45, 1.0, 1.75], [1.3, -0.6, 1.25], 0.012, '--art-dark'); }, { pos: [2.4, 2.4, 4.6], look: [1.4, 0.2, 1.2] });
    // 전선
    hz(K, H, '6-3', [2.8, 0.06, 2.9], () => { K.cyl(0.8, 0.008, K.M('--art-glass', { transparent: true, opacity: 0.75 }), 2.9, 0, 3.0, 24); K.rod([0.6, 0.04, 2.7], [2.6, 0.04, 2.9], 0.04, '--asphalt'); for (let k = 0; k < 6; k++) K.rod([2.6, 0.04, 2.9], [2.95 + (k % 3) * 0.06, 0.04 + (k % 2) * 0.03, 2.86 + k * 0.025], 0.008, '--vest'); K.rod([3.05, 0.04, 2.95], [5.6, 0.04, 3.2], 0.04, '--asphalt'); },
      () => { for (const x of [0.6, 2.8, 5.6]) K.box(0.06, 1.2, 0.06, '--art-steel', x, 0, 2.9); K.rod([0.6, 1.15, 2.9], [2.8, 1.1, 2.9], 0.04, '--asphalt'); K.rod([2.8, 1.1, 2.9], [5.6, 1.15, 2.9], 0.04, '--asphalt'); }, { pos: [3.6, 1.3, 5.2], look: [2.8, 0.45, 2.9] });
    // 땡볕 / 그늘
    // v23.4: 쉬는 곳 = 냉난방이 되는 컨테이너 휴게실 (산업안전보건법 제128조의2, 시행규칙 별표 21의2: 18~28°C 냉난방·휴게시설 표지 — 기본서 40~41쪽)
    //  위험 = 휴게실을 두고 땡볕 아래 자재 위에 앉아 땀을 닦음 / 안전 = 휴게실 문을 열고 안 의자에 앉아 쉼 (에어컨 실외기)
    const REST = [9.0, -3.2, -0.6]; Pr.container(K, REST[0], REST[1], REST[2]); K.group(() => K.box(0.9, 0.3, 0.04, '--safe', 0.1, 2.32, 1.44), REST[0], 0, REST[1], REST[2]); // 휴게실 표지판(초록)
    hz(K, H, '6-4', null, () => { person(K, 5, -1.6, { pose: 'wipe', ry: -0.4 }); },
      () => { K.group(() => { K.box(0.84, 1.9, 0.03, '--art-dark', 0.1, 0.18, 1.43); K.box(0.05, 1.95, 0.86, '--asphalt', 0.57, 0.16, 1.86); K.box(0.46, 0.3, 0.42, '--art-steel', 0.1, 0.18, 1.72); person(K, 0.1, 1.74, { pose: 'sit' }, 0.05); K.cyl(0.05, 0.22, '--art-shirt', 0.45, 0.48, 1.72); }, REST[0], 0, REST[1], REST[2]); }, { pos: [4.2, 1.5, 2.8], look: [7.6, 1.1, -2.4] });
    // 함정: 방화포·소화기를 갖춘 용접
    person(K, -6.4, -2.6, { pose: 'weld', ry: 0.4 }); K.box(0.04, 1.6, 1.8, '--art-tan', -5.6, 0, -2.4); K.cyl(0.1, 0.55, '--danger', -7.2, 0, -2); S['6-s1'] = [-6.2, 0.8, -2.5];
    Pr.drum(K, -5.2, 1.4, '--danger'); Pr.welder(K, -5.2, -0.4, 0.3); Pr.pallet(K, 7.6, 0.8, 0.2); Pr.sign(K, 3.4, -4.6, 'caution', -0.3); Pr.water(K, 2.6, -3.6);
    return { cam: [0.4, 1.7, 6.6], look: [0.4, 0.5, -0.6], fov: 66 };
  },
};
export const SCENE3D_IDS = Object.keys(SCENES).filter((k) => k !== 'xfer' && k !== 'termart'); // xfer 시험 전용, termart 용어 카드 그림

/* ---------------- 만들기 ---------------- */
// 렌더 품질: 부드러운 그림자 + ACES 톤 (지도와 같은 빛)
function look(r) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; }
// v18 미리 렌더링 고품질: 멀티샘플 + SAO(화면 공간 AO) + 아주 약한 피사계 심도. 실패하면 그냥 렌더
async function makePost(renderer, scene, camera, w, h, { dof = 0 } = {}) {
  try {
    const A = '../../vendor/addons/postprocessing/';
    const [{ EffectComposer }, { RenderPass }, { SAOPass }, { OutputPass }, { BokehPass }] = await Promise.all(['EffectComposer', 'RenderPass', 'SAOPass', 'OutputPass', 'BokehPass'].map((n) => import(`${A}${n}.js`)));
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(renderer, rt); c.setPixelRatio(1); c.setSize(w, h);
    c.addPass(new RenderPass(scene, camera));
    // SSAO (SAO): 물체가 맞닿는 곳의 부드러운 어둠
    const ao = new SAOPass(scene, camera, new THREE.Vector2(w, h));
    Object.assign(ao.params, { saoBias: 0.5, saoIntensity: 0.02, saoScale: 4, saoKernelRadius: 40, saoMinResolution: 0, saoBlur: true, saoBlurRadius: 6, saoBlurStdDev: 3, saoBlurDepthCutoff: 0.01 }); c.addPass(ao);
    let bk = null; if (dof) { bk = new BokehPass(scene, camera, { focus: dof, aperture: 0.00035, maxblur: 0.0022 }); c.addPass(bk); }
    c.addPass(new OutputPass());
    return { render: () => c.render(), focus: (d) => { if (bk) bk.uniforms.focus.value = d; }, dispose: () => { rt.dispose(); c.dispose?.(); } };
  } catch { return null; }
}
// 미리 렌더링용 한 장 (tools/render-scenes.mjs): 위험 켬 목록 on → { url, areas }
export async function renderStill(id, { on, w = 1080, h = 810, fmt = 'image/webp', q = 0.84, hi = true } = {}) {
  const v = await makeScene3D(id, { on, width: w, height: h, ratio: 1, shadow: hi ? 4096 : 2048, hi }); if (!v) return null;
  v.render(); const url = v.canvas.toDataURL(fmt, q), areas = v.areas(); v.dispose(); return { url, areas };
}
let pairRenderer = null;
export async function makeScene3D(id, { on, width = 800, height = 600, ratio = 0, shadow = 1024, hi = false } = {}) {
  if (!SCENES[id] || !hasGL()) return null;
  await load3d();
  const canvas = document.createElement('canvas'); canvas.className = 'scene3d';
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); } catch { return null; }
  renderer.setPixelRatio(ratio || Math.min(window.devicePixelRatio || 1, 1.5)); renderer.setSize(width, height, false);
  look(renderer);
  const built = build(id, shadow);
  const { scene, camera, H, S, cam } = built;
  scene.environment = await KIT.env(renderer); scene.environmentIntensity = 0.85;
  await KIT.ready();
  const setOn = (ids) => { for (const [k, v] of Object.entries(H)) { const b = !ids || ids.includes(k); v.bad.visible = b; v.good.visible = !b; } };
  setOn(on);
  const post = hi ? await makePost(renderer, scene, camera, width, height, { dof: new THREE.Vector3(...cam.cam).distanceTo(new THREE.Vector3(...cam.look)) }) : null;
  const render = () => (post ? post.render() : renderer.render(scene, camera));
  render();
  const v = new THREE.Vector3();
  const proj = (p) => { v.set(...p).project(camera); return { x: Math.round(((v.x + 1) / 2) * 400), y: Math.round(((1 - v.y) / 2) * 300), r: 30 }; };
  return {
    canvas, setOn, render, scene, camera,
    areas: () => ({ hazards: Object.fromEntries(Object.entries(H).map(([k, h]) => [k, proj(h.anchor)])), safe: Object.fromEntries(Object.entries(S).map(([k, p]) => [k, proj(p)])) }),
    dispose: () => { post?.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); },
  };
}
function build(id, shadow = 1024) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(tok('--art-sky'), 34, 110); // 아주 옅은 안개 (거리감)
  // 빛: 하늘 HDRI 환경광(makeScene3D 에서) + 약한 반구광 + 오전 햇빛 1개(왼쪽 위, 따뜻한 색)
  scene.add(new THREE.HemisphereLight(new THREE.Color(tok('--art-sky')), new THREE.Color(tok('--pbr-dirt-2')), 0.45));
  const sun = new THREE.DirectionalLight(new THREE.Color(tok('--bg')).lerp(new THREE.Color(tok('--pbr-orange')), 0.14), 2.9);
  sun.position.set(-12, 22, 14); sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015;
  scene.add(sun);
  const K = kit(scene); K.scene = scene;
  const H = {}, S = {};
  const c = SCENES[id](K, H, S);
  const camera = new THREE.PerspectiveCamera(c.fov || 55, 4 / 3, 0.1, 200);
  camera.position.set(...c.cam); camera.lookAt(...c.look); camera.updateMatrixWorld();
  // anchor=null → 위험한 모습 물체의 경계 상자 중심 (땅 위 부분만)
  for (const hh of Object.values(H)) {
    const bb = new THREE.Box3().setFromObject(hh.bad);
    hh.size = bb.isEmpty() ? 1 : bb.getSize(new THREE.Vector3()).length();
    if (!hh.anchor) { bb.min.y = Math.max(bb.min.y, 0.05); const ce = bb.getCenter(new THREE.Vector3()); hh.anchor = [ce.x, ce.y, ce.z]; }
  }
  return { scene, camera, H, S, cam: c };
}
// 위험마다 가까이 찍은 두 장 (위험 켬 / 끔) → { '0-1': { bad: dataURL, good: dataURL }, ... }  같은 카메라, 차이 하나
export async function renderPairs(id, { w = 320, h = 220, fmt = 'image/jpeg', q = 0.82, ratio = 1.5, hi = false } = {}) {
  if (!SCENES[id] || !hasGL()) return null;
  await load3d();
  if (!pairRenderer) {
    try { pairRenderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, preserveDrawingBuffer: true }); } catch { return null; }
    look(pairRenderer);
  }
  pairRenderer.setPixelRatio(ratio); pairRenderer.setSize(w, h, false);
  const { scene, H, cam } = build(id, hi ? 4096 : 1024);
  scene.environment = await KIT.env(pairRenderer); scene.environmentIntensity = 0.85;
  await KIT.ready();
  const camera = new THREE.PerspectiveCamera(50, w / h, 0.05, 200);
  const post = hi ? await makePost(pairRenderer, scene, camera, Math.round(w * ratio), Math.round(h * ratio)) : null;
  const out = {};
  for (const [k, hh] of Object.entries(H)) {
    const a = new THREE.Vector3(...hh.anchor);
    if (hh.close) { camera.position.set(...hh.close.pos); camera.lookAt(...hh.close.look); }
    else { const from = new THREE.Vector3(...cam.cam); const dir = from.clone().sub(a).normalize(); camera.position.copy(a).addScaledVector(dir, Math.max(2.6, (hh.size || 1) * 1.2)).add(new THREE.Vector3(0, 0.5, 0)); camera.lookAt(a); }
    camera.updateMatrixWorld();
    const draw = () => (post ? post.render() : pairRenderer.render(scene, camera));
    // v19: 주목 영역(판단할 사물 전체) · 번호 표식 · 차이 부분 → 그림 위 % 좌표 (r 은 가로 % )
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const pj = (p, rad = 0) => { const v = new THREE.Vector3(...p).project(camera); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null; const o = { x: +((v.x + 1) * 50).toFixed(1), y: +((1 - v.y) * 50).toFixed(1) };
      if (rad) { const e = new THREE.Vector3(...p).addScaledVector(right, rad).project(camera); o.r = +Math.min(40, Math.max(9, Math.abs(e.x - v.x) * 50)).toFixed(1); } return o; };
    const fr = hh.close?.fr || Math.min(2.2, Math.max(0.7, (hh.size || 1) * 0.42));
    const meta = { focus: pj(hh.close?.focus || hh.anchor, fr), marks: (hh.close?.marks || MARKS[k] || [hh.anchor]).map((p) => pj(p)), diff: pj(hh.close?.diff || hh.anchor, Math.min(1.2, fr * 0.6)) };
    for (const v of Object.values(H)) { v.bad.visible = true; v.good.visible = false; }
    draw(); const bad = pairRenderer.domElement.toDataURL(fmt, q);
    hh.bad.visible = false; hh.good.visible = true;
    draw(); const good = pairRenderer.domElement.toDataURL(fmt, q);
    out[k] = { bad, good, meta };
  }
  post?.dispose();
  return out;
}
