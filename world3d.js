import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let curveAmount=1;
const roadX=z=>curveAmount*(Math.sin((z+450)*.00042)*42+Math.sin((z+1200)*.00017)*22+Math.sin((z+1700)*.00093)*5);
const roadY=z=>Math.sin(z*.00038)*2.2+Math.sin(z*.0011)*.55;
const tangent=z=>Math.atan2(roadX(z-2)-roadX(z+2),4);
const seeded=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};

export function createWorld(canvas,state,cars,config){
  curveAmount=Number(config.environment.curveAmount)||0;
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#b3a58e');
  scene.fog=new THREE.FogExp2(config.environment.fog,config.environment.fogDensity);
  const camera=new THREE.PerspectiveCamera(53,innerWidth/innerHeight,.15,9000);
  const hemi=new THREE.HemisphereLight('#d5e1e4','#394338',2.05);scene.add(hemi);
  const sun=new THREE.DirectionalLight('#ffd2a2',3.1);sun.position.set(-700,1250,-1900);scene.add(sun);
  const bounce=new THREE.DirectionalLight('#8ea4bc',.65);bounce.position.set(900,340,400);scene.add(bounce);
  const sky=new THREE.Mesh(new THREE.SphereGeometry(6000,32,20),new THREE.MeshBasicMaterial({side:THREE.BackSide,vertexColors:true}));
  function paintSky(env){const pos=sky.geometry.attributes.position,colors=[];for(let i=0;i<pos.count;i++){const y=pos.getY(i)/6000,t=clamp((y+.18)/1.15,0,1),low=new THREE.Color(env.skyHorizon),mid=new THREE.Color('#82909a'),high=new THREE.Color(env.skyTop),c=t<.55?low.clone().lerp(mid,t/.55):mid.clone().lerp(high,(t-.55)/.45);colors.push(c.r,c.g,c.b)}sky.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))}paintSky(config.environment);scene.add(sky);
  const sunGlow=new THREE.Mesh(new THREE.SphereGeometry(24,24,18),new THREE.MeshBasicMaterial({color:'#ffdda9'}));sunGlow.position.set(1100,520,-3600);scene.add(sunGlow);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(12000,30000),new THREE.MeshStandardMaterial({color:config.environment.ground,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.set(0,-8,-14500);scene.add(ground);
  addMountains(scene);
  let roadGroup=new THREE.Group();scene.add(roadGroup);buildRoad(roadGroup,config);
  let forest=new THREE.Group();scene.add(forest);buildForest(forest,config.environment.treeDensity);
  let signs=new THREE.Group();scene.add(signs);buildSigns(signs);
  let carModels=cars.map(c=>makeCar(c.color));carModels.forEach(m=>scene.add(m));
  const traffic=[makeTraffic('#20292a'),makeTraffic('#59615c'),makeTraffic('#434a4d')];traffic.forEach(v=>scene.add(v));
  let exhausts=[];
  for(const car of carModels){const smoke=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:'#d9d5ce',transparent:true,opacity:.22}));scene.add(smoke);exhausts.push(smoke)}
  let lastCar=state.car, configRef=config;

  function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
  function update(dt){
    const z=-state.distance*1609.34*.56;
    const center=roadX(z);
    const laneOffset=2.05+state.offset*2.45;
    const x=center+laneOffset;
    const y=roadY(z);
    const chosen=clamp(state.car|0,0,carModels.length-1);
    if(chosen!==lastCar){carModels[lastCar].visible=false;carModels[chosen].visible=true;lastCar=chosen}
    for(let i=0;i<carModels.length;i++){
      const car=carModels[i];car.visible=i===chosen;
      if(i===chosen){car.position.set(x,y,z);car.rotation.y=tangent(z)-state.steer*.045;car.rotation.z=clamp(-state.steer*.025,-.04,.04)}
    }
    for(let i=0;i<traffic.length;i++){
      const tz=z-(105+i*128)+(state.time%1)*12;
      const tx=roadX(tz)-2.15+Math.sin(state.time*.33+i*4)*.5;
      traffic[i].position.set(tx,roadY(tz),tz);traffic[i].rotation.y=tangent(tz);traffic[i].visible=i<configRef.environment.trafficCount&&(state.speed>8||i===0);
    }
    const camMode=state.camera%4;
    let desired,look;
    if(camMode===2){desired=new THREE.Vector3(x,y+1.32,z-.03);look=new THREE.Vector3(x+state.look*5,y+1.35,z-55)}
    else if(camMode===1){desired=new THREE.Vector3(x,y+2.8,z+6.2);look=new THREE.Vector3(x,y+1.25,z-38)}
    else if(camMode===3){desired=new THREE.Vector3(x+state.look*6,y+6.4,z+15.5);look=new THREE.Vector3(x,y+1.1,z-74)}
    else{desired=new THREE.Vector3(x+state.look*2.5,y+4.55,z+9.2);look=new THREE.Vector3(x+state.steer*.8,y+1.1,z-52)}
    if(state.look===1)look.x+=10;if(state.look===-1)look.x-=10;
    const blend=1-Math.exp(-dt*3.1);camera.position.lerp(desired,blend);camera.lookAt(look);camera.fov=mixCamera(camera.fov,camMode===2?72:53,dt*3);camera.updateProjectionMatrix();
    sky.position.set(x,0,z-300);sunGlow.position.set(x+1100,520,z-3600);
    if(state.photo){camera.position.y+=Math.sin(state.time*.2)*.02}
    if(state.speed>12){const j=chosen;exhausts[j].visible=true;exhausts[j].position.set(x-.48,y+.32,z+2.15);exhausts[j].scale.setScalar(.45+Math.sin(state.time*17)*.15)}else exhausts[chosen].visible=false;
    renderer.render(scene,camera);
  }
  function previewConfig(next){
    configRef=next;scene.fog.color.set(next.environment.fog);scene.fog.density=Number(next.environment.fogDensity)||0;ground.material.color.set(next.environment.ground);scene.background.set(next.environment.fog);paintSky(next.environment);
    const surfaces=roadGroup.userData.surfaceMaterials||[];if(surfaces[0])surfaces[0].color.set(next.environment.road);if(surfaces[1])surfaces[1].color.set(next.environment.roadside);if(surfaces[2])surfaces[2].color.set(next.environment.roadside);
    carModels.forEach((model,i)=>{const paint=model.userData.paintMaterial;if(paint&&next.cars[i])paint.color.set(next.cars[i].color)});
  }
  function applyConfig(next,nextCars){
    previewConfig(next);curveAmount=Number(next.environment.curveAmount)||0;
    clearGroup(roadGroup);scene.remove(roadGroup);roadGroup=new THREE.Group();scene.add(roadGroup);buildRoad(roadGroup,next);
    clearGroup(forest);scene.remove(forest);forest=new THREE.Group();scene.add(forest);buildForest(forest,next.environment.treeDensity);
    clearGroup(signs);scene.remove(signs);signs=new THREE.Group();scene.add(signs);buildSigns(signs);
    while(carModels.length){const old=carModels.pop();scene.remove(old);clearGroup(old)}
    cars=nextCars;carModels=cars.map(c=>makeCar(c.color));carModels.forEach(m=>scene.add(m));
    exhausts.forEach(mesh=>{scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()});exhausts=[];
    for(const car of carModels){const smoke=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:'#d9d5ce',transparent:true,opacity:.22}));scene.add(smoke);exhausts.push(smoke)}
    lastCar=state.car;
  }
  resize();
  return {resize,update,applyConfig,previewConfig};
}
function mixCamera(a,b,t){return a+(b-a)*clamp(t,0,1)}

