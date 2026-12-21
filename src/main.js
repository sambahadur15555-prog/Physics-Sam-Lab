import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildCommercialWorld } from './commercial-world.js';
import './style.css';

const $=id=>document.getElementById(id);
const ui={
  game:$('game'),status:$('status'),interact:$('interact'),
  joy:$('joy'),knob:$('knob'),run:$('run'),jump:$('jump'),
  camera:$('camera'),loading:$('loading'),message:$('message')
};

let scene,camera,renderer,player,doorPivot;
let characterMixer=null;
let characterActions={};
let activeCharacterAction=null;

let moveX=0,moveY=0,runHeld=false;
let cameraYaw=Math.PI,cameraPitch=.30,cameraZoom=6,cameraMode=0;
let doorOpen=false,insideLab=false,onGround=true,velocityY=0;
let lastTime=0,walkClock=0,messageTimer;
const cameraModes=['REAR','FRONT','TOP','DRONE','FIRST PERSON'];
const colliders=[];
const stations=[];
let libraryPosition=new THREE.Vector3(4.25,0,-6.15);

function mat(color,roughness=.8,metalness=0){
  return new THREE.MeshStandardMaterial({color,roughness,metalness});
}
function box(parent,w,h,d,color,x,y,z,opts={}){
  const m=new THREE.Mesh(
    new THREE.BoxGeometry(w,h,d),
    opts.material||mat(color,opts.roughness??.8,opts.metalness??0)
  );
  m.position.set(x,y,z);
  m.castShadow=true;
  m.receiveShadow=true;
  parent.add(m);
  return m;
}
function ball(parent,r,color,x,y,z,sx=1,sy=1,sz=1){
  const m=new THREE.Mesh(
    new THREE.SphereGeometry(r,24,18),mat(color,.75)
  );
  m.position.set(x,y,z);
  m.scale.set(sx,sy,sz);
  m.castShadow=true;
  m.receiveShadow=true;
  parent.add(m);
  return m;
}
function cylinder(parent,r1,r2,h,color,x,y,z,n=20){
  const m=new THREE.Mesh(
    new THREE.CylinderGeometry(r1,r2,h,n),mat(color,.65)
  );
  m.position.set(x,y,z);
  m.castShadow=true;
  m.receiveShadow=true;
  parent.add(m);
  return m;
}
function message(t){
  ui.message.textContent=t;
  ui.message.classList.remove('hidden');
  clearTimeout(messageTimer);
  messageTimer=setTimeout(()=>ui.message.classList.add('hidden'),3300);
}
function colliderBox(x,z,w,d){
  colliders.push({
    minX:x-w/2,maxX:x+w/2,
    minZ:z-d/2,maxZ:z+d/2
  });
}
function blocked(x,z){
  const r=.32;
  const wallHit=colliders.some(c=>
    x>c.minX-r&&x<c.maxX+r&&
    z>c.minZ-r&&z<c.maxZ+r
  );

  // The doorway is blocked until the door is opened.
  const closedDoor=!doorOpen &&
    z>-4.55&&z<-3.65&&Math.abs(x)<1.30;

  return wallHit||closedDoor;
}

/* WORLD */
function makeGround(){
  const geo=new THREE.PlaneGeometry(120,120,100,100);
  geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  const colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    let h=Math.sin(x*.12)*.22+Math.cos(z*.13)*.2+
      Math.sin((x+z)*.08)*.13;
    if(Math.abs(x)<8&&z<24&&z>-20)h*=.1;
    p.setY(i,h);
    const v=.88+Math.sin(x*1.2+z*.8)*.06;
    colors.push(.18*v,.31*v,.18*v);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const ground=new THREE.Mesh(
    geo,new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:1
    })
  );
  ground.receiveShadow=true;
  scene.add(ground);

  box(scene,5.4,.10,44,'#626f78',0,-.04,6);
  box(scene,3.1,.08,18,'#b7a78e',0,.02,-.2);

  for(let z=7;z>-9;z-=2.2){
    box(scene,2.9,.035,.075,'#e0d5bd',0,.08,z);
  }
}
function makeTree(x,z,s=1){
  const g=new THREE.Group();
  g.position.set(x,0,z);
  g.scale.setScalar(s);
  scene.add(g);
  cylinder(g,.14,.25,1.8,'#62452f',0,.9,0,12);
  const greens=['#214d35','#2b6540','#347548','#1e5838'];
  for(let i=0;i<10;i++){
    const a=i*2.4;
    const leaf=new THREE.Mesh(
      new THREE.IcosahedronGeometry(.48+(i%3)*.08,2),
      mat(greens[i%greens.length],1)
    );
    leaf.position.set(Math.cos(a)*.35,1.8+(i%3)*.16,Math.sin(a)*.35);
    leaf.scale.set(1,1.1,.95);
    leaf.castShadow=true;
    g.add(leaf);
  }
  colliderBox(x,z,.9*s,.9*s);
}
function makeEnvironment(){
  for(let i=0;i<38;i++){
    const x=(Math.random()-.5)*75;
    const z=(Math.random()-.5)*85;
    if(Math.abs(x)<9&&z<25&&z>-20)continue;
    makeTree(x,z,.75+Math.random()*.45);
  }
  for(let i=0;i<22;i++){
    const x=(Math.random()-.5)*65;
    const z=(Math.random()-.5)*70;
    if(Math.abs(x)<8&&z<24&&z>-20)continue;
    const rock=new THREE.Mesh(
      new THREE.DodecahedronGeometry(.5+Math.random()*.4,1),
      mat('#727b7b',1)
    );
    rock.position.set(x,.25,z);
    rock.scale.y=.65;
    rock.castShadow=true;
    scene.add(rock);
    colliderBox(x,z,.8,.8);
  }
  for(let i=0;i<3;i++){
    const mountain=new THREE.Mesh(
      new THREE.ConeGeometry(7+i*2,8+i*2,7),
      mat(i===0?'#637b7d':'#455f68',1)
    );
    mountain.position.set(-22+i*23,4+i,-38-i*3);
    mountain.scale.z=.6;
    scene.add(mountain);
  }
}

