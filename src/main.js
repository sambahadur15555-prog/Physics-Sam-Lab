import * as THREE from 'three';
import './style.css';

const $ = id => document.getElementById(id);

const ui = {
  game: $('game'),
  status: $('status'),
  interact: $('interact'),
  joy: $('joy'),
  knob: $('knob'),
  run: $('run'),
  jump: $('jump'),
  camera: $('camera'),
  loading: $('loading'),
  message: $('message')
};

let scene, camera, renderer, clock;
let player, doorPivot;
let running = false;
let doorOpen = false;
let insideLab = false;
let yaw = 0;
let pitch = 0.22;
let cameraDistance = 6;
let moveX = 0, moveY = 0;
let runHeld = false;
let verticalVelocity = 0;
let onGround = true;
let walkTime = 0;
let lastTime = 0;
let activeTarget = 'door';
let messageTimer = null;
let apparatus = [];

function material(color, roughness=0.8, metalness=0) {
  return new THREE.MeshStandardMaterial({color,roughness,metalness});
}

function box(parent,w,h,d,color,x,y,z,mat=null) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w,h,d),
    mat || material(color)
  );
  mesh.position.set(x,y,z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function sphere(parent,r,color,x,y,z,scale=1) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r,18,12),
    material(color)
  );
  mesh.position.set(x,y,z);
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent,r1,r2,h,color,x,y,z,segments=16) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r1,r2,h,segments),
    material(color)
  );
  mesh.position.set(x,y,z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function capsule(parent,r,length,color,x,y,z) {
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(r,length,4,8),
    material(color)
  );
  mesh.position.set(x,y,z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function limb(parent,x,y,upper,lower,color) {
  const pivot = new THREE.Group();
  pivot.position.set(x,y,0);
  parent.add(pivot);

  capsule(pivot,.105,upper-.12,color,0,-upper/2,0);
  sphere(pivot,.105,'#b98568',0,-upper,0);

  const lowerPart = new THREE.Group();
  lowerPart.position.y = -upper;
  pivot.add(lowerPart);
  capsule(lowerPart,.085,lower-.12,color,0,-lower/2,0);
  sphere(lowerPart,.08,'#b98568',0,-lower,0);

  return {pivot,lower:lowerPart};
}

function createPlayer() {
  const root = new THREE.Group();
  const shirt = '#1767a8';
  const pants = '#182b48';
  const skin = '#b98568';

  capsule(root,.23,.48,shirt,0,1.22,0);
  cylinder(root,.19,.2,.13,pants,0,.88,0);
  cylinder(root,.105,.11,.15,skin,0,1.62,0);

  sphere(root,.205,skin,0,1.88,0);
  sphere(root,.207,'#20212a',0,2.015,-.018,.88);
  sphere(root,.055,skin,-.2,1.87,0);
  sphere(root,.055,skin,.2,1.87,0);
  sphere(root,.018,'#171923',-.075,1.9,.18);
  sphere(root,.018,'#171923',.075,1.9,.18);

  sphere(root,.13,shirt,-.27,1.43,0);
  sphere(root,.13,shirt,.27,1.43,0);

  const leftArm = limb(root,-.29,1.4,.38,.36,shirt);
  const rightArm = limb(root,.29,1.4,.38,.36,shirt);
  const leftLeg = limb(root,-.12,.84,.48,.43,pants);
  const rightLeg = limb(root,.12,.84,.48,.43,pants);

  box(root,.19,.11,.32,'#10141d',-.12,-.08,.09);
  box(root,.19,.11,.32,'#10141d',.12,-.08,.09);

  root.userData.limbs={leftArm,rightArm,leftLeg,rightLeg};
  root.position.set(0,0,3.4);
  scene.add(root);
  return root;
}

function makeTree(x,z,scale=1) {
  cylinder(scene,.16*scale,.24*scale,1.8*scale,'#62432d',
    x,.5*scale,z,8);
  sphere(scene,.95*scale,'#286747',x,1.65*scale,z,1.1);
  sphere(scene,.65*scale,'#347c4c',
    x+.45*scale,1.9*scale,z-.15*scale);
}

function addSign(label,x,y,z) {
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#071b30';
  ctx.fillRect(0,0,512,128);
  ctx.fillStyle='#75d8ff';
  ctx.font='bold 55px Arial';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(label,256,64);

  const texture=new THREE.CanvasTexture(canvas);
  const mesh=new THREE.Mesh(
    new THREE.PlaneGeometry(3.3,.82),
    new THREE.MeshBasicMaterial({map:texture})
  );
  mesh.position.set(x,y,z);
  scene.add(mesh);
}

function makeBench(x,z,index) {
  box(scene,2.6,.13,1.1,'#76543c',x,1.05,z);
  for(const dx of [-1.12,1.12]){
    for(const dz of [-.42,.42]){
      box(scene,.12,1,.12,'#384a5c',x+dx,.5,z+dz);
    }
  }

  // Spring apparatus
  cylinder(scene,.055,.055,.8,'#b5c8d6',x-.8,1.52,z,12);
  cylinder(scene,.3,.3,.07,'#9aaaba',x-.8,1.12,z,20);
  for(let i=0;i<7;i++){
    const ring=new THREE.Mesh(
      new THREE.TorusGeometry(.13,.018,8,24),
      material('#e2a83b',.3,.5)
    );
    ring.position.set(x-.8,1.9+i*.075,z);
    scene.add(ring);
  }

  // Measuring cylinder
  cylinder(scene,.13,.13,.08,'#3b83a8',x+.05,1.16,z,24);
  cylinder(scene,.09,.09,.45,'#b9e4f1',x+.05,1.42,z,24);

  // Lens and stand
  cylinder(scene,.19,.19,.07,'#a7b6c2',x+.85,1.16,z,24);
  sphere(scene,.18,'#6ab4d5',x+.85,1.35,z,.7);

  apparatus.push({
    position:new THREE.Vector3(x,0,z),
    name:index===0?'SPRING EXPERIMENT':
      index===1?'MEASUREMENT EXPERIMENT':'OPTICS EXPERIMENT',
    description:index===0
      ?'Hooke’s law: F = kx. Study the relationship between force and extension.'
      :index===1
      ?'Measure volume and length. Record observations and calculate uncertainty.'
      :'Study refraction, focal length and image formation using optical equipment.'
  });
}

function makeLab() {
  const wall=material('#d9e2ec');
  const trim=material('#42617e',.45,.25);

  box(scene,12,.25,11,'#8a9aaa',0,-.13,-9.5);
  box(scene,12,.18,8,'#536779',0,-.04,2.2);

  // Exterior walls, with entrance gap
  box(scene,4.75,3.5,.28,'#d9e2ec',-3.625,1.75,-4.1,wall);
  box(scene,4.75,3.5,.28,'#d9e2ec',3.625,1.75,-4.1,wall);
  box(scene,2.5,.55,.28,'#d9e2ec',0,3.225,-4.1,wall);

  box(scene,.28,3.5,10.8,'#d9e2ec',-6,1.75,-9.5,wall);
  box(scene,.28,3.5,10.8,'#d9e2ec',6,1.75,-9.5,wall);
  box(scene,12,3.5,.28,'#d9e2ec',0,1.75,-14.9,wall);
  box(scene,12.4,.25,11.2,'#26394f',0,3.62,-9.5);

  box(scene,.18,3,.42,'#31516d',-1.28,1.5,-4.02);
  box(scene,.18,3,.42,'#31516d',1.28,1.5,-4.02);
  box(scene,2.72,.16,.42,'#31516d',0,3.02,-4.02);

  doorPivot=new THREE.Group();
  doorPivot.position.set(-1.16,0,-4);
  scene.add(doorPivot);
  box(doorPivot,2.25,2.85,.13,'#28577a',1.125,1.43,0);
  box(doorPivot,.08,2.65,.04,'#6db9e9',1.125,1.43,.09);
  sphere(doorPivot,.07,'#d4b45c',2,1.35,.12);

  box(scene,3.5,.62,.12,'#071b30',0,3.85,-3.9);
  addSign('PHYSICS LAB',0,3.85,-3.82);

  for(const x of [-4.2,4.2]){
    box(scene,.06,1.35,2.2,'#72b7d7',x,2,-9.5);
    box(scene,.1,1.5,.1,'#42617e',x,2,-9.5,trim);
  }

  makeBench(-3.4,-8.2,0);
  makeBench(3.4,-8.2,1);
  makeBench(0,-12.1,2);

  box(scene,1.5,2.3,.55,'#37516b',-5.1,1.15,-13.7);
  box(scene,1.5,2.3,.55,'#37516b',5.1,1.15,-13.7);

  for(let y=.55;y<2.2;y+=.55){
    box(scene,1.53,.035,.58,'#8db4ca',-5.1,y,-13.38);
    box(scene,1.53,.035,.58,'#8db4ca',5.1,y,-13.38);
  }

  for(const x of [-3.5,0,3.5]){
    box(scene,1.7,.08,.3,'#d9f4ff',x,3.43,-9.5);
  }
}

function initWorld() {
  scene=new THREE.Scene();
  scene.background=new THREE.Color('#8ab8d1');
  scene.fog=new THREE.Fog('#8ab8d1',25,75);

  camera=new THREE.PerspectiveCamera(65,1,.1,120);
  renderer=new THREE.WebGLRenderer({
    antialias:false,
    powerPreference:'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  ui.game.insertBefore(renderer.domElement,ui.game.firstChild);

  scene.add(new THREE.HemisphereLight('#dff5ff','#45536a',2));
  const sun=new THREE.DirectionalLight('#fff0d5',2);
  sun.position.set(-8,15,8);
  sun.castShadow=true;
  sun.shadow.mapSize.set(768,768);
  scene.add(sun);

  box(scene,80,.2,80,'#3d704c',0,-.4,0);

  // Road
  box(scene,5,.05,30,'#343d48',0,-.27,4);
  for(let z=-9;z<18;z+=4){
    box(scene,.12,.04,1.8,'#d8d7b2',0,-.23,z);
  }

  for(let i=0;i<32;i++){
    const x=(Math.random()-.5)*65;
    const z=(Math.random()-.5)*65;
    if(Math.abs(x)<9&&z<8&&z>-17)continue;
    makeTree(x,z,.8+Math.random()*.6);
  }

  makeLab();
  player=createPlayer();

  yaw=0;
  pitch=.2;
  cameraDistance=6;
  doorOpen=false;
  insideLab=false;

  resize();
  window.addEventListener('resize',resize);
  setupControls();
  updateStatus();
}

function resize() {
  if(!renderer||!camera)return;
  const w=ui.game.clientWidth||window.innerWidth;
  const h=ui.game.clientHeight||window.innerHeight;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h);
}

function setupControls() {
  let active=false;
  let pointerId=null;

  function joyMove(e){
    if(!active||e.pointerId!==pointerId)return;
    const rect=ui.joy.getBoundingClientRect();
    let dx=e.clientX-(rect.left+rect.width/2);
    let dy=e.clientY-(rect.top+rect.height/2);
    const max=rect.width*.31;
    const len=Math.hypot(dx,dy);
    if(len>max){dx=dx/len*max;dy=dy/len*max;}
    ui.knob.style.transform=`translate(${dx}px,${dy}px)`;
    moveX=dx/max;
    moveY=dy/max;
  }

  ui.joy.addEventListener('pointerdown',e=>{
    active=true;
    pointerId=e.pointerId;
    ui.joy.setPointerCapture(pointerId);
    joyMove(e);
  });
  ui.joy.addEventListener('pointermove',joyMove);

  function joyEnd(e){
    if(e.pointerId!==pointerId)return;
    active=false;
    pointerId=null;
    moveX=moveY=0;
    ui.knob.style.transform='translate(0,0)';
  }
  ui.joy.addEventListener('pointerup',joyEnd);
  ui.joy.addEventListener('pointercancel',joyEnd);

  let looking=false,lastX=0,lastY=0;
  renderer.domElement.addEventListener('pointerdown',e=>{
    looking=true;
    lastX=e.clientX;
    lastY=e.clientY;
    renderer.domElement.setPointerCapture(e.pointerId);
  });
  renderer.domElement.addEventListener('pointermove',e=>{
    if(!looking)return;
    const dx=e.clientX-lastX;
    const dy=e.clientY-lastY;
    lastX=e.clientX;
    lastY=e.clientY;
    yaw-=dx*.006;
    pitch=THREE.MathUtils.clamp(pitch+dy*.004,-.12,.75);
  });
  renderer.domElement.addEventListener('pointerup',()=>looking=false);
  renderer.domElement.addEventListener('pointercancel',()=>looking=false);

  ui.run.addEventListener('pointerdown',e=>{
    e.preventDefault();
    runHeld=true;
  });
  const stopRun=()=>runHeld=false;
  ui.run.addEventListener('pointerup',stopRun);
  ui.run.addEventListener('pointercancel',stopRun);
  ui.run.addEventListener('pointerleave',stopRun);

  ui.jump.addEventListener('click',()=>{
    if(onGround){
      verticalVelocity=5.5;
      onGround=false;
    }
  });

  ui.camera.addEventListener('click',()=>{
    cameraDistance=cameraDistance<=4?6:3.5;
  });

  ui.interact.addEventListener('click',interact);
}

function distanceToDoor(){
  return Math.hypot(player.position.x,player.position.z+4);
}

function showMessage(text) {
  ui.message.textContent=text;
  ui.message.classList.remove('hidden');
  clearTimeout(messageTimer);
  messageTimer=setTimeout(()=>ui.message.classList.add('hidden'),3500);
}

function updateStatus() {
  ui.status.textContent=insideLab
    ?'INSIDE PHYSICS LAB · EXPLORE'
    :'OPEN WORLD · PHYSICS LAB';
}

function interact() {
  if(!player)return;

  if(distanceToDoor()<3.2){
    doorOpen=!doorOpen;
    doorPivot.rotation.y=doorOpen?-Math.PI*.48:0;
    showMessage(doorOpen
      ?'LAB DOOR OPENED. WALK THROUGH THE ENTRANCE.'
      :'LAB DOOR CLOSED.');
    return;
  }

  let nearest=null;
  let nearestDistance=Infinity;
  for(const item of apparatus){
    const d=player.position.distanceTo(item.position);
    if(d<3.3&&d<nearestDistance){
      nearest=item;
      nearestDistance=d;
    }
  }

  if(nearest){
    showMessage(nearest.name+' | '+nearest.description);
  }else if(insideLab){
    showMessage('Explore the laboratory benches and physics apparatus.');
  }else{
    showMessage('Walk closer to the Physics Lab entrance.');
  }
}

function animate(now) {
  if(!running||!renderer)return;
  const dt=Math.min((now-lastTime)/1000,.05);
  lastTime=now;

  const forward=-moveY;
  const side=moveX;
  const moving=Math.hypot(forward,side)>.08;
  const speed=runHeld?5.2:2.8;

  if(moving){
    const fx=Math.sin(yaw)*forward+Math.cos(yaw)*side;
    const fz=-Math.cos(yaw)*forward+Math.sin(yaw)*side;
    const nx=player.position.x+fx*speed*dt;
    const nz=player.position.z+fz*speed*dt;

    const outside=nz>=-3.8&&nz<30&&Math.abs(nx)<30;
    const doorway=doorOpen&&nz<-3.8&&nz>-5.2&&Math.abs(nx)<1.2;
    const inside=doorOpen&&nz<=-5.2&&nz>-14.2&&Math.abs(nx)<5.5;

    if(outside||doorway||inside){
      player.position.x=THREE.MathUtils.clamp(nx,-5.5,5.5);
      player.position.z=THREE.MathUtils.clamp(nz,-14.2,30);
    }
    player.rotation.y=Math.atan2(fx,-fz);
    walkTime+=dt*(runHeld?13:9);
  }

  verticalVelocity-=12*dt;
  player.position.y+=verticalVelocity*dt;
  if(player.position.y<=0){
    player.position.y=0;
    verticalVelocity=0;
    onGround=true;
  }

  const limbs=player.userData.limbs;
  const swing=moving?Math.sin(walkTime)*.58:0;
  limbs.leftLeg.pivot.rotation.x=swing;
  limbs.rightLeg.pivot.rotation.x=-swing;
  limbs.leftArm.pivot.rotation.x=-swing*.75;
  limbs.rightArm.pivot.rotation.x=swing*.75;
  limbs.leftLeg.lower.rotation.x=moving?Math.max(0,-Math.sin(walkTime))*.65:0;
  limbs.rightLeg.lower.rotation.x=moving?Math.max(0,Math.sin(walkTime))*.65:0;

  const wasInside=insideLab;
  insideLab=player.position.z<-5.2;
  if(insideLab!==wasInside){
    updateStatus();
    showMessage(insideLab?'WELCOME TO THE PHYSICS LAB':'YOU ARE OUTSIDE THE LAB');
  }

  if(distanceToDoor()<3.2){
    ui.interact.textContent=doorOpen?'CLOSE DOOR':'OPEN LAB';
  }else{
    ui.interact.textContent='INTERACT';
  }

  const target=new THREE.Vector3(
    player.position.x,
    player.position.y+1.25,
    player.position.z
  );
  const horizontal=Math.cos(pitch)*cameraDistance;
  const camPos=new THREE.Vector3(
    target.x-Math.sin(yaw)*horizontal,
    target.y+Math.sin(pitch)*cameraDistance+1,
    target.z+Math.cos(yaw)*horizontal
  );
  camera.position.lerp(camPos,.14);
  camera.lookAt(target.x,target.y+.15,target.z);

  renderer.render(scene,camera);
}

function start() {
  try{
    initWorld();
    running=true;
    lastTime=performance.now();
    renderer.setAnimationLoop(animate);
    ui.loading.style.display='none';
  }catch(error){
    ui.loading.style.display='grid';
    ui.loading.textContent='3D START ERROR: '+error.message;
    console.error(error);
  }
}

start();
