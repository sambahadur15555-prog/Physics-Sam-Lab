import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './style.css';

const $ = id => document.getElementById(id);
const ui = {
  game:$('game'), status:$('status'), interact:$('interact'),
  joy:$('joy'), knob:$('knob'), run:$('run'),
  jump:$('jump'), camera:$('camera'), loading:$('loading'),
  message:$('message')
};

let scene,camera,renderer,player,doorPivot;
let yaw=0,pitch=.2,cameraDistance=6;
let moveX=0,moveY=0,runHeld=false;
let verticalVelocity=0,onGround=true;
let doorOpen=false,insideLab=false;
let walkTime=0,lastTime=0,messageTimer;
const apparatus=[];
const worldColliders=[];
let characterMixer=null;
let characterActions={};
let currentCharacterAction='Idle';

function material(color,roughness=.8,metalness=0){
  return new THREE.MeshStandardMaterial({color,roughness,metalness});
}
function box(parent,w,h,d,color,x,y,z,mat=null){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat||material(color));
  m.position.set(x,y,z);
  m.castShadow=true;
  m.receiveShadow=true;
  parent.add(m);
  return m;
}
function sphere(parent,r,color,x,y,z,scale=1){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,18,12),material(color));
  m.position.set(x,y,z);
  m.scale.setScalar(scale);
  m.castShadow=true;
  parent.add(m);
  return m;
}
function cylinder(parent,r1,r2,h,color,x,y,z,n=16){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,n),material(color));
  m.position.set(x,y,z);
  m.castShadow=true;
  parent.add(m);
  return m;
}
function capsule(parent,r,len,color,x,y,z){
  const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,4,8),material(color));
  m.position.set(x,y,z);
  m.castShadow=true;
  parent.add(m);
  return m;
}

/* TERRAIN */
function createTerrain(){
  const geo=new THREE.PlaneGeometry(100,100,80,80);
  geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  const colors=[];

  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    let h=Math.sin(x*.18)*.18+
          Math.cos(z*.14)*.2+
          Math.sin((x+z)*.11)*.12;

    if(Math.abs(x)<8 && z<24 && z>-19) h*=.12;
    p.setY(i,h);

    const shade=.88+Math.sin(x*1.7+z*.9)*.07;
    colors.push(.18*shade,.34*shade,.19*shade);
  }

  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();

  const ground=new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({vertexColors:true,roughness:1})
  );
  ground.receiveShadow=true;
  scene.add(ground);

  box(scene,5.4,.07,42,'#303943',0,-.05,6);

  for(let z=-13;z<27;z+=4){
    box(scene,.12,.025,1.65,'#d7d0a9',0,0,z);
  }

  box(scene,3.1,.09,18,'#b7a58a',0,.01,-.2);
  for(let z=7;z>-8;z-=2.2){
    box(scene,2.9,.035,.08,'#d9c9a9',0,.075,z);
  }
}

