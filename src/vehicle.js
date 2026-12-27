const B=window.BABYLON;
const {Matrix}=B;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export async function loadAsset(){
 const get=async path=>{const r=await fetch('public/'+path);if(!r.ok)throw Error(path+' • '+r.status);return r};
 const [rig,buffer]=await Promise.all([get('rig.json').then(r=>r.json()),get('car.bin.gz').then(async r=>{
   const buf=await r.arrayBuffer();
   if(new Uint8Array(buf)[0]!==31)return buf;
   return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 })]);
 if(buffer.byteLength!==rig.bytes)throw Error('Неполный файл геометрии');
 return {rig,buffer}
}
function unpack(data,n,base,dim=3){
 const [p,lo,step]=base, result=new Float32Array(n*dim);
 for(let c=0;c<dim;c++){
  let acc=0;
  for(let i=0;i<n;i++){
   const j=p+c*n+i;
   acc=(acc+data[j]+(data[j+n*dim]<<8))&65535;
   result[i*dim+c]=lo[c]+step[c]*acc;
  }
 }
 return result
}
function normals(data,n,p){
 const v=new Float32Array(n*3);
 let a=0,b=0;
 for(let i=0;i<n;i++){
  a=(a+data[p+i]+(data[p+i+2*n]<<8))<<16>>16;
  b=(b+data[p+i+n]+(data[p+i+3*n]<<8))<<16>>16;
  let x=a/2047,y=b/2047,z=1-Math.abs(x)-Math.abs(y);
  if(z<0)[x,y]=[(1-Math.abs(y))*Math.sign(x),(1-Math.abs(x))*Math.sign(y)];
  const s=1/Math.hypot(x,y,z);
  v[i*3]=x*s;v[i*3+1]=y*s;v[i*3+2]=z*s;
 }
 return v
}
function indices(data,parts,n){
 const dst=new Uint32Array(parts.reduce((v,p)=>v+p[2],0));
 let index=0;
 for(let [,ptr,count] of parts){
  let prev=0;
  for(let i=0;i<count;i++){
   let x=0,shift=0,b;
   do{b=data[ptr++];x|=(b&127)<<shift;shift+=7}while(b&128);
   prev+=(x>>>1)^-(x&1);
   if(prev<0||prev>=n)throw Error('Нарушена индексация модели');
   dst[index++]=prev
  }
 }
 return dst
}
const direct={Bone:'hood',backDoor_top:'upper',backDoor_bot:'lower',DEF_luke:'roof',luke_inside:'shade',steering_wheel:'wheel',speedometr:'speedometr',tahometr:'tahometr',mirror_inside:'mirrorX'};
export function interaction(e){
 const b=e.bone;
 if(direct[b])return direct[b];
 if(b.startsWith('door.'))return b;
 if(b.startsWith('DEF-glass.'))return b.slice(4);
 if(b.startsWith('dvornik'))return 'wipers';
 if(b.startsWith('seat_'))return (b.includes('bot')?'seat.':'back.')+b.at(-1);
 if(b.startsWith('DEF-Wheel.')||b.startsWith('GS_call.'))return 'steer';
 if(e.name==='рулевая рейка')return 'steer';
 if(e.skin)return 'body';
 if(e.name.startsWith('lightLod')||e.name.startsWith('LR_Lights')||e.name.startsWith('chassisglass')||['glass_rear','glass_rear.001','wing_rf_ok','wing_rf_ok.001'].includes(e.name))return e.rear?'rear':'low';
 return 'body'
}
const identities=new Map();
function one(name){
 if(!identities.has(name))identities.set(name,Matrix.Identity());
 return identities.get(name)
}
function sample(c,t){
 const x=clamp(t,0,1)*(c.n-1),f=Math.min(Math.floor(x),c.n-2),w=x-f;
 const a=c.frames,k=12*f;
 const v=i=>a[k+i]+(a[k+12+i]-a[k+i])*w;
 return Matrix.FromValues(v(0),v(4),v(8),0,v(1),v(5),v(9),0,v(2),v(6),v(10),0,v(3),v(7),v(11),1)
}
export class Vehicle{
 constructor(scene,rig,buffer,materials){
  this.rig=rig;this.scene=scene;this.meshes=[];this.mounts=new Map();this.dynamic=[];
  this.controls={};this.values={};this.active=new Map();
  const data=new Uint8Array(buffer);
  for(const [id,c] of Object.entries(rig.controls)){
   const grouped=new Map();
   for(const [bone,p] of Object.entries(c.tracks)){
    if(!grouped.has(p))grouped.set(p,{n:c.n,frames:new Float32Array(buffer,p,c.n*12),bones:[]});
    grouped.get(p).bones.push(bone);
   }
   this.controls[id]={...c,groups:[...grouped.values()]};
   this.values[id]=c.neutral??0;
  }
  for(const e of rig.meshes){
   const positions=unpack(data,e.v,e.pos),normal=normals(data,e.v,e.normal),uv=unpack(data,e.v,e.uv,2);
   const mesh=new B.Mesh(e.name,scene),mm=new B.MultiMaterial(e.name+' • материалы',scene);
   const dynamic=!!(e.skin||e.blade);
   mesh.setVerticesData('position',positions,dynamic);
   mesh.setVerticesData('normal',normal,dynamic);
   mesh.setVerticesData('uv',uv);
   mesh.setIndices(indices(data,e.parts,e.v));
   mesh.material=mm;mesh.releaseSubMeshes();
   const center=mesh.getBoundingInfo().boundingBox.center;
   e.rear=center.z<0;e.left=center.x>0;
   let start=0;
   for(const [id,,count] of e.parts){
    const index=mm.subMaterials.push(materials.get(id,e))-1;
    new B.SubMesh(index,0,e.v,start,count,mesh);
    start+=count
   }
   if(e.bone){
    if(!this.mounts.has(e.bone))this.mounts.set(e.bone,new B.TransformNode(e.bone,scene));
    mesh.parent=this.mounts.get(e.bone)
   }
   mesh.metadata={entry:e,control:interaction(e)};
   this.meshes.push(mesh);
   if(dynamic){
    const m={mesh,e,positions:positions.slice(),normals:normal.slice(),out:positions.slice(),prev:''};
    if(e.blade!=null)m.blade=new Int16Array(buffer,e.blade,3*e.v);
    if(e.skin)m.weights=new Float32Array(buffer,e.skin[1],e.v*e.skin[0].length);
    this.dynamic.push(m);
   }
  }
  this.defaults={...this.values,version:2,engine:3,rim:1};
  this.reset();
 }
 reset(){Object.assign(this.values,this.defaults);this.changed=true;this.active.clear();this.refresh()}
 refresh(){
  const s=this.values;
  for(const mesh of this.meshes){
   const e=mesh.metadata.entry;
   mesh.setEnabled((!e.version||s.version===e.version)&&(!e.engine||e.engine===s.engine)&&(!e.rim||e.rim===s.rim))
  }
  this.changed=true
 }
 set(id,val){
  const c=this.controls[id];
  if(c)val=clamp(val,Math.min(c.start,c.end),Math.max(c.start,c.end));
  if(this.values[id]===val)return;
  this.values[id]=val;
  if(['version','engine','rim'].includes(id))this.refresh();
  if(c){
   if(Math.abs(val-(c.neutral??0))<1e-7)this.active.delete(id);
   else this.active.set(id,c.groups.map(g=>[g.bones,sample(g,(val-c.start)/(c.end-c.start))]))
  }
  this.changed=true
 }
 matrix(name){return this.matrices.get(name)||one(name)}
 update(){
  if(!this.changed)return false;
  this.changed=false;
  const mats=this.matrices=new Map();
  // Local mechanisms first, then their parent hinges, steering, suspension and chassis.
  const rank=k=>{
   if(k.startsWith('body'))return 4;
   if(k==='steer')return 3;
   if(/^(door|seat)\./.test(k))return 2;
   return /^(glass|head)\./.test(k)?0:1
  };
  for(const [id,groups] of [...this.active.entries()].sort(([a],[b])=>rank(a)-rank(b)||a.localeCompare(b))){
   for(const [names,m] of groups)for(const name of names)mats.set(name,mats.has(name)?mats.get(name).multiply(m):m)
  }
  for(const [bone,node] of this.mounts)node.setPreTransformMatrix(this.matrix(bone));
  for(const m of this.dynamic){
   const {mesh,e,positions:pos,out}=m;
   if(e.skin){
    const bones=e.skin[0].map(name=>this.matrix(name).m);
    out.fill(0);
    for(let i=0;i<e.v;i++){
     const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2];let total=0;
     for(let j=0;j<bones.length;j++){
      const weight=m.weights[i*bones.length+j];if(!weight)continue;
      total+=weight;const a=bones[j];
      for(let d=0;d<3;d++)out[3*i+d]+=(a[d]*x+a[4+d]*y+a[8+d]*z+a[12+d])*weight
     }
     if(!total)out.set(pos.subarray(i*3,i*3+3),i*3)
    }
   }else{
    const a=-this.values.wipers;
    const stamp=String(a);if(m.prev===stamp)continue;m.prev=stamp;
    for(let i=0;i<e.v;i++)for(let d=0;d<3;d++){
     const j=i+d*e.v;
     out[3*i+d]=pos[3*i+d]+m.blade[j]*a*.00001
    }
   }
   mesh.updateVerticesData('position',out,true);
   const norm=new Float32Array(out.length);
   B.VertexData.ComputeNormals(out,mesh.getIndices(),norm,{useRightHandedSystem:true});
   mesh.updateVerticesData('normal',e.skin||m.prev!=='0'?norm:m.normals)
  }
  return true
 }
}

