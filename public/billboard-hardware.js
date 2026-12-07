import * as THREE from 'three';

/** Restrained outdoor LED hardware. The entire width × height aperture stays open. */
export function createBillboardHardware(parent,{width=12,height=6.75,label='WORKS',caption=label==='ABOUT'?'팀 소개':'작업 보기',index='01',own=value=>value}={}){
  const group=new THREE.Group();group.name=`${label} / dark outdoor media hardware`;group.userData.skipCharacterOutline=true;parent.add(group);
  const register=resource=>{own(resource);return resource;};
  const cube=register(new THREE.BoxGeometry(1,1,1));
  const casing=register(new THREE.MeshStandardMaterial({color:0x080c12,roughness:.61,metalness:.63}));
  const edge=register(new THREE.MeshStandardMaterial({color:0x151e28,roughness:.78,metalness:.35}));
  const support=register(new THREE.MeshStandardMaterial({color:0x29343e,roughness:.64,metalness:.54}));
  const voidMaterial=register(new THREE.MeshBasicMaterial({color:0x03060a,toneMapped:false}));
  function box(name,size,at,material=casing){const mesh=new THREE.Mesh(cube,material);mesh.name=`${label} / ${name}`;mesh.scale.set(...size);mesh.position.set(...at);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;}
  function instances(name,placements,material){const mesh=register(new THREE.InstancedMesh(cube,material,placements.length)),matrix=new THREE.Matrix4();mesh.name=`${label} / ${name}`;for(const [i,item]of placements.entries()){matrix.makeScale(...item.size);matrix.setPosition(...item.at);mesh.setMatrixAt(i,matrix);}mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh);return mesh;}

  // Dark, shallow steps replace the luminous television-like perimeter.
  box('rear enclosure',[width+.3,height+.3,.5],[0,0,-.055]);
  for(const sign of [-1,1]){
    box('horizontal bezel',[width+.34,.13,.09],[0,sign*(height/2+.09),.23]);
    box('vertical bezel',[.13,height+.34,.09],[sign*(width/2+.09),0,.23]);
    box('outer step',[.025,height+.34,.12],[sign*(width/2+.17),0,.16],edge);
    box('outer step',[width+.34,.025,.12],[0,sign*(height/2+.17),.16],edge);
  }
  const vents=[];
  for(const sign of [-1,1])for(let i=0;i<14;i++)vents.push({size:[.008,.035,.22],at:[sign*(width/2+.155),-.68+i*.105,-.08]});
  instances('recessed side ventilation',vents,voidMaterial);

  // Only the actual destination label remains on the physical enclosure.
  // Registration marks, pixel rails and pretend device telemetry made the
  // screen edge look unfinished, especially above the projected page.
  let destinationLabel;
  function typography(y,h){
    const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=128;
    const ctx=canvas.getContext('2d');ctx.clearRect(0,0,2048,128);ctx.textBaseline='middle';
    ctx.fillStyle='#c4c4d2';ctx.font='700 116px Arial,sans-serif';ctx.fillText(label,4,66);
    const captionX=ctx.measureText(label).width+112;
    ctx.fillStyle='#b7b0c8';ctx.font='500 108px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif';ctx.fillText(caption,captionX,66);
    const texture=register(new THREE.CanvasTexture(canvas));texture.colorSpace=THREE.SRGBColorSpace;
    const material=register(new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false}));
    const geometry=register(new THREE.PlaneGeometry(width*.96,h)),mesh=new THREE.Mesh(geometry,material);mesh.name=`${label} / destination label`;mesh.position.set(0,y,.292);group.add(mesh);destinationLabel=mesh;
  }
  const footerY=3.05-parent.position.y;
  typography(footerY,.7);
  box('footer mounting rail',[width+.2,.055,.13],[0,footerY,.06],casing);

  // Feet stay below the walking sole. Rear uprights preserve the corner fix.
  const mountHeight=parent.position.y,postHeight=Math.max(.6,mountHeight-height/2+.35);
  for(const sign of [-1,1]){
    const x=sign*width*.36;
    box('structural support',[.45,postHeight,.6],[x,-mountHeight+postHeight/2,-2.8],support);
    box('ground plate',[2.4,.03,1.7],[x,-mountHeight+.01,-2.8]);
    box('rear support bracket',[.5,.22,2.8],[x,-height/2-.12,-1.4],support);
  }
  box('rear tie beam',[width*.8,.28,.32],[0,-height/2-.4,-.22],support);
  const faceAnchor=new THREE.Group();faceAnchor.name=`${label} / active aperture`;faceAnchor.position.z=.285;faceAnchor.userData.skipCharacterOutline=true;group.add(faceAnchor);
  return{group,faceAnchor,frontZ:.285,setLabelVisible(value){destinationLabel.visible=!!value;},update(){}};
}