/* CHARACTER */
function makeCharacter(){
  const root=new THREE.Group();
  root.position.set(0,0,5.5);
  scene.add(root);

  const skin=mat('#a96f53'),jacket=mat('#07595a');
  const jacketShade=mat('#06464b'),pants=mat('#172333');
  const white=mat('#e8e9e5'),sole=mat('#202a30');
  const hair=mat('#171a1b'),eye=mat('#f5f0e8');
  const iris=mat('#30231b'),lip=mat('#71453e');

  const part=(parent,geo,material,x,y,z)=>{
    const m=new THREE.Mesh(geo,material);
    m.position.set(x,y,z);
    m.castShadow=true;
    m.receiveShadow=true;
    parent.add(m);
    return m;
  };
  const block=(parent,w,h,d,material,x,y,z)=>{
    return part(parent,new THREE.BoxGeometry(w,h,d),material,x,y,z);
  };
  const sphere=(parent,r,material,x,y,z,sx=1,sy=1,sz=1)=>{
    const m=part(parent,new THREE.SphereGeometry(r,24,18),
      material,x,y,z);
    m.scale.set(sx,sy,sz);
    return m;
  };

  const legs=[],arms=[];
  for(const side of [-1,1]){
    const leg=new THREE.Group();
    leg.position.set(side*.12,.80,0);
    root.add(leg);
    part(leg,new THREE.CapsuleGeometry(.105,.52,6,12),
      pants,0,-.31,0);
    block(leg,.025,.52,.20,mat('#d0d4d1'),
      side*.075,-.31,.015);
    block(leg,.23,.13,.34,white,0,-.65,.075);
    block(leg,.24,.04,.35,sole,0,-.735,.075);
    legs.push(leg);
  }

  const torso=new THREE.Group();
  torso.position.y=1.12;
  root.add(torso);
  const body=part(torso,
    new THREE.CapsuleGeometry(.22,.48,8,20),
    jacket,0,.20,0);
  body.scale.set(1.04,1,.78);

  for(const side of [-1,1]){
    sphere(torso,.14,jacket,side*.22,.40,0,1.15,.8,.8);
    block(torso,.075,.26,.035,mat('#b5cecb'),
      side*.235,.39,.16);
  }
  block(torso,.25,.10,.18,jacketShade,0,.48,.02);
  block(torso,.016,.48,.02,mat('#bdc7c5'),0,.18,.18);

  for(const side of [-1,1]){
    const arm=new THREE.Group();
    arm.position.set(side*.29,1.52,0);
    root.add(arm);
    const upper=part(arm,
      new THREE.CapsuleGeometry(.085,.34,6,12),
      jacket,0,-.23,0);
    upper.rotation.z=side*-.08;
    part(arm,new THREE.CylinderGeometry(.075,.085,.10,16),
      jacketShade,0,-.43,0);
    sphere(arm,.065,skin,0,-.51,.015);
    arms.push(arm);
  }

  part(root,new THREE.CylinderGeometry(.075,.09,.15,18),
    skin,0,1.58,0);
  const head=new THREE.Group();
  head.position.set(0,1.78,0);
  root.add(head);

  sphere(head,.175,skin,0,0,0,1,1.23,.92);
  for(const side of [-1,1]){
    sphere(head,.035,skin,side*.17,-.015,0,1,1.3,1);
    sphere(head,.034,eye,side*.067,.035,.145,1,.65,.4);
    sphere(head,.014,iris,side*.067,.035,.16);
    const brow=block(head,.055,.012,.014,hair,
      side*.067,.073,.15);
    brow.rotation.z=side*-.06;
    sphere(head,.07,skin,side*.09,-.065,.075,1,.8,.8);
  }
  sphere(head,.025,skin,0,-.005,.17,.9,1.4,1.4);
  sphere(head,.045,lip,0,-.10,.145,1,.20,.2);

  // Curly hair attached to the head
  sphere(head,.18,hair,0,.13,-.015,1.05,.72,1);
  for(let i=0;i<16;i++){
    const a=i*2.4,r=.11+(i%3)*.015;
    sphere(head,.038,hair,Math.cos(a)*r,
      .14+Math.sin(a)*.075,.07+Math.sin(a)*.07);
  }
  for(let i=0;i<6;i++){
    sphere(head,.04,hair,-.12+i*.048,.075,.14);
  }

  root.userData.head=head;
  root.userData.legs=legs;
  root.userData.arms=arms;
  root.userData.torso=torso;
  return root;
}


/* ANIMATED SAM CHARACTER */
function loadAnimatedCharacter(){
  const root=new THREE.Group();
  root.position.set(0,.045,5.5);
  scene.add(root);
  player=root;

  const loader=new GLTFLoader();

  loader.load(
    '/models/casual-man.glb',
    gltf=>{
      const model=gltf.scene;

      model.traverse(object=>{
        if(object.isMesh){
          object.castShadow=true;
          object.receiveShadow=true;
        }
      });

      model.scale.setScalar(1);
      model.updateMatrixWorld(true);

      let bounds=new THREE.Box3().setFromObject(model);
      const size=bounds.getSize(new THREE.Vector3());

      if(size.y>0){
        model.scale.multiplyScalar(1.78/size.y);
      }

      model.updateMatrixWorld(true);
      bounds=new THREE.Box3().setFromObject(model);

      const minX=bounds.min.x;
      const maxX=bounds.max.x;
      const minY=bounds.min.y;
      const maxY=bounds.max.y;
      const minZ=bounds.min.z;
      const height=maxY-minY;

      // Correct the feet to the ground.
      model.position.y=-minY;

      // Correct the model's forward direction.
      // Movement rotation expects the character to face +Z.
      model.rotation.y=Math.PI;

      root.add(model);

      // Add visible facial details to the character.
      const face=new THREE.Group();
      const centerX=(minX+maxX)/2;
      const faceY=maxY-height*.125-minY;
      const faceZ=-minZ+.025;

      face.position.set(centerX,faceY,faceZ);

      const skin=new THREE.MeshStandardMaterial({
        color:'#b97859',roughness:.85
      });
      const white=new THREE.MeshStandardMaterial({
        color:'#fffafa',roughness:.35
      });
      const iris=new THREE.MeshStandardMaterial({
        color:'#302019',roughness:.35
      });
      const black=new THREE.MeshStandardMaterial({
        color:'#171313',roughness:.5
      });
      const lip=new THREE.MeshStandardMaterial({
        color:'#743d39',roughness:.8
      });

      function feature(geometry,material,x,y,z,sx=1,sy=1,sz=1){
        const mesh=new THREE.Mesh(geometry,material);
        mesh.position.set(x,y,z);
        mesh.scale.set(sx,sy,sz);
        mesh.castShadow=true;
        face.add(mesh);
        return mesh;
      }

      const eyeY=.025;
      for(const side of [-1,1]){
        const ex=side*height*.035;

        // Ears
        feature(
          new THREE.SphereGeometry(height*.038,12,10),
          skin,side*height*.105,-.015,-.005,.72,1,.55
        );

        // Eye whites
        feature(
          new THREE.SphereGeometry(height*.021,12,10),
          white,ex,eyeY,height*.025,1,.75,.42
        );

        // Pupils
        feature(
          new THREE.SphereGeometry(height*.010,10,8),
          iris,ex,eyeY,height*.044,1,1,.5
        );

        // Eyebrows
        feature(
          new THREE.BoxGeometry(height*.044,height*.009,height*.009),
          black,ex,eyeY+height*.035,height*.025,1,1,1
        );
      }

      // Nose
      feature(
        new THREE.SphereGeometry(height*.018,12,10),
        skin,0,-.025,height*.047,.85,1.15,1
      );

      // Mouth
      feature(
        new THREE.BoxGeometry(height*.052,height*.009,height*.008),
        lip,0,-height*.065,height*.038,1,1,1
      );

      root.add(face);

      // Load Idle, Walk and Run animations.
      if(gltf.animations && gltf.animations.length){
        characterMixer=new THREE.AnimationMixer(model);
        characterActions={};
        activeCharacterAction=null;

        for(const clip of gltf.animations){
          characterActions[clip.name.toLowerCase().trim()]=
            characterMixer.clipAction(clip);
        }

        playCharacterAnimation('idle');
      }

      root.userData.animatedModel=true;
      root.userData.model=model;
      root.userData.face=face;

      message('SAM CHARACTER READY');
    },
    undefined,
    error=>{
      console.error('GLB load error:',error);

      scene.remove(root);
      characterMixer=null;
      characterActions={};
      activeCharacterAction=null;

      // Safe fallback if the model cannot load.
      player=makeCharacter();
      message('SAM FALLBACK CHARACTER');
    }
  );

  return root;
}

