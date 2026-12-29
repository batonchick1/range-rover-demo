// Load the engine as a compressed asset on static hosts, including GitHub Pages.
async function start(){
 if(location.protocol==='file:')return;
 if(!window.DecompressionStream)throw Error('Для просмотра нужен современный браузер с поддержкой gzip.');
 const response=await fetch('vendor/babylon.js.gz');
 if(!response.ok)throw Error('Не удалось загрузить движок • '+response.status);
 let bytes=await response.arrayBuffer();
 if(new Uint8Array(bytes)[0]===31){
  bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 }
 const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
 try{
  await new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src=url;script.onload=resolve;script.onerror=()=>reject(Error('Не удалось запустить движок'));
   document.head.append(script)
  });
 }finally{URL.revokeObjectURL(url)}
 await import('./app.js?v=e060195f260a')
}
start().catch(error=>{
 const loader=document.querySelector('#loading');
 loader.hidden=false;loader.querySelector('span').textContent=error.message;
 console.error(error)
});

