import * as THREE from 'three';

/** Long, softly luminous speed ribbons behind the fixed ABOUT running cast. */
export function createAboutAtmosphere(scene, { count = 34 } = {}) {
  const group=new THREE.Group();group.name='About / one-direction speed ribbons';group.visible=false;group.matrixAutoUpdate=false;group.userData.skipCharacterOutline=true;scene.add(group);
  // A quiet, deep backdrop shares the pavement's cool light. It never moves
  // the camera or competes with the running silhouettes and profile copy.
  const backdropMaterial=new THREE.ShaderMaterial({name:'About / distant night haze',transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
    uniforms:{uClip:{value:new THREE.Vector2(.3,.76)}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.9999,1.);}',
    fragmentShader:`uniform vec2 uClip;varying vec2 vUv;void main(){float y=(1.-vUv.y-uClip.x)/max(.1,uClip.y-uClip.x);float glow=exp(-pow((vUv.x-.52)/.55,2.)-pow((y-.58)/.52,2.));float horizon=exp(-pow((y-.86)/.17,2.));vec3 light=vec3(.014,.025,.041)*glow+vec3(.019,.016,.033)*horizon;float edge=smoothstep(-.2,.15,y)*(1.-smoothstep(1.,1.45,y));gl_FragColor=vec4(light,edge*.8);}`,
  });
  const backdropGeometry=new THREE.PlaneGeometry(2,2),backdrop=new THREE.Mesh(backdropGeometry,backdropMaterial);backdrop.frustumCulled=false;backdrop.renderOrder=-20;group.add(backdrop);
  // Contact shadows stay on the ground while each independent run bobs above
  // them. One shared geometry/material and no extra texture or shadow buffer.
  const grounding=new THREE.Group();grounding.name='About / four grounded foot shadows';grounding.visible=false;grounding.userData.skipCharacterOutline=true;scene.add(grounding);
  const shadowGeometry=new THREE.PlaneGeometry(1,1),shadowMaterial=new THREE.ShaderMaterial({name:'About / soft contact shadow',transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 vUv;void main(){vec2 p=(vUv-.5)*2.;float a=exp(-dot(p,p)*3.5)*(1.-smoothstep(.65,1.,length(p)));gl_FragColor=vec4(.001,.002,.005,a*.64);}',
  });
  const shadows=Array.from({length:4},()=>{const shadow=new THREE.Mesh(shadowGeometry,shadowMaterial);shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.25,.83,1);shadow.renderOrder=2;grounding.add(shadow);return shadow;});
  const positions=new Float32Array(count*6*3),colors=new Float32Array(count*6*3),alphas=new Float32Array(count*6),uvs=new Float32Array(count*6*2),coreRatios=new Float32Array(count*6);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('aTint',new THREE.BufferAttribute(colors,3));geometry.setAttribute('aAlpha',new THREE.BufferAttribute(alphas,1).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('aCore',new THREE.BufferAttribute(coreRatios,1));geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
  let seed=10427;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const palette=[0x93bfca,0x668fae,0x7c92b6,0xa5c6cb,0x7c8aa4,0xabb6c3];
  const seeds=[];const corners=[[0,-1],[1,-1],[0,1],[1,-1],[1,1],[0,1]];
  for(let i=0;i<count;i++){
    const color=new THREE.Color(i%17===0?0xc4b5a3:palette[i%palette.length]);
    seeds.push({phase:random(),speed:.35+random()*.20,length:2.6+random()*1.4,anchorY:-.80+random()*1.60,halo:5+random()*8,alpha:i%7===0?.39:.17+random()*.15});
    for(let v=0;v<6;v++){color.toArray(colors,(i*6+v)*3);uvs[(i*6+v)*2]=corners[v][0];uvs[(i*6+v)*2+1]=(corners[v][1]+1)/2;coreRatios[i*6+v]=i%7===0?.14:.055+random()*.04;}
  }
  const uniforms={uResolution:{value:new THREE.Vector2()},uClip:{value:new THREE.Vector2(.3,.76)}};
  const material=new THREE.ShaderMaterial({name:'About / long tapered cyan-blue light ribbons',transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false,uniforms,
    vertexShader:'attribute vec3 aTint;attribute float aAlpha;attribute float aCore;varying vec3 vTint;varying float vAlpha;varying float vCore;varying vec2 vUv;void main(){vTint=aTint;vAlpha=aAlpha;vCore=aCore;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec2 uResolution;uniform vec2 uClip;varying vec3 vTint;varying float vAlpha;varying float vCore;varying vec2 vUv;void main(){float screenY=1.-gl_FragCoord.y/uResolution.y;float clip=smoothstep(uClip.x,uClip.x+.03,screenY)*(1.-smoothstep(uClip.y-.03,uClip.y,screenY));float side=abs(vUv.y-.5)*2.;float core=exp(-side*side/(vCore*vCore));float halo=exp(-side*side/.21)*.23;float tip=smoothstep(0.,.18,vUv.x)*(1.-smoothstep(.90,1.,vUv.x));float a=vAlpha*(core+halo)*tip*clip;if(a<.002)discard;gl_FragColor=vec4(vTint*2.9,a);}',
  });
  const ribbons=new THREE.Mesh(geometry,material);ribbons.frustumCulled=false;ribbons.renderOrder=-5;group.add(ribbons);
  // Lighting is separate from the ribbons: hiding the city must not leave the
  // faces in the dark. These lights exist only in the ABOUT group.
  group.add(new THREE.AmbientLight(0xcac6ff,.28));
  const key=new THREE.DirectionalLight(0xffeddf,1.65);key.position.set(5,6,3);key.target.position.set(0,0,-12);group.add(key,key.target);
  const fill=new THREE.DirectionalLight(0x9cbbff,.55);fill.position.set(-6,3,-4);fill.target.position.set(0,0,-12);group.add(fill,fill.target);
  let active=false,sampleHeadX=0;
  return {
    group,
    setActive(value){active=!!value;group.visible=grounding.visible=active;},
    update({time=0,camera,motion=true,clipTop=.3,clipBottom=.76,castDepth=12,members=[]}){
      if(!active||!camera)return;
      camera.updateWorldMatrix(true,false);group.matrix.copy(camera.matrixWorld);group.matrixWorldNeedsUpdate=true;
      const pixelRatio=Math.min(devicePixelRatio,1.75);uniforms.uResolution.value.set(innerWidth*pixelRatio,innerHeight*pixelRatio);uniforms.uClip.value.set(clipTop,clipBottom);
      backdropMaterial.uniforms.uClip.value.set(clipTop,clipBottom);
      const readyMembers=members.filter(item=>item.ready);
      shadows.forEach((shadow,i)=>{const member=readyMembers[i];shadow.visible=!!member;if(member)shadow.position.set(member.worldPosition[0],.018,member.worldPosition[2]);});
      const t=motion?time:0,depth=castDepth+8,m=camera.projectionMatrix.elements;
      // The vanishing point is far outside the left edge, never a starburst
      // around the heads. Ribbons follow the cast's left-to-right heading.
      const vanishingX=-6,vanishingY=(1-clipTop-clipBottom)*.5;
      for(let i=0;i<count;i++){
        const s=seeds[i],phase=(s.phase+t*s.speed)%1,head=-3.6+phase*8.8,tail=head-s.length,slope=(s.anchorY-vanishingY)/6;
        if(i===0)sampleHeadX=head;
        const ax=tail,ay=vanishingY+slope*(tail-vanishingX),bx=head,by=vanishingY+slope*(head-vanishingX);
        const dx=(bx-ax)*innerWidth,dy=(by-ay)*innerHeight,len=Math.max(1,Math.hypot(dx,dy)),nx=-dy/len,ny=dx/len;
        for(let v=0;v<6;v++){
          const [end,side]=corners[v],x=(end?bx:ax)+nx*s.halo*side*2/innerWidth,y=(end?by:ay)+ny*s.halo*side*2/innerHeight,k=(i*6+v)*3;
          positions[k]=(x+m[8])*depth/m[0];positions[k+1]=(y+m[9])*depth/m[5];positions[k+2]=-depth;alphas[i*6+v]=s.alpha;
        }
      }
      geometry.attributes.position.needsUpdate=true;geometry.attributes.aAlpha.needsUpdate=true;
    },
    getInfo:()=>({active,ribbons:count,particles:0,grounding:active,direction:'left-to-right',vanishingPoint:'offscreen-left',sampleHeadX,sampleSpeedNdcPerSecond:seeds[0].speed*8.8,screenWidthsPerSecond:[1.54,2.42],drawCalls:active?6:0}),
    dispose(){group.removeFromParent();grounding.removeFromParent();geometry.dispose();material.dispose();backdropGeometry.dispose();backdropMaterial.dispose();shadowGeometry.dispose();shadowMaterial.dispose();},
  };
}