function playCharacterAnimation(name){
  if(!characterMixer)return;

  const next=characterActions[name] ||
    characterActions[name==='run'?'walk':'idle'] ||
    Object.values(characterActions)[0];

  if(!next || next===activeCharacterAction)return;

  next.reset();
  next.fadeIn(.2);

  if(activeCharacterAction){
    activeCharacterAction.fadeOut(.2);
  }

  next.play();
  activeCharacterAction=next;
}

/* LAB SIGN */
function sign(text,x,y,z){
  const c=document.createElement('canvas');
  c.width=512;c.height=128;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#0b2232';ctx.fillRect(0,0,512,128);
  ctx.strokeStyle='#7ddaff';ctx.lineWidth=5;
  ctx.strokeRect(4,4,504,120);
  ctx.fillStyle='#f0faff';
  ctx.font='bold 48px Arial';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text,256,65);
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(
    new THREE.PlaneGeometry(3.5,.8),
    new THREE.MeshBasicMaterial({map:texture})
  );
  m.position.set(x,y,z);
  scene.add(m);
}

/* PHYSICS STATIONS */
function makeStation(x,z,type,title,description){
  const g=new THREE.Group();
  g.position.set(x,0,z);
  scene.add(g);

  box(g,2.1,.15,1.0,'#765039',0,1.02,0);
  box(g,2.12,.045,1.02,'#c49a6b',0,1.12,0);
  for(const dx of [-.9,.9]){
    for(const dz of [-.38,.38]){
      box(g,.10,1,.10,'#344b5b',dx,.50,dz);
    }
  }

  if(type==='spring'){
    box(g,.5,.08,.4,'#344c5e',-.55,1.18,0);
    cylinder(g,.025,.025,.48,'#cbd9df',-.55,1.48,0);
    for(let i=0;i<8;i++){
      const ring=new THREE.Mesh(
        new THREE.TorusGeometry(.11,.014,8,20),mat('#e8b84f',.35,.4)
      );
      ring.position.set(-.55,1.28+i*.045,0);
      g.add(ring);
    }
    box(g,.15,.18,.15,'#dca23e',-.55,1.20,0);
  }else if(type==='optics'){
    box(g,.4,.08,.35,'#31495a',-.65,1.20,0);
    const prism=new THREE.Mesh(
      new THREE.CylinderGeometry(.2,.2,.25,3),
      new THREE.MeshPhysicalMaterial({
        color:'#91dfff',transparent:true,opacity:.72,roughness:.12
      })
    );
    prism.rotation.z=Math.PI/2;
    prism.position.set(-.05,1.40,0);
    g.add(prism);
    const lens=new THREE.Mesh(
      new THREE.SphereGeometry(.2,24,18),
      new THREE.MeshPhysicalMaterial({
        color:'#9fe3ff',transparent:true,opacity:.7,roughness:.08
      })
    );
    lens.scale.set(.35,1.2,.8);
    lens.position.set(.68,1.43,0);
    g.add(lens);
  }else if(type==='circuit'){
    box(g,.35,.25,.25,'#30495b',-.55,1.30,0);
    box(g,.18,.04,.17,'#e2b44c',-.55,1.45,0);
    box(g,.45,.16,.30,'#263b4c',.2,1.28,0);
    for(const x of [-.65,0,.65]){
      const bulb=new THREE.Mesh(
        new THREE.SphereGeometry(.09,16,12),
        new THREE.MeshStandardMaterial({
          color:'#ffe18b',emissive:'#a56c17',emissiveIntensity:.7
        })
      );
      bulb.position.set(x,1.35,.34);
      g.add(bulb);
    }
  }else if(type==='pendulum'){
    box(g,.08,.75,.08,'#aab9c3',0,1.55,0);
    box(g,.8,.07,.12,'#536d7c',0,1.95,0);
    const thread=new THREE.Mesh(
      new THREE.CylinderGeometry(.008,.008,.58,8),mat('#e4e9eb')
    );
    thread.position.set(.22,1.62,0);
    thread.rotation.z=-.3;
    g.add(thread);
    ball(g,.11,'#d8a344',.31,1.34,0);
  }else if(type==='vernier'){
    box(g,1.45,.055,.12,'#c6d2d9',0,1.23,0);
    box(g,.07,.31,.12,'#708797',-.55,1.40,0);
    const movableJaw=box(g,.07,.31,.12,'#708797',.45,1.40,0);
    g.userData.movableJaw=movableJaw;
    cylinder(g,.12,.12,.20,'#a9b8c2',0,1.38,.22);
  }else{
    for(let i=0;i<10;i++){
      const ring=new THREE.Mesh(
        new THREE.TorusGeometry(.10,.016,8,18),mat('#56b9d9',.3)
      );
      ring.position.set(-.55+i*.12,1.36,0);
      ring.rotation.y=Math.PI/2;
      g.add(ring);
    }
  }
  colliderBox(x,z,2.25,1.12);
  stations.push({
    position:new THREE.Vector3(x,0,z),title,description,type,group:g
  });
}

/* BOOK TABLE */
function makeBook(parent,x,y,z,color,w=.36){
  const g=new THREE.Group();
  g.position.set(x,y,z);
  parent.add(g);
  box(g,w,.055,.48,color,0,0,0);
  box(g,.035,.07,.48,'#e7d8b6',-w/2+.02,.005,0);
  box(g,w-.05,.012,.44,'#e7d8b6',0,.035,0);
  box(g,w-.05,.018,.44,color,0,.045,0);
  const stripe=box(g,.025,.012,.30,'#e8d8ad',0,.058,0);
  stripe.rotation.y=.1;
  return g;
}
function makeLibraryTable(){
  const g=new THREE.Group();
  g.position.copy(libraryPosition);
  scene.add(g);

  box(g,2.65,.16,1.25,'#68462f',0,1.02,0);
  box(g,2.68,.05,1.28,'#c49a6b',0,1.12,0);
  for(const x of [-1.12,1.12]){
    for(const z of [-.48,.48]){
      box(g,.12,1,.12,'#344b5b',x,.5,z);
    }
  }

  const bookColors=['#a63e3e','#315e91','#3b795e','#b28b3e'];
  for(let i=0;i<4;i++){
    const b=makeBook(g,-.95+i*.62,1.18,-.02,bookColors[i],.45);
    b.rotation.y=(i%2?-.08:.06);
  }

  // Table plaque
  box(g,1.25,.12,.06,'#17374d',0,1.25,.57);
  colliderBox(libraryPosition.x,libraryPosition.z,2.8,1.45);
}

