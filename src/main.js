import * as THREE from 'three';
import './style.css';

const $ = (id) => document.getElementById(id);
const menu = $('menu');
const game = $('game');
const world = $('world');
let renderer, scene, camera, clock, player, doorPivot;
let running = false;
let doorOpen = false;
let insideLab = false;
let yaw = 0;
let pitch = 0.18;
let cameraDistance = 5.5;
let moveX = 0, moveY = 0;
let walkTime = 0;
let lastTime = 0;
let toastTimer;

$('startBtn').addEventListener('click', startGame);
$('savedBtn').addEventListener('click', () => $('savedPanel').classList.remove('hidden'));
$('closeSaved').addEventListener('click', () => $('savedPanel').classList.add('hidden'));
$('exitBtn').addEventListener('click', () => {
  $('savedPanel').classList.add('hidden');
  showMenu();
});
$('homeBtn').addEventListener('click', showMenu);
$('interactBtn').addEventListener('click', toggleDoor);
$('zoomIn').addEventListener('click', () => cameraDistance = Math.max(2.8, cameraDistance - 0.5));
$('zoomOut').addEventListener('click', () => cameraDistance = Math.min(9, cameraDistance + 0.5));

function showMenu() {
  running = false;
  game.classList.add('hidden');
  menu.classList.remove('hidden');
  if (renderer) {
    renderer.dispose();
    renderer.domElement.remove();
    renderer = null;
  }
}

function startGame() {
  menu.classList.add('hidden');
  game.classList.remove('hidden');
  if (!renderer) initWorld();
  running = true;
  lastTime = performance.now();
  renderer.setAnimationLoop(animate);
}

function makeMat(color, roughness = 0.8, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(parent, w, h, d, color, x, y, z, material = null) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    material || makeMat(color)
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, r1, r2, h, color, x, y, z, segments = 16) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r1, r2, h, segments),
    makeMat(color)
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function sphere(parent, radius, color, x, y, z, scale = 1) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 14),
    makeMat(color)
  );
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function capsule(parent, radius, length, color, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius, length, 5, 10),
    makeMat(color)
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeLimb(parent, x, y, upperLength, lowerLength, color) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  parent.add(pivot);

  capsule(pivot, 0.105, upperLength - 0.18, color, 0, -upperLength / 2, 0);
  const joint = sphere(pivot, 0.115, '#b98b70', 0, -upperLength, 0);
  const lower = new THREE.Group();
  lower.position.y = -upperLength;
  pivot.add(lower);
  capsule(lower, 0.085, lowerLength - 0.16, color, 0, -lowerLength / 2, 0);
  sphere(lower, 0.085, '#b98b70', 0, -lowerLength, 0);
  return { pivot, lower, joint };
}

function createHuman() {
  const root = new THREE.Group();

  const skin = '#b98568';
  const shirt = '#1767a8';
  const trousers = '#182b48';
  const shoes = '#10141d';

  // Torso and waist
  capsule(root, 0.23, 0.48, shirt, 0, 1.22, 0);
  cylinder(root, 0.19, 0.2, 0.13, trousers, 0, 0.88, 0);
  cylinder(root, 0.105, 0.11, 0.15, skin, 0, 1.62, 0);

  // Head, ears and hair
  sphere(root, 0.205, skin, 0, 1.88, 0);
  sphere(root, 0.207, '#20212a', 0, 2.015, -0.018, 0.88);
  sphere(root, 0.055, skin, -0.2, 1.87, 0);
  sphere(root, 0.055, skin, 0.2, 1.87, 0);

  // Face details
  sphere(root, 0.018, '#171923', -0.075, 1.9, 0.18);
  sphere(root, 0.018, '#171923', 0.075, 1.9, 0.18);

  // Shoulder caps
  sphere(root, 0.13, shirt, -0.27, 1.43, 0);
  sphere(root, 0.13, shirt, 0.27, 1.43, 0);

  const leftArm = makeLimb(root, -0.29, 1.4, 0.38, 0.36, shirt);
  const rightArm = makeLimb(root, 0.29, 1.4, 0.38, 0.36, shirt);

  const leftLeg = makeLimb(root, -0.12, 0.84, 0.48, 0.43, trousers);
  const rightLeg = makeLimb(root, 0.12, 0.84, 0.48, 0.43, trousers);

  // Shoes
  const leftShoe = box(root, 0.19, 0.11, 0.32, shoes, -0.12, -0.08, 0.07);
  const rightShoe = box(root, 0.19, 0.11, 0.32, shoes, 0.12, -0.08, 0.07);
  leftShoe.position.z = 0.09;
  rightShoe.position.z = 0.09;

  root.userData.limbs = { leftArm, rightArm, leftLeg, rightLeg };
  root.position.set(0, 0, 3.4);
  scene.add(root);
  return root;
}

