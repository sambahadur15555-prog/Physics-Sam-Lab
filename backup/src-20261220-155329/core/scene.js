import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function createWorld(host, onObject) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#91b9d0");
  scene.fog = new THREE.Fog("#91b9d0", 24, 75);

  const camera = new THREE.PerspectiveCamera(
    60, host.clientWidth / host.clientHeight, 0.1, 150
  );
  camera.position.set(0, 4, 13);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.replaceChildren(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = true;
  controls.minDistance = 2;
  controls.maxDistance = 30;
  controls.maxPolarAngle = Math.PI * 0.88;
  controls.target.set(0, 1.5, 0);

  scene.add(new THREE.HemisphereLight(0xd7edff, 0x52614e, 2));

  const sun = new THREE.DirectionalLight(0xfff1d5, 3);
  sun.position.set(-8, 15, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  const mat = (color, roughness=.75, metalness=0) =>
    new THREE.MeshStandardMaterial({color, roughness, metalness});

  const grass = mat("#4c7852");
  const concrete = mat("#a5a7a0");
  const wall = mat("#e0e4e5");
  const darkWall = mat("#aebbc3");
  const wood = mat("#785038");
  const woodTop = mat("#a7784f");
  const metal = mat("#8b9ba5", .35, .75);
  const glass = new THREE.MeshPhysicalMaterial({
    color:"#8bd9ee", transparent:true, opacity:.28,
    roughness:.08, metalness:.05
  });
  const blue = mat("#187eaa", .3, .2);
  const red = mat("#d94b45");
  const green = mat("#2d9c70");
  const black = mat("#202a33");
  const white = mat("#f0f2ee");
  const yellow = mat("#e8bd4b");

  const world = new THREE.Group();
  scene.add(world);

  function mesh(geo, material, x,y,z, parent=world) {
    const o = new THREE.Mesh(geo,material);
    o.position.set(x,y,z);
    o.castShadow=true;
    o.receiveShadow=true;
    parent.add(o);
    return o;
  }

  function box(w,h,d,material,x,y,z,parent=world) {
    return mesh(new THREE.BoxGeometry(w,h,d),material,x,y,z,parent);
  }

  function cylinder(rt,rb,h,material,x,y,z,parent=world) {
    return mesh(new THREE.CylinderGeometry(rt,rb,h,24),material,x,y,z,parent);
  }

  function sphere(r,material,x,y,z,parent=world) {
    return mesh(new THREE.SphereGeometry(r,20,16),material,x,y,z,parent);
  }

  function textSprite(label) {
    const canvas=document.createElement("canvas");
    canvas.width=512; canvas.height=128;
    const c=canvas.getContext("2d");
    c.fillStyle="#0b1c2a";
    c.fillRect(0,0,512,128);
    c.strokeStyle="#3bc5f2";c.lineWidth=5;
    c.strokeRect(3,3,506,122);
    c.fillStyle="#eaf8ff";
    c.font="bold 36px Arial";
    c.textAlign="center";c.textBaseline="middle";
    c.fillText(label,256,64);
    const tex=new THREE.CanvasTexture(canvas);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex}));
    sprite.scale.set(3.2,.8,1);
    return sprite;
  }

  // Outdoor ground and pathway
  box(100,.15,100,grass,0,-.18,0);
  box(7,.12,25,concrete,0,-.08,10);

  // Lab building, open front for visible interior
  box(13,.3,11,concrete,0,.02,-2);
  box(13,.35,.35,darkWall,0,5.2,-7.4);
  box(.35,5.2,11,darkWall,-6.5,2.6,-2);
  box(.35,5.2,11,darkWall,6.5,2.6,-2);
  box(13,.35,.35,darkWall,0,2.6,3.3);

  // Rear wall and windows
  box(13,5.2,.35,wall,0,2.6,-7.4);
  for(let x of [-4.3,-1.5,1.5,4.3]) {
    box(1.7,1.6,.08,glass,x,3.2,-7.19);
    box(1.8,.08,.12,white,x,3.2,-7.1);
    box(.08,1.7,.12,white,x,3.2,-7.1);
  }

  // Roof beams
  for(let x of [-6.3,0,6.3]) {
    box(.18,.18,11,white,x,5.15,-2);
  }

  // Entrance frame
  box(2.3,.2,.3,wood,0,4.3,3.35);
  box(.18,4.2,.3,wood,-1.1,2.2,3.35);
  box(.18,4.2,.3,wood,1.1,2.2,3.35);

  const door=box(1.9,3.7,.14,wood,0,1.85,3.28);
  const knob=sphere(.08,yellow,.75,1.8,3.15);

  // Signboard
  const sign=textSprite("PHYSICS LAB");
  sign.position.set(0,4.8,3.6);
  world.add(sign);

  // Interior ceiling lights
  for(let x of [-4,0,4]) {
    box(1.8,.08,.35,white,x,4.95,-2);
    const lamp=new THREE.PointLight(0xfff0d0,30,9);
    lamp.position.set(x,4.5,-2);
    world.add(lamp);
  }

  // Laboratory benches
  for(let x of [-4.3,0,4.3]) {
    box(3.4,.16,1.5,woodTop,x,1.15,-2.1);
    for(let dx of [-1.45,1.45]) {
      for(let z of [-.55,.55]) box(.13,1.1,.13,metal,x+dx,.55,-2.1+z);
    }
  }

  // Cabinets and shelves
  box(2.5,2.5,.55,wood,-4.7,1.25,-6.7);
  for(let y of [.5,1.2,1.9]) {
    box(2.3,.08,.7,woodTop,-4.7,y,-6.35);
  }
  for(let i=0;i<5;i++) {
    cylinder(.13,.13,.42,blue,-5.5+i*.4,.85,-6.25);
  }

  // Stools
  for(let x of [-4.3,0,4.3]) {
    cylinder(.48,.48,.15,black,x,.52,-.7);
    cylinder(.09,.09,.8,metal,x,.15,-.7);
    for(let a=0;a<4;a++) {
      const ang=a*Math.PI/2;
      box(.55,.08,.09,metal,x+Math.cos(ang)*.23,-.28,-.7+Math.sin(ang)*.23);
    }
  }

  // Student avatar
  const person=new THREE.Group();
  world.add(person);
  const body=mesh(new THREE.CapsuleGeometry(.32,.8,4,8),blue,0,1.15,7,person);
  const head=sphere(.25,mat("#d9a77e"),0,1.85,7,person);
  const hair=sphere(.26,black,0,2.02,7,person);
  const leg1=box(.16,.65,.18,black,-.16,.42,7,person);
  const leg2=box(.16,.65,.18,black,.16,.42,7,person);

  // Experiment table and apparatus holder
  const apparatus=new THREE.Group();
  world.add(apparatus);
  box(3.2,.13,1.8,woodTop,0,1.3,-2.1,apparatus);
  for(let x of [-1.35,1.35]) {
    for(let z of [-.65,.65]) box(.12,1.25,.12,metal,x,.62,-2.1+z,apparatus);
  }

  let experimentObjects=[];
  let selectedType="pendulum";

  function clearExperiment() {
    for(const o of experimentObjects) {
      apparatus.remove(o);
      o.traverse?.(n=>{
        if(n.geometry)n.geometry.dispose();
        if(n.material) {
          if(Array.isArray(n.material))n.material.forEach(m=>m.dispose());
          else n.material.dispose();
        }
      });
    }
    experimentObjects=[];
  }

  function addExp(o) {
    apparatus.add(o);experimentObjects.push(o);return o;
  }

  function expBox(w,h,d,m,x,y,z) {
    return addExp(mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z, new THREE.Group()));
  }

  function addCylinder(rt,rb,h,m,x,y,z) {
    const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,32),m);
    o.position.set(x,y,z);o.castShadow=true;
    addExp(o);return o;
  }

  function addSphere(r,m,x,y,z) {
    const o=new THREE.Mesh(new THREE.SphereGeometry(r,32,24),m);
    o.position.set(x,y,z);o.castShadow=true;
    addExp(o);return o;
  }

  function addBox(w,h,d,m,x,y,z) {
    const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
    o.position.set(x,y,z);o.castShadow=true;
    addExp(o);return o;
  }

  function makeExperiment(type) {
    selectedType=type;
    clearExperiment();

    const base=addBox(3.1,.12,1.7,woodTop,0,1.3,-2.1);

    if(type==="pendulum") {
      addBox(.12,1.4,.12,metal,0,2.05,-2.1);
      const string=addExp(new THREE.Mesh(
        new THREE.CylinderGeometry(.018,.018,1.25,8),white
      ));
      string.position.set(0,1.4,-2.1);
      const bob=addSphere(.18,blue,0,.78,-2.1);
      bob.userData.part="bob";
      bob.userData.label="Pendulum bob";
    } else if(type==="lens" || type==="mirror" || type==="refraction") {
      addBox(.08,1.1,.08,metal,-1.1,1.9,-2.1);
      addBox(.08,1.1,.08,metal,1.1,1.9,-2.1);
      const lens=addExp(new THREE.Mesh(
        new THREE.SphereGeometry(.5,32,24),
        new THREE.MeshPhysicalMaterial({
          color:"#69d9f5",transparent:true,opacity:.65,roughness:.08
        })
      ));
      lens.scale.set(.28,1.3,1);
      lens.position.set(0,1.9,-2.1);
      lens.userData.part="lens";
      lens.userData.label="Optical element";
      addCylinder(.06,.06,.3,red,-1.1,1.5,-2.1);
    } else if(type==="circuit" || type==="capacitor") {
      addBox(.8,.18,.55,blue,-.9,1.48,-2.1);
      addBox(.8,.18,.55,red,.9,1.48,-2.1);
      addCylinder(.18,.18,.12,metal,0,1.5,-2.1);
      addBox(.08,.45,.08,yellow,-.15,1.65,-2.1);
      addBox(.08,.45,.08,yellow,.15,1.65,-2.1);
    } else if(type==="spring") {
      addBox(.15,.7,.15,metal,-1.1,1.65,-2.1);
      const spring=addExp(new THREE.Mesh(
        new THREE.CylinderGeometry(.16,.16,.9,12,12,true),yellow
      ));
      spring.position.set(-.5,1.8,-2.1);
      const block=addBox(.5,.5,.5,blue,.25,1.6,-2.1);
      block.userData.part="mass";
      block.userData.label="Hanging mass";
    } else if(type==="projectile" || type==="force") {
      addBox(1.8,.12,.7,metal,-.2,1.48,-2.1);
      addSphere(.2,red,-.8,1.75,-2.1).userData.part="ball";
      addBox(.5,.45,.5,blue,.7,1.75,-2.1);
    } else if(type==="circular") {
      const ring=addExp(new THREE.Mesh(
        new THREE.TorusGeometry(.65,.035,12,64),metal
      ));
      ring.position.set(0,1.75,-2.1);
      ring.rotation.x=Math.PI/2;
      addSphere(.16,red,.65,1.75,-2.1);
    } else if(type==="heat" || type==="gas" || type==="conduction" || type==="expansion") {
      addCylinder(.5,.5,.85,glass,0,1.75,-2.1);
      addCylinder(.38,.38,.08,blue,0,1.35,-2.1);
      addCylinder(.05,.05,.7,red,0,1.7,-2.1);
    } else if(type==="prism" || type==="dispersion") {
      const prism=addExp(new THREE.Mesh(
        new THREE.CylinderGeometry(.55,.55,.65,3),glass
      ));
      prism.position.set(0,1.85,-2.1);
      prism.rotation.z=Math.PI/2;
      prism.userData.part="prism";
    } else {
      addBox(.9,.8,.9,blue,0,1.75,-2.1);
      addSphere(.22,yellow,.8,1.85,-2.1);
      addCylinder(.1,.1,.7,metal,-.8,1.7,-2.1);
    }
  }

  makeExperiment("pendulum");

  // Door opens by rotating around hinge
  let doorOpen=false;
  function toggleDoor() {
    doorOpen=!doorOpen;
    door.rotation.y=doorOpen?-Math.PI/1.8:0;
  }

  // Click/touch ray interaction
  const raycaster=new THREE.Raycaster();
  const pointer=new THREE.Vector2();

  function onPointer(e) {
    const rect=renderer.domElement.getBoundingClientRect();
    pointer.x=((e.clientX-rect.left)/rect.width)*2-1;
    pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
    raycaster.setFromCamera(pointer,camera);
    const hits=raycaster.intersectObjects([door,...experimentObjects],true);
    if(!hits.length)return;
    let obj=hits[0].object;
    while(obj && !obj.userData.part && obj!==door)obj=obj.parent;
    if(obj===door) {
      toggleDoor();
      onObject("door");
    } else if(obj?.userData?.part) {
      onObject(obj.userData.part);
    }
  }
  renderer.domElement.addEventListener("pointerdown",onPointer);

  let inside=false;
  function enter() {
    inside=true;
    toggleDoor();
    person.position.set(0,0,-2);
    camera.position.set(0,4,5);
    controls.target.set(0,1.6,-2);
    controls.update();
  }

  function move(dx,dz) {
    if(!inside)return;
    person.position.x=THREE.MathUtils.clamp(person.position.x+dx,-4.7,4.7);
    person.position.z=THREE.MathUtils.clamp(person.position.z+dz,-5.8,2.3);
    controls.target.set(person.position.x,1.6,person.position.z-1);
  }

  let frame=0;
  let active=true;
  function animate() {
    if(!active)return;
    requestAnimationFrame(animate);
    frame+=.025;
    if(selectedType==="pendulum") {
      const bob=experimentObjects.find(o=>o.userData?.part==="bob");
      if(bob)bob.position.x=Math.sin(frame*1.6)*.38;
    }
    if(selectedType==="circular") {
      const ball=experimentObjects.find(o=>o.userData?.part==="ball");
      if(ball)ball.position.x=Math.cos(frame)*.65;
    }
    controls.update();
    renderer.render(scene,camera);
  }
  animate();

  const resize=()=>{
    const w=host.clientWidth,h=Math.max(host.clientHeight,1);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    renderer.setSize(w,h);
  };
  const observer=new ResizeObserver(resize);
  observer.observe(host);

  return {
    enter,
    move,
    makeExperiment,
    resetCamera() {
      camera.position.set(0,4,inside?5:13);
      controls.target.set(0,1.5,inside?-2:0);
      controls.update();
    },
    destroy() {
      active=false;
      observer.disconnect();
      renderer.domElement.removeEventListener("pointerdown",onPointer);
      controls.dispose();
      renderer.dispose();
      host.replaceChildren();
    }
  };
}