/* BUILDING */
function makeLab(){
  const wall=mat('#d7e0e5');
  box(scene,12,.22,11,'#8d9ca5',0,-.13,-9.5);
  box(scene,11.5,.14,8,'#4c6170',0,-.02,2.2);

  // Front wall split to leave doorway
  box(scene,4.7,3.55,.30,'#d8e2e8',-3.65,1.78,-4.1,{material:wall});
  box(scene,4.7,3.55,.30,'#d8e2e8',3.65,1.78,-4.1,{material:wall});
  colliderBox(-3.65,-4.1,4.7,.38);
  colliderBox(3.65,-4.1,4.7,.38);
  box(scene,2.6,.58,.30,'#d8e2e8',0,3.28,-4.1,{material:wall});

  box(scene,.3,3.55,10.8,'#d8e2e8',-6,1.78,-9.5);
  box(scene,.3,3.55,10.8,'#d8e2e8',6,1.78,-9.5);
  box(scene,12,3.55,.3,'#d8e2e8',0,1.78,-14.9);
  box(scene,12.5,.28,11.2,'#263d50',0,3.7,-9.5);

  doorPivot=new THREE.Group();
  doorPivot.position.set(-1.15,0,-3.94);
  scene.add(doorPivot);
  box(doorPivot,2.25,2.92,.13,'#23516c',1.125,1.46,0);
  box(doorPivot,1.82,2.52,.035,'#397c9b',1.125,1.46,.08);
  ball(doorPivot,.055,'#f2cf77',2,1.38,.15);

  box(scene,3.5,.68,.12,'#0a2435',0,3.93,-3.88);
  sign('PHYSICS LAB',0,3.93,-3.8);

  for(const x of [-4.5,4.5]){
    box(scene,2.1,1.65,.08,'#6da9bf',x,2.15,-3.91);
    box(scene,2.1,.07,.12,'#e0edf1',x,2.15,-3.84);
  }

  const lightPositions=[-4,0,4];
  for(const x of lightPositions){
    box(scene,1.5,.06,.35,'#e8f7fa',x,3.48,-9.5);
    const light=new THREE.PointLight('#b9eaff',.7,7);
    light.position.set(x,3,-9.5);
    scene.add(light);
  }

  makeStation(-3.45,-7.6,'spring',"SPRING & HOOKE'S LAW",
    'Study force, extension and spring constant. Formula: F = kx.');
  makeStation(0,-7.6,'optics','OPTICS & REFRACTION',
    'Explore light, refraction, prism, convex lens and focal length.');
  makeStation(3.45,-7.6,'circuit','ELECTRIC CIRCUITS',
    'Explore battery, current, voltage and resistance. Formula: V = IR.');
  makeStation(-3.45,-11.25,'pendulum','SIMPLE PENDULUM',
    'Study oscillation, time period and acceleration due to gravity.');
  makeStation(0,-11.25,'vernier','VERNIER CALIPER',
    'Measure diameter and depth. Study least count and zero error.');
  makeStation(3.45,-11.25,'waves','WAVES & OSCILLATIONS',
    'Explore amplitude, frequency, wavelength and wave motion.');

  makeLibraryTable();

  colliderBox(-6,-9.5,.6,11);
  colliderBox(6,-9.5,.6,11);
  colliderBox(0,-15,12,.6);
}

/* BOOK CONTENT */
const libraryBooks=[
  {
    id:'unit1',
    title:'Physics Unit 1 Book',
    subtitle:'Physical Quantities and Measurement',
    kind:'unit'
  },
  {
    id:'experiment',
    title:'Physics Experiment Book',
    subtitle:'Practical work and experiments',
    kind:'experiment'
  }
];

const unitChapter={
  title:'Physical Quantities and Measurement',
  unit:'Unit 1',
  pages:[
    {
      heading:'1.1 Physical quantities',
      text:`A physical quantity is a property that can be measured and expressed using a number and a unit.

Examples include length, mass, time, temperature and electric current.

Every measurement has two parts:
• Numerical value
• Unit

For example, 5 metres means a numerical value of 5 and a unit of metre.

Physical quantities are classified as fundamental quantities and derived quantities.`
    },
    {
      heading:'1.2 SI units',
      text:`The International System of Units (SI) provides a common standard for measurement.

Some SI base quantities are:
• Length: metre (m)
• Mass: kilogram (kg)
• Time: second (s)
• Electric current: ampere (A)
• Temperature: kelvin (K)
• Amount of substance: mole (mol)
• Luminous intensity: candela (cd)

A derived quantity is formed by combining base quantities. For example, speed is measured in metre per second (m/s).`
    },
    {
      heading:'1.3 Accuracy and precision',
      text:`Accuracy describes how close a measurement is to the accepted value.

Precision describes how close repeated measurements are to one another.

A measurement can be precise without being accurate. Good measurement practice includes using suitable instruments, reading scales correctly and recording units.`
    }
  ]
};

const experimentData={
  unit:'Unit 1: Physical Quantities and Measurement',
  chapter:'Chapter: Measuring instruments',
  title:'Experiment 1: Measurement using a Vernier Caliper',
  aim:'To measure the external diameter of a small cylindrical object using a Vernier caliper.',
  apparatus:'Vernier caliper and a small cylindrical object.',
  theory:'Least count = 1 main scale division − 1 Vernier scale division. The corrected reading is the observed reading adjusted for zero error.',
  procedure:[
    'Check the zero reading of the Vernier caliper.',
    'Place the object gently between the external jaws.',
    'Close the jaws until they just touch the object.',
    'Read the main scale and the coinciding Vernier division.',
    'Repeat the measurement and compare the readings.'
  ],
  precautions:[
    'Do not press the jaws too tightly.',
    'Read the scale at eye level.',
    'Check and record zero error.',
    'Write the final answer with its unit.'
  ]
};

