// Original kinetic fulfillment sculpture. No borrowed portfolio imagery.
const local = ['localhost','127.0.0.1'].includes(location.hostname);
const THREE = await import(`${local ? '/node_modules/three/' : '/vendor/three/'}build/three.module.js`);
const holder = document.querySelector('#kinetic-art');
const canvas = document.createElement('canvas');
canvas.setAttribute('aria-hidden','true');
const renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
holder.append(canvas);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34,1,.1,80);
camera.position.set(8.7,8.0,12.8);camera.lookAt(0,.2,0);
scene.add(new THREE.HemisphereLight(0xfff8ff,0x8d7587,2.4));
const key=new THREE.DirectionalLight(0xfff9ef,4.2);key.position.set(-4,10,6);key.castShadow=true;
key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-8;key.shadow.camera.right=8;key.shadow.camera.top=7;key.shadow.camera.bottom=-7;key.shadow.normalBias=.025;key.shadow.bias=-.0003;key.shadow.radius=4;scene.add(key);
const fill=new THREE.DirectionalLight(0xfad3f1,2.5);fill.position.set(7,5,-7);scene.add(fill);
const pink=new THREE.MeshStandardMaterial({color:0xe80a83,metalness:.16,roughness:.31});
const white=new THREE.MeshStandardMaterial({color:0xf6f1ef,metalness:.2,roughness:.37});
const steel=new THREE.MeshStandardMaterial({color:0xa5a1a9,metalness:.73,roughness:.25});
const black=new THREE.MeshStandardMaterial({color:0x302a31,metalness:.45,roughness:.28});
const pale=new THREE.MeshStandardMaterial({color:0xc8b7c3,metalness:.2,roughness:.55});
function rounded(w,h,d,r=.08){
  const s=new THREE.Shape(),x=-w/2,y=-h/2;
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  const bevel=Math.min(.025,d/5,r/2),g=new THREE.ExtrudeGeometry(s,{depth:d-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:6,steps:1});g.translate(0,0,-d/2+bevel);return g;
}
function add(geometry,material,position,parent=scene){const m=new THREE.Mesh(geometry,material);m.position.fromArray(position);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
const ground=add(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.14}),[0,-.76,0]);ground.rotation.x=-Math.PI/2;ground.castShadow=false;
const sculpture=new THREE.Group();sculpture.rotation.y=-.1;scene.add(sculpture);
const points=[[-4.1,0,-2.05],[-1.6,0,-2.05],[2.85,0,-2.05],[3.6,0,-1.8],[3.5,0,-1.1],[1.4,0,-.10],[-1.9,0,1.12],[-3.5,0,1.8],[-3.55,0,2.45],[-2.8,0,2.7],[.2,0,2.7],[4.0,0,2.7]].map(p=>new THREE.Vector3(...p));
const route=new THREE.CatmullRomCurve3(points,false,'centripetal',.5);
// A rectangular swept belt keeps the artwork architectural, with metal side
// faces and a continuous warm-white top rather than a floating flat diagram.
const vertices=[],indices=[],sections=180,width=.92,height=.20;
for(let i=0;i<=sections;i++){
 const t=i/sections,p=route.getPointAt(t),tan=route.getTangentAt(t),side=new THREE.Vector3(-tan.z,0,tan.x).normalize();
 for(const [lateral,y]of[[-1,-height/2],[1,-height/2],[1,height/2],[-1,height/2]]){const q=p.clone().addScaledVector(side,lateral*width/2);q.y+=y;vertices.push(q.x,q.y,q.z);}
 if(i<sections)for(let face=0;face<4;face++){const a=i*4+face,b=i*4+(face+1)%4,c=b+4,d=a+4;indices.push(a,b,d,b,c,d);}
}
const belt=new THREE.BufferGeometry();belt.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));belt.setIndex(indices);belt.computeVertexNormals();
add(belt,white,[0,0,0],sculpture);
for(const side of[-1,1]){
 const rail=[];for(let i=0;i<=120;i++){const t=i/120,p=route.getPointAt(t),tan=route.getTangentAt(t);p.add(new THREE.Vector3(-tan.z,0,tan.x).normalize().multiplyScalar(side*.48));p.y=.13;rail.push(p);}
 add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail),150,.022,6,false),steel,[0,0,0],sculpture);
}
for(const t of[.03,.14,.25,.37,.5,.62,.75,.86,.98]){
 const p=route.getPointAt(t),tan=route.getTangentAt(t);const support=add(rounded(.65,.53,.24,.04),black,[p.x,-.40,p.z],sculpture);support.rotation.y=Math.atan2(tan.x,tan.z);
 add(new THREE.CylinderGeometry(.35,.37,.075,32),pale,[p.x,-.71,p.z],sculpture);
}
function labelTexture(code,dark=false){
 const c=document.createElement('canvas');c.width=512;c.height=512;const ctx=c.getContext('2d');
 ctx.fillStyle=dark?'#312a31':'#fffbf6';ctx.fillRect(0,0,512,512);ctx.fillStyle=dark?'#fff7fc':'#322b32';
 ctx.font='900 100px Arial';ctx.fillText('Z',34,115);ctx.font='15px monospace';ctx.fillText('ORDER / FULFILLMENT',39,157);
 ctx.fillRect(38,188,436,2);ctx.font='bold 36px monospace';ctx.fillText(code,38,248);ctx.font='13px monospace';ctx.fillText('CONNECTED COMMERCE',38,281);
 for(let i=0;i<65;i++){if(i%7!==0)ctx.fillRect(38+i*6.6,320,((i*13)%5)+1,82-((i*7)%3)*7);}
 ctx.font='11px monospace';ctx.fillText('PRODUCT / ORDER / STATUS',38,446);
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
const parcels=[];
for(let i=0;i<7;i++){
 const parcel=new THREE.Group(),big=i%3===0,sz=big?.78:.62,h=big?.67:.54;
 const body=add(rounded(sz,h,sz,.055),i%3===1?white:i%3===2?black:pink,[0,0,0],parcel);
 const sticker=new THREE.Mesh(new THREE.PlaneGeometry(sz*.70,sz*.70),new THREE.MeshStandardMaterial({map:labelTexture(`Z-00${i+1}`,i%3===2),roughness:.6,metalness:0}));
 sticker.rotation.x=-Math.PI/2;sticker.position.y=h/2+.027;parcel.add(sticker);
 const front=new THREE.Mesh(new THREE.PlaneGeometry(sz*.62,h*.45),new THREE.MeshStandardMaterial({map:labelTexture(`Z-${i+1}`),roughness:.6}));front.position.z=sz/2+.028;front.position.y=-.015;parcel.add(front);
 const tape=add(new THREE.BoxGeometry(.045,h+.015,sz+.015),i%3===0?white:pink,[sz*.32,0,0],parcel);tape.castShadow=false;
 sculpture.add(parcel);parcels.push({group:parcel,offset:i/7,height:h});
}
// Two scanning gates and small floor registration marks give the flow a
// physical setting, with no extra business claim or invented metric.
for(const t of[.19,.80]){
 const p=route.getPointAt(t),tan=route.getTangentAt(t),gate=new THREE.Group();gate.position.copy(p);gate.rotation.y=Math.atan2(tan.x,tan.z);
 for(const s of[-1,1])add(rounded(.07,1.10,.08,.025),black,[s*.72,.44,0],gate);
 add(rounded(1.51,.08,.09,.025),black,[0,1.02,0],gate);
 const light=add(new THREE.BoxGeometry(.23,.018,.096),new THREE.MeshStandardMaterial({color:0xff2d9a,emissive:0xff168e,emissiveIntensity:.3}),[.1,.996,.012],gate);light.castShadow=false;sculpture.add(gate);
}
for(let i=0;i<14;i++)add(new THREE.BoxGeometry(.18,.005,.018),pale,[-4.8+i*.7,-.735,3.58],sculpture);
let frame=0,time=0,last=null,playing=document.documentElement.dataset.motion!=='paused',disposed=false;
function place(){for(const p of parcels){const t=((p.offset+time*.026)%1+1)%1,pos=route.getPointAt(t),tan=route.getTangentAt(t);p.group.position.copy(pos);p.group.position.y=p.height/2+.15;p.group.rotation.y=Math.atan2(tan.x,tan.z);const fade=Math.min(1,t/.025,(1-t)/.025);p.group.scale.setScalar(Math.max(.02,fade));}sculpture.rotation.y=-.1+Math.sin(time*.13)*.025;}
function render(){if(disposed)return;place();renderer.render(scene,camera);}
function schedule(){if(!disposed&&playing&&!frame)frame=requestAnimationFrame(draw);}
function size(){const {width,height}=holder.getBoundingClientRect();if(width<1||height<1)return;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();render();schedule();}
function draw(stamp){frame=0;if(disposed)return;if(last!==null&&playing)time+=Math.max(0,Math.min((stamp-last)/1000,.05));last=stamp;render();schedule();}
document.addEventListener('zigzag:motion',event=>{playing=event.detail.playing;cancelAnimationFrame(frame);frame=0;last=null;if(playing)schedule();else render();});
const resize=new ResizeObserver(size);resize.observe(holder);size();holder.classList.add('ready');schedule();
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(frame);holder.classList.remove('ready');});
window.addEventListener('pagehide',()=>{disposed=true;cancelAnimationFrame(frame);resize.disconnect();scene.traverse(o=>{o.geometry?.dispose();if(o.material){const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials){m.map?.dispose();m.dispose();}}});renderer.dispose();},{once:true});