function clearGroup(group){group.traverse(object=>{if(object.geometry)object.geometry.dispose();if(object.material){if(Array.isArray(object.material))object.material.forEach(material=>material.dispose());else object.material.dispose()}})}

function buildRoad(group,config){
  const step=14,segments=1030,width=Number(config.environment.roadWidth)||12.2,half=width/2,edge=half-.3;
  const makeRibbon=(left,right,yOffset,material)=>{const v=[],ind=[];for(let i=0;i<=segments;i++){const z=-i*step,x=roadX(z),y=roadY(z)+yOffset,a=tangent(z),dx=Math.cos(a),dz=Math.sin(a);v.push(x+dx*left,y,z+dz*left,x+dx*right,y,z+dz*right);if(i<segments){const a0=i*2,b=a0+1,c=a0+2,d=a0+3;ind.push(a0,c,b,b,c,d)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(ind);g.computeVertexNormals();group.add(new THREE.Mesh(g,material));group.userData.surfaceMaterials??=[];group.userData.surfaceMaterials.push(material)};
  makeRibbon(-edge,edge,.02,new THREE.MeshStandardMaterial({color:config.environment.road,roughness:.98,metalness:.02,side:THREE.DoubleSide}));
  makeRibbon(-half-.8,-edge,.018,new THREE.MeshStandardMaterial({color:config.environment.roadside,roughness:1,side:THREE.DoubleSide}));
  makeRibbon(edge,half+.8,.018,new THREE.MeshStandardMaterial({color:config.environment.roadside,roughness:1,side:THREE.DoubleSide}));
  const edgeL=[],edgeR=[];for(let i=0;i<=segments;i++){const z=-i*step,x=roadX(z),y=roadY(z)+.05,a=tangent(z),dx=Math.cos(a),dz=Math.sin(a);edgeL.push(new THREE.Vector3(x+dx*(edge-.3),y,z+dz*(edge-.3)));edgeR.push(new THREE.Vector3(x-dx*(edge-.3),y,z-dz*(edge-.3)))}
  const edgeMat=new THREE.MeshStandardMaterial({color:'#ddd8c8',roughness:.66});
  const edgeLeft=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgeL),segments*2,.055,4,false),edgeMat);const edgeRight=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgeR),segments*2,.055,4,false),edgeMat);group.add(edgeLeft,edgeRight);
  const centerGeo=new THREE.BoxGeometry(.19,.025,4.2),centerMat=new THREE.MeshStandardMaterial({color:'#e3dfcf',emissive:'#524c3b',emissiveIntensity:.08,roughness:.58});const marks=new THREE.InstancedMesh(centerGeo,centerMat,Math.floor(segments*.54));const dummy=new THREE.Object3D();let n=0;
  for(let i=0;i<segments;i+=2){const z=-i*step-5,x=roadX(z),a=tangent(z);dummy.position.set(x,roadY(z)+.06,z);dummy.rotation.set(0,a,0);dummy.updateMatrix();marks.setMatrixAt(n++,dummy.matrix)}marks.count=n;group.add(marks);
  if(config.environment.guardrails){const railMat=new THREE.MeshStandardMaterial({color:'#929a9a',metalness:.56,roughness:.45});const postGeo=new THREE.BoxGeometry(.18,1.05,.18);const posts=new THREE.InstancedMesh(postGeo,railMat,Math.floor(segments/2)*2);let p=0;
    for(let i=4;i<segments;i+=2){const z=-i*step,x=roadX(z),a=tangent(z),dx=Math.cos(a),dz=Math.sin(a);for(const side of [-1,1]){dummy.position.set(x+dx*side*(half+1.45),roadY(z)+.56,z+dz*side*(half+1.45));dummy.rotation.set(0,a,0);dummy.updateMatrix();posts.setMatrixAt(p++,dummy.matrix)}}posts.count=p;group.add(posts);
    for(const side of [-1,1]){const points=edgeL.map((v,i)=>{const z=-i*step,x=roadX(z),a=tangent(z),dist=half+1.45;return new THREE.Vector3(x+Math.cos(a)*side*dist,roadY(z)+.95,z+Math.sin(a)*side*dist)});group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),segments*2,.11,5,false),railMat));}}
}