/* BOOK INTERFACE */
function createBookUI(){
  const panel=document.createElement('div');
  panel.id='bookPanel';
  panel.className='book-panel hidden';
  panel.innerHTML=`
    <div class="book-window">
      <div class="book-top">
        <div>
          <div class="book-kicker">SAM PHYSICS LIBRARY</div>
          <h2 id="bookTitle">Physics Library</h2>
        </div>
        <button id="bookClose" class="book-close">✕</button>
      </div>
      <div id="bookContent" class="book-content"></div>
    </div>`;
  ui.game.appendChild(panel);
  $('bookClose').addEventListener('click',closeBooks);
  return panel;
}
let bookPanel;
let experimentPanel;
let experimentMarker=null;
let activeExperimentStation=null;
let experimentPhase='idle';
let autoClock=0;
let autoStage=-1;
let manualReading=0;
let experimentTarget=new THREE.Vector3(0,0,-9.25);
let autoRouteIndex=0;
const autoRoute=[
  new THREE.Vector3(0,0,-3.0),
  new THREE.Vector3(0,0,-5.8),
  new THREE.Vector3(0,0,-9.25)
];
function openBooks(){
  bookPanel.classList.remove('hidden');
  showBookMenu();
}
function closeBooks(){
  bookPanel.classList.add('hidden');
}
function showBookMenu(){
  $('bookTitle').textContent='Choose a Book';
  $('bookContent').innerHTML=`
    <p class="book-intro">Select a book from the library table.</p>
    <div class="book-choice-list">
      ${libraryBooks.map(b=>`
        <button class="book-choice" data-book="${b.id}">
          <span class="book-cover ${b.kind}">
            ${b.kind==='unit'?'PHYSICS':'EXPERIMENT'}
          </span>
          <span><b>${b.title}</b><small>${b.subtitle}</small></span>
          <span class="book-arrow">›</span>
        </button>`).join('')}
    </div>`;
  $('bookContent').querySelectorAll('[data-book]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const id=btn.dataset.book;
      if(id==='unit1')showUnitBook();
      if(id==='experiment')showExperimentMenu();
    });
  });
}
function showUnitBook(){
  const page=unitChapter.pages[0];
  $('bookTitle').textContent='Physics Unit 1 Book';
  $('bookContent').innerHTML=`
    <div class="reading-page">
      <div class="page-meta">UNIT 1 · PHYSICAL QUANTITIES AND MEASUREMENT</div>
      <h2>${page.heading}</h2>
      <p>${page.text.replace(/\n/g,'<br>')}</p>
      <div class="page-nav">
        <button id="pagePrev" disabled>‹ PREVIOUS</button>
        <span id="pageNumber">1 / ${unitChapter.pages.length}</span>
        <button id="pageNext">NEXT ›</button>
      </div>
    </div>`;
  let index=0;
  const render=()=>{
    const p=unitChapter.pages[index];
    $('bookContent').querySelector('.reading-page').innerHTML=`
      <div class="page-meta">UNIT 1 · PHYSICAL QUANTITIES AND MEASUREMENT</div>
      <h2>${p.heading}</h2>
      <p>${p.text.replace(/\n/g,'<br>')}</p>
      <div class="page-nav">
        <button id="pagePrev" ${index===0?'disabled':''}>‹ PREVIOUS</button>
        <span>${index+1} / ${unitChapter.pages.length}</span>
        <button id="pageNext" ${index===unitChapter.pages.length-1?'disabled':''}>NEXT ›</button>
      </div>`;
    $('pagePrev').addEventListener('click',()=>{
      if(index>0){index--;render();}
    });
    $('pageNext').addEventListener('click',()=>{
      if(index<unitChapter.pages.length-1){index++;render();}
    });
  };
  render();
}
function showExperimentMenu(){
  $('bookTitle').textContent='Experiment Book';
  $('bookContent').innerHTML=`
    <div class="page-meta">SELECT UNIT AND CHAPTER</div>
    <div class="experiment-select">
      <label>Unit</label>
      <button id="chooseUnit" class="select-line">
        ${experimentData.unit} <span>✓</span>
      </button>
      <label>Chapter</label>
      <button id="chooseChapter" class="select-line">
        ${experimentData.chapter} <span>✓</span>
      </button>
      <div class="experiment-card">
        <div class="experiment-tag">AVAILABLE EXPERIMENT</div>
        <h3>${experimentData.title}</h3>
        <button id="openExperiment" class="primary-book-button">
          OPEN EXPERIMENT
        </button>
      </div>
    </div>`;
  $('chooseUnit').addEventListener('click',()=>{
    message('Currently available: Unit 1. More units will be added later.');
  });
  $('chooseChapter').addEventListener('click',()=>{
    message('Currently available: Measuring instruments chapter.');
  });
  $('openExperiment').addEventListener('click',showExperiment);
}
function showExperiment(){
  const e=experimentData;
  $('bookTitle').textContent='Choose Experiment Mode';
  $('bookContent').innerHTML=`
    <div class="experiment-mode-choice">
      <div class="page-meta">${e.unit}</div>
      <h3>${e.title}</h3>
      <p><b>Aim:</b> ${e.aim}</p>
      <p>Select how you want to perform this experiment.</p>
      <button id="startAutoExperiment" class="mode-card auto-mode">
        <b>AUTO DEMONSTRATION</b>
        <small>Sam walks to the apparatus and demonstrates the experiment automatically. Watch the process.</small>
      </button>
      <button id="startManualExperiment" class="mode-card manual-mode">
        <b>MANUAL EXPERIMENT</b>
        <small>Control Sam with the joystick. Reach the Vernier Caliper table and operate its simulated jaw controls.</small>
      </button>
      <button id="backExperiment" class="primary-book-button">
        BACK TO EXPERIMENT BOOK
      </button>
    </div>`;
  $('startAutoExperiment').addEventListener('click',()=>beginExperiment('auto'));
  $('startManualExperiment').addEventListener('click',()=>beginExperiment('manual'));
  $('backExperiment').addEventListener('click',showExperimentMenu);
}


function createExperimentMarker(){
  const g=new THREE.Group();
  g.position.set(0,0,-11.25);

  const ring=new THREE.Mesh(
    new THREE.TorusGeometry(.48,.055,12,36),
    new THREE.MeshStandardMaterial({
      color:'#39d8ff',emissive:'#087da8',emissiveIntensity:1.2
    })
  );
  ring.rotation.x=Math.PI/2;
  ring.position.y=2.45;
  g.add(ring);

  const arrow=new THREE.Mesh(
    new THREE.ConeGeometry(.22,.48,4),
    new THREE.MeshStandardMaterial({
      color:'#ffe36b',emissive:'#a87512',emissiveIntensity:.7
    })
  );
  arrow.rotation.x=Math.PI;
  arrow.position.y=2.05;
  g.add(arrow);

  const light=new THREE.PointLight('#35cfff',1.4,5);
  light.position.y=2.5;
  g.add(light);

  scene.add(g);
  g.visible=false;
  return g;
}