/* ENVIRONMENT */
function makeTree(x,z,s=1){
  const g=new THREE.Group();
  g.position.set(x,0,z);
  g.scale.setScalar(s);
  scene.add(g);

  cylinder(g,.18,.25,1.65,'#5c3e2c',0,.72,0,9);
  sphere(g,.92,'#286747',0,1.72,0);
  sphere(g,.62,'#397e4c',-.48,1.95,.12);
  sphere(g,.58,'#2a6842',.48,1.92,-.12);
  worldColliders.push({
    type:'circle', x:x, z:z, radius:.72*s+.42
  });
}
function makeBush(x,z,s=1){
  const g=new THREE.Group();
  g.position.set(x,.05,z);
  g.scale.setScalar(s);
  scene.add(g);
  sphere(g,.48,'#2b7045',0,.35,0);
  sphere(g,.35,'#3b8852',.28,.48,.05);
}
function makeRock(x,z,s=1){
  const m=new THREE.Mesh(
    new THREE.DodecahedronGeometry(.55*s,0),
    material('#6d7776',1)
  );
  m.position.set(x,.15*s,z);
  m.scale.set(1,.55,1.2);
  m.rotation.y=x;
  m.castShadow=true;
  scene.add(m);
  worldColliders.push({
    type:'circle', x:x, z:z, radius:.48*s+.42
  });
}
function addLandscape(){
  for(let row=0;row<3;row++){
    const z=-34-row*7;
    for(let i=0;i<16;i++){
      const h=4+Math.abs(Math.sin(i*1.7+row)*5)+row;
      const m=new THREE.Mesh(
        new THREE.ConeGeometry(5+row*1.2,h,5),
        material(row===0?'#536d71':row===1?'#405b62':'#344d57',1)
      );
      m.position.set(-42+i*5.6,h*.48,z+Math.sin(i)*2);
      m.scale.z=.45;
      scene.add(m);
    }
  }

  for(let i=0;i<9;i++){
    const g=new THREE.Group();
    for(let j=0;j<4;j++){
      sphere(g,1.4,'#eff8fa',j*1.5,0,(j%2)*.5);
    }
    g.position.set(-32+i*8,14+(i%3)*2,-25-(i%3)*8);
    g.scale.set(1.6,.35,1);
    scene.add(g);
  }

  for(let i=0;i<48;i++){
    const x=(Math.random()-.5)*78;
    const z=(Math.random()-.5)*80;
    if(Math.abs(x)<9 && z<25 && z>-20) continue;
    makeTree(x,z,.75+Math.random()*.55);
  }
  for(let i=0;i<30;i++){
    const x=(Math.random()-.5)*65;
    const z=(Math.random()-.5)*65;
    if(Math.abs(x)<8 && z<24 && z>-20) continue;
    makeBush(x,z,.55+Math.random()*.55);
  }
  for(let i=0;i<24;i++){
    makeRock((Math.random()-.5)*60,(Math.random()-.5)*60,.5+Math.random());
  }
}

/* SIGN */
function addSign(label,x,y,z){
  const c=document.createElement('canvas');
  c.width=512;c.height=128;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#0b2232';
  ctx.fillRect(0,0,512,128);
  ctx.strokeStyle='#78d5ff';
  ctx.lineWidth=5;
  ctx.strokeRect(4,4,504,120);
  ctx.fillStyle='#e2f7ff';
  ctx.font='bold 48px Arial';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(label,256,65);

  const tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(
    new THREE.PlaneGeometry(3.5,.8),
    new THREE.MeshBasicMaterial({map:tex})
  );
  m.position.set(x,y,z);
  scene.add(m);
}

/* LAB EQUIPMENT */