function makeLab() {
  const floorMat = makeMat('#a9b4c2');
  const wallMat = makeMat('#d9e2ec');
  const trimMat = makeMat('#42617e', 0.45, 0.25);

  // Building floor and exterior
  box(scene, 12, 0.25, 11, '#8a9aaa', 0, -0.13, -9.5);
  box(scene, 12, 0.18, 8, '#536779', 0, -0.04, 2.2);
  box(scene, 12, 0.1, 30, '#315044', 0, -0.24, 5, makeMat('#315044'));

  // Front wall, with a doorway gap in the centre
  box(scene, 4.75, 3.5, 0.28, wallMat, -3.625, 1.75, -4.1);
  box(scene, 4.75, 3.5, 0.28, wallMat, 3.625, 1.75, -4.1);
  box(scene, 2.5, 0.55, 0.28, wallMat, 0, 3.225, -4.1);

  // Side and back walls
  box(scene, 0.28, 3.5, 10.8, wallMat, -6, 1.75, -9.5);
  box(scene, 0.28, 3.5, 10.8, wallMat, 6, 1.75, -9.5);
  box(scene, 12, 3.5, 0.28, wallMat, 0, 1.75, -14.9);

  // Roof
  box(scene, 12.4, 0.25, 11.2, '#26394f', 0, 3.62, -9.5);

  // Entrance frame
  box(scene, 0.18, 3.0, 0.42, '#31516d', -1.28, 1.5, -4.02);
  box(scene, 0.18, 3.0, 0.42, '#31516d', 1.28, 1.5, -4.02);
  box(scene, 2.72, 0.16, 0.42, '#31516d', 0, 3.02, -4.02);

  // Door pivot: door opens outward when tapped
  doorPivot = new THREE.Group();
  doorPivot.position.set(-1.16, 0, -4.0);
  scene.add(doorPivot);
  box(doorPivot, 2.25, 2.85, 0.13, '#28577a', 1.125, 1.43, 0);
  box(doorPivot, 0.08, 2.65, 0.04, '#6db9e9', 1.125, 1.43, 0.09);
  sphere(doorPivot, 0.07, '#d4b45c', 2.0, 1.35, 0.12);

  // Sign
  box(scene, 3.5, 0.62, 0.12, '#071b30', 0, 3.85, -3.9);
  addTextSign('PHYSICS LAB', 0, 3.85, -3.82);

  // Interior windows
  for (const x of [-4.2, 4.2]) {
    box(scene, 0.06, 1.35, 2.2, '#72b7d7', x, 2.0, -9.5);
    box(scene, 0.1, 1.5, 0.1, trimMat, x, 2.0, -9.5);
  }

  // Lab benches and apparatus
  makeBench(-3.4, -8.2);
  makeBench(3.4, -8.2);
  makeBench(0, -12.1);

  // Storage cabinets
  box(scene, 1.5, 2.3, 0.55, '#37516b', -5.1, 1.15, -13.7);
  box(scene, 1.5, 2.3, 0.55, '#37516b', 5.1, 1.15, -13.7);
  for (let y = 0.55; y < 2.2; y += 0.55) {
    box(scene, 1.53, 0.035, 0.58, '#8db4ca', -5.1, y, -13.38);
    box(scene, 1.53, 0.035, 0.58, '#8db4ca', 5.1, y, -13.38);
  }

  // Ceiling lights
  for (const x of [-3.5, 0, 3.5]) {
    box(scene, 1.7, 0.08, 0.3, '#d9f4ff', x, 3.43, -9.5);
  }
}