function createExperimentPanel(){
  experimentPanel=document.createElement('div');
  experimentPanel.id='experimentPanel';
  experimentPanel.className='experiment-panel hidden';
  experimentPanel.innerHTML=`
    <div class="experiment-window">
      <div id="expPanelContent"></div>
    </div>`;
  ui.game.appendChild(experimentPanel);

  let drag=null;
  experimentPanel.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.experiment-head') ||
       e.target.closest('button')) return;
    const r=experimentPanel.getBoundingClientRect();
    drag={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top};
    experimentPanel.style.transform='none';
    experimentPanel.style.left=r.left+'px';
    experimentPanel.style.top=r.top+'px';
    experimentPanel.style.right='auto';
    experimentPanel.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  experimentPanel.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const w=experimentPanel.offsetWidth;
    const h=experimentPanel.offsetHeight;
    const left=Math.max(4,Math.min(innerWidth-w,e.clientX-drag.dx));
    const top=Math.max(4,Math.min(innerHeight-h,e.clientY-drag.dy));
    experimentPanel.style.left=left+'px';
    experimentPanel.style.top=top+'px';
  });
  const stopDrag=e=>{
    if(drag&&drag.id===e.pointerId)drag=null;
  };
  experimentPanel.addEventListener('pointerup',stopDrag);
  experimentPanel.addEventListener('pointercancel',stopDrag);
}

function renderExperimentPanel(html){
  if(!experimentPanel)return;
  $('expPanelContent').innerHTML=html;
  const exit=$('expExit');
  if(exit)exit.addEventListener('click',stopExperiment);
}

function experimentHeader(title){
  return `<div class="experiment-head">
    <div><small>SAM PHYSICS LAB · UNIT 1</small><h2>${title}</h2></div>
    <button id="expExit" class="exp-exit">✕</button>
  </div>`;
}

function beginExperiment(mode){
  const station=stations.find(x=>x.type==='vernier');
  if(!station){
    message('Vernier Caliper station not found.');
    return;
  }

  activeExperimentStation=station;
  experimentTarget.set(0,0,-9.25);
  manualReading=0;
  if(station.group.userData.movableJaw){
    station.group.userData.movableJaw.position.x=.45;
  }

  closeBooks();
  experimentPanel.classList.remove('hidden');
  experimentPanel.style.left='auto';
  experimentPanel.style.right='10px';
  experimentPanel.style.top='50%';
  experimentPanel.style.transform='translateY(-50%)';
  moveX=moveY=0;
  runHeld=false;

  if(experimentMarker)experimentMarker.visible=(mode==='manual');

  if(mode==='auto'){
    experimentPhase='auto-travel';
    doorOpen=true;
    doorPivot.rotation.y=-Math.PI*.48;
    autoRouteIndex=0;
    autoClock=0;
    autoStage=0;
    renderExperimentPanel(
      experimentHeader('AUTO DEMONSTRATION')+
      `<div class="exp-narration">Sam is going to the Vernier Caliper station. Watch the demonstration.</div>
       <div class="auto-progress">TRAVELLING TO THE EXPERIMENT TABLE
         <div class="auto-track"><i id="autoProgressFill"></i></div>
       </div>
       <p class="auto-hint">The demonstration will begin automatically when Sam reaches the table.</p>`
    );
  }else{
    experimentPhase='manual-walk';
    renderExperimentPanel(
      experimentHeader('MANUAL EXPERIMENT')+
      `<div class="exp-narration">MANUAL WALK: First go to the lab entrance. Press OPEN LAB to open the door. Then walk inside towards the glowing blue marker above the Vernier Caliper table.</div>
       <p class="auto-hint">The glowing marker shows your destination. Reach the table and the apparatus controls will appear automatically.</p>`
    );
  }
}

function showManualControls(){
  if(experimentPhase!=='manual-walk')return;
  experimentPhase='manual-ready';
  moveX=moveY=0;
  manualReading=0;
  renderExperimentPanel(
    experimentHeader('VERNIER CALIPER · MANUAL')+
    `<div class="exp-narration">You have reached the Vernier Caliper. Adjust the movable jaw to simulate measuring an object's diameter.</div>
     <div class="instrument-label">3D APPARATUS CONTROL</div>
     <div class="jaw-label"><b>Move the Vernier jaw</b><span id="jawValue">0.0 mm</span></div>
     <input id="jawSlider" type="range" min="0" max="100" value="0" step="1" aria-label="Move Vernier jaw">
     <div class="reading-box">
       <small>SIMULATED MEASUREMENT READING</small>
       <strong id="measurementValue">12.0 mm</strong>
       <small>Illustrative practice reading, not a calibrated physical measurement.</small>
     </div>
     <div class="manual-actions">
       <button id="resetJaw" class="exp-action">RESET JAW</button>
       <button id="finishExperiment" class="exp-action">FINISH</button>
     </div>`
  );

  const slider=$('jawSlider');
  const update=()=>{
    manualReading=Number(slider.value);
    const jaw=activeExperimentStation.group.userData.movableJaw;
    if(jaw)jaw.position.x=.45+manualReading*.004;
    $('jawValue').textContent=(manualReading*.1).toFixed(1)+' mm';
    $('measurementValue').textContent=(12+manualReading*.1).toFixed(1)+' mm';
  };
  slider.addEventListener('input',update);
  $('resetJaw').addEventListener('click',()=>{
    slider.value='0';
    update();
  });
  $('finishExperiment').addEventListener('click',()=>{
    experimentPhase='done';
    renderExperimentPanel(
      experimentHeader('EXPERIMENT COMPLETED')+
      `<div class="exp-narration">You completed the simulated Vernier Caliper practice. In a real experiment, record the main scale reading, coinciding Vernier division, least count and zero error.</div>
       <div class="reading-box"><small>PRACTICE READING</small><strong>${(12+manualReading*.1).toFixed(1)} mm</strong></div>
       <button id="expExit" class="exp-action">RETURN TO GAME</button>`
    );
    $('expExit').addEventListener('click',stopExperiment);
  });
}

const autoStages=[
  {
    title:'STEP 1 · CHECK ZERO',
    text:'Sam checks that the Vernier zero and main scale zero are aligned before measuring.'
  },
  {
    title:'STEP 2 · OPEN THE JAWS',
    text:'Sam moves the sliding jaw to make space for the cylindrical object.'
  },
  {
    title:'STEP 3 · PLACE THE OBJECT',
    text:'Sam positions the object gently between the external jaws.'
  },
  {
    title:'STEP 4 · CLOSE AND READ',
    text:'Sam gently closes the jaws and observes the main scale and coinciding Vernier division.'
  },
  {
    title:'STEP 5 · RECORD',
    text:'Sam records the reading and considers zero error before calculating the corrected measurement.'
  }
];

function renderAutoStage(){
  autoStage=THREE.MathUtils.clamp(
    Number.isFinite(autoStage)?autoStage:0,0,autoStages.length-1
  );
  const stage=autoStages[autoStage]||autoStages[0];
  renderExperimentPanel(
    experimentHeader('AUTO · VERNIER CALIPER')+
    `<div class="exp-narration"><b>${stage.title}</b><br>${stage.text}</div>
     <div class="auto-progress">DEMONSTRATION · ${autoStage+1} / ${autoStages.length}
       <div class="auto-track"><i id="autoProgressFill" style="width:${(autoStage+1)/autoStages.length*100}%"></i></div>
     </div>
     <p class="auto-hint">Sam is demonstrating the apparatus. No controls are needed.</p>`
  );
}

