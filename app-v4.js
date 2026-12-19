'use strict';
// Almacenamiento separado del proyecto Estación Go.
const KEY='go_individual_envios_v1', $=s=>document.querySelector(s);
const PALETTES=['green','blue','purple','red','orange','pink','teal'];
const validPalette=value=>PALETTES.includes(value)?value:'green';
const fresh=()=>({version:1,orders:[],theme:'dark',palette:'green'});
let db;try{db=JSON.parse(localStorage.getItem(KEY))||fresh();if(!Array.isArray(db.orders))throw Error('Datos inválidos')}catch{db=fresh()}
let editOrder=null;
const localDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=()=>localDay(new Date());
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n||0).toLocaleString('es-MX',{style:'currency',currency:'MXN'});
const hora12 = valor => {
  const m = String(valor ?? '').match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return String(valor ?? '');
  const h=Number(m[1]),min=m[2];
  if(h>23 || Number(min)>59) return String(valor);
  return String(h%12 || 12)+':'+min+(h<12?' a. m.':' p. m.');
};

let noticeTimer;
const notify=t=>{
  const settings=$('#settings-dialog'),status=$('#settings-status');
  if(settings?.open&&status){clearTimeout(noticeTimer);status.textContent=t;status.hidden=false;noticeTimer=setTimeout(()=>{status.hidden=true},5000);return}
  const e=$('#toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),3500)
};
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));return true}catch{notify('Sin espacio para guardar. Exporta un respaldo.');return false}}
function commit(change){const old=JSON.stringify(db);change();if(!save()){db=JSON.parse(old);render();return false}render();return true}
function id(){return globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`}
function startWeek(day){let d=new Date(day+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return localDay(d)}
const periodItems=(items,day,period)=>items.filter(x=>period==='day'?x.date===day:period==='month'?x.date.slice(0,7)===day.slice(0,7):x.date>=startWeek(day)&&x.date<=localDay(new Date(new Date(startWeek(day)+'T12:00:00').getTime()+6*86400000)));
const sum=(items,field)=>items.reduce((a,x)=>a+Number(x[field]||0),0);
const countOrders=items=>items.reduce((a,x)=>a+(Number.isInteger(Number(x.count))&&Number(x.count)>0?Number(x.count):1),0);
function cards(items,date){let day=periodItems(items,date,'day'),week=periodItems(items,date,'week'),month=periodItems(items,date,'month');const box=(label,value,wide=false)=>`<div class="card${wide?' wide':''}"><small>${label}</small><strong>${value}</strong></div>`;return box('Ganancia del día',money(sum(day,'amount')+sum(day,'tip')),true)+box('Ganancia del día sin propinas',money(sum(day,'amount')),true)+box('Pedidos del día',countOrders(day))+box('Propinas del día',money(sum(day,'tip')))+box('Ganancia semanal',money(sum(week,'amount')+sum(week,'tip')))+box('Pedidos de la semana',countOrders(week))+box('Ganancia mensual',money(sum(month,'amount')+sum(month,'tip')))+box('Pedidos del mes',countOrders(month))}
function listOrders(items){const target=$('#mine-orders');if(!items.length){target.innerHTML='<p class="empty">No hay pedidos registrados en este día.</p>';return}target.innerHTML=items.slice().sort((a,b)=>(b.date+'T'+b.time).localeCompare(a.date+'T'+a.time)).map(o=>`<article class="entry"><div><strong>${safe(o.business||'Envío')}</strong><small>${safe(o.date)} · ${safe(hora12(o.time))} · ${Number(o.count)||1} pedido${Number(o.count)===1||!o.count?'':'s'} · Envío ${money(o.amount)} · Propina ${money(o.tip)}</small></div><div><div class="price">${money(o.amount+o.tip)}</div><div class="actions"><button data-edit="${safe(o.id)}">Editar</button><button data-delete="${safe(o.id)}">Borrar</button></div></div></article>`).join('')}
function renderAppearance(){
  const theme=db.theme==='light'?'light':'dark',palette=validPalette(db.palette);
  document.body.classList.toggle('light',theme==='light');
  document.body.dataset.palette=palette;
  document.querySelector('meta[name="theme-color"]').setAttribute('content',theme==='light'?'#f1f5f9':'#0f172a');
  document.querySelectorAll('[data-theme-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeChoice===theme)));
  document.querySelectorAll('[data-palette-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.paletteChoice===palette)));
}
function render(){renderAppearance();const date=$('#mine-date').value||today();$('#mine-stats').innerHTML=cards(db.orders,date);listOrders(db.orders.filter(x=>x.date===date))}
function openOrder(order=null){editOrder=order?.id||null;$('#order-heading').textContent=order?'Editar envío':'Nuevo envío';$('#order-business').value=order?.business||'';$('#order-amount').value=order?.amount??'';$('#order-tip').value=order?.tip??'';$('#order-date').value=order?.date||today();$('#order-count').value=order?.count||1;preview();$('#order-dialog').showModal()}
function preview(){let amount=Number($('#order-amount').value)||0,tip=Number($('#order-tip').value)||0,count=Number($('#order-count').value)||1;$('#order-preview').textContent='Total del viaje: '+money(amount+tip)+' · '+count+' pedido'+(count===1?'':'s')}
$('#order-form').addEventListener('submit',e=>{e.preventDefault();const amount=Number($('#order-amount').value),tip=Number($('#order-tip').value||0),count=Number($('#order-count').value),date=$('#order-date').value,time=editOrder?(db.orders.find(x=>x.id===editOrder)?.time||new Date().toTimeString().slice(0,5)):new Date().toTimeString().slice(0,5);if(!Number.isFinite(amount)||!Number.isFinite(tip)||amount<0||tip<0||!Number.isInteger(count)||count<1||count>100||!date)return notify('Revisa los montos y la fecha.');const record={id:editOrder||id(),amount,tip,count,business:$('#order-business').value.trim(),date,time};if(commit(()=>{if(editOrder){const idx=db.orders.findIndex(x=>x.id===editOrder);if(idx>=0)db.orders[idx]=record}else db.orders.push(record)})){$('#order-dialog').close();notify('Envío guardado')}});
for(const field of ['amount','tip','count'])$('#order-'+field).addEventListener('input',preview);
$('#add-mine').onclick=()=>openOrder();$('#mine-date').value=today();$('#mine-date').addEventListener('change',render);$('#mine-today').onclick=()=>{$('#mine-date').value=today();render()};document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.addEventListener('click',e=>{const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-delete]');if(edit){let o=db.orders.find(x=>x.id===edit.dataset.edit);if(o)openOrder(o)}if(del){let o=db.orders.find(x=>x.id===del.dataset.delete);if(o&&confirm('¿Eliminar este pedido definitivamente?'))commit(()=>db.orders=db.orders.filter(x=>x.id!==o.id))}});
$('#settings-open').onclick=()=>{$('#settings-status').hidden=true;$('#settings-dialog').showModal()};
document.querySelectorAll('[data-theme-choice]').forEach(b=>b.onclick=()=>commit(()=>{db.theme=b.dataset.themeChoice}));
document.querySelectorAll('[data-palette-choice]').forEach(b=>b.onclick=()=>{const palette=b.dataset.paletteChoice;if(PALETTES.includes(palette))commit(()=>{db.palette=palette})});
$('#reset-all-data').onclick=()=>{
  if(!confirm('¿Reiniciar todos los datos de Go Individual? Se borrarán permanentemente todos los envíos, propinas y ganancias del historial. Se conservarán el tema y el color. Si necesitas recuperar los datos más adelante, exporta primero un respaldo.'))return;
  if(commit(()=>{db.orders=[]})){
    editOrder=null;
    $('#mine-date').value=today();
    render();
    $('#settings-dialog').close();
    notify('Datos reiniciados');
  }
};
$('#export').onclick=()=>{const file=new Blob([JSON.stringify({...db,app:'go-individual',exportedAt:new Date().toISOString()},null,2)],{type:'application/json'}),url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download='go-individual-respaldo-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)};
$('#import').onclick=()=>$('#import-file').click();$('#import-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const d=JSON.parse(await file.text());if(d.version!==1||!Array.isArray(d.orders)||d.orders.some(o=>typeof o.id!=='string'||typeof o.amount!=='number'||!Number.isFinite(o.amount)||typeof o.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(o.date)))throw Error('Formato incorrecto');if(!confirm('Importar reemplazará TODOS los datos actuales de Go Individual. ¿Continuar?'))return;if(commit(()=>{db={version:1,orders:d.orders.filter(o=>!o.riderId),theme:d.theme==='light'?'light':'dark',palette:validPalette(d.palette)}}))notify('Respaldo importado')}catch{notify('No se pudo importar el archivo. Revisa que sea un respaldo válido.')}finally{e.target.value=''}};
render();if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
