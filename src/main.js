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
let cameraYaw=Math.PI,cameraPitch=.32,cameraZoom=6;
let cameraMode=0;
const cameraModes=['REAR','FRONT','TOP','DRONE'];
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

  const bark=material('#60402b',1);
  const trunk=new THREE.Mesh(
    new THREE.CylinderGeometry(.14,.24,1.8,12),bark
  );
  trunk.position.y=.85;
  trunk.castShadow=true;
  g.add(trunk);

  const greens=['#1e583b','#286b43','#347b4b','#245f3d'];
  for(let i=0;i<11;i++){
    const leaf=new THREE.Mesh(
      new THREE.IcosahedronGeometry(.48+(i%3)*.10,2),
      material(greens[i%greens.length],1)
    );
    const a=i*Math.PI*2/11;
    leaf.position.set(Math.cos(a)*.42,
      1.85+(i%3)*.16,Math.sin(a)*.42);
    leaf.scale.set(1,1.05,.95);
    leaf.castShadow=true;
    g.add(leaf);
  }

  worldColliders.push({
    type:'circle',x,z,radius:.78*s+.42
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

  // Strong laboratory table with a visible top surface
  box(g,2.25,.16,1.05,'#765039',0,1.02,0);
  box(g,2.28,.055,1.08,'#c49a6b',0,1.125,0);

  for(const dx of [-.98,.98]){
    for(const dz of [-.40,.40]){
      box(g,.12,1,.12,'#344b5b',dx,.5,dz);
    }
  }

  // Every experiment is supported by its own base
  const base=(bx,bz,w=0.55,d=.38)=>{
    box(g,w,.07,d,'#344c5e',bx,1.18,bz);
  };

  if(index===0){
    // SPRING AND HOOKE'S LAW
    base(-.65,0,.5,.42);
    box(g,.1,.12,.1,'#dce8ed',-.65,1.27,0);
    cylinder(g,.025,.025,.52,'#c8d5df',-.65,1.58,0,12);

    for(let i=0;i<9;i++){
      const ring=new THREE.Mesh(
        new THREE.TorusGeometry(.12,.016,8,20),
        material('#eab84d',.3,.5)
      );
      ring.position.set(-.65,1.35+i*.047,0);
      g.add(ring);
    }
    box(g,.15,.25,.15,'#e0a43b',-.65,1.23,0);
    box(g,.42,.06,.32,'#405b6c',.65,1.23,0);
    cylinder(g,.025,.025,.48,'#dce8ed',.65,1.48,0,12);
    box(g,.05,.22,.05,'#e8f2f5',.65,1.80,0);

    apparatus.push({
      position:new THREE.Vector3(x,0,z),
      name:"SPRING & HOOKE'S LAW",
      description:"Measure extension, force and spring constant. Formula: F = kx."
    });

  }else if(index===1){
    // OPTICS: LENS AND PRISM
    base(-.65,0,.5,.42);
    box(g,.35,.12,.25,'#273e50',-.65,1.28,0);
    box(g,.22,.05,.17,'#f4d47b',-.65,1.37,0);

    const prism=new THREE.Mesh(
      new THREE.CylinderGeometry(.22,.22,.28,3),
      new THREE.MeshPhysicalMaterial({
        color:'#8edcff',roughness:.12,
        transparent:true,opacity:.7
      })
    );
    prism.rotation.z=Math.PI/2;
    prism.position.set(0,1.40,0);
    prism.castShadow=true;
    g.add(prism);

    base(.78,0,.48,.42);
    const lens=new THREE.Mesh(
      new THREE.SphereGeometry(.22,24,16),
      new THREE.MeshPhysicalMaterial({
        color:'#9ce4ff',roughness:.08,
        transparent:true,opacity:.75
      })
    );
    lens.scale.set(.35,1.25,.85);
    lens.position.set(.78,1.47,0);
    g.add(lens);

    apparatus.push({
      position:new THREE.Vector3(x,0,z),
      name:"OPTICS & REFRACTION",
      description:"Investigate light, prism refraction, convex lens and focal length."
    });

  }else if(index===2){
    // ELECTRIC CIRCUIT
    base(-.72,0,.5,.42);
    box(g,.32,.35,.25,'#344b5b',-.72,1.39,0);
    box(g,.18,.06,.17,'#e0b54d',-.72,1.60,0);

    base(.05,0,.48,.42);
    box(g,.42,.18,.28,'#263b4c',.05,1.30,0);
    box(g,.22,.05,.18,'#d7e6ed',.05,1.42,0);
    cylinder(g,.025,.025,.20,'#e8b64f',.05,1.55,0,12);

    for(const xx of [-.65,.05,.75]){
      const bulb=new THREE.Mesh(
        new THREE.SphereGeometry(.105,16,12),
        new THREE.MeshStandardMaterial({
          color:'#ffe38a',emissive:'#a16b18',
          emissiveIntensity:.65
        })
      );
      bulb.position.set(xx,1.35,.34);
      g.add(bulb);
      cylinder(g,.045,.045,.12,'#8e9ba4',xx,1.22,.34,12);
    }

    apparatus.push({
      position:new THREE.Vector3(x,0,z),
      name:"ELECTRIC CIRCUITS",
      description:"Explore battery, switch, bulbs, current, voltage and resistance. V = IR."
    });

  }else if(index===3){
    // SIMPLE PENDULUM
    base(0,0,.65,.48);
    box(g,.08,.75,.08,'#aab9c3',0,1.58,0);
    box(g,.85,.07,.12,'#536d7c',0,1.98,0);

    const string=new THREE.Mesh(
      new THREE.CylinderGeometry(.009,.009,.65,8),
      material('#e5e8ed')
    );
    string.position.set(.22,1.62,0);
    string.rotation.z=-.35;
    g.add(string);

    sphere(g,.12,'#d9a344',.33,1.31,0);
    box(g,.38,.05,.28,'#4b6575',-.65,1.23,0);

    apparatus.push({
      position:new THREE.Vector3(x,0,z),
      name:"SIMPLE PENDULUM",
      description:"Study oscillation, time period, length and acceleration due to gravity."
    });

  }else if(index===4){
    // VERNIER CALIPER AND MEASUREMENT
    base(0,0,1.65,.48);
    box(g,1.35,.055,.12,'#c5d2da',0,1.25,0);
    box(g,.07,.32,.12,'#758b9a',-.58,1.42,0);
    box(g,.07,.32,.12,'#758b9a',.42,1.42,0);
    box(g,.55,.045,.10,'#e2b34e',-.10,1.44,0);

    const sample=new THREE.Mesh(
      new THREE.CylinderGeometry(.12,.12,.22,24),
      material('#a9b8c2',.35,.6)
    );
    sample.rotation.z=Math.PI/2;
    sample.position.set(.05,1.38,.24);
    g.add(sample);

    apparatus.push({
      position:new THREE.Vector3(x,0,z),
      name:"VERNIER CALIPER",
      description:"Measure external diameter, internal diameter and depth. Study least count."
    });

  }else{
    // WAVES AND OSCILLATIONS
    base(0,0,1.75,.5);
    box(g,1.45,.07,.32,'#344c5e',0,1.25,0);

    for(let i=0;i<12;i++){
      const ring=new THREE.Mesh(
        new THREE.TorusGeometry(.105,.018,8,18),
        material('#58b9d8',.35,.25)
      );
      ring.position.set(-.65+i*.12,1.39,0);
      ring.rotation.y=Math.PI/2;
      g.add(ring);
    }

    sphere(g,.11,'#e7b44b',-.78,1.39,0);
    sphere(g,.11,'#e7b44b',.78,1.39,0);

    apparatus.push({
      position:new THREE.Vector3(x,0,z),
      name:"WAVES & OSCILLATIONS",
      description:"Explore amplitude, wavelength, frequency and wave motion."
    });
  }

  worldColliders.push({
    type:'box',
    minX:x-1.20,
    maxX:x+1.20,
    minZ:z-.68,
    maxZ:z+.68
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

  // Six separate experiment tables
  makeBench(-3.45,-7.6,0);
  makeBench(0,-7.6,1);
  makeBench(3.45,-7.6,2);
  makeBench(-3.45,-11.25,3);
  makeBench(0,-11.25,4);
  makeBench(3.45,-11.25,5);

  // Real book shelves in both back corners
  for(const x of [-5.05,5.05]){
    const shelf=new THREE.Group();
    shelf.position.set(x,0,-13.55);
    scene.add(shelf);

    box(shelf,1.25,2.2,.52,'#263b4b',0,1.1,0);
    for(const y of [.18,.72,1.26,1.80,2.16]){
      box(shelf,1.30,.065,.60,'#9a7654',0,y,.02);
    }
    for(const xx of [-.60,.60]){
      box(shelf,.07,2.18,.58,'#76543d',xx,1.1,.02);
    }

    const bookColors=[
      '#a94e45','#326c9b','#d2a44d',
      '#4d8a69','#8a64a7','#d0d5d8',
      '#a66a3e','#477f88'
    ];

    for(let level=0;level<4;level++){
      let bx=-.50;
      for(let j=0;j<5;j++){
        const w=.13+(j%2)*.025;
        const h=.34+(j%3)*.045;
        box(
          shelf,w,h,.34,bookColors[(j+level*2)%bookColors.length],
          bx+w/2,.24+level*.52+h/2,.10
        );
        bx+=w+.035;
      }
    }

    worldColliders.push({
      type:'box',
      minX:x-.78,maxX:x+.78,
      minZ:-14.0,maxZ:-13.0
    });
  }

  // Solid room walls and rear wall
  worldColliders.push(
    {type:'box',minX:-6.3,maxX:-5.72,minZ:-15.1,maxZ:-4.0},
    {type:'box',minX:5.72,maxX:6.3,minZ:-15.1,maxZ:-4.0},
    {type:'box',minX:-6.2,maxX:6.2,minZ:-15.25,maxZ:-14.65}
  );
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
  const root=new THREE.Group();
  root.position.set(0,0,5.5);
  scene.add(root);

  const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.82});
  const skin=mat('#ad7458');
  const teal=mat('#07585a');
  const darkTeal=mat('#063e43');
  const stripe=mat('#b7d1ce');
  const pants=mat('#172333');
  const white=mat('#e9ece9');
  const sole=mat('#18212a');
  const hair=mat('#17191a');
  const eye=mat('#f5f0e9');
  const iris=mat('#30221a');
  const mouth=mat('#693b36');

  function mesh(parent,geo,material,x,y,z){
    const m=new THREE.Mesh(geo,material);
    m.position.set(x,y,z);
    m.castShadow=true;
    m.receiveShadow=true;
    parent.add(m);
    return m;
  }
  function ball(parent,r,material,x,y,z,sx=1,sy=1,sz=1){
    const m=mesh(parent,new THREE.SphereGeometry(r,18,14),
      material,x,y,z);
    m.scale.set(sx,sy,sz);
    return m;
  }
  function block(parent,w,h,d,material,x,y,z){
    return mesh(parent,new THREE.BoxGeometry(w,h,d),
      material,x,y,z);
  }

  // Dark trousers and white shoes
  const legs=[],arms=[];
  for(const side of [-1,1]){
    const leg=new THREE.Group();
    leg.position.set(side*.115,.88,0);
    root.add(leg);
    block(leg,.205,.70,.24,pants,0,-.34,0);
    block(leg,.025,.61,.255,stripe,side*.085,-.34,.005);
    block(leg,.22,.10,.27,pants,0,-.70,0);
    block(leg,.24,.14,.39,white,0,-.78,.07);
    block(leg,.245,.04,.40,sole,0,-.86,.07);
    legs.push(leg);
  }

  // Teal jacket torso
  const torso=new THREE.Group();
  torso.position.y=1.18;
  root.add(torso);
  const body=mesh(torso,
    new THREE.CapsuleGeometry(.235,.42,6,16),
    teal,0,.16,0);
  body.scale.set(1.08,1.02,.75);

  for(const side of [-1,1]){
    ball(torso,.15,teal,side*.23,.37,0,1.1,.8,.8);
    block(torso,.095,.30,.035,stripe,
      side*.245,.38,.155);
  }
  block(torso,.28,.11,.20,darkTeal,0,.43,.01);
  block(torso,.018,.52,.018,mat('#c5d0cd'),0,.12,.177);

  for(let i=0;i<4;i++){
    ball(torso,.012,mat('#d5d9d5'),0,-.02+i*.095,.19);
  }

  // Arms and hands
  for(const side of [-1,1]){
    const arm=new THREE.Group();
    arm.position.set(side*.29,1.48,0);
    root.add(arm);
    const upper=mesh(arm,
      new THREE.CapsuleGeometry(.085,.34,5,12),
      teal,0,-.22,0);
    upper.rotation.z=side*-.08;
    mesh(arm,new THREE.CylinderGeometry(.082,.09,.10,12),
      darkTeal,0,-.43,0);
    ball(arm,.075,skin,0,-.52,.01);
    arms.push(arm);
  }

  // Neck and head
  mesh(root,new THREE.CylinderGeometry(.085,.10,.16,16),
    skin,0,1.56,0);

  const head=new THREE.Group();
  head.position.set(0,1.79,0);
  root.add(head);

  const skull=ball(head,.20,skin,0,0,0,1,1.25,.92);
  ball(head,.09,skin,-.105,-.075,.09,1,.95,.8);
  ball(head,.09,skin,.105,-.075,.09,1,.95,.8);

  for(const side of [-1,1]){
    ball(head,.043,skin,side*.205,-.015,0,1,1.4,1);
    ball(head,.043,eye,side*.078,.035,.158,1,.62,.42);
    ball(head,.018,iris,side*.078,.035,.176,1,1,.55);
    const brow=block(head,.065,.012,.018,hair,
      side*.078,.078,.158);
    brow.rotation.z=side*-.08;
  }

  ball(head,.030,skin,0,-.005,.185,.9,1.6,1.4);
  ball(head,.052,mouth,0,-.105,.163,1,.22,.25);

  // Thick curly black hair
  ball(head,.205,hair,0,.145,-.005,1.02,.70,.98);
  for(let i=0;i<24;i++){
    const a=i*2.399;
    const r=.12+(i%4)*.018;
    ball(head,.052+(i%3)*.007,hair,
      Math.cos(a)*r,.16+Math.sin(a)*.10,
      .06+Math.sin(a)*.11,1,.9,1);
  }
  for(let i=0;i<7;i++){
    ball(head,.052,hair,-.14+i*.045,
      .085+Math.sin(i)*.025,.145,1,.8,1);
  }

  root.userData.legs=legs;
  root.userData.arms=arms;
  root.userData.torso=torso;
  root.userData.clock=0;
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
  const pointers=new Map();
  let pinchStart=0,pinchZoom=6;

  renderer.domElement.addEventListener('pointerdown',e=>{
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){
      looking=true;
      lastX=e.clientX;
      lastY=e.clientY;
    }else if(pointers.size===2){
      const a=[...pointers.values()];
      pinchStart=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
      pinchZoom=cameraZoom;
      looking=false;
    }
    renderer.domElement.setPointerCapture(e.pointerId);
  });

  renderer.domElement.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});

    if(pointers.size===2){
      const a=[...pointers.values()];
      const d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
      if(pinchStart>0){
        cameraZoom=THREE.MathUtils.clamp(
          pinchZoom*pinchStart/Math.max(d,1),3.2,13);
      }
      return;
    }

    if(!looking)return;
    cameraYaw-=(e.clientX-lastX)*.008;
    cameraPitch=THREE.MathUtils.clamp(
      cameraPitch+(e.clientY-lastY)*.006,.08,1.38);
    lastX=e.clientX;
    lastY=e.clientY;
  });

  function endPointer(e){
    pointers.delete(e.pointerId);
    if(pointers.size<2)pinchStart=0;
    looking=pointers.size===1;
    if(looking){
      const a=[...pointers.values()][0];
      lastX=a.x;lastY=a.y;
    }
  }
  renderer.domElement.addEventListener('pointerup',endPointer);
  renderer.domElement.addEventListener('pointercancel',endPointer);
  renderer.domElement.addEventListener('wheel',e=>{
    cameraZoom=THREE.MathUtils.clamp(
      cameraZoom+e.deltaY*.008,3.2,13);
  },{passive:true});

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
    cameraMode=(cameraMode+1)%cameraModes.length;
    if(cameraMode===0){
      cameraYaw=Math.PI;
      cameraPitch=.32;
      cameraZoom=6;
    }
    showMessage('CAMERA · '+cameraModes[cameraMode]+' · DRAG TO LOOK');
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
  const playerRadius=.34;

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
    const fx=Math.sin(cameraYaw)*forward+Math.cos(cameraYaw)*side;
    const fz=-Math.cos(cameraYaw)*forward+Math.sin(cameraYaw)*side;
    const nx=player.position.x+fx*speed*dt;
    const nz=player.position.z+fz*speed*dt;

    const outside=nz>=-3.65&&nz<34&&Math.abs(nx)<32;
    const doorway=doorOpen&&nz<-3.65&&nz>-5.25&&Math.abs(nx)<1.22;
    const inside=doorOpen&&nz<=-5.25&&nz>-14.1&&Math.abs(nx)<5.55;
    const closedDoor=!doorOpen && nz<-3.65 && nz>-5.25 && Math.abs(nx)<1.20;

    if((outside||doorway||inside) && !closedDoor){
      const safeX=THREE.MathUtils.clamp(nx,-5.55,5.55);
      const safeZ=THREE.MathUtils.clamp(nz,-14.1,34);

      // Try full movement first, then slide along the obstacle
      const dx=safeX-player.position.x;
      const dz=safeZ-player.position.z;
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));

      for(let step=1;step<=steps;step++){
        const tx=player.position.x+dx/steps;
        const tz=player.position.z+dz/steps;

        if(!blockedAt(tx,tz)){
          player.position.x=tx;
          player.position.z=tz;
        }else{
          if(!blockedAt(tx,player.position.z)){
            player.position.x=tx;
          }
          if(!blockedAt(player.position.x,tz)){
            player.position.z=tz;
          }
          break;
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

  if(player.userData.legs){
    if(moving)player.userData.clock+=dt*(runHeld?13:8);
    const swing=moving?Math.sin(player.userData.clock)*.62:0;
    player.userData.legs[0].rotation.x=swing;
    player.userData.legs[1].rotation.x=-swing;
    player.userData.arms[0].rotation.x=-swing*.8;
    player.userData.arms[1].rotation.x=swing*.8;
    player.userData.torso.position.y=1.18+
      (moving?Math.abs(swing)*.025:0);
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
    player.position.x,player.position.y+1.22,player.position.z
  );
  let camPos;

  if(cameraMode===0){
    const h=Math.cos(cameraPitch)*cameraZoom;
    camPos=new THREE.Vector3(
      target.x+Math.sin(cameraYaw)*h,
      target.y+Math.sin(cameraPitch)*cameraZoom,
      target.z+Math.cos(cameraYaw)*h
    );
  }else if(cameraMode===1){
    camPos=new THREE.Vector3(
      target.x-Math.sin(player.rotation.y)*4.2,
      target.y+1,
      target.z-Math.cos(player.rotation.y)*4.2
    );
  }else if(cameraMode===2){
    camPos=new THREE.Vector3(
      target.x+.01,target.y+12,target.z+.01
    );
    camera.up.set(0,0,-1);
  }else{
    camPos=new THREE.Vector3(
      target.x+7,target.y+8,target.z+7
    );
    camera.up.set(0,1,0);
  }
  if(cameraMode!==2)camera.up.set(0,1,0);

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