function updateAutoDemonstration(dt){
  if(experimentPhase!=='auto-demo')return;

  autoClock+=dt;
  const stage=THREE.MathUtils.clamp(
    Math.floor(autoClock/2.8),0,autoStages.length-1
  );

  if(stage!==autoStage){
    autoStage=stage;
    renderAutoStage();
  }

  const jaw=activeExperimentStation?.group.userData.movableJaw;
  const t=autoClock;
  if(jaw){
    if(t<5.6)jaw.position.x=.45;
    else if(t<8.4)jaw.position.x=.45+(t-5.6)*.12;
    else if(t<11.2)jaw.position.x=.786-(t-8.4)*.12;
    else jaw.position.x=.45;
  }

  const gesture=Math.sin(t*3)*.22;
  player.userData.arms[0].rotation.x=-.7+gesture;
  player.userData.arms[1].rotation.x=-.8-gesture;

  if(autoClock>=15){
    experimentPhase='done';
    renderExperimentPanel(
      experimentHeader('DEMONSTRATION COMPLETED')+
      `<div class="exp-narration">Sam has completed the Vernier Caliper demonstration. Remember: corrected reading = observed reading adjusted for zero error.</div>
       <button id="expExit" class="exp-action">RETURN TO GAME</button>`
    );
    $('expExit').addEventListener('click',stopExperiment);
  }else{
    const fill=$('autoProgressFill');
    if(fill)fill.style.width=Math.min(100,autoClock/15*100)+'%';
  }
}

function stopExperiment(){
  experimentPhase='idle';
  if(experimentMarker)experimentMarker.visible=false;
  moveX=moveY=0;
  runHeld=false;
  if(experimentPanel)experimentPanel.classList.add('hidden');
  if(activeExperimentStation?.group.userData.movableJaw){
    activeExperimentStation.group.userData.movableJaw.position.x=.45;
  }
  player.userData.arms.forEach(a=>a.rotation.x=0);
}

/* INTERACTION */
function interact(){
  const doorDistance=Math.hypot(player.position.x,player.position.z+4);
  if(doorDistance<3.1){
    doorOpen=!doorOpen;
    doorPivot.rotation.y=doorOpen?-Math.PI*.48:0;
    message(doorOpen?'LAB DOOR OPEN':'LAB DOOR CLOSED');
    return;
  }

  const libDist=player.position.distanceTo(libraryPosition);
  if(libDist<3.2){
    openBooks();
    return;
  }

  let nearest=null,best=999;
  for(const s of stations){
    const d=player.position.distanceTo(s.position);
    if(d<2.8&&d<best){nearest=s;best=d;}
  }
  if(nearest){
    message(nearest.title+' · '+nearest.description);
  }else{
    message('Move close to the library table or a Physics station.');
  }
}

/* CONTROLS */
function setupControls(){
  let joyActive=false,joyId=null;
  function joyMove(e){
    if(!joyActive||e.pointerId!==joyId)return;
    const r=ui.joy.getBoundingClientRect();
    let dx=e.clientX-(r.left+r.width/2);
    let dy=e.clientY-(r.top+r.height/2);
    const max=r.width*.31;
    const len=Math.hypot(dx,dy);
    if(len>max){dx=dx/len*max;dy=dy/len*max;}
    ui.knob.style.transform=`translate(${dx}px,${dy}px)`;
    moveX=dx/max;moveY=dy/max;
  }
  ui.joy.addEventListener('pointerdown',e=>{
    joyActive=true;joyId=e.pointerId;
    ui.joy.setPointerCapture(joyId);joyMove(e);
  });
  ui.joy.addEventListener('pointermove',joyMove);
  const joyEnd=e=>{
    if(e.pointerId!==joyId)return;
    joyActive=false;joyId=null;moveX=moveY=0;
    ui.knob.style.transform='translate(0,0)';
  };
  ui.joy.addEventListener('pointerup',joyEnd);
  ui.joy.addEventListener('pointercancel',joyEnd);

  // Drag camera with one finger, zoom with two fingers
  const pointers=new Map();
  let lastX=0,lastY=0,pinchStart=0,pinchZoom=6;
  renderer.domElement.addEventListener('pointerdown',e=>{
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){lastX=e.clientX;lastY=e.clientY;}
    if(pointers.size===2){
      const a=[...pointers.values()];
      pinchStart=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
      pinchZoom=cameraZoom;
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
          pinchZoom*pinchStart/Math.max(d,1),3.2,14
        );
      }
      return;
    }
    cameraYaw-=(e.clientX-lastX)*.008;
    cameraPitch=THREE.MathUtils.clamp(
      cameraPitch+(e.clientY-lastY)*.006,.06,1.35
    );
    lastX=e.clientX;lastY=e.clientY;
  });
  const endPointer=e=>{
    pointers.delete(e.pointerId);
    if(pointers.size<2)pinchStart=0;
    if(pointers.size===1){
      const a=[...pointers.values()][0];
      lastX=a.x;lastY=a.y;
    }
  };
  renderer.domElement.addEventListener('pointerup',endPointer);
  renderer.domElement.addEventListener('pointercancel',endPointer);

  ui.run.addEventListener('pointerdown',e=>{
    e.preventDefault();runHeld=true;
  });
  const stopRun=()=>runHeld=false;
  ui.run.addEventListener('pointerup',stopRun);
  ui.run.addEventListener('pointercancel',stopRun);
  ui.run.addEventListener('pointerleave',stopRun);

  ui.jump.addEventListener('click',()=>{
    if(onGround){velocityY=5.1;onGround=false;}
  });
  ui.camera.addEventListener('click',()=>{
    cameraMode=(cameraMode+1)%cameraModes.length;
    if(cameraMode===0){
      cameraYaw=Math.PI;cameraPitch=.30;cameraZoom=6;
    }
    message('CAMERA · '+cameraModes[cameraMode]+' · DRAG TO LOOK');
  });
  ui.interact.addEventListener('click',interact);
}

