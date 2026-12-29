(() => {
 'use strict';
 const base='pannapop-v3-';
 const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
 const keyOK=k=>/^[a-f0-9]{64}$/.test(k||'');
 const store=()=>{
  try{localStorage.setItem(base+'probe','1');localStorage.removeItem(base+'probe');return localStorage}
  catch{throw new Error('Enable browser storage to keep your private download access through checkout.')}
 };
 function saved(){try{return JSON.parse(store().getItem(base+'orders')||'[]').filter(o=>/^PP[0-9a-f]{18}$/.test(o.id)&&keyOK(o.key))}catch{return []}}
 function remember(row){
  const list=[row,...saved().filter(r=>r.id!==row.id)].slice(0,100);
  store().setItem(base+'orders',JSON.stringify(list));
 }
 async function request(endpoint,body,key,download=false,mode){
  let res;
  try{
   res=await fetch('/api/'+endpoint,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',redirect:'error',
    signal:AbortSignal.timeout(download?120000:28000),
    headers:{...(mode?{'x-pannapop-mode':mode}:{}),...(key?{'x-pannapop-access':key}:{}),...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined});
  }catch{throw new Error('The store could not be reached. Check your connection and reopen My orders before paying again.')}
  if(download&&res.ok&&res.headers.get('content-type')?.startsWith('application/pdf'))return res.blob();
  const result=await res.json().catch(()=>null);
  if(!res.ok||!result||download)throw new Error(result?.error||'The store could not verify this request. Please try again.');
  return result;
 }
 async function start(details,mode){
  const ref=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([mode,details])))),v=>v.toString(16).padStart(2,'0')).join('');
  const ls=store(),attempt=base+'pending-'+ref;
  let key=ls.getItem(attempt);
  if(!keyOK(key)){key=token();ls.setItem(attempt,key)}
  const row=await request('orders',details,key,false,mode);
  remember({id:row.id,key,ref,mode,date:Date.now()});
  return row;
 }
 async function read(id,retry=false){
  const order=saved().find(o=>o.id===id);
  if(!order)throw new Error('Reopen this order on the browser you used at checkout or open the private link from your receipt.');
  const data=await request(retry?'retry':'order',{id},order.key);
  if(['EXPIRED','TERMINATED','PAID','REFUNDED'].includes(data.status)&&order.ref){
   const ls=store(),k=base+'pending-'+order.ref;
   if(ls.getItem(k)===order.key)ls.removeItem(k);
  }
  return data;
 }
 async function launch(row){
  if(row.status!=='ACTIVE'||!row.checkout)return false;
  const target=row.mode==='production'?'https://secure.payu.in/_payment':'https://test.payu.in/_payment';
  if(row.checkout.url!==target||row.checkout.fields.txnid!==row.id)throw Error('Invalid payment destination.');
  const form=document.createElement('form');form.action=target;form.method='post';form.hidden=true;
  for(const [name,value] of Object.entries(row.checkout.fields)){
   const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value;form.append(input);
  }
  document.body.append(form);form.submit();form.remove();return true;
 }
 async function download(id,book){
  const o=saved().find(x=>x.id===id);
  if(!o)throw new Error('Please reopen your order.');
  const blob=await request('download',{id,book:book.id},o.key,true);
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=book.name;
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
 }
 function fromReturn(){
  const u=new URL(location.href),id=u.searchParams.get('order_id'),page=u.searchParams.get('page');
  if(/^PP[0-9a-f]{18}$/.test(id||'')){
   const k=u.hash.slice('#receipt='.length);
   if(u.hash.startsWith('#receipt=')&&keyOK(k)&&!saved().some(x=>x.id===id))remember({id,key:k,date:Date.now()});
   history.replaceState(null,'','/#order/'+id);
  }else if(['contact','terms','refunds','privacy','delivery'].includes(page)){
   history.replaceState(null,'','/#'+page);
  }
 }
 window.PopPayment={read,start,launch,saved,download,fromReturn,config:()=>request('shop'),contact:v=>request('support',v)};
})();
