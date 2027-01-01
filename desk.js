(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const entry=$('entry'), input=$('code'), msg=$('msg'), open=$('open');
  const storageKey = 'course-paper-review:desk:v1';
  const url=new URL(location.href);
  const section = ({water:'water',bio:'bio',dialect:'dialect'})[url.searchParams.get('p')];
  const book = ['water','bio','dialect'].includes(section) ? section : 'library';
  const fragment = new URLSearchParams(url.hash.slice(1));
  const supplied = fragment.get('k');
  if(fragment.has('k')) history.replaceState(null,'',url.pathname+url.search);
  function stored() {try {return sessionStorage.getItem(storageKey)} catch {return null}}
  function clear() {try {sessionStorage.removeItem(storageKey)} catch {}}
  if(url.searchParams.get('lock')==='1'){
    clear();history.replaceState(null,'',url.pathname);
  }
  for(let i=0;i<22;i++){
    const wave=document.createElementNS('http://www.w3.org/2000/svg','use');
    wave.setAttribute('href','#line');wave.setAttribute('transform','translate('+(-i*.72)+' '+(i*3.7-32)+')');
    $('tides').append(wave);
  }
  function retry(text=''){
    msg.textContent=text;msg.className=text?'error':'';
    entry.hidden=false;open.disabled=false;input.value='';
  }
  async function unlock(text){
    let k=text.trim();
    if(k.includes('#')) k=new URLSearchParams(k.slice(k.indexOf('#')+1)).get('k')||'';
    if(!/^[\w-]{43}$/.test(k))return retry('请检查访问码是否完整。');
    if(!window.crypto?.subtle)return retry('请使用支持 Web Crypto 的浏览器，通过 HTTPS 打开网站。');
    open.disabled=true;msg.textContent='正在读取加密文件…';msg.className='';
    let html, loadSheet;
    try {
      const manifest=await fetch('./data/map.json?v=3',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
      if(!manifest.ok)throw Error();
      const files=(await manifest.json()).chunks[book];
      const raw=Uint8Array.from(atob(k.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
      const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
      async function piece(label,path,i){
        if(!/^[a-f0-9]{24}\.bin$/.test(path))throw Error();
        const res=await fetch('./data/'+path,{credentials:'omit',referrerPolicy:'no-referrer'});
        if(!res.ok)throw Error();
        const bytes=new Uint8Array(await res.arrayBuffer());
        if(bytes.length<28)throw Error();
        return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:new TextEncoder().encode('paper-review:v2:'+label+':'+i)},key,bytes.slice(12));
      }
      const waiters = new Map();
      loadSheet = (n,paths)=>{
        if(!waiters.has(n)){
          const promise=Promise.all(paths.map((path,i)=>piece(book+':'+n,path,i)))
            .then(parts=>URL.createObjectURL(new Blob(parts,{type:'image/webp'})))
            .catch(err=>{waiters.delete(n);throw err});
          waiters.set(n,promise);
        }
        return waiters.get(n);
      };
      if(!('DecompressionStream' in window))return retry('请用新版 Edge、Chrome 或 Safari 打开审阅页。');
      let done=0;
      const parts=await Promise.all(files.map(async(path,i)=>{
        const part=await piece(book,path,i);
        msg.textContent='正在载入审阅页　'+(++done)+' / '+files.length;
        return part;
      }));
      const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
      html=await new Response(stream).text();
      if(!/^<!doctype html>/i.test(html.trimStart()))throw Error();
    }catch(err){
      if(err.name==='OperationError'){if(k===stored())clear();return retry('访问码与当前版本不匹配，请使用最新私人链接。')}
      return retry('暂时无法加载审阅文件，请检查网络后重试。');
    }
    try{sessionStorage.setItem(storageKey,k)}catch{}
    input.value='';
    document.open();
    window.loadSheet=loadSheet;
    document.write(html);
    document.close();
  }
  entry.addEventListener('submit',event=>{event.preventDefault();unlock(input.value)});
  addEventListener('pageshow',event=>{if(event.persisted&&!stored())location.reload()});
  const k=supplied||stored();
  if(k)unlock(k);else retry();
})();