function addTextSign(text, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#071b30';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#6bd5ff';
  ctx.font = 'bold 58px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.82), material);
  plane.position.set(x, y, z);
  scene.add(plane);
}

function makeBench(x, z) {
  box(scene, 2.6, 0.13, 1.1, '#76543c', x, 1.05, z);
  for (const dx of [-1.12, 1.12]) {
    for (const dz of [-0.42, 0.42]) {
      box(scene, 0.12, 1.0, 0.12, '#384a5c', x + dx, 0.5, z + dz);
    }
  }

  // Spring, stand, lens and measuring cylinder
  cylinder(scene, 0.055, 0.055, 0.8, '#b5c8d6', x - 0.8, 1.52, z, 12);
  cylinder(scene, 0.3, 0.3, 0.07, '#9aaaba', x - 0.8, 1.12, z, 20);
  for (let i = 0; i < 7; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.018, 8, 24),
      makeMat('#e2a83b', 0.3, 0.5)
    );
    ring.position.set(x - 0.8, 1.9 + i * 0.075, z);
    scene.add(ring);
  }

  cylinder(scene, 0.13, 0.13, 0.08, '#3b83a8', x + 0.05, 1.16, z, 24);
  cylinder(scene, 0.09, 0.09, 0.45, '#b9e4f1', x + 0.05, 1.42, z, 24);
  cylinder(scene, 0.19, 0.19, 0.07, '#a7b6c2', x + 0.85, 1.16, z, 24);
  sphere(scene, 0.18, '#6ab4d5', x + 0.85, 1.35, z, 0.7);
}

function initWorld() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#8ab8d1');
  scene.fog = new THREE.Fog('#8ab8d1', 20, 55);
  clock = new THREE.Clock();

  camera = new THREE.PerspectiveCamera(65, 1, 0.1, 100);
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  world.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight('#dff5ff', '#45536a', 2.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d5', 2.2);
  sun.position.set(-8, 15, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  // Outdoor environment
  box(scene, 80, 0.2, 80, '#3d704c', 0, -0.4, 0);
  for (let i = 0; i < 28; i++) {
    const x = (Math.random() - 0.5) * 65;
    const z = (Math.random() - 0.5) * 65;
    if (Math.abs(x) < 8 && z < 8 && z > -17) continue;
    cylinder(scene, 0.18, 0.28, 2.0, '#62432d', x, 0.55, z, 8);
    sphere(scene, 1.0, '#286747', x, 1.9, z, 1.1);
  }

  makeLab();
  player = createHuman();
  yaw = 0;
  pitch = 0.16;
  cameraDistance = 5.5;
  doorOpen = false;
  insideLab = false;
  updateStatus();
  resize();
  window.addEventListener('resize', resize);
  setupControls();
}

function resize() {
  if (!renderer || !camera) return;
  const w = world.clientWidth || window.innerWidth;
  const h = world.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

function setupControls() {
  const base = $('joyBase');
  const knob = $('joyKnob');
  let active = false;
  let pointerId = null;

  function joyMove(e) {
    if (!active || e.pointerId !== pointerId) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const max = rect.width * 0.31;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = dx / len * max;
      dy = dy / len * max;
    }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    moveX = dx / max;
    moveY = dy / max;
  }

  base.addEventListener('pointerdown', e => {
    active = true;
    pointerId = e.pointerId;
    base.setPointerCapture(pointerId);
    joyMove(e);
  });
  base.addEventListener('pointermove', joyMove);
  const joyEnd = e => {
    if (e.pointerId !== pointerId) return;
    active = false;
    pointerId = null;
    moveX = moveY = 0;
    knob.style.transform = 'translate(0,0)';
  };
  base.addEventListener('pointerup', joyEnd);
  base.addEventListener('pointercancel', joyEnd);

  // Drag anywhere on the game world to rotate the camera.
  let looking = false, lastX = 0, lastY = 0;
  renderer.domElement.addEventListener('pointerdown', e => {
    looking = true;
    lastX = e.clientX;
    lastY = e.clientY;
    renderer.domElement.setPointerCapture(e.pointerId);
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!looking) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    yaw -= dx * 0.006;
    pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, -0.12, 0.75);
  });
  renderer.domElement.addEventListener('pointerup', () => looking = false);
  renderer.domElement.addEventListener('pointercancel', () => looking = false);
}