/* GAME LOOP */
function animate(now){
  const dt=Math.min((now-lastTime)/1000,.045);
  lastTime=now;

  if(characterMixer)characterMixer.update(dt);

  let moving=false;
  const autoWalking=experimentPhase==='auto-travel';

  if(autoWalking){
    const waypoint=autoRoute[autoRouteIndex]||experimentTarget;
    const dx=waypoint.x-player.position.x;
    const dz=waypoint.z-player.position.z;
    const distance=Math.hypot(dx,dz);

    if(distance>.12){
      const step=Math.min(distance,3.5*dt);
      const nx=player.position.x+(dx/distance)*step;
      const nz=player.position.z+(dz/distance)*step;
      player.position.x=nx;
      player.position.z=nz;
      player.rotation.y=Math.atan2(dx,dz);
      moving=true;
      walkClock+=dt*9;
    }else if(autoRouteIndex<autoRoute.length-1){
      player.position.x=waypoint.x;
      player.position.z=waypoint.z;
      autoRouteIndex++;
    }else{
      player.position.x=experimentTarget.x;
      player.position.z=experimentTarget.z;
      player.rotation.y=Math.PI;
      experimentPhase='auto-demo';
      autoClock=0;
      autoStage=0;
      renderAutoStage();
    }
  }else if(experimentPhase==='idle'||experimentPhase==='manual-walk'){
    const forward=-moveY,side=moveX;
    moving=Math.hypot(forward,side)>.08;
    const speed=runHeld?5.0:2.8;

    if(moving){
      const fx=-Math.sin(cameraYaw)*forward-Math.cos(cameraYaw)*side;
      const fz=-Math.cos(cameraYaw)*forward+Math.sin(cameraYaw)*side;
      const nx=player.position.x+fx*speed*dt;
      const nz=player.position.z+fz*speed*dt;

      const outside=nz>=-3.65&&nz<34&&Math.abs(nx)<32;
      const doorway=doorOpen&&nz<-3.65&&nz>-5.35&&Math.abs(nx)<1.25;
      const inside=doorOpen&&nz<=-5.35&&nz>-14.2&&Math.abs(nx)<5.5;
      if((outside||doorway||inside)&&!blocked(nx,nz)){
        player.position.x=nx;
        player.position.z=nz;
      }else{
        if(!blocked(nx,player.position.z))player.position.x=nx;
        if(!blocked(player.position.x,nz))player.position.z=nz;
      }

      player.rotation.y=Math.atan2(fx,fz);
      walkClock+=dt*(runHeld?13:8);
    }
  }

  velocityY-=12*dt;
  player.position.y+=velocityY*dt;
  if(player.position.y<=0){
    player.position.y=0;velocityY=0;onGround=true;
  }

  if(!moving&&(experimentPhase==='idle'||experimentPhase==='manual-walk')){
    player.rotation.y=Math.atan2(-Math.sin(cameraYaw),-Math.cos(cameraYaw));
  }

  if(experimentMarker&&experimentMarker.visible){
    experimentMarker.position.y=.10+Math.sin(now*.003)*.12;
    experimentMarker.rotation.y=now*.0007;
  }

  const swing=moving?Math.sin(walkClock)*.55:0;

  if(player.userData.animatedModel){
    playCharacterAnimation(
      moving?(runHeld?'run':'walk'):'idle'
    );
  }else if(player.userData.legs){
    player.userData.legs[0].rotation.x=moving?swing:0;
    player.userData.legs[1].rotation.x=moving?-swing:0;

    if(experimentPhase!=='auto-demo' && player.userData.arms){
      player.userData.arms[0].rotation.x=moving?-swing*.75:0;
      player.userData.arms[1].rotation.x=moving?swing*.75:0;
    }

    if(player.userData.torso){
      player.userData.torso.position.y=1.12+
        (moving?Math.abs(swing)*.018:0);
    }
  }

  if(experimentPhase==='manual-walk' &&
     player.position.distanceTo(experimentTarget)<2.45){
    showManualControls();
  }
  updateAutoDemonstration(dt);

  const wasInside=insideLab;
  insideLab=player.position.z<-5.25;
  if(wasInside!==insideLab){
    ui.status.textContent=insideLab?'EXPLORE THE PHYSICS LAB':'REACH THE PHYSICS LAB';
  }

  const dDoor=Math.hypot(player.position.x,player.position.z+4);
  const dLibrary=player.position.distanceTo(libraryPosition);
  ui.interact.textContent=dDoor<3.1?
    (doorOpen?'CLOSE DOOR':'OPEN LAB'):
    (dLibrary<3.2?'OPEN BOOKS':'INTERACT');

  const target=new THREE.Vector3(
    player.position.x,player.position.y+1.25,player.position.z
  );
  let camPos;
  let lookTarget=target;
  if(player.userData.head){
    player.userData.head.visible=(cameraMode!==4);
  }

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
      target.y+1,target.z-Math.cos(player.rotation.y)*4.2
    );
  }else if(cameraMode===2){
    camPos=new THREE.Vector3(target.x,target.y+12,target.z+.01);
    camera.up.set(0,0,-1);
  }else if(cameraMode===3){
    camPos=new THREE.Vector3(
      target.x+8,target.y+8,target.z+8
    );
    camera.up.set(0,1,0);
  }else{
    // First-person view: camera is placed at Sam's eye level.
    camPos=new THREE.Vector3(
      player.position.x,
      player.position.y+1.67,
      player.position.z+Math.cos(player.rotation.y)*.22
    );
    const pitch=cameraPitch-.30;
    const direction=new THREE.Vector3(
      -Math.sin(cameraYaw)*Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(cameraYaw)*Math.cos(pitch)
    );
    lookTarget=camPos.clone().add(direction.multiplyScalar(12));
  }

  if(cameraMode!==2)camera.up.set(0,1,0);
  camera.position.lerp(camPos,cameraMode===4?1:.14);
  if(cameraMode===4)camera.lookAt(lookTarget);
  else camera.lookAt(target);
  renderer.render(scene,camera);
}

function resize(){
  const w=ui.game.clientWidth||innerWidth;
  const h=ui.game.clientHeight||innerHeight;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h);
}
function start(){
  try{
    scene=new THREE.Scene();
    scene.background=new THREE.Color('#91b9cf');
    scene.fog=new THREE.Fog('#91b9cf',48,110);

    camera=new THREE.PerspectiveCamera(62,1,.1,180);
    renderer=new THREE.WebGLRenderer({
      antialias:false,powerPreference:'high-performance'
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.12;
    ui.game.insertBefore(renderer.domElement,ui.game.firstChild);

    scene.add(new THREE.HemisphereLight('#d9f1ff','#53614d',1.5));
    const sun=new THREE.DirectionalLight('#fff0d8',2.5);
    sun.position.set(-18,28,14);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.camera.left=-30;
    sun.shadow.camera.right=30;
    sun.shadow.camera.top=30;
    sun.shadow.camera.bottom=-30;
    scene.add(sun);

    makeGround();
    makeEnvironment();
    buildCommercialWorld(THREE,scene);
    makeLab();
    loadAnimatedCharacter();
    experimentMarker=createExperimentMarker();
    bookPanel=createBookUI();
    createExperimentPanel();
    setupControls();
    resize();
    addEventListener('resize',resize);
    lastTime=performance.now();
    renderer.setAnimationLoop(animate);
    ui.loading.style.display='none';
    ui.status.textContent='REACH THE PHYSICS LAB';
  }catch(err){
    console.error(err);
    ui.loading.style.display='grid';
    ui.loading.textContent='3D ERROR: '+err.message;
  }
}
start();
