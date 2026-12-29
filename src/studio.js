import {kelvin} from './materials.js?v=e060195f260a';
const B=window.BABYLON,V=B.Vector3;
// The channels are four separate angular irradiance profiles sampled in Cycles.
// Reproject from the actual lamp axes, with cosine incidence and inverse-square falloff.
const vertexSource=`
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 worldPos;
void main(){worldPos=position-vec3(0.,.041,0.);gl_Position=worldViewProjection*vec4(worldPos,1.);}
`;
const fragmentSource=`
precision highp float;
varying vec3 worldPos;
uniform sampler2D profile;
uniform mat4 vehicleInverse;
uniform vec3 origin[4],axisX[4],axisY[4],axisZ[4],low,high,fog,tail,signals;
uniform vec4 wheels[4];
uniform float brightness,facelift;
float spot(vec3 delta,vec3 X,vec3 Y,vec3 Z,vec4 mask){
 float d=dot(delta,Z);
 vec2 p=vec2(dot(delta,X),dot(delta,Y))/max(d,.001);
 float value=dot(texture2D(profile,p*.5+.5),mask);
 float r=length(delta);
 return step(.01,d)*step(max(abs(p.x),abs(p.y)),.999)*value*max(-delta.y,0.)/max(r*r*r,.01);
}
float oval(vec2 p,vec2 size){vec2 q=p/size;return exp(-dot(q,q));}
void main(){
 vec3 p=(vehicleInverse*vec4(worldPos,1.)).xyz;
 vec2 q=p.xz+vec2(0.,.21);
 float shade=.32*oval(q,vec2(1.37,2.65))+.55*exp(-pow(length(max(abs(q)-vec2(.66,1.88),vec2(0.)))/.53,2.));
 for(int i=0;i<4;i++){
  vec2 rel=worldPos.xz-wheels[i].xz;
  shade+=wheels[i].w*max(0.,1.-max(wheels[i].y-.344,0.)*4.)*(.46*oval(rel,vec2(.22,.37))+.16*oval(rel,vec2(.45,.55)));
 }
 float near=exp(-length(q)*.115);
 vec3 background=mix(vec3(.016,.023,.032),vec3(.93,.94,.934),brightness);
 vec3 floorColor=mix(background, mix(vec3(.061,.08,.105),vec3(.735,.763,.76),brightness),near);
 floorColor*=1.-min(shade,.96);
 vec3 light=vec3(0.);
 if(low.r+high.r>0.){
   light+=low*spot(p-origin[0],axisX[0],axisY[0],axisZ[0],vec4(1,0,0,0));
   light+=low*spot(p-origin[1],axisX[1],axisY[1],axisZ[1],vec4(0,1,0,0));
   light+=high*spot(p-origin[2],axisX[2],axisY[2],axisZ[2],vec4(0,0,1,0));
   light+=high*spot(p-origin[3],axisX[3],axisY[3],axisZ[3],vec4(0,0,0,1));
 }
 vec2 f=vec2(abs(p.x)-mix(.636,.679,facelift),p.z-2.15);
 light+=fog*oval(f-vec2(0.,1.02),vec2(.99,1.29))*smoothstep(-.1,.55,f.y);
 light+=tail*oval(vec2(abs(p.x)-.81,p.z+2.94),vec2(.64,.94))*smoothstep(2.4,2.78,-p.z);
 light+=vec3(1.,.26,.012)*(signals.x*oval(p.xz-vec2(.94,2.36),vec2(.55,.65))+signals.y*oval(p.xz-vec2(-.94,2.36),vec2(.55,.65))+signals.z*oval(vec2(abs(p.x)-.85,p.z+2.8),vec2(.48,.65)));
 vec3 color=1.-(1.-floorColor)*exp(-light);
 gl_FragColor=vec4(color,1.);
}`;
export class Studio{
 constructor(scene,rig){
  this.scene=scene;
  scene.environmentTexture=B.CubeTexture.CreateFromPrefilteredData('public/studio.env',scene);
  scene.environmentTexture.rotationY=.59;
  const hemi=new B.HemisphericLight('Свет студии',new V(.25,1,.1),scene);
  hemi.groundColor=new B.Color3(.39,.4,.4);
  const key=new B.DirectionalLight('Софтбокс',new V(-.44,-1,-.38),scene);
  key.specular=new B.Color3(.14,.14,.14);
  const fill=new B.DirectionalLight('Контровой свет',new V(.7,-.31,.45),scene);
  fill.specular=new B.Color3(.12,.12,.12);
  this.lights=[hemi,key,fill];
  const ground=this.ground=B.MeshBuilder.CreateGround('Студия',{width:400,height:400},scene);
  ground.isPickable=false;
  const m=ground.material=this.floor=new B.ShaderMaterial('Фотометрия',scene,{vertexSource,fragmentSource},{
   attributes:['position'],uniforms:['worldViewProjection','vehicleInverse','origin','axisX','axisY','axisZ','low','high','fog','tail','signals','brightness','wheels','facelift'],samplers:['profile']
  });
  const tex=new B.Texture('public/light.png',scene,true,true,B.Texture.BILINEAR_SAMPLINGMODE);
  tex.wrapU=tex.wrapV=B.Texture.CLAMP_ADDRESSMODE;tex.gammaSpace=false;
  m.setTexture('profile',tex);
  for(const [u,k] of [['origin','position'],['axisX','axisX'],['axisY','axisY'],['axisZ','forward']])
    m.setArray3(u,rig.profiles.flatMap(p=>p[k]));
  this.glows=[];
  const flare=new B.DynamicTexture('Рассеивание',128,scene,false);
  const c=flare.getContext(),g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.09,.75],[.19,.3],[.42,.09],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);flare.hasAlpha=true;flare.update();
  const add=(name,channel,pos,dir,color,size,ver=0,bone='DEF-Body')=>{
   const disk=B.MeshBuilder.CreatePlane(name,{size},scene);
   disk.isPickable=false;disk.billboardMode=B.Mesh.BILLBOARDMODE_ALL;
   const mat=disk.material=new B.StandardMaterial(name,scene);
   mat.disableLighting=true;mat.opacityTexture=flare;mat.alphaMode=B.Engine.ALPHA_ADD;mat.backFaceCulling=false;
   disk.setEnabled(false);disk.alphaIndex=10;
   this.glows.push({disk,channel,point:V.FromArray(pos),dir:V.FromArray(dir),color,ver,bone});
  };
  for(const side of [1,-1]){
   const k=side>0?'L':'R',z=[0,0,1],back=[0,0,-1];
   const orange=[1,.25,.006],red=[1,.008,.003];
   for(const v of [1,2]){
    add('Ближний','low',[.685*side,.763,v===1?2.12:2.08],z,'lowK',.78,v);
    add('Дальний','high',[(v===1?.55:.58)*side,.718,2.13],z,'highK',.94,v);
    add('ПТФ','fog',[(v===1?.63:.68)*side,v===1?.434:.3,2.2],z,'fogK',.56,v);
    add('Габарит','park',[(v===1?.83:.694)*side,v===1?.66:.77,2.09],z,'parkK',.34,v);
   }
   add('Поворотник','front'+k,[side*.827,.769,2.035],[side*.34,0,.94],orange,.51);
   add('Повторитель','side'+k,[side*1,.83,.97],[side,0,0],orange,.22);
   add('Фонарь','rear',[side*.827,.81,-2.548],back,red,.48);
   add('Стоп','brake',[side*.812,.9,-2.55],back,red,.57);
   add('Задняя ПТФ','stopFog',[side*.812,.75,-2.55],back,red,.52);
   add('Задний поворотник','tail'+k,[side*.83,.845,-2.549],back,orange,.49);
   add('Задний ход','reverse',[side*.33,.86,-2.65],back,[.84,.93,1],.41,0,'backDoor_bot');
  }
  add('Верхний стоп','brake',[0,1.706,-2.19],[0,0,-1],[1,.008,.003],.42,0,'backDoor_top');
 }
 apply(s,car){
  const k=s.ambient;
  this.scene.environmentIntensity=.24+k*1.01;
  this.lights.forEach((v,i)=>v.intensity=(.06+.94*k)*[.53,1.24,.65][i]);
  this.scene.clearColor=new B.Color4(.016+.914*k,.023+.917*k,.032+.902*k,1);
  this.floor.setFloat('brightness',k).setFloat('facelift',car.values.version-1);
  this.floor.setColor3('low',kelvin(s.lowK).scale(12*s.low));
  this.floor.setColor3('high',kelvin(s.highK).scale(46*s.high));
  this.floor.setColor3('fog',kelvin(s.fogK).scale(.54*s.fog));
  this.floor.setColor3('tail',new B.Color3(.15*s.rear+.48*s.brake+.42*s.stopFog,0,0).add(new B.Color3(.31,.36,.44).scale(s.reverse)));
  this.floor.setVector3('signals',new V(s.frontL*.33,s.frontR*.33,Math.max(s.tailL,s.tailR)*.22));
  for(const g of this.glows){
   const on=!!s[g.channel]&&(!g.ver||car.values.version===g.ver);
   g.disk.setEnabled(on);
   if(!on)continue;
   g.disk.material.emissiveColor=typeof g.color==='string'?kelvin(s[g.color]):B.Color3.FromArray(g.color);
   g.strength=s[g.channel];
  }
 }
 position(car){
  const body=car.matrix('DEF-Body');
  this.floor.setMatrix('vehicleInverse',body.clone().invert());
  const wheels=[];
  for(const a of ['Ft','Bk'])for(const b of ['L','R']){
   const p=V.TransformCoordinates(new V(b==='L'?.85:-.85,.342,a==='Ft'?1.449:-1.459),car.matrix('DEF-Wheel.'+a+'.'+b));
   wheels.push(p.x,p.y,p.z,1)
  }
  this.floor.setArray4('wheels',wheels);
  for(const g of this.glows)if(g.disk.isEnabled()){
   const mat=car.matrix(g.bone),p=V.TransformCoordinates(g.point,mat);
   g.disk.position.copyFrom(p);
   const v=this.scene.activeCamera.position.subtract(p).normalize();
   g.disk.material.alpha=g.strength*Math.pow(Math.max(0,V.Dot(v,V.TransformNormal(g.dir,mat))),1.75)*.83
  }
 }
}