function makeBench(x,z,index){
  const g=new THREE.Group();
  g.position.set(x,0,z);
  scene.add(g);

  // Common laboratory table
  box(g,2.7,.14,1.15,'#805b3e',0,1.02,0);
  box(g,2.72,.045,1.18,'#b58a5d',0,1.11,0);

  for(const dx of [-1.18,1.18]){
    for(const dz of [-.43,.43]){
      box(g,.13,1,.13,'#344b5b',dx,.5,dz);
    }
  }

  // Physical equipment differs at every station
  if(index===0){
    // SPRING AND HOOKE'S LAW
    box(g,.12,.12,.12,'#d8e5ed',-.85,1.22,0);
    cylinder(g,.035,.035,.62,'#b9c7d0',-.85,1.57,0,12);

    for(let i=0;i<10;i++){
      const ring=new THREE.Mesh(
        new THREE.TorusGeometry(.14,.018,8,24),
        material('#eab84d',.3,.55)
      );
      ring.position.set(-.85,1.32+i*.055,0);
      g.add(ring);
    }

    box(g,.12,.34,.12,'#e0a43b',-.85,.99,0);
    box(g,.42,.06,.28,'#344c5e',.55,1.22,0);
    cylinder(g,.035,.035,.45,'#dce8ed',.55,1.46,0,12);
    box(g,.04,.35,.04,'#e8f2f5',.55,1.7,0);

    apparatus.push({
      position:new THREE.Vector3(x,0,z),
      name:"SPRING & HOOKE'S LAW",
      description:"Measure spring extension, force and spring constant k. Experiment: F = kx."
    });

  }else if(index===1){
    // OPTICS: RAY BOX, LENS AND PRISM
    box(g,.42,.18,.34,'#263b4c',-.85,1.24,0);
    box(g,.3,.08,.23,'#f1d06c',-.85,1.35,0);

    const prism=new THREE.Mesh(
      new THREE.CylinderGeometry(.23,.23,.34,3,1),
      new THREE.MeshPhysicalMaterial({
        color:'#8edcff',roughness:.12,
        transparent:true,opacity:.68
      })
    );
    prism.rotation.z=Math.PI/2;
    prism.position.set(.05,1.45,0);
    prism.castShadow=true;
    g.add(prism);

    const lens=new THREE.Mesh(
      new THREE.SphereGeometry(.25,24,16),
      new THREE.MeshPhysicalMaterial({
        color:'#9ce4ff',roughness:.08,
        transparent:true,opacity:.72
      })
    );
    lens.scale.set(.28,1.5,.8);
    lens.position.set(.85,1.48,0);
    g.add(lens);

    cylinder(g,.035,.035,.45,'#b6c5ce',-.1,1.48,.38,12);
    box(g,.55,.045,.08,'#344c5e',.8,1.2,.36);

    apparatus.push({
      position:new THREE.Vector3(x,0,z),
      name:"OPTICS & REFRACTION",
      description:"Study light rays, prism refraction, convex lens and focal length."
    });

  }else{
    // ELECTRICITY: BATTERY, SWITCH AND CIRCUIT
    box(g,.38,.42,.28,'#344b5b',-.85,1.4,0);
    box(g,.22,.08,.22,'#d8e5ed',-.85,1.64,0);
    box(g,.12,.12,.12,'#e4b34c',-.85,1.69,0);

    box(g,.5,.24,.3,'#263b4c',0,1.32,0);
    box(g,.28,.05,.2,'#d7e6ed',0,1.47,0);
    cylinder(g,.035,.035,.28,'#e8b64f',0,1.62,0,12);

    for(const xx of [-.85,0,.85]){
      const bulb=new THREE.Mesh(
        new THREE.SphereGeometry(.13,16,12),
        new THREE.MeshStandardMaterial({
          color:'#ffe38a',emissive:'#8b5b12',
          emissiveIntensity:.7
        })
      );
      bulb.position.set(xx,1.72,.35);
      g.add(bulb);
    }

    // Circuit wires
    const wireMat=material('#d3a44b',.35,.45);
    const wire1=new THREE.Mesh(
      new THREE.TorusGeometry(.38,.018,8,28,Math.PI),
      wireMat
    );
    wire1.rotation.z=Math.PI;
    wire1.position.set(-.42,1.36,-.28);
    g.add(wire1);

    apparatus.push({
      position:new THREE.Vector3(x,0,z),
      name:"ELECTRIC CIRCUITS",
      description:"Explore cells, switches, bulbs, current, voltage and resistance. Use V = IR."
    });
  }

  // Expanded table collision boundary
  worldColliders.push({
    type:'box',
    minX:x-1.52,
    maxX:x+1.52,
    minZ:z-.88,
    maxZ:z+.88
  });
}

