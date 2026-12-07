import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { PLAZA_LAYOUT } from './plaza-layout.js';
import { createBillboardHardware } from './billboard-hardware.js';

const BOARD_WIDTH=PLAZA_LAYOUT.works.width,BOARD_HEIGHT=PLAZA_LAYOUT.works.height;
const FONT='-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif';

/** A shallow orbit with fixed lens and radius; independent of artwork loading. */
export function sampleWorkCameraPose(focus,time=0,out={position:new THREE.Vector3(),target:new THREE.Vector3()}){
  const offset=focus.position.clone().sub(focus.target),radius=offset.length();
  const yawDegrees=Math.sin(time*Math.PI*2/(focus.portrait?16:14))*(focus.portrait?1.6:2.5);
  const pitchDegrees=Math.sin(time*Math.PI*2/22)*.2;
  const theta=Math.atan2(offset.x,offset.z)+THREE.MathUtils.degToRad(yawDegrees),phi=Math.acos(THREE.MathUtils.clamp(offset.y/radius,-1,1))+THREE.MathUtils.degToRad(pitchDegrees);
  out.target.copy(focus.target);out.position.setFromSphericalCoords(radius,phi,theta).add(out.target);
  out.fov=focus.fov||35;out.yawDegrees=yawDegrees;out.pitchDegrees=pitchDegrees;out.radius=radius;
  return out;
}

