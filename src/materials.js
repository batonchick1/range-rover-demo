const B=window.BABYLON,C=B.Color3;
const rgb=(r,g=r,b=r)=>new C(r,g,b);
const mapIds=new Set([1,4,5,8,27,28,29,38,39,40]);
export const lightDefaults={low:0,high:0,park:0,fog:0,frontL:0,frontR:0,sideL:0,sideR:0,rear:0,brake:0,stopFog:0,reverse:0,tailL:0,tailR:0,lowK:6500,highK:6500,parkK:7000,fogK:6500,interior:1,ambient:1,blink:1};
export const paintDefaults={bodyColor:'#0d0e10',matte:0};
export function kelvin(k){
 const t=Math.max(10,k*.01);
 const ch=v=>Math.pow(Math.max(0,Math.min(1,v/255)),2.2);
 return rgb(t<=66?1:ch(329.699*Math.pow(t-60,-.1332)),t<=66?ch(99.471*Math.log(t)-161.12):ch(288.122*Math.pow(t-60,-.0755)),t>=66?1:t<=19?0:ch(138.518*Math.log(t-10)-305.04))
}
export class Finishes{
 constructor(scene,rig){
  this.scene=scene;this.rig=rig;this.cache=new Map();this.textures=new Map();this.lamps=[];
 }
 texture(name,gamma=true,scale=1){
  const key=name+'/'+scale;
  if(!this.textures.has(key)){
   const t=new B.Texture('public/'+name+'.webp',this.scene,false,true,B.Texture.TRILINEAR_SAMPLINGMODE);
   t.gammaSpace=gamma;t.uScale=t.vScale=scale;t.anisotropicFilteringLevel=4;
   this.textures.set(key,t)
  }
  return this.textures.get(key)
 }
 get(id,e){
  const key=id+([14,15,16,19,21,61,62].includes(id)?'/'+e.name:'');
  if(this.cache.has(key))return this.cache.get(key);
  const m=new B.PBRMaterial(this.rig.materials[id],this.scene);
  this.cache.set(key,m);m.backFaceCulling=false;m.twoSidedLighting=true;
  const pbr=(color,metal,rough)=>{m.albedoColor=typeof color==='number'?rgb(color):color;m.metallic=metal;m.roughness=rough};
  const glass=(color,alpha,rough=.13)=>{
   pbr(color,.08,rough);m.alpha=alpha;m.transparencyMode=B.PBRMaterial.PBRMATERIAL_ALPHABLEND;
   m.useRadianceOverAlpha=false;m.useSpecularOverAlpha=true;
  };
  const emit=(channel,color,energy=1)=>this.lamps.push({m,channel,color,energy});
  const copper=rgb(1,.24,.006),red=rgb(1,.004,.002);
  const k=id===6?5:id;
  pbr(.08,.15,.4);
  if(mapIds.has(k)){
   const scale=id===1?6.7:1;
   pbr(id===28?.82:1,1,1);
   m.albedoTexture=this.texture('c'+k,true,scale);
   m.bumpTexture=this.texture('n'+k,false,scale);m.bumpTexture.level=id===28?.12:.35;
   m.metallicTexture=this.texture('r'+k,false,scale);
   m.useRoughnessFromMetallicTextureAlpha=false;m.useRoughnessFromMetallicTextureGreen=true;
   m.useMetallnessFromMetallicTextureBlue=true;
   if(k===28){m.roughness=.68;m.metallic=.94}
  }
  const side=e.left?'L':'R';
  switch(id){
   case 0:pbr(rgb(.052,.049,.048),0,.84);break;
   case 2:pbr(.014,0,.54);m.bumpTexture=this.texture('n2',false,8);m.bumpTexture.level=.2;break;
   case 3:pbr(.012,0,.76);break;
   case 7:pbr(rgb(.44,.45,.46),.92,.26);m.clearCoat.isEnabled=true;m.clearCoat.intensity=.55;m.clearCoat.roughness=.15;break;
   case 9:case 10:glass(rgb(.033,.06,.054),id===9?.58:.214,.09);m.backFaceCulling=true;break;
   case 11:glass(rgb(.17,.24,.21),.19);break;
   case 12:glass(rgb(.56,.65,.63),.64);break;
   case 13:glass(rgb(.19,.235,.245),.12,.08);break;
   case 14:glass(rgb(.32,.33,.32),.34,.23);break;
   case 15:glass(rgb(.6,.11,.0015),.64,.2);emit((e.rear?'tail':'front')+side,copper,1.9);break;
   case 16:glass(rgb(.47,.002,.003),.84,.22);emit('tailMix',red,1.6);break;
   case 17:glass(rgb(.01,.02,.018),.7);m.backFaceCulling=true;break;
   case 18:pbr(.29,.55,.18);emit('fog','fogK',6);break;
   case 19:pbr(.22,.29,.15);emit('park','parkK',4);break;
   case 20:pbr(.34,.43,.11);emit('high','highK',10);break;
   case 21:pbr(copper,.25,.24);emit('front'+side,copper,5);break;
   case 22:pbr(rgb(.54,.44,.28),.92,.23);break;
   case 23:pbr(.041,0,.5);m.bumpTexture=this.texture('n5',false);break;
   case 24:pbr(.071,.49,.28);break;
   case 25:pbr(.8,1,.04);break;
   case 26:case 37:pbr(.016,0,.61);break;
   case 30:pbr(.8,0,.72);break;
   case 31:pbr(rgb(.047,.155,.049),0,.88);break;
   case 32:pbr(.004,0,.92);break;
   case 33:pbr(1,0,.35);m.albedoTexture=this.texture('c33');break;
   case 34:pbr(.64,.3,.19);break;
   case 35:case 36:case 54:case 55:case 56:case 57:case 58:case 59:case 60:{
    const signal=id===56||id===57;
    pbr(1,.06,id<37?.65:.12);
    m.albedoTexture=this.texture(signal?'signal':id===36?'icons':'off');
    m.emissiveTexture=this.texture(signal?'signalOn':'icons');
    if(id===35||id===36){m.albedoTexture.hasAlpha=true;m.useAlphaFromAlbedoTexture=true;m.transparencyMode=B.PBRMaterial.PBRMATERIAL_ALPHATEST}
    const channel=id<37?'interior':id===54?'stopFog':id===55?'brake':id===58?'reverse':'side'+([56,59].includes(id)?'L':'R');
    emit(channel,id===55||id===54?red:signal||id>=59?copper:rgb(1),id<37?1.35:4);
    break
   }
   case 41:pbr(rgb(.109,.079,.071),0,.74);break;
   case 42:case 43:
    pbr(rgb(.004,.0045,.005),.122,.088);m.clearCoat.isEnabled=true;m.clearCoat.intensity=.25;m.clearCoat.roughness=.014;
    m.metallicF0Factor=.95;break;
   case 44:pbr(.055,.96,.29);break;
   case 45:pbr(.84,.98,.34);break;
   case 46:pbr(.014,0,.68);m.bumpTexture=this.texture('n46',false);m.bumpTexture.level=.65;break;
   case 47:pbr(.28,.65,.2);emit('park','parkK',3.3);break;
   case 48:pbr(rgb(.35,.002,.004),.31,.24);emit('rear',red,2.4);break;
   case 49:pbr(rgb(.09,.12,.17),.52,.11);emit('low','lowK',9);break;
   case 50:case 51:case 52:case 53:
    pbr(rgb(.42,.068,.001),.18,.27);emit((id<52?'front':'tail')+(id%2?'R':'L'),copper,4.2);break;
   case 61:glass(rgb(.51,.035,.01),.38,.25);break;
   case 62:
    if(e.rear){
     const top=['lightLod.003','lightLod.009'].includes(e.name);
     glass(rgb(.44,.004,.003),.69,.2);emit(top?'brake':'stopFog',red,2.8)
    }else glass(rgb(.34,.43,.48),.25,.18);
    break;
   case 63:pbr(.24,.84,.35);break
  }
  return m
 }
 apply(s,appearance=paintDefaults){
  for(const {m,channel,color,energy} of this.lamps){
   const v=channel==='tailMix'?s.rear*.25+s.brake+.65*s.stopFog:s[channel];
   m.emissiveColor=(typeof color==='string'?kelvin(s[color]):color).scale(energy*v);
  }
  const color=/^#[0-9a-f]{6}$/i.test(appearance.bodyColor)?appearance.bodyColor:paintDefaults.bodyColor;
  const matte=Math.max(0,Math.min(1,Number(appearance.matte)||0));
  for(const id of [42,43]){
   const m=this.cache.get(String(id));
   if(!m)continue;
   m.albedoColor=C.FromHexString(color).toLinearSpace();
   m.roughness=.088+.812*matte;
   m.clearCoat.intensity=.25*(1-matte);
   m.clearCoat.roughness=.014+.886*matte
  }
 }
}