/* BUILDING */
function makeLab(){
  const wall=material('#d7e1e7',.72);

  box(scene,12,.24,11,'#8d9ca5',0,-.13,-9.5);
  box(scene,11.5,.16,8,'#4c6170',0,-.03,2.2);

  box(scene,4.7,3.55,.3,'#d8e2e8',-3.65,1.78,-4.1,wall);
  box(scene,4.7,3.55,.3,'#d8e2e8',3.65,1.78,-4.1,wall);
  box(scene,2.6,.58,.3,'#d8e2e8',0,3.28,-4.1,wall);

  box(scene,.3,3.55,10.8,'#d8e2e8',-6,1.78,-9.5,wall);
  box(scene,.3,3.55,10.8,'#d8e2e8',6,1.78,-9.5,wall);
  box(scene,12,3.55,.3,'#d8e2e8',0,1.78,-14.9,wall);
  box(scene,12.5,.28,11.2,'#263d50',0,3.7,-9.5);

  for(const x of [-5.85,5.85]){
    box(scene,.22,3.8,.38,'#3e657c',x,1.8,-4);
  }

  for(const x of [-4.45,4.45]){
    box(scene,2.1,1.65,.08,'#6da9bf',x,2.15,-3.91);
    for(const dx of [-1.05,1.05]){
      box(scene,.07,1.75,.12,'#e0edf1',x+dx,2.15,-3.84);
    }
    box(scene,2.1,.07,.12,'#e0edf1',x,2.15,-3.84);
  }

  doorPivot=new THREE.Group();
  doorPivot.position.set(-1.15,0,-3.94);
  scene.add(doorPivot);
  box(doorPivot,2.25,2.92,.13,'#23516c',1.125,1.46,0);
  box(doorPivot,1.82,2.52,.035,'#397c9b',1.125,1.46,.08);
  sphere(doorPivot,.07,'#f2cf77',2,1.38,.15);

  box(scene,3.5,.68,.12,'#0a2435',0,3.93,-3.88);
  addSign('PHYSICS LAB',0,3.93,-3.8);

  for(const x of [-3.5,0,3.5]){
    box(scene,1.7,.07,.34,'#e7f6fa',x,3.48,-9.5);
    const light=new THREE.PointLight('#b9eaff',.65,7);
    light.position.set(x,3.1,-9.5);
    scene.add(light);
  }

  makeBench(-3.35,-8.1,0);
  makeBench(3.35,-8.1,1);
  makeBench(0,-12,2);

  for(const x of [-5.1,5.1]){
    box(scene,1.35,2.25,.55,'#304d63',x,1.13,-13.65);
    for(let y=.55;y<2.1;y+=.5){
      box(scene,1.37,.04,.58,'#8eb8c9',x,y,-13.32);
    }
  }
}

/* PLAYER */
function limb(root,x,y,upper,lower,color){
  const p=new THREE.Group();
  p.position.set(x,y,0);
  root.add(p);

  capsule(p,.105,upper-.13,color,0,-upper/2,0);
  sphere(p,.105,'#a96f55',0,-upper,0,.9);

  const lo=new THREE.Group();
  lo.position.y=-upper;
  p.add(lo);
  capsule(lo,.085,lower-.12,color,0,-lower/2,0);

  return {pivot:p,lower:lo};
}