function buildForest(group,density=1){
  const count=Math.floor(920*clamp(Number(density)||0,0,2)),trunkGeo=new THREE.CylinderGeometry(.12,.2,1,6),leafGeo=new THREE.ConeGeometry(1,2.3,7),leaf2Geo=new THREE.ConeGeometry(.72,1.85,7);
  const trunkMat=new THREE.MeshStandardMaterial({color:'#3a3228',roughness:1});const leafMats=['#263a32','#30473b','#3b5143'].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
  const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,count);const leaves=leafMats.map(m=>new THREE.InstancedMesh(leafGeo,m,count));const crowns=leafMats.map(m=>new THREE.InstancedMesh(leaf2Geo,m,count));
  const o=new THREE.Object3D();let idx=[0,0,0],crownIdx=[0,0,0];
  for(let i=0;i<count;i++){
    const z=-50-i*17.7,x=roadX(z),ang=tangent(z),side=seeded(i)>.5?1:-1,dist=15+seeded(i+6)*52,h=4+seeded(i+3)*7,rx=Math.cos(ang),rz=Math.sin(ang),tx=x+rx*side*dist,tz=z+rz*side*dist;
    o.position.set(tx,roadY(z)+h*.2,tz);o.scale.set(h*.24,h*.3,h*.24);o.updateMatrix();trunks.setMatrixAt(i,o.matrix);
    const c=Math.floor(seeded(i+11)*3);o.position.set(tx,roadY(z)+h*.61,tz);o.scale.set(h*.32,h*.47,h*.32);o.rotation.y=seeded(i+21)*6.28;o.updateMatrix();leaves[c].setMatrixAt(idx[c]++,o.matrix);
    o.position.set(tx,roadY(z)+h*.84,tz);o.scale.set(h*.22,h*.31,h*.22);o.rotation.y=seeded(i+21)*6.28;o.updateMatrix();crowns[c].setMatrixAt(crownIdx[c]++,o.matrix);
  }
  leaves.forEach((mesh,i)=>mesh.count=idx[i]);crowns.forEach((mesh,i)=>mesh.count=crownIdx[i]);
  group.add(trunks,...leaves,...crowns);
  const bushGeo=new THREE.DodecahedronGeometry(1,0),bushMat=new THREE.MeshStandardMaterial({color:'#435546',roughness:1});const bushes=new THREE.InstancedMesh(bushGeo,bushMat,360);
  for(let i=0;i<360;i++){const z=-35-i*43,x=roadX(z),a=tangent(z),s=seeded(i+88)>.5?1:-1,d=9+seeded(i+99)*42;o.position.set(x+Math.cos(a)*s*d,roadY(z)+.55,z+Math.sin(a)*s*d);o.scale.set(.6+seeded(i+3),.35+seeded(i+4)*.8,.5+seeded(i+7));o.rotation.set(seeded(i)*.6,seeded(i+1)*6,seeded(i+2)*.4);o.updateMatrix();bushes.setMatrixAt(i,o.matrix)}group.add(bushes);
}

