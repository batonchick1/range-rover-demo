import {PLATE_LETTERS,plateDefaults,sanitizeNumber,sanitizeRegion,pastedPlate,validPlate,bindPlateInput} from './plate-input.js?v=e060195f260a';
const $=s=>document.querySelector(s);
const paths={
 night:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
 sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 home:'M9 3H4v5m11-5h5v5M4 16v5h5m6 0h5v-5M8 12a4 4 0 1 1 8 0 4 4 0 1 1-8 0',
 reset:'M3 11a9 9 0 1 1 2 7M3 5v6h6',
 expand:'M3 4h18v16H3zM15 4v16m-8-9 3 2-3 2',
 move:'M3 7h3m4 0h11M3 17h11m4 0h3M6 4v6h4V4ZM14 14v6h4v-6Z',
 light:'M4 8q9-6 9 4t-9 4Zm12 0 5-2m-5 5 5-1m-5 4 5 1m-5 2 5 2',
 trim:'m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5',
 orbit:'M9 6C1 7 0 15 9 17l-3-4m3 4-5 1m11-12c9 2 8 10-1 11m1-11 3 4m-3-4 5-1',
 front:'M3 12l3-6h12l3 6v6H3ZM3 12h18M6 15h2m8 0h2M5 18v2m14-2v2',
 side:'M2 16V9l3-3h10l4 4 3 1v5h-3m-4 0H9m-4 0H2m7 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0m10 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0M4 10h14m-7-4v4',
 back:'M4 18V8l2-3h12l2 3v10ZM4 12h16M6 14v2m12-2v2M9 15h6M5 18v2m14-2v2',
 cabin:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M3 11l6 2 3 8 3-8 6-2m-12 1a3 3 0 0 1 6 0',
 beam:'M3 18h18M6 14l3-9m9 9-3-9m-3 0v2m0 3v2'
};
const svg=n=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[n]+'"/></svg>';
function add(tag,p,cls='',txt=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=txt;p.append(e);return e
}
function button(p,text,fn,icon){
 const b=add('button',p,'',text);b.type='button';b.onclick=fn;
 if(icon)b.insertAdjacentHTML('afterbegin',svg(icon));return b
}
export function makePanel(api){
 const {car,lighting,appearance,set,look,reset,toggle,select}=api;
 const updates=[],names={},tabs=[],views=[];
 const compact=matchMedia('(max-width:760px), (max-width:1000px) and (max-height:540px)');
 function btnState(b,state){b.classList.toggle('active',state);b.setAttribute('aria-pressed',String(state))}
 function tab(title,icon){
  const group=add('section',$('#panels'));
  const b=button($('#tabs'),title,()=>{
   for(const t of tabs){t.group.hidden=t.group!==group;btnState(t.b,t.b===b)}
   if(compact.matches){
    const scroll=$('#panelScroll');
    scroll.scrollTop=Math.min(scroll.scrollTop,$('#panels').offsetTop-$('#tabs').offsetHeight)
   }else $('#panels').scrollTop=0
  },icon);
  tabs.push({b,group});return group
 }
 function fold(parent,title,open=false){
  const group=add('details',parent);group.open=open;add('summary',group,'',title);return group
 }
 function val(id){return id in lighting?lighting[id]:id in appearance?appearance[id]:car.values[id]}
 function row(parent,id,title,unit='%',min,max){
  names[id]=title;
  const r=add('div',parent,'row');
  const label=button(r,title,()=>toggle(id));
  label.title='Нажмите для переключения';
  const c=car.controls[id];min=min??c?.start??0;max=max??c?.end??1;
  const input=add('input',r);input.type='range';input.min=0;input.max=1000;input.step=1;input.setAttribute('aria-label',title);
  const output=add('output',r);
  input.oninput=()=>set(id,min+(max-min)*input.value/1000);
  r.onmouseenter=()=>select(id);r.onmouseleave=()=>select(null);
  let previous;
  updates.push(()=>{
   const value=val(id);
   if(previous===value)return;
   previous=value;
   const t=(value-min)/(max-min);input.value=Math.round(t*1000);
   input.style.setProperty('--v',100*t+'%');
   output.textContent=unit==='°'?Math.round((min<0?value:Math.abs(value))*180/Math.PI)+'°':unit==='K'?Math.round(value)+'К':unit==='см'?+(value*100).toFixed(1)+' см':unit==='×'?value.toFixed(2)+'×':Math.round((min<0?value/max:t)*100)+'%';
   input.setAttribute('aria-valuetext',output.textContent)
  })
 }
 function check(p,id,title){
  const l=add('label',p,'switch',title),i=add('input',l);i.type='checkbox';i.onchange=()=>set(id,+i.checked);updates.push(()=>i.checked=!!val(id))
 }
 function choose(p,id,title,items){
  const l=add('label',p,'choose',title),s=add('select',l);
  for(const [k,v] of Object.entries(items)){const o=add('option',s,'',v);o.value=k}
  s.onchange=()=>set(id,+s.value);updates.push(()=>s.value=val(id))
 }
 const version=$('#version');
 for(const [v,label] of [[1,'Дорестайлинг'],[2,'Рестайлинг']]){
  const b=button(version,label,()=>set('version',v));updates.push(()=>btnState(b,val('version')===v))
 }
 const plate=api.plateState,editor=$('#plateEditor');
 editor.open=!compact.matches;
 compact.addEventListener('change',()=>editor.open=!compact.matches);
 const plateHeading=add('summary',editor,'plate-heading');
 add('h2',plateHeading,'','Ваш госномер');
 const platePreview=add('span',plateHeading,'plate-preview','Добавить');
 const removePlate=button(plateHeading,'Удалить',()=>api.setPlate(plateDefaults()));
 removePlate.addEventListener('click',e=>e.stopPropagation());
 removePlate.setAttribute('aria-label','Удалить номер');removePlate.title='Убрать оба номера и рамки';
 const fields=add('div',editor,'plate-fields');
 const number=add('input',fields,'plate-number');
 number.type='text';number.placeholder='А123ВС';number.autocomplete='off';number.spellcheck=false;
 number.setAttribute('aria-label','Номер без региона');number.setAttribute('autocapitalize','characters');
 number.setAttribute('autocorrect','off');number.setAttribute('enterkeyhint','next');
 number.pattern='['+PLATE_LETTERS+'][0-9]{3}['+PLATE_LETTERS+']{2}';
 number.title='Буква, три цифры, две буквы. Допустимы '+PLATE_LETTERS.split('').join(' ');
 const regionField=add('label',fields,'plate-region');
 add('span',regionField,'','РЕГИОН');
 const region=add('input',regionField);
 region.type='text';region.inputMode='numeric';region.placeholder='777';region.autocomplete='off';region.spellcheck=false;
 region.setAttribute('aria-label','Регион');region.title='Две или три цифры';
 region.setAttribute('autocorrect','off');region.setAttribute('enterkeyhint','done');
 region.setAttribute('autocapitalize','off');region.pattern='[0-9]{2,3}';
 // Limit committed values in the sanitizer, not with native maxlength: IMEs
 // may temporarily include spaces or uncommitted characters in a candidate.
 const numberInput=bindPlateInput(number,{clean:sanitizeNumber,allowed:PLATE_LETTERS+'0123456789',publish:value=>api.setPlate({number:value})});
 const regionInput=bindPlateInput(region,{clean:sanitizeRegion,allowed:'0123456789',publish:value=>api.setPlate({region:value})});
 number.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&!numberInput.composing){e.preventDefault();numberInput.finish();region.focus()}
 });
 region.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&!regionInput.composing){e.preventDefault();region.blur()}
 });
 number.onpaste=e=>{
  const text=e.clipboardData?.getData('text');
  if(!text)return;
  const parsed=pastedPlate(text);
  if(parsed.region!==null){
   e.preventDefault();api.setPlate(parsed);
   region.focus();region.setSelectionRange(region.value.length,region.value.length)
  }
 };
 const plateStyles=add('div',editor,'plate-options');
 const classic=button(plateStyles,'Классический',()=>api.setPlate({style:'classic'}));
 const bold=button(plateStyles,'Жирный',()=>api.setPlate({style:'bold'}));
 classic.title='Обычное начертание с флагом РФ';bold.title='Жирное начертание без флага';
 const feedback=add('p',editor,'plate-feedback','Буквы А В Е К М Н О Р С Т У Х');
 feedback.setAttribute('aria-live','polite');
 // Opt-in diagnostics for an actual phone. No data leaves the page.
 if(new URLSearchParams(location.search).has('plateDebug')){
  const events=[],started=performance.now();
  const info=add('p',editor,'plate-feedback','Проверка ввода · версия '+document.documentElement.dataset.build);
  const report=add('textarea',editor,'plate-report');report.readOnly=true;report.hidden=true;report.rows=6;
  report.setAttribute('aria-label','Отчёт о вводе номера');
  for(const [field,input] of [['number',number],['region',region]]){
   for(const type of ['beforeinput','input','compositionstart','compositionend','change','blur']){
    input.addEventListener(type,e=>{
     events.push({ms:Math.round(performance.now()-started),field,type,inputType:e.inputType,data:e.data,composing:e.isComposing,raw:input.value,state:{...plate}});
     if(events.length>80)events.shift()
    },true)
   }
  }
  button(editor,'Скопировать отчёт ввода',async()=>{
   const data={build:document.documentElement.dataset.build,browser:navigator.userAgent,number:number.value,region:region.value,numberCodes:[...number.value].map(c=>c+' U+'+c.codePointAt(0).toString(16)),state:{...plate},events};
   report.value=JSON.stringify(data,null,2);report.hidden=false;
   try{await navigator.clipboard.writeText(report.value);info.textContent='Отчёт скопирован'}catch{info.textContent='Отчёт ниже — его можно выделить и скопировать'}
  }).className='plate-debug-copy'
 }
 updates.push(()=>{
  numberInput.sync(plate.number);
  regionInput.sync(plate.region);
  const valid=validPlate(plate);
  platePreview.textContent=plate.number?plate.number+(plate.region?' · '+plate.region:''):'Добавить';
  editor.classList.toggle('has-plate',valid);
  removePlate.disabled=!plate.number&&!plate.region;
  btnState(classic,plate.style==='classic');btnState(bold,plate.style==='bold');
  const text=valid?'Номер установлен спереди и сзади':!plate.number&&!plate.region?'Буквы А В Е К М Н О Р С Т У Х':plate.number.length!==6?'Формат номера · А123ВС':plate.region.length<2?'Регион · две или три цифры':'Проверьте номер · А123ВС';
  if(feedback.textContent!==text)feedback.textContent=text
 });
 const move=tab('Механика','move'),light=tab('Свет','light'),trim=tab('Облик','trim');
 const doors=fold(move,'Двери и багажник',true);
 const sides={'F.L':'Передняя левая','F.R':'Передняя правая','R.L':'Задняя левая','R.R':'Задняя правая'};
 for(const [id,title] of Object.entries(sides))row(doors,'door.'+id,title,'°');
 row(doors,'hood','Капот','°');row(doors,'upper','Верхняя створка','°');row(doors,'lower','Нижняя створка','°');
 const quick=add('div',doors,'quick');
 const hinges=Object.keys(car.controls).filter(k=>k.startsWith('door.')||['upper','lower','hood'].includes(k));
 button(quick,'Открыть всё',()=>hinges.forEach(k=>toggle(k,true)));
 button(quick,'Закрыть всё',()=>hinges.forEach(k=>toggle(k,false)));
 const glass=fold(move,'Стёкла и крыша',true);
 for(const [id,title] of Object.entries(sides)){
  row(glass,'glass.'+id,title.replace('няя','нее').replace('левая','левое').replace('правая','правое'));
  names['glass.'+id]='Стекло · '+title.toLowerCase()
 }
 row(glass,'roof','Люк');row(glass,'shade','Шторка люка');
 const wiper=fold(move,'Стеклоочистители',true);
 row(wiper,'wipers','Дворники');check(wiper,'autoWipe','Непрерывная работа');
 const seats=fold(move,'Салон');
 button(add('div',seats,'quick'),'За руль',()=>look('cabin'),'cabin');
 for(const [id,title] of [['L','Водитель'],['R','Пассажир']]){
  add('p',seats,'note',title);
  row(seats,'seat.'+id,'Положение','см');row(seats,'back.'+id,'Наклон спинки','°');row(seats,'head.'+id,'Высота спинки','см')
 }
 row(seats,'mirrorX','Поворот зеркала','°');row(seats,'mirrorY','Наклон зеркала','°');
 row(seats,'wheel','Руль','°');row(seats,'speedometr','Спидометр');row(seats,'tahometr','Тахометр');
 const wheels=fold(move,'Поворот колёс',true);
 row(wheels,'steer','Угол поворота');
 add('p',move,'note','Потяните за кузов и отпустите, чтобы проверить подвеску. Клик по детали переключает крайние положения. Правой кнопкой можно вращать камеру поверх автомобиля.');
 const studio=fold(light,'Освещение',true);
 row(studio,'ambient','Свет студии');row(studio,'interior','Подсветка салона');
 const preview=add('div',studio,'quick');
 const previewButton=button(preview,'Ночной обзор фар',()=>api.night(true),'beam');
 const front=fold(light,'Передняя оптика',true);
 for(const [id,title] of [['low','Ближний свет'],['high','Дальний свет'],['park','Габариты'],['fog','Противотуманные']])row(front,id,title);
 const rear=fold(light,'Задняя оптика',true);
 for(const [id,title] of [['rear','Габариты сзади'],['brake','Стоп-сигналы'],['reverse','Задний ход'],['stopFog','Задние ПТФ']])row(rear,id,title);
 const turn=fold(light,'Поворотники',true);
 const signals=add('div',turn,'quick');
 for(const [key,title] of [['L','Левые'],['LR','Аварийка'],['R','Правые']]){
  const ids=['front','side','tail'].flatMap(k=>[...key].map(s=>k+s));
  const b=button(signals,title,()=>{const on=ids.every(k=>val(k)>0);for(const k of ids)set(k,on?0:1)});
  updates.push(()=>btnState(b,ids.every(k=>val(k)>0)))
 }
 check(turn,'blink','Мигание');
 for(const [id,title] of [['front','В фаре'],['side','В крыле'],['tail','Сзади']])for(const s of ['L','R'])row(turn,id+s,title+(s==='L'?' слева':' справа'));
 const kelvin=fold(light,'Температура света');
 for(const [id,title] of [['low','Ближний'],['high','Дальний'],['park','Габариты'],['fog','ПТФ']])row(kelvin,id+'K',title,'K',0,10000);
 add('p',light,'note','Нажмите на название, чтобы включить или выключить свет. Ползунком регулируется яркость.');
 const paint=fold(trim,'Цвет и покрытие',true);
 const colorLabel=add('label',paint,'choose','Цвет кузова'),color=add('input',colorLabel,'paint-color');
 color.type='color';color.setAttribute('aria-label','Цвет кузова');
 color.oninput=()=>set('bodyColor',color.value);
 updates.push(()=>{if(color.value!==appearance.bodyColor)color.value=appearance.bodyColor});
 const colors=add('div',paint,'paint-swatches');
 for(const [label,hex] of [['Чёрный','#0d0e10'],['Белый','#e2e4df'],['Серебристый','#858e95'],['Красный','#971b28'],['Зелёный','#254e3b'],['Синий','#253e69']]){
  const b=button(colors,'',()=>set('bodyColor',hex));
  b.style.setProperty('--swatch',hex);b.title=label;b.setAttribute('aria-label',label);
  updates.push(()=>btnState(b,appearance.bodyColor===hex))
 }
 row(paint,'matte','Матовость');
 const ends=add('div',paint,'range-ends');
 add('span',ends,'','Глянец');add('span',ends,'','Матовый');
 const options=fold(trim,'Комплектация',true);
 choose(options,'engine','Двигатель',{0:'Снять',1:'Дизель 3.0',2:'Вариант 2',3:'Вариант 3'});
 choose(options,'rim','Диски',{0:'Снять',1:'Диски 01',2:'Диски 02',3:'Диски 03',4:'Диски 04'});
 button(add('div',trim,'quick'),'Исходное состояние',reset,'reset');
 for(const [id,label] of [['orbit','Обзор'],['front','Спереди'],['side','Сбоку'],['back','Сзади'],['cabin','Салон'],['beam','Фары']]){
  const b=button($('#views'),label,()=>look(id),id);views.push({b,id})
 }
 for(const id of ['night','expand','home'])$('#'+id).innerHTML=svg(id);
 $('#reset').insertAdjacentHTML('afterbegin',svg('reset'));
 $('#reset').onclick=reset;
 $('#quickReset').innerHTML=svg('reset');$('#quickReset').onclick=reset;
 $('#home').onclick=()=>look('orbit');
 $('#expand').onclick=()=>{const flag=document.body.classList.toggle('wide');$('#expand').setAttribute('aria-label',flag?'Показать панель':'Скрыть панель')};
 $('#night').onclick=()=>api.night(false);
 $('#daylight').onclick=api.day;
 $('#daylight').insertAdjacentHTML('afterbegin',svg('sun'));
 tabs[0].b.click();
 const active=id=>{for(const t of views)btnState(t.b,t.id===id)};
 const update=()=>{
  for(const fn of updates)fn();
  const dark=lighting.ambient<.45;
  const activePreview=api.previewing();
  $('#daylight').hidden=!dark&&!activePreview;
  if(previewButton.dataset.active!==String(activePreview)){
   previewButton.dataset.active=String(activePreview);
   previewButton.innerHTML=activePreview?svg('sun')+'Выйти из ночного обзора':svg('beam')+'Ночной обзор фар';
   btnState(previewButton,activePreview)
  }
  if(document.body.classList.contains('night')!==dark){
   document.body.classList.toggle('night',dark);
   $('#night').innerHTML=svg(dark?'sun':'night');$('#night').setAttribute('aria-pressed',String(dark));
   $('#night').title=dark?'Вернуться к дневному виду':'Ночное освещение';
   $('#night').setAttribute('aria-label',$('#night').title)
  }
 };
 update();active('orbit');
 return {names:{...names,body:'Кузов · подвеска',low:'Ближний свет',rear:'Задние габариты'},update,active}
}