function createPlayer(){
  const root = new THREE.Group();
  root.position.set(0,0,5.5);
  scene.add(root);

  const loader = new GLTFLoader();

  loader.load(
    '/models/casual-man.glb',
    gltf => {
      const model = gltf.scene;

      const bounds = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      bounds.getSize(size);
      bounds.getCenter(center);

      const targetHeight = 1.78;
      const scale = targetHeight / Math.max(size.y,0.01);
      model.scale.setScalar(scale);

      model.position.x = -center.x * scale;
      model.position.z = -center.z * scale;
      model.position.y = -bounds.min.y * scale;

      model.traverse(obj => {
        if(obj.isMesh){
          obj.castShadow = true;
          obj.receiveShadow = true;
          if(obj.material){
            const materials = Array.isArray(obj.material)
              ? obj.material : [obj.material];
            materials.forEach(m => {
              m.needsUpdate = true;
            });
          }
        }
      });

      root.add(model);

      // Facial details, positioned on the +Z-facing head
      const face = new THREE.Group();
      face.position.set(
        0,
        1.61,
        (bounds.max.z-center.z)*scale + .012
      );

      const eyeWhite = new THREE.MeshStandardMaterial({
        color:'#f7f5ed',roughness:.45
      });
      const irisMat = new THREE.MeshStandardMaterial({
        color:'#33251d',roughness:.35
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color:'#b77c5c',roughness:.8
      });
      const mouthMat = new THREE.MeshStandardMaterial({
        color:'#633d36',roughness:.7
      });

      function faceSphere(x,y,z,r,mat,sx=1,sy=1,sz=1){
        const m=new THREE.Mesh(
          new THREE.SphereGeometry(r,14,10),mat
        );
        m.position.set(x,y,z);
        m.scale.set(sx,sy,sz);
        face.add(m);
      }

      // Eyes, pupils, eyebrows, nose, ears and mouth
      for(const side of [-1,1]){
        faceSphere(side*.061,.015,.035,.034,eyeWhite,1,.72,.45);
        faceSphere(side*.061,.015,.052,.018,irisMat,1,.85,.5);
        faceSphere(side*.061,.065,.026,.027,mouthMat,1,.22,.45);
        faceSphere(side*.145,-.005,-.005,.052,skinMat,.48,1,.7);
      }

      faceSphere(0,-.045,.075,.038,skinMat,.65,1.15,.75);
      faceSphere(0,-.112,.043,.052,mouthMat,1.2,.22,.35);
      root.add(face);

      // Floating identity label
      const labelCanvas=document.createElement('canvas');
      labelCanvas.width=256;
      labelCanvas.height=80;
      const labelCtx=labelCanvas.getContext('2d');
      labelCtx.fillStyle='#eaf8ff';
      labelCtx.font='bold 48px Arial';
      labelCtx.textAlign='center';
      labelCtx.textBaseline='middle';
      labelCtx.shadowColor='#001522';
      labelCtx.shadowBlur=8;
      labelCtx.fillText('SAM',128,40);

      const labelTexture=new THREE.CanvasTexture(labelCanvas);
      labelTexture.colorSpace=THREE.SRGBColorSpace;
      const label=new THREE.Sprite(
        new THREE.SpriteMaterial({
          map:labelTexture,transparent:true,depthTest:false
        })
      );
      label.position.set(0,2.12,0);
      label.scale.set(.72,.23,1);
      root.add(label);

      characterMixer = new THREE.AnimationMixer(model);
      characterActions = {};

      const findClip = name =>
        gltf.animations.find(c =>
          c.name.toLowerCase() === name.toLowerCase()
        );

      ['Idle','Walk','Run'].forEach(name => {
        const clip = findClip(name);
        if(clip){
          const action = characterMixer.clipAction(clip);
          action.setLoop(THREE.LoopRepeat,Infinity);
          characterActions[name] = action;
        }
      });

      if(!characterActions.Idle && gltf.animations.length){
        characterActions.Idle =
          characterMixer.clipAction(gltf.animations[0]);
      }

      if(characterActions.Idle){
        characterActions.Idle.play();
      }

      console.log(
        'PLAYER MODEL READY',
        gltf.animations.map(a=>a.name)
      );
    },
    progress => {
      if(progress.total){
        console.log(
          'Character loading:',
          Math.round(progress.loaded/progress.total*100)+'%'
        );
      }
    },
    error => {
      console.error('Character GLB loading failed:',error);
      showMessage('3D character could not load. Check model file.');
    }
  );

  return root;
}

/* LIGHTING AND WORLD */