function addMountains(scene){
  const ridge=(x0,z,yBase,spread,amp,seed,color,snow=false)=>{
    const points=[],step=16;for(let i=0;i<=90;i++){const x=x0-spread+i*(spread*2/90),n=seeded(i+seed);let peak=0;for(let k=0;k<5;k++){const center=x0+(k-2)*spread*.35+(seeded(seed+k)*spread*.18);peak=Math.max(peak,amp*(.48+seeded(seed+k+11)*.52)*Math.max(0,1-Math.abs(x-center)/(spread*(.16+seeded(k+seed+5)*.13))))}const h=Math.max(amp*.14,peak);points.push([x,yBase+h,z])}
    const verts=[],inds=[];for(let i=0;i<points.length;i++){const [x,y,zz]=points[i];verts.push(x,yBase,zz+160,x,y,zz,x,yBase,zz-260)}for(let i=0;i<points.length-1;i++){const a=i*3,b=a+3;inds.push(a,a+1,b,b,a+1,b+1,a+1,a+2,b+1,b+1,a+2,b+2)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(inds);g.computeVertexNormals();scene.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:1,side:THREE.DoubleSide})));
    if(snow){const snowVerts=[],snowInd=[];for(let i=0;i<points.length;i++){const [x,y,zz]=points[i];if(y>yBase+amp*.54){snowVerts.push(x,y,zz+5,x,y-Math.min(amp*.18,(y-yBase)*.18),zz+5)}}for(let i=0;i<points.length-1;i++){if(points[i][1]>yBase+amp*.54&&points[i+1][1]>yBase+amp*.54){const a=i*2;snowInd.push(a,a+1,a+2,a+2,a+1,a+3)}}const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(snowVerts,3));sg.setIndex(snowInd);sg.computeVertexNormals();scene.add(new THREE.Mesh(sg,new THREE.MeshStandardMaterial({color:'#cfd2d0',roughness:1,side:THREE.DoubleSide}))) }
  };
  ridge(0,-1150,-8,1700,280,7,'#66756f');ridge(-130,-1450,-8,1820,480,17,'#52625b');ridge(180,-1850,-4,2300,780,37,'#465650',true);ridge(0,-2150,-15,2800,430,49,'#35443f');
  const far=new THREE.Mesh(new THREE.PlaneGeometry(6000,6000),new THREE.MeshStandardMaterial({color:'#4b5c50',roughness:1}));far.rotation.x=-Math.PI/2;far.position.set(0,-8,-2200);scene.add(far);
}

