import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function makeCoast(host, onUnavailable, onInspect) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 90);
  const home = new THREE.Vector3(14, 14, 18);
  const target = new THREE.Vector3(0, .25, 0);
  camera.position.copy(home);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minPolarAngle = .25;
  controls.maxPolarAngle = 1.23;
  controls.update();

  const ambient = new THREE.HemisphereLight(0xb8cdf2, 0x1b2645, 2.1);
  const sun = new THREE.DirectionalLight(0xffc488, 2.7);
  sun.position.set(-5, 10, 5);
  scene.add(ambient, sun);

  const materials = new Map();
  function material(color) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .83 }));
    return materials.get(color);
  }
  function mesh(parent, geometry, color, x, y, z) {
    const object = new THREE.Mesh(geometry, material(color));
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function box(parent, color, x, y, z, width, height, depth) {
    return mesh(parent, new THREE.BoxGeometry(width, height, depth), color, x, y, z);
  }
  function cone(parent, color, x, y, z, radius, height, sides = 7) {
    return mesh(parent, new THREE.ConeGeometry(radius, height, sides), color, x, y, z);
  }
  function ball(parent, color, x, y, z, radius) {
    return mesh(parent, new THREE.IcosahedronGeometry(radius, 0), color, x, y, z);
  }

  const base = new THREE.Group();
  scene.add(base);
  box(base, 0x14223b, 0, -.78, 0, 13.2, .65, 10);
  box(base, 0x0d2f52, 2.05, -.35, 0, 9.1, .24, 9.95);
  const sea = box(base, 0x24689c, 2.05, -.18, 0, 9.06, .09, 9.9);
  const land = new THREE.Shape()
    .moveTo(-6.57, -4.96).lineTo(1.22, -4.96).lineTo(1.75, -3.35).lineTo(1.4, -1.15)
    .lineTo(.62, .1).lineTo(.80, 1.9).lineTo(.12, 3.25).lineTo(.4, 4.96).lineTo(-6.57, 4.96).closePath();
  const shore = mesh(base, new THREE.ExtrudeGeometry(land, { depth: .53, bevelEnabled: false }), 0xd8b083, 0, -.62, 0);
  shore.rotation.x = -Math.PI / 2;
  const grass = shore.clone();
  grass.material = material(0x5e7f74);
  grass.position.set(-1.15, -.37, 0);
  grass.scale.set(.82, .96, .61);
  base.add(grass);
  box(base, 0x4a5a70, -3.7, -.08, 0, .48, .05, 9.6);
  box(base, 0x4a5a70, -3.1, -.07, 2.3, 5.9, .05, .28);
  box(base, 0xa36849, 1.7, -.02, -2.3, 3.6, .13, .55);
  for (const x of [1.3, 2.2, 3.2]) {
    for (const z of [-2.53, -2.08]) box(base, 0x6b473e, x, -.2, z, .09, .55, .09);
  }

  function building(x, z, height, color) {
    box(base, color, x, height / 2 - .1, z, 1.05, height, .85);
    box(base, 0x394f5c, x, height - .06, z, 1.12, .1, .92);
    for (const offset of [-.26, .26]) {
      box(base, 0xffd29a, x + offset, height * .63, z + .43, .19, .26, .03);
    }
  }
  building(-5.2, -3, 1.45, 0xf9d7a6);
  building(-5.08, -1.55, .85, 0xdb8c6a);
  building(-2.35, -2.66, 1.12, 0xe2c17e);
  building(-5.28, 3.34, 1.05, 0xd69477);
  building(-2.72, 3.68, .72, 0xf6e4bd);
  for (const [x, z] of [[-5.7, .75], [-4.9, 1.5], [-5.8, 3.95], [-2.2, -.9], [-2.66, .22], [-2.15, 4.3]]) {
    box(base, 0x835847, x, .2, z, .12, .6, .12);
    cone(base, 0x3b6a5d, x, .66, z, .32, .85);
  }
  for (const [x, z, angle] of [[2.1,2.1,.23],[2.5,1.2,.45],[3.4,-.15,.12],[4,2.7,-.22],[4.6,-3.8,.1],[5.5,1.2,-.2],[4.7,3.7,.17]]) {
    const line = box(base, 0x9cc9ff, x, -.13, z, .53, .014, .04);
    line.rotation.y = angle;
  }

  const dunes = new THREE.Group();
  const buoys = new THREE.Group();
  const solar = new THREE.Group();
  const storm = new THREE.Group();
  scene.add(dunes, buoys, solar, storm);

  for (const [x, z] of [[-.25,-3.5],[-.25,-2.8],[-.42,-1.5],[-.7,-.65],[-.82,.15],[-.72,.95],[-.55,1.7]]) {
    ball(dunes, 0xe0b979, x, -.05, z, .5).scale.set(1,.55,1.27);
    for (const offset of [-.15, .11]) cone(dunes, 0x638253, x + offset, .24, z, .11, .36, 4);
  }
  for (const [x, z] of [[3, .5], [4.9, -1.43], [4.55, 3.2]]) {
    ball(buoys, 0xff814f, x, .06, z, .22);
    box(buoys, 0xffdf9c, x, .31, z, .09, .45, .09);
    ball(buoys, 0xffe89a, x, .58, z, .13);
    const ring = mesh(buoys, new THREE.RingGeometry(.32, .36, 24), 0x78b9ff, x, -.123, z);
    ring.rotation.x = -Math.PI / 2;
  }
  const sentinel = new THREE.Group();
  sentinel.position.set(2.45, 0, -.85);
  scene.add(sentinel);
  mesh(sentinel, new THREE.CylinderGeometry(.36, .28, .26, 8), 0xe3ecf8, 0, .03, 0);
  box(sentinel, 0x253850, 0, .27, 0, .42, .34, .34);
  box(sentinel, 0x87c9ec, 0, .48, 0, .61, .065, .35).rotation.z = -.2;
  box(sentinel, 0xe5edf2, .18, .57, 0, .045, .46, .045);
  const signal = ball(sentinel, 0x9fd0ff, .18, .82, 0, .10);
  const parts = { antenna: signal, solar: sentinel.children[2], battery: box(sentinel, 0x5b7fae, -.22, .25, .12, .22, .18, .19), sensor: box(sentinel, 0x8cc6ff, 0, -.14, .23, .14, .22, .15), radio: box(sentinel, 0x6f93c4, .24, .31, .1, .12, .2, .17) };
  const partMaterials = Object.fromEntries(Object.entries(parts).map(([id, object]) => [id, object.material]));
  const marker = mesh(sentinel, new THREE.RingGeometry(.50, .54, 32), 0x78b9ff, 0, -.12, 0);
  marker.rotation.x = -Math.PI / 2;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let start;
  function beginPick(event) {
    if (event.isPrimary && event.button === 0) start = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }
  function pick(event) {
    const origin = start;
    start = null;
    if (!origin || origin.id !== event.pointerId || Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.intersectObject(sentinel, true).length) onInspect();
  }
  renderer.domElement.addEventListener('pointerdown', beginPick);
  renderer.domElement.addEventListener('pointerup', pick);

  for (const [x, z] of [[-4.98, .08], [-4.98, -.75], [-2.15, 2.96]]) {
    box(solar, 0x425565, x, .17, z, .08, .53, .08);
    const panel = new THREE.Group();
    panel.position.set(x, .43, z);
    panel.rotation.z = -.26;
    solar.add(panel);
    box(panel, 0x6c8aaa, 0, 0, 0, .83, .07, .54);
    for (const [dx, dz] of [[-.21,-.13],[.21,-.13],[-.21,.13],[.21,.13]]) {
      box(panel, 0x243f71, dx, .04, dz, .39, .018, .23);
    }
  }
  for (const [x, z] of [[2.7, -2.8], [4, -.4], [3.7, 2.05]]) {
    for (const [dx, dy, radius] of [[-.4, .05, .47], [.1, .23, .65], [.62, 0, .43]]) {
      ball(storm, 0x4d5878, x + dx, 2.85 + dy, z, radius).scale.set(1.25,.77,1);
    }
    for (let i = 0; i < 5; i++) {
      box(storm, 0x9fc6ef, x + i * .22 - .38, 1.74 - (i % 2) * .24, z, .025, .55, .025).rotation.z = -.27;
    }
  }

  function draw() { if (host.clientWidth && host.clientHeight) renderer.render(scene, camera); }
  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(18)) * Math.max(1, 1.38 / camera.aspect)));
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  controls.addEventListener('change', draw);
  renderer.domElement.addEventListener('webglcontextlost', onUnavailable);
  resize();

  return {
    update(settings) {
      dunes.visible = settings.dunes;
      buoys.visible = settings.buoys;
      solar.visible = settings.solar;
      storm.visible = settings.weather === 'storm';
      for (const [id, object] of Object.entries(parts)) object.material = id === settings.part ? material(0xffb56b) : partMaterials[id];
      if (!settings.connected || settings.lowBattery) signal.material = material(!settings.connected ? 0xff775c : 0xffd35e);
      ambient.intensity = storm.visible ? 1.4 : 2.1;
      sun.intensity = storm.visible ? 1.25 : 2.7;
      sea.material = material(storm.visible ? 0x183a5e : 0x24689c);
      draw();
    },
    rotate(direction) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(camera.up, direction * Math.PI / 6);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    },
    focusDevice() { controls.target.copy(sentinel.position).add(new THREE.Vector3(0,.28,0)); camera.position.copy(controls.target).add(new THREE.Vector3(1.3,1.05,1.9)); controls.update(); },
    reset() { controls.target.copy(target); camera.position.copy(home); controls.update(); },
    dispose() {
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onUnavailable);
      renderer.domElement.removeEventListener('pointerdown', beginPick);
      renderer.domElement.removeEventListener('pointerup', pick);
      scene.traverse(object => object.geometry?.dispose());
      materials.forEach(item => item.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