function toggleDoor() {
  if (!player || distanceToDoor() > 3.0) return;
  doorOpen = !doorOpen;
  doorPivot.rotation.y = doorOpen ? -Math.PI * 0.48 : 0;
  showToast(doorOpen ? 'DOOR OPENED · WALK INSIDE' : 'DOOR CLOSED');
  updateStatus();
}

function distanceToDoor() {
  return Math.hypot(player.position.x, player.position.z + 4.0);
}

function updateStatus() {
  $('status').textContent = insideLab
    ? 'INSIDE PHYSICS LAB · EXPLORE THE ROOM'
    : 'LAB EXTERIOR · WALK TO THE ENTRANCE';
  $('hint').textContent = insideLab
    ? 'Explore the laboratory. Experiment book and apparatus interaction will be added next.'
    : 'Walk to the entrance. Tap OPEN LAB DOOR, then move through the doorway.';
}

function showToast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
}

function animate(now) {
  if (!running || !renderer) return;
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  const speed = 3.0;
  const forward = -moveY;
  const side = moveX;
  const moving = Math.hypot(forward, side) > 0.08;

  if (moving) {
    const fx = Math.sin(yaw) * forward + Math.cos(yaw) * side;
    const fz = -Math.cos(yaw) * forward + Math.sin(yaw) * side;
    const nextX = player.position.x + fx * speed * dt;
    const nextZ = player.position.z + fz * speed * dt;

    // Keep the player in the outdoor area or inside the laboratory.
    const withinLab = nextZ < -4.35 && doorOpen &&
      Math.abs(nextX) < 5.45 && nextZ > -14.2;
    const doorway = nextZ < -3.8 && nextZ > -5.1 && Math.abs(nextX) < 1.15 && doorOpen;
    const outside = nextZ >= -3.8 && nextZ < 12 && Math.abs(nextX) < 20;

    if (withinLab || doorway || outside) {
      player.position.x = THREE.MathUtils.clamp(nextX, -5.5, 5.5);
      player.position.z = THREE.MathUtils.clamp(nextZ, -14.2, 12);
    }

    player.rotation.y = Math.atan2(fx, -fz);
    walkTime += dt * 9;
  }

  const limbs = player.userData.limbs;
  const swing = moving ? Math.sin(walkTime) * 0.58 : 0;
  limbs.leftLeg.pivot.rotation.x = swing;
  limbs.rightLeg.pivot.rotation.x = -swing;
  limbs.leftArm.pivot.rotation.x = -swing * 0.75;
  limbs.rightArm.pivot.rotation.x = swing * 0.75;
  limbs.leftLeg.lower.rotation.x = moving ? Math.max(0, -Math.sin(walkTime)) * 0.65 : 0;
  limbs.rightLeg.lower.rotation.x = moving ? Math.max(0, Math.sin(walkTime)) * 0.65 : 0;

  // Detect entry only after the player walks through the open doorway.
  if (!insideLab && player.position.z < -5.2 && doorOpen) {
    insideLab = true;
    updateStatus();
    showToast('WELCOME TO THE PHYSICS LAB');
  }
  if (insideLab && player.position.z > -3.2) {
    insideLab = false;
    updateStatus();
    showToast('YOU ARE OUTSIDE THE LAB');
  }

  const nearDoor = distanceToDoor() < 3.0;
  $('interactWrap').classList.toggle('hidden', !nearDoor);
  $('interactBtn').textContent = doorOpen ? 'CLOSE LAB DOOR' : 'OPEN LAB DOOR';

  // Third-person follow camera
  const target = new THREE.Vector3(
    player.position.x,
    player.position.y + 1.25,
    player.position.z
  );
  const horizontal = Math.cos(pitch) * cameraDistance;
  const camPos = new THREE.Vector3(
    target.x - Math.sin(yaw) * horizontal,
    target.y + Math.sin(pitch) * cameraDistance + 1.0,
    target.z + Math.cos(yaw) * horizontal
  );
  camera.position.lerp(camPos, 0.12);
  camera.lookAt(target.x, target.y + 0.15, target.z);

  renderer.render(scene, camera);
}

$('homeBtn').addEventListener('click', showMenu);