function buildSigns(group){
  const yellow=new THREE.MeshStandardMaterial({color:'#f3c845',roughness:.58}),dark=new THREE.MeshStandardMaterial({color:'#202b29',roughness:.8}),metal=new THREE.MeshStandardMaterial({color:'#a5aba5',metalness:.45,roughness:.6});
  for(let i=0;i<37;i++){
    const z=-160-i*390,x=roadX(z),a=tangent(z),side=i%2?1:-1,dx=Math.cos(a),dz=Math.sin(a),px=x+side*10.3*dx,pz=z+side*10.3*dz;
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,3,8),metal);pole.position.set(px,roadY(z)+1.5,pz);group.add(pole);
    const board=new THREE.Mesh(new THREE.BoxGeometry(1.45,1.05,.12),yellow);board.position.set(px,roadY(z)+2.35,pz);board.rotation.y=a;group.add(board);
    const arr=new THREE.Mesh(new THREE.ConeGeometry(.25,.52,3),dark);arr.rotation.z=-Math.PI/2;arr.rotation.y=a;arr.position.set(px,roadY(z)+2.35,pz+.08);group.add(arr);
  }
}

function makeCar(color){
  const g=new THREE.Group();const paint=new THREE.MeshStandardMaterial({color,metalness:.74,roughness:.27});const dark=new THREE.MeshStandardMaterial({color:'#101619',metalness:.38,roughness:.46});const glass=new THREE.MeshStandardMaterial({color:'#273a41',metalness:.4,roughness:.2});const chrome=new THREE.MeshStandardMaterial({color:'#9ba3a3',metalness:.85,roughness:.23});const tail=new THREE.MeshStandardMaterial({color:'#ff473d',emissive:'#d41812',emissiveIntensity:2.3});
  const shell=new THREE.Shape();shell.moveTo(-2.25,.33);shell.lineTo(-2.08,.78);shell.lineTo(-1.56,.98);shell.lineTo(-1.03,1.57);shell.lineTo(.49,1.56);shell.lineTo(1.12,1.02);shell.lineTo(2.04,.84);shell.lineTo(2.24,.39);shell.lineTo(2.11,.29);shell.lineTo(-2.1,.29);shell.closePath();
  const bodyGeo=new THREE.ExtrudeGeometry(shell,{depth:1.82,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.055,bevelThickness:.05});bodyGeo.translate(0,0,-.91);bodyGeo.rotateY(Math.PI/2);const body=new THREE.Mesh(bodyGeo,paint);body.castShadow=true;g.add(body);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(1.42,.095,1.78),paint);roof.position.set(0,1.52,-.05);roof.castShadow=true;g.add(roof);
  const rearGlass=new THREE.Mesh(new THREE.BoxGeometry(1.48,.055,.66),glass);rearGlass.position.set(0,1.13,.72);rearGlass.rotation.x=-.66;g.add(rearGlass);
  const frontGlass=new THREE.Mesh(new THREE.BoxGeometry(1.46,.055,.65),glass);frontGlass.position.set(0,1.18,-.83);frontGlass.rotation.x=.66;g.add(frontGlass);
  for(const side of [-1,1]){const sideWindow=new THREE.Mesh(new THREE.BoxGeometry(.045,.46,1.03),glass);sideWindow.position.set(side*.73,1.33,-.05);sideWindow.rotation.x=-.06;g.add(sideWindow);const mirror=new THREE.Mesh(new THREE.BoxGeometry(.28,.14,.3),paint);mirror.position.set(side*1.08,1.06,-.76);g.add(mirror)}
  const bumper=new THREE.Mesh(new THREE.BoxGeometry(2.05,.24,.22),dark);bumper.position.set(0,.38,2.08);g.add(bumper);
  const lightBar=new THREE.Mesh(new THREE.BoxGeometry(1.6,.11,.07),tail);lightBar.position.set(0,.91,2.12);g.add(lightBar);
  for(const side of [-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(.38,.15,.07),tail);l.position.set(side*.82,.93,2.09);g.add(l);const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.11,.12,.17,12),chrome);exhaust.rotation.x=Math.PI/2;exhaust.position.set(side*.68,.34,2.14);g.add(exhaust);for(const zz of [-1.28,1.28]){const tire=new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,.27,16),dark);tire.rotation.z=Math.PI/2;tire.position.set(side*1.0,.43,zz);tire.castShadow=true;g.add(tire);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.285,12),chrome);hub.rotation.z=Math.PI/2;hub.position.set(side*1.0,.43,zz);g.add(hub)}}
  const spoiler=new THREE.Mesh(new THREE.BoxGeometry(1.78,.09,.35),dark);spoiler.position.set(0,1.03,1.61);g.add(spoiler);for(const s of [-1,1]){const foot=new THREE.Mesh(new THREE.BoxGeometry(.08,.28,.1),dark);foot.position.set(s*.55,.95,1.58);g.add(foot)}
  const plate=new THREE.Mesh(new THREE.BoxGeometry(.78,.28,.045),new THREE.MeshStandardMaterial({color:'#e5e3d8',roughness:.8}));plate.position.set(0,.69,2.1);g.add(plate);const plateText=new THREE.Mesh(new THREE.BoxGeometry(.49,.025,.018),dark);plateText.position.set(0,.69,2.132);g.add(plateText);
  g.scale.setScalar(1.28);
  return g;
}

function makeTraffic(color){const g=new THREE.Group(),paint=new THREE.MeshStandardMaterial({color,metalness:.35,roughness:.4}),glass=new THREE.MeshStandardMaterial({color:'#334247',metalness:.22,roughness:.24}),dark=new THREE.MeshStandardMaterial({color:'#111719',roughness:.75}),tail=new THREE.MeshStandardMaterial({color:'#df3a32',emissive:'#850d0b',emissiveIntensity:1.6});const body=new THREE.Mesh(new THREE.BoxGeometry(2,1.05,4.3),paint);body.position.y=.7;g.add(body);const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.55,.67,2.05),glass);cabin.position.set(0,1.36,-.05);g.add(cabin);const rear=new THREE.Mesh(new THREE.BoxGeometry(1.2,.11,.05),tail);rear.position.set(0,.9,2.18);g.add(rear);for(const s of [-1,1])for(const z of [-1.3,1.3]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.22,12),dark);w.rotation.z=Math.PI/2;w.position.set(s*.95,.4,z);g.add(w)}return g}