function initWorld(){
  scene=new THREE.Scene();
  scene.background=new THREE.Color('#91b9cf');
  scene.fog=new THREE.Fog('#91b9cf',42,105);

  camera=new THREE.PerspectiveCamera(62,1,.1,180);

  renderer=new THREE.WebGLRenderer({
    antialias:false,
    powerPreference:'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;

  ui.game.insertBefore(renderer.domElement,ui.game.firstChild);

  scene.add(new THREE.HemisphereLight('#d8f1ff','#53614d',1.65));

  const sun=new THREE.DirectionalLight('#fff0d8',2.4);
  sun.position.set(-18,28,14);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.camera.left=-28;
  sun.shadow.camera.right=28;
  sun.shadow.camera.top=28;
  sun.shadow.camera.bottom=-28;
  sun.shadow.bias=-.00025;
  scene.add(sun);

  const fill=new THREE.DirectionalLight('#9acfff',.55);
  fill.position.set(14,9,-18);
  scene.add(fill);

  createTerrain();
  addLandscape();
  makeLab();
  player=createPlayer();

  resize();
  window.addEventListener('resize',resize);
  setupControls();
  updateStatus();
}

function resize(){
  if(!renderer||!camera)return;
  const w=ui.game.clientWidth||window.innerWidth;
  const h=ui.game.clientHeight||window.innerHeight;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h);
}

/* MOBILE CONTROLS */
function setupControls(){
  let active=false,pointerId=null;

  function joyMove(e){
    if(!active||e.pointerId!==pointerId)return;
    const r=ui.joy.getBoundingClientRect();
    let dx=e.clientX-(r.left+r.width/2);
    let dy=e.clientY-(r.top+r.height/2);
    const max=r.width*.31;
    const len=Math.hypot(dx,dy);
    if(len>max){dx=dx/len*max;dy=dy/len*max;}
    ui.knob.style.transform='translate('+dx+'px,'+dy+'px)';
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
    pitch=THREE.MathUtils.clamp(pitch+dy*.004,-.12,.72);
  });
  renderer.domElement.addEventListener('pointerup',()=>looking=false);
  renderer.domElement.addEventListener('pointercancel',()=>looking=false);

  ui.run.addEventListener('pointerdown',e=>{
    e.preventDefault();
    runHeld=true;
  });
  const stop=()=>runHeld=false;
  ui.run.addEventListener('pointerup',stop);
  ui.run.addEventListener('pointercancel',stop);
  ui.run.addEventListener('pointerleave',stop);

  ui.jump.addEventListener('click',()=>{
    if(onGround){
      verticalVelocity=5.2;
      onGround=false;
    }
  });
  ui.camera.addEventListener('click',()=>{
    cameraDistance=cameraDistance<4.5?6:3.7;
  });
  ui.interact.addEventListener('click',interact);
}

function showMessage(t){
  ui.message.textContent=t;
  ui.message.classList.remove('hidden');
  clearTimeout(messageTimer);
  messageTimer=setTimeout(()=>ui.message.classList.add('hidden'),3200);
}
function updateStatus(){
  ui.status.textContent=insideLab?'EXPLORE THE PHYSICS LAB':'REACH THE PHYSICS LAB';
}
function distanceToDoor(){
  return Math.hypot(player.position.x,player.position.z+4);
}
function interact(){
  if(distanceToDoor()<3.2){
    doorOpen=!doorOpen;
    doorPivot.rotation.y=doorOpen?-Math.PI*.48:0;
    showMessage(doorOpen?'ENTRANCE OPEN · WALK INTO THE LAB':'LAB DOOR CLOSED');
    return;
  }

  let nearest=null,dist=Infinity;
  for(const a of apparatus){
    const d=player.position.distanceTo(a.position);
    if(d<3.1&&d<dist){nearest=a;dist=d;}
  }
  if(nearest){
    showMessage('SAM LAB · '+nearest.name+' | '+nearest.description);
  }else if(insideLab){
    showMessage('Move close to a laboratory station and press INTERACT.');
  }else{
    showMessage('Follow the path to the Physics Lab entrance.');
  }
}


