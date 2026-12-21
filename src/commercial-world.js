export function buildCommercialWorld(THREE, scene) {
  const material = (color, roughness=.75, metalness=0) =>
    new THREE.MeshStandardMaterial({color, roughness, metalness});

  const box = (parent,w,h,d,color,x,y,z,opts={}) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w,h,d),
      opts.material || material(color,opts.roughness ?? .75,opts.metalness ?? 0)
    );
    mesh.position.set(x,y,z);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  };

  const cylinder = (parent,rt,rb,h,color,x,y,z) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rt,rb,h,16),
      material(color,.65,.15)
    );
    mesh.position.set(x,y,z);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  };

  function makeBuilding(x,z,w,d,h,color) {
    const g=new THREE.Group();
    g.position.set(x,0,z);
    scene.add(g);

    box(g,w,h,d,color,0,h/2,0);
    box(g,w+.25,.22,d+.25,'#263b4b',0,h+.11,0);
    box(g,w+.12,.16,d+.12,'#9eb8c5',0,.08,0);

    const glass=material('#79b9d2',.22,.25);
    glass.transparent=true;
    glass.opacity=.76;

    for(let level=0;level<2;level++){
      for(let i=0;i<4;i++){
        const wx=-w*.36+i*w*.24;
        box(g,w*.15,1.05,.035,'#18394c',wx,1.45+level*1.65,-d/2-.025);
        box(g,w*.135,.92,.025,'#70b6d1',wx,1.45+level*1.65,-d/2-.05,
          {material:glass});
      }
    }

    box(g,1.5,2.3,.10,'#173d54',0,1.15,-d/2-.06);
    box(g,1.25,2.05,.035,'#4e9bb8',0,1.15,-d/2-.12);
    return g;
  }

  function makeLamp(x,z) {
    cylinder(scene,.075,.11,4.2,'#263c4b',x,2.1,z);
    const arm=box(scene,.09,.09,.85,'#354c5d',x,4.1,z-.35);
    const lamp=box(scene,.42,.15,.48,'#d5e9ed',x,4.02,z-.72);
    lamp.material=material('#c9f2ff',.25,.15);
    lamp.material.emissive=new THREE.Color('#6fc9ee');
    lamp.material.emissiveIntensity=.8;
    const glow=new THREE.PointLight('#a5ddff',.45,8);
    glow.position.set(x,3.9,z-.7);
    scene.add(glow);
  }

  function makeBench(x,z) {
    const g=new THREE.Group();
    g.position.set(x,0,z);
    scene.add(g);
    box(g,1.8,.12,.48,'#805b3d',0,.65,0);
    box(g,1.8,.55,.12,'#805b3d',0,1.0,-.19);
    for(const dx of [-.7,.7]){
      box(g,.09,.62,.09,'#354b5a',dx,.31,0);
    }
  }

  function makeTree(x,z,s=1) {
    const g=new THREE.Group();
    g.position.set(x,0,z);
    g.scale.setScalar(s);
    scene.add(g);
    cylinder(g,.13,.23,1.8,'#63452e',0,.9,0);
    const colors=['#1d573b','#286d43','#397b4b'];
    for(let i=0;i<3;i++){
      const crown=new THREE.Mesh(
        new THREE.IcosahedronGeometry(.85-i*.09,2),
        material(colors[i],1)
      );
      crown.position.set(0,1.65+i*.48,0);
      crown.scale.set(1,1.05,1);
      crown.castShadow=true;
      g.add(crown);
    }
  }

  function makeSign(text,x,y,z,w=5) {
    const canvas=document.createElement('canvas');
    canvas.width=1024;
    canvas.height=256;
    const ctx=canvas.getContext('2d');
    const grad=ctx.createLinearGradient(0,0,1024,256);
    grad.addColorStop(0,'#102b40');
    grad.addColorStop(1,'#176487');
    ctx.fillStyle=grad;
    ctx.fillRect(0,0,1024,256);
    ctx.strokeStyle='#9be8ff';
    ctx.lineWidth=9;
    ctx.strokeRect(9,9,1006,238);
    ctx.fillStyle='#ffffff';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='bold 76px Arial';
    ctx.fillText(text,512,128);
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(
      new THREE.PlaneGeometry(w,1.25),
      new THREE.MeshBasicMaterial({map:texture})
    );
    sign.position.set(x,y,z);
    scene.add(sign);
  }

  // Campus entrance road and tiled walkway
  box(scene,7,.045,28,'#46545e',0,.025,10);
  box(scene,5.1,.055,26,'#89979d',0,.055,9);
  box(scene,4.65,.025,25,'#65747c',0,.09,9);

  for(let z=-2;z<22;z+=2){
    box(scene,4.55,.012,.035,'#c7d2d3',0,.11,z);
  }

  // Sidewalk edges
  for(const x of [-4.1,4.1]){
    box(scene,.55,.14,27,'#b9c3c5',x,.08,9);
    box(scene,.08,.20,27,'#e1e8e8',x*1.08,.10,9);
  }

  // Modern campus buildings
  makeBuilding(-16,-1,8,12,5.5,'#b5c7ce');
  makeBuilding(16,-1,8,12,5.5,'#a9bec8');

  // Entrance gate
  for(const x of [-6.2,6.2]){
    box(scene,.65,3.4,.65,'#304b5c',x,1.7,21);
    box(scene,.85,.22,.85,'#80c8df',x,3.45,21);
  }
  box(scene,12.8,.48,.65,'#193d55',0,3.25,21);
  box(scene,12.3,.16,.72,'#5b9bb4',0,3.55,21);
  makeSign('SAM SCIENCE CAMPUS',0,3.3,20.60,7.5);

  // Campus lighting
  for(const x of [-5.2,5.2]){
    for(const z of [-1,7,15]){
      makeLamp(x,z);
    }
  }

  // Seating areas
  makeBench(-7,4);
  makeBench(7,4);
  makeBench(-7,13);
  makeBench(7,13);

  // Landscape trees along campus boundary
  for(const z of [-13,-8,-2,5,12,18]){
    makeTree(-11,z,.9);
    makeTree(11,z,.9);
  }

  // Low landscaping and flower beds
  for(const x of [-9,9]){
    for(const z of [-5,2,9,16]){
      box(scene,1.6,.30,1.2,'#465f4b',x,.15,z);
      for(let i=0;i<5;i++){
        const bush=new THREE.Mesh(
          new THREE.SphereGeometry(.23,12,10),
          material(i%2?'#34754a':'#285d3d',1)
        );
        bush.position.set(x-.55+i*.27,.42,z);
        bush.scale.set(1,.8,1);
        scene.add(bush);
      }
    }
  }

  // Clouds
  for(let i=0;i<7;i++){
    const cloud=new THREE.Group();
    cloud.position.set(-30+i*10,17+(i%3)*2,-25-(i%2)*12);
    scene.add(cloud);
    for(let j=0;j<4;j++){
      const puff=new THREE.Mesh(
        new THREE.SphereGeometry(1.5,12,10),
        new THREE.MeshStandardMaterial({
          color:'#e8f4f7',
          roughness:1,
          transparent:true,
          opacity:.72
        })
      );
      puff.position.set(j*.9,Math.sin(j)*.3,0);
      puff.scale.set(1.2,.65,.8);
      cloud.add(puff);
    }
  }

  // Lab entrance architectural details
  for(const x of [-1.55,1.55]){
    box(scene,.22,3.35,.38,'#29485b',x,1.67,-3.9);
    box(scene,.28,.18,.48,'#75c9e5',x,3.38,-3.9);
  }
  box(scene,4.5,.18,.8,'#183c54',0,3.72,-3.65);
  box(scene,4.2,.07,.65,'#6bb6d2',0,3.84,-3.65);

  makeSign('PHYSICS LAB',0,4.15,-3.48,4.3);
}
