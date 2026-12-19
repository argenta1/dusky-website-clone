// Hero phones in 3D: three iPhones with the app's own screens, floating
// free on the page and slowly twisting. Bundled to site/phone3d.js with
//   esbuild site-src/phone3d.js --bundle --minify --format=esm --outfile=site/phone3d.js
// The flat HTML phones stay in the page as the fallback: they are only
// hidden once the first 3D frame has drawn.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Shape, ShapeGeometry,
  ExtrudeGeometry, MeshPhysicalMaterial, MeshBasicMaterial, MeshStandardMaterial,
  TextureLoader, SRGBColorSpace, ACESFilmicToneMapping, PMREMGenerator,
  DirectionalLight, BoxGeometry, Vector2, MathUtils
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';


function supportsWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch (e) { return false; }
}

// iPhone 17 Pro proportions, in centimetres.
const BODY_W = 7.3, BODY_H = 15.4, BODY_R = 1.12, DEPTH = 0.62, BEVEL = 0.16;
const SCREEN_W = 6.84, SCREEN_H = SCREEN_W * (1632 / 750), SCREEN_R = 0.9;

function roundedRect(w, h, r) {
  const s = new Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  // Flatten and drop repeated points: a closing point that equals the first
  // gives ExtrudeGeometry's bevel a zero-length edge and NaN normals.
  const pts = [];
  for (const p of s.getPoints(16)) {
    const last = pts[pts.length - 1];
    if (!last || last.distanceTo(p) > 1e-5) pts.push(p);
  }
  if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-5) pts.pop();
  return new Shape(pts);
}

// ShapeGeometry's UVs are raw x/y; stretch them to 0..1 so a texture fills it.
function fitUVs(geo, w, h) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return geo;
}

function start(host) {
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-3d';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const key = new DirectionalLight(0xdff5ea, 1.6); key.position.set(-6, 10, 12); scene.add(key);
  const rim = new DirectionalLight(0x6ccb5f, 1.1); rim.position.set(10, -2, -6); scene.add(rim);

  const camera = new PerspectiveCamera(28, 1, 1, 200);

  // Shared parts
  const bodyGeo = new ExtrudeGeometry(roundedRect(BODY_W - BEVEL * 2, BODY_H - BEVEL * 2, BODY_R - BEVEL), {
    depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 8, curveSegments: 40
  });
  bodyGeo.center();
  const frontZ = DEPTH / 2 + BEVEL + 0.002;

  // Deep-forest titanium frame, polished enough to catch the room light.
  const titanium = new MeshPhysicalMaterial({
    color: 0x24332e, metalness: 1, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2
  });
  const glassBlack = new MeshStandardMaterial({ color: 0x020404, metalness: 0.2, roughness: 0.12 });
  const faceGeo = new ShapeGeometry(roundedRect(BODY_W - 0.1, BODY_H - 0.1, BODY_R - 0.05), 40);
  const screenGeo = fitUVs(new ShapeGeometry(roundedRect(SCREEN_W, SCREEN_H, SCREEN_R), 40), SCREEN_W, SCREEN_H);
  const islandGeo = new ShapeGeometry(roundedRect(1.5, 0.44, 0.22), 16);
  // A faint sheen over the glass that moves as the phone turns.
  const sheen = new MeshPhysicalMaterial({
    color: 0xffffff, metalness: 1, roughness: 0.06, transparent: true, opacity: 0.09, depthWrite: false
  });
  const buttonGeo = new BoxGeometry(0.16, 1, 0.34);

  const loader = new TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  function makePhone(src) {
    const g = new Group();
    g.add(new Mesh(bodyGeo, titanium));
    const face = new Mesh(faceGeo, glassBlack); face.position.z = frontZ; g.add(face);

    const tex = loader.load(src, () => draw());
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const screen = new Mesh(screenGeo, new MeshBasicMaterial({ map: tex, toneMapped: false }));
    screen.position.z = frontZ + 0.002; g.add(screen);

    const island = new Mesh(islandGeo, new MeshBasicMaterial({ color: 0x000000 }));
    island.position.set(0, SCREEN_H / 2 - 0.5, frontZ + 0.004); g.add(island);

    const glass = new Mesh(faceGeo, sheen); glass.position.z = frontZ + 0.006; g.add(glass);

    // Side buttons: action + volume on the left, power + camera control on the right.
    const bx = BODY_W / 2 + 0.03;
    [[-bx, 4.3, 0.7], [-bx, 2.9, 1.25], [-bx, 1.35, 1.25], [bx, 2.6, 1.9], [bx, -1.6, 1.1]].forEach(([x, y, h]) => {
      const b = new Mesh(buttonGeo, titanium); b.scale.y = h; b.position.set(x, y, 0); g.add(b);
    });
    return g;
  }

  const base = host.dataset.base || 'assets/img/app/';
  const center = makePhone(base + 'today.png?v=2');
  const left = makePhone(base + 'tracker.png?v=2');
  const right = makePhone(base + 'activity.png?v=2');
  scene.add(center, left, right);

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let narrow = false;

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    narrow = window.innerWidth < 640;
    left.visible = right.visible = !narrow;
    // Fit the centre phone to ~88% of the canvas height.
    const fitH = BODY_H / 0.88;
    camera.position.set(0, 0, fitH / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
    draw();
  }

  // The pointer leans the phones a little toward it.
  const pointer = new Vector2(), lean = new Vector2();
  window.addEventListener('pointermove', (e) => {
    pointer.set(e.clientX / window.innerWidth * 2 - 1, e.clientY / window.innerHeight * 2 - 1);
  }, { passive: true });

  let visible = true, raf = 0, shown = false;
  const t0 = performance.now();

  function pose(t) {
    lean.lerp(pointer, 0.05);
    // Centre phone: a slow twist side to side, a slight rock, a float.
    center.rotation.set(
      -0.06 + Math.sin(t * 0.37) * 0.06 + lean.y * 0.08,
      Math.sin(t * 0.42) * 0.5 + lean.x * 0.22,
      Math.sin(t * 0.31) * 0.035
    );
    center.position.set(0, Math.sin(t * 0.8) * 0.18, 0);

    const sideX = BODY_W * 1.22;
    left.position.set(-sideX, -0.9 + Math.sin(t * 0.7 + 1.3) * 0.16, -3.2);
    left.rotation.set(0.02 + lean.y * 0.06, 0.48 + Math.sin(t * 0.38 + 2) * 0.16 + lean.x * 0.15, 0.07);
    right.position.set(sideX, -0.9 + Math.sin(t * 0.7 + 2.6) * 0.16, -3.2);
    right.rotation.set(0.02 + lean.y * 0.06, -0.48 + Math.sin(t * 0.38 + 4) * 0.16 + lean.x * 0.15, -0.07);
  }

  function draw() {
    const t = reduce.matches ? 1.9 : (performance.now() - t0) / 1000;
    pose(t);
    renderer.render(scene, camera);
    if (!shown) { shown = true; host.classList.add('is-3d'); }
  }

  function loop() {
    raf = 0;
    if (!visible || reduce.matches) return;
    draw();
    raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && visible && !reduce.matches) raf = requestAnimationFrame(loop); }

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    kick();
  }).observe(host);
  reduce.addEventListener?.('change', () => { draw(); kick(); });
  new ResizeObserver(layout).observe(canvas);
  layout();
  kick();
  if (/debug3d/.test(location.search)) window.__hero3d = { scene, camera, renderer, center, draw };
}

// Last, so every constant above is defined before it runs.
const host = document.querySelector('.hero-phones');
if (host && supportsWebGL()) start(host);