function blockedAt(x,z){
  const playerRadius=.43;

  for(const c of worldColliders){
    if(c.type==='circle'){
      const dx=x-c.x;
      const dz=z-c.z;
      const r=c.radius+playerRadius;
      if(dx*dx+dz*dz<r*r)return true;
    }else if(c.type==='box'){
      if(
        x>c.minX-playerRadius &&
        x<c.maxX+playerRadius &&
        z>c.minZ-playerRadius &&
        z<c.maxZ+playerRadius
      )return true;
    }
  }
  return false;
}

/* GAME LOOP */
function animate(now){
  if(!renderer)return;
  const dt=Math.min((now-lastTime)/1000,.045);
  lastTime=now;

  const forward=-moveY;
  const side=moveX;
  const moving=Math.hypot(forward,side)>.08;
  const speed=runHeld?5.4:2.9;

  if(moving){
    const fx=Math.sin(yaw)*forward+Math.cos(yaw)*side;
    const fz=-Math.cos(yaw)*forward+Math.sin(yaw)*side;
    const nx=player.position.x+fx*speed*dt;
    const nz=player.position.z+fz*speed*dt;

    const outside=nz>=-3.65&&nz<34&&Math.abs(nx)<32;
    const doorway=doorOpen&&nz<-3.65&&nz>-5.25&&Math.abs(nx)<1.22;
    const inside=doorOpen&&nz<=-5.25&&nz>-14.1&&Math.abs(nx)<5.55;

    if(outside||doorway||inside){
      const safeX=THREE.MathUtils.clamp(nx,-5.55,5.55);
      const safeZ=THREE.MathUtils.clamp(nz,-14.1,34);

      // Try full movement first, then slide along the obstacle
      if(!blockedAt(safeX,safeZ)){
        player.position.x=safeX;
        player.position.z=safeZ;
      }else{
        if(!blockedAt(safeX,player.position.z)){
          player.position.x=safeX;
        }
        if(!blockedAt(player.position.x,safeZ)){
          player.position.z=safeZ;
        }
      }
    }

    player.rotation.y=Math.atan2(fx,fz);
    walkTime+=dt*(runHeld?13:9);
  }

  verticalVelocity-=12*dt;
  player.position.y+=verticalVelocity*dt;
  if(player.position.y<=0){
    player.position.y=0;
    verticalVelocity=0;
    onGround=true;
  }

  if(characterMixer){
    const wanted = moving
      ? (runHeld ? 'Run' : 'Walk')
      : 'Idle';

    const next =
      characterActions[wanted] ||
      characterActions.Idle;

    if(next && currentCharacterAction !== wanted){
      const previous = characterActions[currentCharacterAction];
      next.reset().fadeIn(.2).play();
      if(previous) previous.fadeOut(.2);
      currentCharacterAction = wanted;
    }

    characterMixer.update(dt);
  }

  const previous=insideLab;
  insideLab=player.position.z<-5.2;
  if(previous!==insideLab){
    updateStatus();
    showMessage(insideLab?'WELCOME TO THE PHYSICS LAB':'YOU ARE OUTSIDE THE LAB');
  }

  ui.interact.textContent=distanceToDoor()<3.2
    ?(doorOpen?'CLOSE DOOR':'OPEN LAB')
    :'INTERACT';

  const target=new THREE.Vector3(
    player.position.x,
    player.position.y+1.25,
    player.position.z
  );
  const h=Math.cos(pitch)*cameraDistance;
  const camPos=new THREE.Vector3(
    target.x-Math.sin(yaw)*h,
    target.y+Math.sin(pitch)*cameraDistance+1,
    target.z+Math.cos(yaw)*h
  );

  camera.position.lerp(camPos,.14);
  camera.lookAt(target.x,target.y+.15,target.z);
  renderer.render(scene,camera);
}

function start(){
  try{
    initWorld();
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
