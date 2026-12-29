import {Vehicle,loadAsset} from './vehicle.js?v=e060195f260a';
import {Finishes,lightDefaults,paintDefaults} from './materials.js?v=e060195f260a';
import {Studio} from './studio.js?v=e060195f260a';
import {makePanel} from './panel.js?v=e060195f260a';
import {LicensePlates,loadPlateFont} from './plates.js?v=e060195f260a';
import {plateDefaults,sanitizeNumber,sanitizeRegion} from './plate-input.js?v=e060195f260a';
const B=window.BABYLON,V=B.Vector3,canvas=document.querySelector('#view'),tip=document.querySelector('#tip');
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
function failure(e){
 const loader=document.querySelector('#loading');loader.hidden=false;
 loader.querySelector('span').textContent='Не удалось загрузить модель. '+(e.message||e);
 console.error(e)
}
async function boot(){
 const engine=new B.Engine(canvas,true,{stencil:true,preserveDrawingBuffer:false,alpha:false});
 const scene=new B.Scene(engine);scene.useRightHandedSystem=true;
 scene.skipPointerMovePicking=scene.skipPointerDownPicking=scene.skipPointerUpPicking=true;
 const camera=new B.ArcRotateCamera('Обзор',.7,1.3,8,new V(0,.84,-.19),scene);
 camera.minZ=.012;camera.maxZ=360;camera.fov=.58;camera.inertia=0;
 const [{rig,buffer}]=await Promise.all([loadAsset(),loadPlateFont()]);
 const studio=new Studio(scene,rig),materials=new Finishes(scene,rig);
 const car=new Vehicle(scene,rig,buffer,materials);
 const plates=new LicensePlates(scene,car);
 const plateState=plateDefaults();
 const lighting={...lightDefaults,autoWipe:0};
 const appearance={...paintDefaults};
 let beforeNight=null;
 const highlight=new B.SelectionOutlineLayer('Выбор',scene,{mainTextureRatio:1,useDepthOcclusion:true});
 highlight.outlineColor=new B.Color3(.29,.72,.48);
 highlight.outlineThickness=1.05;highlight.occlusionStrength=.98;
 let selected=null,selectedMesh=null,renderUntil=Infinity;
 function wake(){if(Number.isFinite(renderUntil))renderUntil=performance.now()+350}
 function select(id,mesh=null){
  if(selected===id&&selectedMesh===mesh)return;
  selected=id;selectedMesh=mesh;wake();
  highlight.clearSelection();
  if(!id)return;
  const picked=[];
  for(const item of car.meshes){
   const key=item.metadata.control;
   const hit=id==='body'?item===mesh:key===id||id==='mirrorY'&&key==='mirrorX'||id.startsWith('door.')&&key==='glass.'+id.slice(5);
   if(hit&&item.isEnabled())picked.push(item);
  }
  if(picked.length)highlight.addSelection(picked);
 }
 let panel,view='orbit',flight=null,drag=null,resize=true,hover=null,dirty=true;
 const tweens=new Map(),contacts=new Map();
 let spring=null,wipePhase=0,lastBlink=-1,previous=performance.now();
 function preset(id){
  const a=canvas.clientWidth/canvas.clientHeight,fit=Math.max(1,1.25/a);
  const target=[0,.775,-.15];
  const poses={
   orbit:[.75,1.34,7.95*fit,target],front:[Math.PI/2,1.41,7.15*Math.max(1,.79/a),target],
   side:[0,1.442,7.7*Math.max(1,1.33/a),target],back:[-Math.PI/2,1.38,7.18*Math.max(1,.79/a),target],
   cabin:[-1.42,1.17,.735,[.249,1.14,.525]],beam:[-1.26,.72,17.4*fit,[0,.15,1.6]]
  };
  return poses[id]
 }
 function look(id,instant=false){
  view=id;panel?.active(id);
  const [a,b,r,t]=preset(id);
  flight={a:camera.alpha,b:camera.beta,r:camera.radius,t:camera.target.clone(),end:new V(...t),da:Math.atan2(Math.sin(a-camera.alpha),Math.cos(a-camera.alpha)),b1:b,r1:r,time:instant?1:0,f0:camera.fov,f1:id==='cabin'?1.16:.58};
  document.body.classList.toggle('cabin',id==='cabin');
  if(instant)fly(0)
 }
 function fly(dt){
  const f=flight;if(!f)return;
  f.time=Math.min(1,f.time+dt*1.65);
  const u=f.time*f.time*(3-2*f.time);
  camera.target.copyFrom(V.Lerp(f.t,f.end,u));
  camera.fov=f.f0+(f.f1-f.f0)*u;
  camera.alpha=f.a+f.da*u;camera.beta=f.b+(f.b1-f.b)*u;camera.radius=f.r+(f.r1-f.r)*u;
  if(f.time>=1)flight=null
 }
 function rememberDay(){
  if(beforeNight)return;
  beforeNight={ambient:lighting.ambient>=.45?lighting.ambient:1,low:lighting.low,preview:false,view,
   a:camera.alpha,b:camera.beta,r:camera.radius,t:camera.target.clone(),fov:camera.fov};
 }
 function day(){
  const saved=beforeNight;beforeNight=null;
  lighting.ambient=saved?.ambient??1;
  if(saved?.preview){
   if(lighting.low===1)lighting.low=saved.low;
   view=saved.view;panel.active(view);document.body.classList.toggle('cabin',view==='cabin');
   flight={a:camera.alpha,b:camera.beta,r:camera.radius,t:camera.target.clone(),end:saved.t,
    da:Math.atan2(Math.sin(saved.a-camera.alpha),Math.cos(saved.a-camera.alpha)),
    b1:saved.b,r1:saved.r,time:0,f0:camera.fov,f1:saved.fov}
  }
  dirty=true;panel.update()
 }
 function night(preview=false){
  if(beforeNight?.preview||(!preview&&lighting.ambient<.45)){day();return}
  rememberDay();
  if(preview){
   beforeNight.preview=true;beforeNight.low=lighting.low;
   lighting.low=1;look('beam')
  }
  lighting.ambient=.025;dirty=true;panel.update()
 }
 function set(id,val){
  tweens.delete(id);
  if(id in appearance){
   appearance[id]=id==='bodyColor'?val.toLowerCase():clamp(Number(val)||0,0,1);
  }else if(id in lighting){
   if(id==='ambient'){
    if(val<.45)rememberDay();
    else if(!beforeNight?.preview)beforeNight=null
   }
   lighting[id]=val;
   if(id==='autoWipe'){
    wipePhase=Math.acos(1+2*clamp(car.values.wipers,-1,0));
    if(!val)animate('wipers',0)
   }
  }else{
   if(id==='wipers')lighting.autoWipe=0;
   car.set(id,val);
   if(id==='version')select(null)
  }
  dirty=true;panel?.update()
 }
 function setPlate(values){
  if('number' in values)plateState.number=sanitizeNumber(values.number);
  if('region' in values)plateState.region=sanitizeRegion(values.region);
  if('style' in values)plateState.style=values.style==='bold'?'bold':'classic';
  dirty=true;panel?.update()
 }
 function animate(id,to){
  tweens.set(id,{from:car.values[id],to,time:0});
 }
 function toggle(id,open){
  if(id in appearance){set(id,appearance[id]>.5?0:1);return}
  if(id in lighting){set(id,id.endsWith('K')?lightDefaults[id]:lighting[id]>.05?0:1);return}
  const c=car.controls[id];
  if(!c){set(id,car.values[id]>.5?0:1);return}
  const end=c.end;
  const v=tweens.get(id)?.to??car.values[id];
  if(id==='wipers')lighting.autoWipe=0;
  animate(id,(open??(Math.abs(v)<Math.abs(end)*.5))?end:0)
 }
 function endMotion(){
  for(const id of contacts.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  contacts.clear();drag=null;hover=null;select(null);tip.hidden=true;canvas.style.cursor='grab'
 }
 function reset(){
  endMotion();spring=null;tweens.clear();wipePhase=0;beforeNight=null;
  Object.assign(lighting,lightDefaults,{autoWipe:0});
  Object.assign(appearance,paintDefaults);
  Object.assign(plateState,plateDefaults());
  car.reset();dirty=true;panel?.update();look('orbit',true);
 }
 panel=makePanel({car,lighting,appearance,plateState,setPlate,set,look,reset,toggle,select,day,night,previewing:()=>!!beforeNight?.preview});
 function fit(){
  engine.setHardwareScalingLevel(1/Math.min(1.5,devicePixelRatio||1));engine.resize();
  if(view)look(view,true);resize=false
 }
 new ResizeObserver(()=>resize=true).observe(canvas);fit();
 const spinning=['bodyX','bodyY','bodyZ'];
 function releaseBody(){
  spring={age:0,values:spinning.map(k=>car.values[k])}
 }
 function hit(x,y){
  const result=scene.pick(x,y,m=>m.isEnabled()&&m.isVisible&&m.isPickable&&!!m.metadata?.entry,false,camera);
  if(!result?.hit)return null;
  const mesh=result.pickedMesh;
  return {mesh,id:mesh.metadata.control,point:result.pickedPoint}
 }
 function pointer(ev){
  const rect=canvas.getBoundingClientRect();return {x:ev.clientX-rect.left,y:ev.clientY-rect.top}
 }
 function showTip(id,x,y){
  if(!id){tip.hidden=true;return}
  tip.hidden=false;tip.textContent=panel.names[id]||id;
  tip.style.left=clamp(x+14,6,canvas.clientWidth-tip.offsetWidth-7)+'px';
  tip.style.top=Math.max(6,y-38)+'px'
 }
 function pickHover(p){
  const h=hit(p.x,p.y);
  select(h?.id,h?.mesh);showTip(h?.id,p.x,p.y);
  canvas.style.cursor=h?'pointer':'grab'
 }
 function project(v){
  return V.Project(v,B.Matrix.Identity(),scene.getTransformMatrix(),new B.Viewport(0,0,canvas.clientWidth,canvas.clientHeight))
 }
 function slideSign(h){
  if(!h?.id.startsWith('door.'))return 1;
  const x=h.id.endsWith('L')?1:-1,z=h.id.includes('.F.')?.65:-.48;
  const closed=project(new V(.94*x,.9,z-1)),opened=project(new V(1.94*x,.9,z-.17));
  return Math.sign(opened.x-closed.x)||1
 }
 function orbit(){
  wake();view=null;flight=null;panel.active(null)
 }
 function pinch(){
  const [a,b]=[...contacts.values()];return Math.hypot(a.x-b.x,a.y-b.y)
 }
 canvas.addEventListener('contextmenu',ev=>ev.preventDefault());
 canvas.addEventListener('pointerdown',ev=>{
  ev.preventDefault();canvas.setPointerCapture(ev.pointerId);
  const p=pointer(ev);contacts.set(ev.pointerId,p);hover=null;
  if(contacts.size>1){
   if(drag?.id==='body')releaseBody();
   drag={mode:'pinch',width:pinch(),radius:camera.radius};orbit();select(null);tip.hidden=true;return
  }
  const h=ev.button===0&&!ev.altKey&&!ev.shiftKey?hit(p.x,p.y):null;
  const id=h?.id;
  drag={...p,id,moved:false,mode:h?'part':ev.shiftKey||ev.button===1?'pan':'camera',point:h?.point,sign:slideSign(h),values:{...car.values},alpha:camera.alpha,beta:camera.beta,target:camera.target.clone()};
  if(id==='body')spring=null;
  if(id==='wipers')lighting.autoWipe=0;
  tweens.delete(id);select(id,h?.mesh);showTip(id,p.x,p.y);canvas.style.cursor='grabbing'
 });
 canvas.addEventListener('pointermove',ev=>{
  const p=pointer(ev);
  if(!contacts.has(ev.pointerId)){if(ev.pointerType!=='touch'&&!drag)hover=p;return}
  contacts.set(ev.pointerId,p);
  if(!drag)return;
  if(drag.mode==='pinch'){
   if(contacts.size===2)camera.radius=clamp(drag.radius*drag.width/Math.max(1,pinch()),.24,32);
   return
  }
  const dx=p.x-drag.x,dy=p.y-drag.y;
  if(Math.abs(dx)+Math.abs(dy)<4&&!drag.moved)return;
  drag.moved=true;
  const id=drag.id;
  if(!id){
   orbit();
   if(drag.mode==='pan'){
    const inv=camera.getViewMatrix().clone().invert();
    camera.target.copyFrom(drag.target.add(V.TransformNormal(new V(-dx,dy,0),inv).scale(camera.radius*.00095)))
   }else{
    camera.alpha=drag.alpha+dx*.008;camera.beta=clamp(drag.beta-dy*.008,.055,Math.PI-.055)
   }
   return
  }
  const base=drag.values,scale=clamp(canvas.clientHeight*.28,85,245);
  const u=dx/scale,v=dy/scale;
  if(id==='body'){
   const h=Math.cos(camera.alpha),s=Math.sin(camera.alpha);
   car.set('bodyX',base.bodyX+u*s*.95+v*drag.point.x*.72);
   car.set('bodyY',base.bodyY+u*h*.95-v*drag.point.z*.37);
   car.set('bodyZ',base.bodyZ-v*.53)
  }else if(id==='mirrorX'){
   car.set(id,base[id]+u*.8);car.set('mirrorY',base.mirrorY+v*.6)
  }else if(id==='low'||id==='rear'){
   lighting[id]=clamp(.5-v,0,1);dirty=true;panel.update()
  }else{
   const c=car.controls[id];
   let change=u-v*.35;
   if(id.startsWith('door.'))change=drag.sign*u-v*.36;
   else if(id.startsWith('glass.')||id==='lower')change=v;
   else if(['hood','upper','wipers'].includes(id))change=-v;
   else if(id==='roof'||id==='shade')change=(u*Math.cos(camera.alpha)-v*Math.sin(camera.alpha))*(id==='shade'?-1:1);
   else if(id==='wheel')change=u-v*.42;
   if(c)car.set(id,base[id]+change*(c.end-c.start));
   panel.update()
  }
  showTip(id,p.x,p.y)
 });
 function pointerEnd(ev){
  if(!contacts.delete(ev.pointerId))return;
  if(drag?.id==='body')releaseBody();
  else if(drag?.id&&!drag.moved&&ev.type==='pointerup')toggle(drag.id);
  if(!contacts.size){drag=null;select(null);tip.hidden=true;canvas.style.cursor='grab'}
 }
 for(const kind of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(kind,pointerEnd);
 canvas.addEventListener('pointerleave',()=>{hover=null;if(!drag){select(null);tip.hidden=true}});
 window.addEventListener('blur',()=>{if(drag?.id==='body')releaseBody();endMotion()});
 canvas.addEventListener('wheel',ev=>{
  ev.preventDefault();orbit();camera.radius=clamp(camera.radius*Math.exp(clamp(ev.deltaY,-160,160)*.00115),.24,32);
  select(null);tip.hidden=true
 },{passive:false});
 window.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  endMotion();releaseBody();
  if(beforeNight||lighting.ambient<.45){day();return}
  document.body.classList.remove('wide');look('orbit')
 });
 function tick(){
  const now=performance.now(),dt=Math.min(.09,(now-previous)*.001);previous=now;
  const signalOn=lighting.frontL||lighting.frontR||lighting.tailL||lighting.tailR||lighting.sideL||lighting.sideR;
  const blink=!signalOn||!lighting.blink||Math.floor(now/405)%2===0;
  if(!resize&&!flight&&!drag&&!hover&&!car.changed&&!dirty&&!tweens.size&&!lighting.autoWipe&&!spring&&blink===lastBlink&&now>renderUntil)return;
  if(resize||flight||car.changed||dirty||tweens.size||drag||spring||blink!==lastBlink)wake();
  if(resize)fit();fly(dt);
  let progress=false;
  for(const [id,t] of tweens){
   t.time=Math.min(1,t.time+dt*1.75);
   car.set(id,t.from+(t.to-t.from)*t.time*t.time*(3-2*t.time));progress=true;
   if(t.time===1)tweens.delete(id)
  }
  if(lighting.autoWipe){wipePhase+=dt*4.1;car.set('wipers',(Math.cos(wipePhase)-1)*.5);progress=true}
  if(progress)panel.update();
  if(spring){
   spring.age+=dt;
   const t=spring.age;
   const f=t>1.3?0:Math.exp(-5.4*t)*(Math.cos(t*12)+.45*Math.sin(t*12));
   spinning.forEach((v,i)=>car.set(v,spring.values[i]*f));
   if(!f)spring=null
  }
  car.update();
  plates.updatePose();
  if(dirty||lastBlink!==blink){
   const s={...lighting};
   if(!blink)for(const k of ['frontL','frontR','tailL','tailR','sideL','sideR'])s[k]=0;
   materials.apply(s,appearance);studio.apply(s,car);dirty=false;lastBlink=blink
   plates.set(plateState);
  }
  studio.ground.setEnabled(camera.position.y>-.025);
  studio.position(car);
  if(hover&&!flight&&!drag){pickHover(hover);hover=null}
  scene.render()
 }
 tick();
 scene.executeWhenReady(()=>{document.querySelector('#loading').hidden=true;renderUntil=performance.now()+650});
 engine.onContextRestoredObservable.add(wake);
 document.addEventListener('visibilitychange',wake);
 engine.runRenderLoop(tick);
}
if(location.protocol!=='file:')boot().catch(failure);

