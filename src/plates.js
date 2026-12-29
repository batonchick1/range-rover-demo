import {validPlate} from './plate-input.js?v=e060195f260a';
const B=window.BABYLON;
const FONT='RussianPlate';
const WIDTH=520,HEIGHT=112,SCALE=4;
// GOST R 50577-2018, figures A.1/A.2: three region digits get
// a wider compartment. Neither the digits nor individual glyphs are squeezed.
export const plateLayouts={
 2:{divider:394,main:[59,122,176,230,294,349],regionCenter:457},
 3:{divider:372,main:[52,112,166,219,278,334],regionCenter:446}
};
export const plateMounts={
 front:{bone:'DEF-Body',position:[0,.487,2.273],preFaceliftZ:2.280,rotationY:0},
 rear:{bone:'backDoor_bot',position:[0,.860,-2.594],rotationY:Math.PI}
};
export async function loadPlateFont(){
 const fontURL='public/plate-font.ttf';
 const font=new FontFace(FONT,'url('+fontURL+')');
 await font.load();document.fonts.add(font)
}
function roundedPath(ctx,x,y,w,h,r){
 ctx.beginPath();ctx.roundRect(x,y,w,h,r)
}
function glyph(ctx,text,center,baseline,fontSize,bold){
 ctx.save();ctx.font=fontSize+'px '+FONT;ctx.textBaseline='alphabetic';
 const metrics=ctx.measureText(text);
 // One font size and baseline for the entire line. Do not fit individual
 // glyphs to boxes: that widens 1 and changes the stroke weight per digit.
 ctx.translate(center,baseline);
 const x=(metrics.actualBoundingBoxLeft-metrics.actualBoundingBoxRight)/2;
 ctx.lineJoin='round';ctx.fillStyle='#151513';ctx.strokeStyle='#151513';
 if(bold){ctx.lineWidth=2.2;ctx.strokeText(text,x,0)}
 ctx.fillText(text,x,0);ctx.restore()
}
export function drawPlate(ctx,state){
 const n=state.region.length,layout=plateLayouts[n];
 ctx.save();ctx.setTransform(SCALE,0,0,SCALE,0,0);
 ctx.clearRect(0,0,WIDTH,HEIGHT);
 roundedPath(ctx,0,0,WIDTH,HEIGHT,6);ctx.clip();
 const white=ctx.createLinearGradient(0,0,0,HEIGHT);
 white.addColorStop(0,'#fafbf5');white.addColorStop(.52,'#fffffa');white.addColorStop(1,'#e5e7df');
 ctx.fillStyle=white;ctx.fillRect(0,0,WIDTH,HEIGHT);
 ctx.strokeStyle='#20211d';ctx.lineWidth=2.5;
 roundedPath(ctx,3,3,514,106,7);ctx.stroke();
 ctx.beginPath();ctx.moveTo(layout.divider,4);ctx.lineTo(layout.divider,108);ctx.stroke();
 const bold=state.style==='bold';
 for(let i=0;i<6;i++)glyph(ctx,state.number[i],layout.main[i],93,80,bold);
 for(let i=0;i<n;i++)glyph(ctx,state.region[i],layout.regionCenter+(i-(n-1)/2)*40,69,60,bold);
 ctx.fillStyle='#11120f';ctx.textBaseline='alphabetic';ctx.font='bold 24px Arial';
 ctx.textAlign=bold?'center':'left';ctx.fillText('RUS',bold?layout.regionCenter:404,99);
 if(!bold){
  const colors=['#fff','#184ab6','#c9343d'];
  for(let i=0;i<3;i++){ctx.fillStyle=colors[i];ctx.fillRect(469,79+i*20/3,35,20/3)}
  ctx.strokeStyle='#a5a9a4';ctx.lineWidth=.6;ctx.strokeRect(469,79,35,20)
 }
 // Recessed fasteners retain the printed characters' safe area.
 for(const x of [11,509]){
  ctx.fillStyle='#9ca09a';ctx.beginPath();ctx.arc(x,56,2.0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#414640';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(x-1.1,56);ctx.lineTo(x+1.1,56);ctx.stroke()
 }
 ctx.restore()
}
function roundedBox(name,scene,width,height,depth,radius){
 const coords=[],corners=[[width/2-radius,height/2-radius,0],[-width/2+radius,height/2-radius,90],[-width/2+radius,-height/2+radius,180],[width/2-radius,-height/2+radius,270]];
 for(const [x,y,a] of corners)for(let i=0;i<=6;i++){
  const t=(a+i*15)*Math.PI/180;
  coords.push([x+radius*Math.cos(t),y+radius*Math.sin(t)])
 }
 const n=coords.length,positions=[],normals=[],indices=[];
 for(const z of [-depth/2,depth/2])for(const [x,y] of coords)positions.push(x,y,z);
 for(let i=1;i<n-1;i++){indices.push(n,n+i,n+i+1,0,i+1,i)}
 for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(i,j,n+j,i,n+j,n+i)}
 B.VertexData.ComputeNormals(positions,indices,normals,{useRightHandedSystem:true});
 const mesh=new B.Mesh(name,scene),data=new B.VertexData();
 data.positions=positions;data.normals=normals;data.indices=indices;data.applyToMesh(mesh);
 mesh.isPickable=false;
 return mesh
}
export function createPlateAssembly(scene,name,material,frameMaterial){
 const root=new B.TransformNode(name,scene);
 const frame=roundedBox(name+' · рамка',scene,.538,.130,.008,.010);
 frame.parent=root;frame.material=frameMaterial;
 const plate=roundedBox(name+' · алюминий',scene,.520,.112,.0015,.006);
 plate.parent=root;plate.position.z=.0043;plate.material=frameMaterial;
 // XY front face, with UVs upright for the viewer on its +Z side.
 const face=new B.Mesh(name+' · номер',scene),data=new B.VertexData();
 const w=.260,h=.056,z=.0052;
 data.positions=[-w,h,z,-w,-h,z,w,-h,z,w,h,z];
 data.normals=[0,0,1,0,0,1,0,0,1,0,0,1];
 data.uvs=[0,1,0,0,1,0,1,1];data.indices=[0,1,2,0,2,3];
 data.applyToMesh(face);face.parent=root;face.material=material;face.isPickable=false;
 root.setEnabled(false);
 return root
}
export class LicensePlates{
 constructor(scene,car){
  this.car=car;this.visible=false;this.stamp='';
  this.texture=new B.DynamicTexture('Российский госномер',{width:WIDTH*SCALE,height:HEIGHT*SCALE},scene,true,B.Texture.TRILINEAR_SAMPLINGMODE);
  this.texture.anisotropicFilteringLevel=8;this.texture.gammaSpace=true;
  this.texture.hasAlpha=true;
  // Upload the empty canvas too: scene readiness must not wait for a number.
  this.texture.update(true);
  const white=new B.PBRMaterial('Номерная пластина',scene);
  white.albedoTexture=this.texture;white.metallic=.08;white.roughness=.40;
  white.useAlphaFromAlbedoTexture=true;white.transparencyMode=B.PBRMaterial.PBRMATERIAL_ALPHATEST;
  white.backFaceCulling=false;white.twoSidedLighting=true;
  const black=new B.PBRMaterial('Чёрная номерная рамка',scene);
  black.albedoColor=new B.Color3(.009,.011,.010);black.metallic=.04;black.roughness=.60;black.backFaceCulling=false;
  this.signs=Object.entries(plateMounts).map(([name,spec])=>{
   const sign=createPlateAssembly(scene,name==='front'?'Передний номер':'Задний номер',white,black);
   sign.parent=car.mounts.get(spec.bone);
   if(!sign.parent)throw Error('Не найдена привязка номерного знака • '+spec.bone);
   sign.position.copyFromFloats(...spec.position);sign.rotation.y=spec.rotationY;
   return sign
  });
  this.updatePose()
 }
 set(state){
  const visible=validPlate(state);
  this.visible=visible;
  for(const sign of this.signs)sign.setEnabled(visible);
  if(!visible){this.stamp='';return}
  const stamp=state.number+'/'+state.region+'/'+state.style;
  if(this.stamp===stamp)return;
  this.stamp=stamp;drawPlate(this.texture.getContext(),state);this.texture.update(true)
 }
 updatePose(){
  if(this.version===this.car.values.version)return;
  this.version=this.car.values.version;
  const spec=plateMounts.front;
  this.signs[0].position.z=this.car.values.version===1?spec.preFaceliftZ:spec.position[2]
 }
}

