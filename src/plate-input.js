export const PLATE_LETTERS='АВЕКМНОРСТУХ';
const aliases={A:'А',B:'В',E:'Е',K:'К',M:'М',H:'Н',O:'О',P:'Р',C:'С',T:'Т',Y:'У',X:'Х'};
export const plateDefaults=()=>({number:'',region:'',style:'classic'});
export function normalizeCharacters(value){
 return [...String(value??'').toUpperCase()].map(c=>aliases[c]||c).join('')
}
export function sanitizeNumber(value){
 let first='',digits='',suffix='';
 for(const c of normalizeCharacters(value)){
  if(!first){if(PLATE_LETTERS.includes(c))first=c;continue}
  if(/[0-9]/.test(c)&&!suffix&&digits.length<3)digits+=c;
  else if(PLATE_LETTERS.includes(c)&&suffix.length<2)suffix+=c
 }
 return first+digits+suffix
}
export function sanitizeRegion(value){return String(value??'').replace(/[^0-9]/g,'').slice(0,3)}
export function pastedPlate(value){
 const normalized=normalizeCharacters(value).replace(/[\s\-·]/g,'');
 const full=new RegExp('^(['+PLATE_LETTERS+'][0-9]{3}['+PLATE_LETTERS+']{2})([0-9]{1,3})$').exec(normalized);
 return full?{number:full[1],region:full[2]}:{number:sanitizeNumber(value),region:null}
}
export function validPlate({number,region}){
 return new RegExp('^['+PLATE_LETTERS+'][0-9]{3}['+PLATE_LETTERS+']{2}$').test(number)&&/^[0-9]{2,3}$/.test(region)
}

// Keep the keyboard's composing text in the DOM while publishing a clean
// preview. Panel refreshes must never replace an active IME draft with state.
export function bindPlateInput(input,{clean,publish,allowed}){
 let composing=false,lastPublished=clean(input.value);
 function commit(){
  const raw=input.value,value=clean(raw);
  if(!composing&&raw!==value){
   const start=clean(raw.slice(0,input.selectionStart??raw.length)).length;
   const end=clean(raw.slice(0,input.selectionEnd??raw.length)).length;
   input.value=value;input.setSelectionRange(start,end)
  }
  lastPublished=value;publish(value)
 }
 function finish(){composing=false;commit()}
 input.addEventListener('compositionstart',()=>{composing=true});
 input.addEventListener('compositionend',finish);
 input.addEventListener('input',e=>{
  if(e.isComposing)composing=true;
  commit()
 });
 input.addEventListener('change',finish);
 input.addEventListener('blur',finish);
 input.addEventListener('beforeinput',e=>{
  if(composing||e.isComposing||!e.cancelable||!e.data||!e.inputType?.startsWith('insert'))return;
  if([...normalizeCharacters(e.data)].every(c=>!allowed.includes(c)))e.preventDefault()
 });
 return {
  finish,
  get composing(){return composing},
  sync(value){
   if(composing&&value===lastPublished)return;
   composing=false;lastPublished=value;
   if(input.value!==value)input.value=value
  }
 }
}