/** A real 3D media gallery. Iframes remain live web pages, never screenshots. */
export function createSpatialPages(scene,options={}){
  // The cover keeps its 16:9 composition. Phones do not need a desktop-sized
  // nested compositing surface on top of the city's WebGL render targets.
  const mobileMedia=new URLSearchParams(location.search).get('touch')==='1'||matchMedia('(pointer:coarse), (any-pointer:coarse)').matches;
  const PIXEL_WIDTH=mobileMedia?960:1280,PIXEL_HEIGHT=PIXEL_WIDTH*9/16;
  const root=new THREE.Group();root.name='YOURS012 / works street screen';scene.add(root);
  const resources=new Set(),own=value=>(resources.add(value),value);
  const position=options.positions?.works||PLAZA_LAYOUT.works.screen;
  const board=new THREE.Group();board.position.fromArray(position);root.add(board);
  const direction=new THREE.Vector3(...(options.lookAt||PLAZA_LAYOUT.works.lookAt)).sub(board.position);direction.y=0;direction.normalize();board.rotation.y=Math.atan2(direction.x,direction.z);
  const hardware=createBillboardHardware(board,{width:BOARD_WIDTH,height:BOARD_HEIGHT,label:'WORKS',index:'01',own});
  const noiseCanvas=document.createElement('canvas');noiseCanvas.width=320;noiseCanvas.height=180;
  noiseCanvas.setAttribute('aria-hidden','true');noiseCanvas.className='works-screen-noise';
  const noiseContext=noiseCanvas.getContext('2d',{alpha:false}),noisePixels=noiseContext.createImageData(320,180);
  const noiseTexture=own(new THREE.CanvasTexture(noiseCanvas));noiseTexture.colorSpace=THREE.SRGBColorSpace;
  noiseTexture.minFilter=THREE.LinearFilter;noiseTexture.magFilter=THREE.NearestFilter;noiseTexture.generateMipmaps=false;
  const placeholder=document.createElement('canvas');placeholder.width=16;placeholder.height=9;
  const placeholderContext=placeholder.getContext('2d');placeholderContext.fillStyle='#0b0b12';placeholderContext.fillRect(0,0,16,9);
  const blank=own(new THREE.CanvasTexture(placeholder));blank.colorSpace=THREE.SRGBColorSpace;
  const mediaMaterial=own(new THREE.ShaderMaterial({
    uniforms:{fromMap:{value:noiseTexture},toMap:{value:noiseTexture},fromAspect:{value:16/9},toAspect:{value:16/9},progress:{value:1}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;uniform sampler2D fromMap;uniform sampler2D toMap;uniform float fromAspect;uniform float toAspect;uniform float progress;
      vec2 cover(vec2 uv,float aspect){vec2 scale=vec2(1.);if(aspect>1.7777778)scale.x=1.7777778/aspect;else scale.y=aspect/1.7777778;return(uv-.5)*scale+.5;}
      void main(){float p=smoothstep(0.,1.,progress);vec3 previous=texture2D(fromMap,cover(vUv,fromAspect)).rgb;vec3 next=texture2D(toMap,cover(vUv,toAspect)).rgb;gl_FragColor=vec4(mix(previous,next,p),1.);}`,
  }));
  const screen=new THREE.Mesh(own(new THREE.PlaneGeometry(BOARD_WIDTH,BOARD_HEIGHT)),mediaMaterial);screen.userData.skipCharacterOutline=true;hardware.faceAnchor.add(screen);

  const cssScene=new THREE.Scene(),cssRenderer=new CSS3DRenderer();
  cssRenderer.domElement.id='works-live-layer';Object.assign(cssRenderer.domElement.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'1',display:'none'});
  (options.mount||document.querySelector('#viewport')).append(cssRenderer.domElement);
  const stage=cssRenderer.domElement.closest('#stage');
  const host=document.createElement('div');host.id='work-screen';Object.assign(host.style,{width:`${PIXEL_WIDTH}px`,height:`${PIXEL_HEIGHT}px`,background:'transparent',overflow:'hidden',backfaceVisibility:'hidden',pointerEvents:'auto'});
  const cssObject=new CSS3DObject(host);cssObject.matrixAutoUpdate=false;cssScene.add(cssObject);
  Object.assign(noiseCanvas.style,{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'fill',imageRendering:'pixelated',pointerEvents:'none',zIndex:'2',opacity:'1',transition:'opacity .35s ease'});
  host.append(noiseCanvas);
  const errorPanel=document.createElement('div');errorPanel.className='works-screen-error';errorPanel.setAttribute('role','status');errorPanel.setAttribute('aria-live','polite');
  Object.assign(errorPanel.style,{position:'absolute',inset:0,zIndex:'3',display:'none',placeContent:'center',justifyItems:'center',gap:'22px',padding:'75px',background:'rgba(11,10,18,.88)',color:'#e9e0ff',textAlign:'center',fontFamily:FONT});
  const errorTitle=document.createElement('p');errorTitle.textContent='작품을 불러오지 못했습니다.';Object.assign(errorTitle.style,{fontSize:'35px',fontWeight:'600',margin:0});
  const errorMessage=document.createElement('p');Object.assign(errorMessage.style,{fontSize:'24px',lineHeight:'1.6',maxWidth:'900px',margin:0,color:'#beb1d2'});
  const retryButton=document.createElement('button');retryButton.type='button';retryButton.textContent='다시 불러오기';Object.assign(retryButton.style,{fontFamily:FONT,fontSize:'25px',fontWeight:'600',padding:'17px 35px',border:'1px solid #bda3ff',borderRadius:'40px',background:'#bda3ff',color:'#191325',cursor:'pointer'});
  errorPanel.append(errorTitle,errorMessage,retryButton);host.append(errorPanel);
  const matrix=new THREE.Matrix4(),local=new THREE.Matrix4().makeTranslation(0,0,.31),scale=new THREE.Matrix4().makeScale(BOARD_WIDTH/PIXEL_WIDTH,BOARD_WIDTH/PIXEL_WIDTH,BOARD_WIDTH/PIXEL_WIDTH);
  const MIN_NOISE_MS=450,FADE_MS=350,LOAD_TIMEOUT_MS=20000,NOISE_INTERVAL_MS=1000/16;
  let active='explore',disposed=false,current=null,currentFrame=null,currentVideo=null,currentMediaKey=null,loadId=0,transitionAt=-10,mediaVisible=false,lastVisibleAt=0,lastVisibilityCheck=-10,lastNoiseAt=-Infinity,noiseUntil=0,loadStartedAt=0;
  const info={index:-1,kind:null,url:null,ready:false,loading:false,error:null,readiness:null,noiseActive:false,transition:1,reflection:'none',inWorldVisible:false,distance:0};
  const boardCenter=new THREE.Vector3(),boardNormal=new THREE.Vector3(),cameraOffset=new THREE.Vector3(),frustum=new THREE.Frustum(),projection=new THREE.Matrix4(),sphere=new THREE.Sphere(new THREE.Vector3(),Math.hypot(BOARD_WIDTH,BOARD_HEIGHT)/2),occlusionRay=new THREE.Raycaster();
  const screenCorners=Array.from({length:4},()=>new THREE.Vector3());
  let viewportWidth=1,viewportHeight=1,lastScreenRect='';
  function updateScreenProjection(camera){
    if(!stage||active!=='works')return;
    camera.updateWorldMatrix(true,false);
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(let i=0;i<4;i++){
      const point=screenCorners[i].set((i%2?1:-1)*BOARD_WIDTH/2,(i<2?1:-1)*BOARD_HEIGHT/2,.31).applyMatrix4(board.matrixWorld).project(camera);
      const x=(point.x*.5+.5)*viewportWidth,y=(-point.y*.5+.5)*viewportHeight;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(![left,top,right,bottom].every(Number.isFinite))return;
    const values=[left,top,Math.max(0,right-left),Math.max(0,bottom-top),bottom].map(value=>Math.round(value*4)/4),key=values.join(',');
    if(key===lastScreenRect)return;
    lastScreenRect=key;
    ['left','top','width','height','bottom'].forEach((name,i)=>stage.style.setProperty(`--work-screen-${name}`,`${values[i]}px`));
    stage.dataset.workScreenRect=key;
  }
  // A single live cover runs only while visible and not behind a dialog.
  let coverOverlayOpen=Boolean(document.querySelector('dialog[open]'));
  const coverMotionSent=new WeakMap();
  function syncCoverMotion(force=false){
    if(!currentFrame||disposed||!current?.item)return;
    const media=canonical(current.item);if(!media?.url)return;
    let origin;try{origin=new URL(media.url,location.href).origin;}catch{return;}
    if(origin!==location.origin)return;
    const enabled=mediaVisible&&!coverOverlayOpen&&!document.hidden&&(active==='works'||active==='explore');
    if(!force&&coverMotionSent.get(currentFrame)===enabled)return;
    coverMotionSent.set(currentFrame,enabled);
    currentFrame.contentWindow?.postMessage({type:'yours012:cover-motion',active:enabled},origin);
  }
  function coverOverlayChanged(event){coverOverlayOpen=Boolean(event.detail?.open);syncCoverMotion();}
  const coverVisibilityChanged=()=>syncCoverMotion();
  window.addEventListener('yours012:overlay',coverOverlayChanged);
  document.addEventListener('visibilitychange',coverVisibilityChanged);
  const videos=new Set(),frames=new Set(),videoTextures=new Map(),videoFrameRequests=new Map(),timers=new Set();
  let deadline=null;
  const canonical=item=>{const kind=item.kind||item.type;return kind==='video'?{kind:'video',url:item.videoURL||item.videoUrl||item.localPath||item.url}:['iframe','webpage','webgl'].includes(kind)?{kind:'iframe',url:item.pageURL||item.url}:null;};
  const mediaKey=(index,item)=>{const media=canonical(item);return `${index}|${media?.kind}|${media?.url}`;};
  function later(callback,delay){const timer=setTimeout(()=>{timers.delete(timer);callback();},delay);timers.add(timer);return timer;}
  function cancelTimers(){for(const timer of timers)clearTimeout(timer);timers.clear();deadline=null;}
  function notify(status){const detail={status,index:info.index,url:info.url,loading:info.loading,ready:info.ready,error:info.error,readiness:info.readiness};options.onMediaStatus?.(detail);window.dispatchEvent(new CustomEvent('yours012:workstatus',{detail}));}
  function drawNoise(now=performance.now()){
    const pixels=noisePixels.data,width=noiseCanvas.width,height=noiseCanvas.height,band=Math.floor(now*.024)%height;
    for(let y=0;y<height;y++){
      const stripe=y%3===0?-7:0,roll=Math.abs(y-band)<2?14:0;
      for(let x=0;x<width;x++){
        const cursor=(y*width+x)*4,grain=Math.random(),tone=22+Math.floor(grain*54)+stripe+roll;
        pixels[cursor]=tone;pixels[cursor+1]=tone-1;pixels[cursor+2]=tone+5;pixels[cursor+3]=255;
      }
    }
    noiseContext.putImageData(noisePixels,0,0);noiseTexture.needsUpdate=true;lastNoiseAt=now;
  }
  function showNoise(){
    errorPanel.style.display='none';noiseCanvas.style.transition='none';noiseCanvas.style.opacity='1';
    // Make a fresh selection immediately opaque; only the reveal fades out.
    void noiseCanvas.offsetWidth;noiseCanvas.style.transition='opacity .35s ease';noiseUntil=Infinity;
    mediaMaterial.uniforms.fromMap.value=noiseTexture;mediaMaterial.uniforms.toMap.value=noiseTexture;
    mediaMaterial.uniforms.fromAspect.value=16/9;mediaMaterial.uniforms.toAspect.value=16/9;mediaMaterial.uniforms.progress.value=1;
    info.noiseActive=true;info.transition=0;drawNoise();
  }
  function removeFrame(frame){if(!frame)return;frames.delete(frame);frame.src='about:blank';frame.remove();}
  function removeVideo(video){
    if(!video)return;const frameRequest=videoFrameRequests.get(video);if(frameRequest!==undefined){video.cancelVideoFrameCallback?.(frameRequest);videoFrameRequests.delete(video);}
    video.pause();video.removeAttribute('src');video.load();videos.delete(video);
    const texture=videoTextures.get(video);if(texture){videoTextures.delete(video);resources.delete(texture);texture.dispose();}
  }
  function clearMedia(){
    for(const frame of [...frames])removeFrame(frame);for(const video of [...videos])removeVideo(video);currentFrame=null;currentVideo=null;
    mediaMaterial.uniforms.fromMap.value=noiseTexture;mediaMaterial.uniforms.toMap.value=noiseTexture;
    mediaMaterial.uniforms.fromAspect.value=16/9;mediaMaterial.uniforms.toAspect.value=16/9;mediaMaterial.uniforms.progress.value=1;
  }
  function cancelled(token){return token!==loadId||disposed;}
  function fail(token,message){
    if(cancelled(token))return;loadId++;cancelTimers();clearMedia();info.ready=false;info.loading=false;info.error=message;info.readiness=null;info.transition=0;info.reflection='noise fallback / actual planar reflection';
    drawNoise();noiseUntil=0;info.noiseActive=false;noiseCanvas.style.opacity='1';errorMessage.textContent=message;errorPanel.style.display='grid';notify('error');
  }
  function reveal(token,media,content,readiness){
    if(cancelled(token))return;
    if(deadline){clearTimeout(deadline);timers.delete(deadline);deadline=null;}
    info.loading=false;info.ready=true;info.error=null;info.readiness=readiness;transitionAt=performance.now()/1000;info.transition=0;noiseUntil=performance.now()+FADE_MS;
    if(media.kind==='iframe'){
      content.style.opacity='1';content.style.pointerEvents='auto';
      mediaMaterial.uniforms.fromMap.value=noiseTexture;mediaMaterial.uniforms.toMap.value=blank;
      mediaMaterial.uniforms.fromAspect.value=16/9;mediaMaterial.uniforms.toAspect.value=16/9;
      noiseCanvas.style.opacity='0';info.reflection='metal frame only; live iframe cannot be sampled by WebGL';
    }else{
      currentVideo=content;
      mediaMaterial.uniforms.fromMap.value=noiseTexture;mediaMaterial.uniforms.toMap.value=videoTextures.get(content);
      mediaMaterial.uniforms.fromAspect.value=16/9;mediaMaterial.uniforms.toAspect.value=content.videoWidth/content.videoHeight||16/9;
      info.reflection='live VideoTexture / actual planar reflection';
    }
    mediaMaterial.uniforms.progress.value=0;options.onMediaReady?.(info);notify('ready');
    later(()=>{if(cancelled(token))return;info.noiseActive=false;noiseUntil=0;noiseCanvas.style.opacity='0';},FADE_MS);
  }
  function prepared(token,media,content,readiness){
    if(cancelled(token))return;
    later(()=>reveal(token,media,content,readiness),Math.max(0,MIN_NOISE_MS-(performance.now()-loadStartedAt)));
  }
  async function sameOriginAssets(frame,url){
    if(new URL(url,location.href).origin!==location.origin)return false;
    // A same-origin URL can redirect externally. In that case the browser's
    // native load event is the only available signal; never inspect its DOM.
    let doc;try{doc=frame.contentDocument;}catch{return false;}if(!doc)return false;
    // Wait for the first visible cover, rather than forcing hidden case-study
    // screenshots and offscreen carousel panels into the decode queue.
    const view=doc.defaultView,visibleWidth=doc.documentElement.clientWidth,visibleHeight=doc.documentElement.clientHeight;
    const images=[...doc.images].filter(image=>{
      if(image.loading==='lazy'||!image.getClientRects().length)return false;
      const rect=image.getBoundingClientRect();
      return rect.width>0&&rect.height>0&&rect.right>0&&rect.bottom>0&&rect.left<visibleWidth&&rect.top<visibleHeight&&view.getComputedStyle(image).visibility!=='hidden';
    });
    await Promise.all([doc.fonts?.ready||Promise.resolve(),...images.map(image=>{
      if(image.decode)return image.decode();
      if(image.complete)return image.naturalWidth?Promise.resolve():Promise.reject(new Error('Image unavailable'));
      return new Promise((resolve,reject)=>{image.addEventListener('load',resolve,{once:true});image.addEventListener('error',reject,{once:true});});
    })]);
    return true;
  }
  function loadCurrent(){
    if(!current||!mediaVisible||disposed)return;
    const token=++loadId,media=canonical(current.item);cancelTimers();clearMedia();
    currentMediaKey=mediaKey(current.index,current.item);loadStartedAt=performance.now();
    info.ready=false;info.loading=true;info.error=null;info.readiness=null;info.index=current.index;info.kind=media?.kind||null;info.url=media?.url||null;
    showNoise();notify('loading');
    if(!media?.url){fail(token,'지원되는 작품 주소가 없습니다.');return;}
    deadline=later(()=>fail(token,'연결이 지연되고 있습니다. 다시 시도하거나 VISIT으로 작품을 열어 주세요.'),LOAD_TIMEOUT_MS);
    if(media.kind==='iframe'){
      const frame=document.createElement('iframe');frame.title=current.item.title||`Motion artwork ${current.index+1}`;frame.allow='autoplay; fullscreen';frame.referrerPolicy='no-referrer';frame.setAttribute('allowfullscreen','');
      Object.assign(frame.style,{position:'absolute',inset:0,width:'100%',height:'100%',border:0,opacity:0,background:'#0b0b12',pointerEvents:'none'});
      frame.addEventListener('load',async()=>{
        if(cancelled(token))return;
        try{
          const verifiedAssets=await sameOriginAssets(frame,media.url);
          if(cancelled(token)||currentFrame!==frame)return;
          syncCoverMotion(true);
          // For cross-origin art, native load confirms only document loading,
          // not that an embedded WebGL application has finished initializing.
          prepared(token,media,frame,verifiedAssets?'same-origin-assets':'document-load');
        }catch{fail(token,'작품의 이미지 또는 화면을 불러오지 못했습니다. 다시 시도해 주세요.');}
      },{once:true});
      frame.addEventListener('error',()=>fail(token,'작품 사이트에 연결하지 못했습니다. 다시 시도해 주세요.'),{once:true});
      currentFrame=frame;frames.add(frame);frame.src=media.url;host.insertBefore(frame,noiseCanvas);
    }else{
      const video=document.createElement('video');video.crossOrigin='anonymous';video.muted=true;video.loop=true;video.playsInline=true;video.preload='auto';videos.add(video);
      const texture=own(new THREE.VideoTexture(video));texture.colorSpace=THREE.SRGBColorSpace;videoTextures.set(video,texture);
      video.addEventListener('loadeddata',()=>{
        if(cancelled(token))return;
        video.play().then(()=>{
          if(cancelled(token))return;
          if(video.requestVideoFrameCallback){
            let finished=false;
            const ready=()=>{if(finished)return;finished=true;videoFrameRequests.delete(video);prepared(token,media,video,'video-frame');};
            videoFrameRequests.set(video,video.requestVideoFrameCallback(ready));
            // loadeddata still guarantees a decoded current frame if a hidden
            // tab delays requestVideoFrameCallback delivery.
            later(()=>{if(finished)return;finished=true;const request=videoFrameRequests.get(video);if(request!==undefined)video.cancelVideoFrameCallback?.(request);videoFrameRequests.delete(video);prepared(token,media,video,'video-data');},700);
          }else prepared(token,media,video,'video-data');
        }).catch(()=>fail(token,'영상 재생을 시작하지 못했습니다. 다시 시도해 주세요.'));
      },{once:true});
      video.addEventListener('error',()=>fail(token,'영상 파일을 불러오지 못했습니다. 다시 시도해 주세요.'),{once:true});
      currentVideo=video;video.src=media.url;video.load();
    }
  }
  function retry(){if(!current||disposed)return false;if(mediaVisible)loadCurrent();else{info.error=null;currentMediaKey=null;}return true;}
  retryButton.addEventListener('click',retry);window.addEventListener('yours012:workretry',retry);
  drawNoise();
  return{
    group:root,
    focus(page){
      if(page!=='works')return null;
      root.updateWorldMatrix(true,true);
      const center=board.getWorldPosition(new THREE.Vector3()),normal=new THREE.Vector3(0,0,1).transformDirection(board.matrixWorld),aspect=Math.max(.25,options.getAspect?.()||innerWidth/innerHeight);
      const portrait=aspect<.85,config=PLAZA_LAYOUT.works.camera[portrait?'portrait':'desktop'];
      const target=center.clone().setY(config.targetHeight),position=target.clone().addScaledVector(normal,config.distance).setY(config.height);
      return{position,target,fov:config.fov,portrait,page,board};
    },
    setActive(page){
      active=page;lastVisibilityCheck=-10;
      hardware.setLabelVisible(active!=='works');
      if(stage)stage.dataset.workLandmarkVisible=String(active!=='works');
      syncCoverMotion();
    },
    setWork(index,item){
      const media=canonical(item);if(!media?.url)return false;const key=mediaKey(index,item);
      if(current&&mediaKey(current.index,current.item)===key&&currentMediaKey===key&&(currentFrame||currentVideo)&&!info.error){if(mediaVisible)currentVideo?.play().catch(()=>{});return true;}
      loadId++;cancelTimers();clearMedia();current={index,item};currentMediaKey=null;info.index=index;info.kind=media.kind;info.url=media.url;info.ready=false;info.loading=false;info.error=null;info.readiness=null;showNoise();if(mediaVisible)loadCurrent();return true;
    },
    retry,
    update(time=0,camera){
      hardware.update(time);
      // The active gallery's DOM heading owns the strip below the aperture.
      // The physical destination caption is only a landmark outside WORKS.
      hardware.setLabelVisible(active!=='works');
      const nowMs=performance.now(),now=nowMs/1000;
      const progress=info.loading||info.error?0:Math.min(1,Math.max(0,(now-transitionAt)/(FADE_MS/1000)));info.transition=progress;mediaMaterial.uniforms.progress.value=info.loading||info.error?1:progress;
      if(mediaVisible&&(info.loading||nowMs<noiseUntil)&&nowMs-lastNoiseAt>=NOISE_INTERVAL_MS)drawNoise(nowMs);
      if(!camera)return;
      if(now-lastVisibilityCheck>.25){
        root.updateWorldMatrix(true,true);camera.updateWorldMatrix(true,false);board.getWorldPosition(boardCenter);boardNormal.set(0,0,1).transformDirection(board.matrixWorld);cameraOffset.copy(camera.position).sub(boardCenter);info.distance=cameraOffset.length();sphere.center.copy(boardCenter);projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(projection);
        let show=active==='works'||(active==='explore'&&info.distance<105&&boardNormal.dot(cameraOffset)>0&&frustum.intersectsSphere(sphere));
        if(show&&active==='explore'&&options.occluders){const distance=cameraOffset.length();occlusionRay.set(camera.position,cameraOffset.negate().normalize());occlusionRay.near=.1;occlusionRay.far=Math.max(.1,distance-.6);show=!occlusionRay.intersectObject(options.occluders,true).some(hit=>{for(let node=hit.object;node;node=node.parent)if(!node.visible)return false;return true;});}
        mediaVisible=show;info.inWorldVisible=show;lastVisibilityCheck=now;
        if(show){lastVisibleAt=now;if(current&&!info.error&&!info.loading&&((!currentFrame&&!currentVideo)||currentMediaKey!==mediaKey(current.index,current.item)))loadCurrent();if(info.ready)currentVideo?.play().catch(()=>{});}
      }
      if(!mediaVisible&&now-lastVisibleAt>5&&(currentFrame||currentVideo||info.loading)){
        loadId++;cancelTimers();clearMedia();currentMediaKey=null;info.ready=false;info.loading=false;info.noiseActive=false;noiseUntil=0;
      }
      if(!mediaVisible)currentVideo?.pause();
      syncCoverMotion();
      host.style.pointerEvents=active==='works'?'auto':'none';
      const cssVisible=mediaVisible&&(info.kind==='iframe'||info.loading||!!info.error);
      cssRenderer.domElement.style.display=cssVisible?'block':'none';
      if(cssVisible){root.updateWorldMatrix(true,true);matrix.copy(board.matrixWorld).multiply(local).multiply(scale);cssObject.matrix.copy(matrix);cssObject.matrixWorldNeedsUpdate=true;cssRenderer.render(cssScene,camera);}
      if(active==='works'){root.updateWorldMatrix(true,true);updateScreenProjection(camera);}
    },
    resize(width,height){viewportWidth=width;viewportHeight=height;lastScreenRect='';cssRenderer.setSize(width,height);},
    getWorkInfo:()=>info,
    dispose(){if(disposed)return;disposed=true;loadId++;cancelTimers();clearMedia();window.removeEventListener('yours012:workretry',retry);window.removeEventListener('yours012:overlay',coverOverlayChanged);document.removeEventListener('visibilitychange',coverVisibilityChanged);root.removeFromParent();cssRenderer.domElement.remove();resources.forEach(resource=>resource.dispose());resources.clear();},
  };
}
