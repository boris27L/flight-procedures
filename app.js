"use strict";
const $=id=>document.getElementById(id);
const KEY='flight-procedures-v1';
const initial=()=>({profiles:[{id:'fa50',name:'Dassault Falcon 50',rows:globalThis.FA50_ROWS,position:0}],active:'fa50',theme:'dark',font:19,screen:'viewer'});
let state,storageOK=true;
try{const raw=localStorage.getItem(KEY);state=raw?JSON.parse(raw):initial();if(!Array.isArray(state.profiles))throw Error('Invalid local data');}
catch(e){storageOK=false;state=initial()}
let active=()=>state.profiles.find(p=>p.id===state.active);
let screen=state.screen==='library'||!active()?'library':'viewer',updateID=null,deleteID=null,noticeTimer;
const sectionHues={'OUTSIDE':210,'MIP':155,'CONTROLS':4,'OVERHEAD':204,'SIDE PNL':275,'PEDESTAL':34,'EFB':65};
function sectionColor(s){let hue=sectionHues[s];if(hue===undefined){let hash=0;for(let i=0;i<s.length;i++)hash=(hash*31+s.charCodeAt(i))>>>0;hue=hash%360}return state.theme==='light'?'hsl('+hue+' 65% 32%)':'hsl('+hue+' 78% 76%)'}
function tell(msg){$('notice').textContent=msg;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,5000)}
function persist(){state.screen=screen;try{localStorage.setItem(KEY,JSON.stringify(state));storageOK=true;return true}catch{storageOK=false;tell('Storage unavailable. Changes may not survive closing the app.');return false}}
function element(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function button(txt,cls,cb){let b=element('button',cls,txt);b.type='button';b.addEventListener('click',cb);return b}
function applySettings(){document.documentElement.dataset.theme=state.theme==='light'?'light':'dark';document.documentElement.style.setProperty('--font',(Number(state.font)||19)+'px');$('theme').value=state.theme;$('font').value=state.font;$('sizeValue').textContent=state.font+' px';document.querySelector('meta[name=theme-color]').content=state.theme==='light'?'#f4f7fa':'#111a24'}
function show(view){screen=view;if(!active()&&screen==='viewer')screen='library';$('library').hidden=screen!=='library';$('viewer').hidden=screen!=='viewer';if(screen==='viewer')renderViewer();else renderLibrary();persist()}
function phases(){return FPCSV.groupPhases(active().rows)}
function go(n){const p=active();if(!p)return;const ps=phases();p.position=Math.max(0,Math.min(ps.length-1,n));renderViewer();persist()}
function renderViewer(resetScroll=true){const p=active();if(!p)return;const ps=phases();p.position=Math.max(0,Math.min(ps.length-1,p.position||0));const i=p.position;const phase=ps[i];$('aircraftName').textContent=p.name;$('phaseTitle').textContent=phase.name;$('phaseCount').textContent=(i+1)+' / '+ps.length;$('prev').disabled=i===0;$('next').disabled=i===ps.length-1;$('nextText').textContent=i===ps.length-1?'End of procedures':'Next: '+ps[i+1].name;
 const content=$('procedure'),scroll=content.scrollTop;content.replaceChildren();let g,previous;
 for(const [section,item,action] of phase.items){
  if(!g||section!==previous){g=element('section','procedure-group');if(section){const h=element('div','section',section);h.style.setProperty('--section-color',sectionColor(section));g.append(h)}content.append(g);previous=section}
  const row=element('div','itemrow'+(!action?' single':''));row.append(element('div','item',item));if(action)row.append(element('div','action',action));g.append(row);
 }
 content.scrollTop=resetScroll?0:scroll;
}
function renderLibrary(){const list=$('aircraftList');list.replaceChildren();if(!state.profiles.length)list.append(element('p','hint','No aircraft yet. Import a CSV to get started.'));
 for(const p of state.profiles){
 const card=element('article','aircraftcard'),open=button(p.name,'openprofile',()=>{state.active=p.id;show('viewer')});open.append(element('small','',FPCSV.groupPhases(p.rows).length+' flight phases · '+p.rows.length+' items'));card.append(open);
 const tools=element('div','tools');tools.append(button('Update','',()=>openImport(p.id)),button('Delete','danger',()=>{deleteID=p.id;$('deleteText').textContent='Remove '+p.name+' from this device? Your original CSV file is not affected.';$('deleteDialog').showModal()}));card.append(tools);list.append(card);
 }}
function openImport(id=null){updateID=id;$('importForm').reset();$('importError').textContent='';$('importTitle').textContent=id?'Update aircraft':'Import aircraft';$('confirmImport').textContent=id?'Update':'Import';$('profileName').value=id?state.profiles.find(p=>p.id===id).name:'';$('importDialog').showModal()}
$('file').addEventListener('change',()=>{if(!updateID&&$('file').files[0]&&!$('profileName').value)$('profileName').value=$('file').files[0].name.replace(/\.csv$/i,'')});
$('importForm').addEventListener('submit',async e=>{e.preventDefault();const f=$('file').files[0],name=$('profileName').value.trim();const submit=$('confirmImport');if(!f||!name)return;submit.disabled=true;$('importError').textContent='';
 try{if(f.size>5*1024*1024)throw Error('CSV exceeds the 5 MB limit.');const rows=FPCSV.parseCSV(FPCSV.decodeCSV(await f.arrayBuffer()));const existing=state.profiles.find(p=>p.id===updateID);if(!existing&&state.profiles.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('An aircraft with this name exists. Use Update in the library.');if(existing&&state.profiles.some(p=>p.id!==existing.id&&p.name.toLowerCase()===name.toLowerCase()))throw Error('That name is already in use.');
 const previous=JSON.stringify(state);if(existing){const old=FPCSV.groupPhases(existing.rows)[existing.position]?.name;existing.name=name;existing.rows=rows;existing.position=Math.max(0,FPCSV.groupPhases(rows).findIndex(p=>p.name===old));}else{state.profiles.push({id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2),name,rows,position:0})}
 if(!persist()){state=JSON.parse(previous);throw Error('Could not save this aircraft locally. No changes were made.')}
 $('importDialog').close();renderLibrary();tell(name+' saved · '+rows.length+' items');
 }catch(err){$('importError').textContent=err.message}finally{submit.disabled=false}
});
$('confirmDelete').addEventListener('click',()=>{const previous=JSON.stringify(state);state.profiles=state.profiles.filter(p=>p.id!==deleteID);if(state.active===deleteID)state.active=state.profiles[0]?.id||null;if(!persist()){state=JSON.parse(previous);return}$('deleteDialog').close();renderLibrary();tell('Aircraft deleted')});
$('libraryBtn').addEventListener('click',()=>show('library'));$('importBtn').addEventListener('click',()=>openImport());
$('settingsBtn').addEventListener('click',()=>$('settings').showModal());$('prev').addEventListener('click',()=>go(active().position-1));$('next').addEventListener('click',()=>go(active().position+1));
$('phaseBtn').addEventListener('click',()=>{const list=$('phaseList');list.replaceChildren();phases().forEach((p,i)=>{const b=button(p.name,i===active().position?'current':'',()=>{go(i);$('phases').close()});b.append(element('span','hint',String(i+1).padStart(2,'0')));list.append(b)});$('phases').showModal();list.querySelector('.current')?.scrollIntoView({block:'nearest'})});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
$('theme').addEventListener('change',e=>{state.theme=e.target.value;applySettings();if(screen==='viewer')renderViewer(false);persist()});
$('font').addEventListener('input',e=>{state.font=+e.target.value;applySettings();persist()});
document.addEventListener('keydown',e=>{if(screen!=='viewer'||document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'){e.preventDefault();go(active().position+1)}if(e.key==='ArrowLeft'){e.preventDefault();go(active().position-1)}});
let touch=null;$('procedure').addEventListener('touchstart',e=>{if(e.touches.length===1)touch={x:e.touches[0].clientX,y:e.touches[0].clientY};else touch=null},{passive:true});$('procedure').addEventListener('touchcancel',()=>touch=null,{passive:true});$('procedure').addEventListener('touchend',e=>{if(!touch)return;const pt=e.changedTouches[0],dx=pt.clientX-touch.x,dy=pt.clientY-touch.y;touch=null;if(Math.abs(dx)>75&&Math.abs(dx)>Math.abs(dy)*1.8)go(active().position+(dx<0?1:-1))},{passive:true});
applySettings();show(screen);
let offline=$('offlineState');if(!('serviceWorker'in navigator)||!isSecureContext||location.protocol==='file:'){offline.textContent='Offline installation requires HTTPS or localhost.'}else{offline.textContent='Preparing offline access…';navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offline.textContent='Offline cache ready.'}).catch(()=>{offline.textContent='Offline cache unavailable. Access via HTTPS and reload.'})}
