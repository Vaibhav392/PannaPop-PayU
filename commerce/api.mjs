import {paymentKeys} from './settings.mjs';
import catalog from './catalog.mjs';
import files from './library.mjs';
const utf8=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
const idPattern=/^PP[0-9a-f]{18}$/;
const emailOK=s=>typeof s==='string'&&s.length<=180&&/^[a-zA-Z0-9_.+%-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(s);
const environments={sandbox:'https://test.payu.in',production:'https://secure.payu.in'};
const digest=async fields=>hex(await crypto.subtle.digest('SHA-512',utf8.encode(fields.join('|'))));
const json=(o,status=200)=>Response.json(o,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
class ShopError extends Error{constructor(status,message){super(message);this.status=status}}
function check(ok,status,message){if(!ok)throw new ShopError(status,message)}
const hex=buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',typeof s==='string'?utf8.encode(s):s));
const hmac=key=>crypto.subtle.importKey('raw',utf8.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
async function bytes(req,cap){
 check(Number(req.headers.get('content-length')||0)<=cap,413,'Request too large.');
 const parts=[];let n=0;
 if(req.body)for await(const chunk of req.body){n+=chunk.byteLength;check(n<=cap,413,'Request too large.');parts.push(chunk)}
 const all=new Uint8Array(n);let off=0;
 for(const piece of parts){all.set(piece,off);off+=piece.byteLength}
 return all;
}
function parse(raw){
 try{const v=JSON.parse(decoder.decode(raw));if(v&&typeof v==='object'&&!Array.isArray(v))return v}catch{}
 throw new ShopError(400,'Invalid request.');
}
function config(env, selected){
 const {mode,app,secret,configured}=paymentKeys(env,selected);
 let origin='';
 try{const u=new URL(env.SITE_URL);if(!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/'&&
   ((u.protocol==='https:'&&!u.port)||(mode==='sandbox'&&u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname))))origin=u.origin}catch{}
 const live=mode==='production', valid=Object.hasOwn(environments,mode)&&!!origin&&configured;
 const mail=!!(live&&env.RESEND_API_KEY&&emailOK(env.EMAIL_FROM));
 return {mode,app,secret,live,origin,mail,valid};
}
const expectAmount=(value,expected)=>['string','number'].includes(typeof value)&&/^\d+(\.\d{1,2})?$/.test(String(value))&&Number(value)===expected;
const fileIds=ids=>ids.flatMap(k=>k==='bundle'?catalog.ids:[k]);
const products=row=>JSON.parse(row.products);
const items=row=>fileIds(products(row));
const emailKey=async row=>hex(await crypto.subtle.sign('HMAC',await hmac(row.request_key),utf8.encode('receipt:'+row.id+':'+row.paid)));
const stopped=new Set(['PAID','EXPIRED','TERMINATED','REFUNDED']);
const failure='PayU could not confirm this order. Check the order again before making another payment.';
const absent='Open the order in the original browser or use your private receipt link.';

export async function shop(req,env,io={}){
 try{
  const url=new URL(req.url), path=url.pathname, method=req.method,db=env.DB, active=config(env);
  let cfg=active;
  const send=io.fetch||fetch,now=()=>Date.now();
  const prep=(sql,...args)=>db.prepare(sql).bind(...args);
  const first=(...args)=>prep(...args).first();
  const run=(...args)=>prep(...args).run();
  const rowFor=id=>first('SELECT * FROM orders WHERE id=? AND mode=?',id,cfg.mode);
  async function throttle(scope,max,span=60000){
   const ip=io.ip||'unknown',bucket=await hash(scope+'|'+ip+'|'+Math.floor(now()/span));
   const r=await first('INSERT INTO limits(bucket,expires,hits) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',bucket,now()+span);
   if(r.hits===1)await run('DELETE FROM limits WHERE bucket IN (SELECT bucket FROM limits WHERE expires<? LIMIT 50)',now());
   check(r.hits<=max,429,'Too many requests. Please wait a minute and try again.');
  }
  async function checkout(row){
   const c=await first('SELECT * FROM customers WHERE order_id=?',row.id);
   check(c&&cfg.mode===active.mode,409,'Reopen checkout in the original mode.');
   const dest=cfg.origin+'/api/payu/return';
   const f={key:cfg.app,txnid:row.id,amount:row.total.toFixed(2),productinfo:'PannaPop Digital Books',firstname:c.name,email:c.email,phone:c.phone.slice(-10),surl:dest,furl:dest,udf1:products(row).join('-')};
   f.hash=await digest([f.key,f.txnid,f.amount,f.productinfo,f.firstname,f.email,f.udf1,...Array(9).fill(''),cfg.secret]);
   return {url:environments[cfg.mode]+'/_payment',fields:f};
  }
  async function verify(row){
   if(row.state==='PAID'||row.state==='REFUNDED')return row;
   const host=cfg.live?'https://info.payu.in':'https://test.payu.in';
   const command='verify_payment',var1=row.id,key=cfg.app;
   let answer;
   try{
    const response=await send(host+'/merchant/postservice.php?form=2',{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{'content-type':'application/x-www-form-urlencoded',accept:'application/json'},
      body:new URLSearchParams({key,command,var1,hash:await digest([key,command,var1,cfg.secret])}).toString()});
    if(!response.ok)throw Error();
    answer=await response.json();
   }catch{throw new ShopError(503,failure)}
   const t=answer?.transaction_details?.[row.id];
   check(t,502,failure);
   if(t.status==='Not Found')return {...row,canResume:true};
   check(String(answer.status)==='1'&&t.txnid===row.id&&expectAmount(t.transaction_amount??t.amt,row.total)
     &&(!t.currency||t.currency==='INR')&&(!t.udf1||t.udf1===products(row).join('-')),502,failure);
   if(t.status==='success'&&t.unmappedstatus==='captured'){
    check(/^\d+$/.test(String(t.mihpayid)),502,failure);
    await run("UPDATE orders SET state='PAID',cf=?,paid=?,attempt=NULL WHERE id=? AND state NOT IN ('PAID','REFUNDED')",String(t.mihpayid),now(),row.id);
   }else if(t.status==='failure'&&['failed','usercancelled','bounced','dropped'].includes(t.unmappedstatus)){
    await run("UPDATE orders SET state='TERMINATED',attempt='FAILED' WHERE id=? AND state='ACTIVE'",row.id);
   }
   return rowFor(row.id);
  }
  async function receipt(row){
   if(!cfg.mail||row.state!=='PAID'||row.mail==='sent')return row.mail||'off';
   const claimed=await first("UPDATE orders SET mail='sending', sent_at=? WHERE id=? AND state='PAID' AND (mail IS NULL OR mail='error' AND sent_at<? OR mail='sending' AND sent_at<?) RETURNING id",now(),row.id,now()-60000,now()-180000);
   if(!claimed)return row.mail;
   let status='error';
   try{
    const titles=items(row).map(k=>catalog.allTitles.find(b=>b.id===k).name).join('\n');
    const link=cfg.origin+'/?order_id='+row.id+'#receipt='+await emailKey(row);
    const m=await send('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),
     headers:{'Authorization':'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'pannapop/'+row.id},
     body:JSON.stringify({from:'PannaPop <'+env.EMAIL_FROM+'>',to:[row.email],subject:'Your PannaPop books · '+row.id,
      text:['Payment confirmed · INR '+row.total,'Order '+row.id,'',titles,'','Open your private downloads',link,'','Anyone with this link can download your books. Keep it private.','Need help? '+cfg.origin+'/?page=contact'].join('\n')})});
    if(m.ok)status='sent';
   }catch{}
   await run('UPDATE orders SET mail=? WHERE id=?',status,row.id);
   return status;
  }
  function key(){
   const k=req.headers.get('x-pannapop-access')||'';
   check(/^[a-f0-9]{64}$/.test(k),403,absent);return k;
  }
  async function authorize(id){
   check(idPattern.test(id),404,absent);const token=key(),row=await rowFor(id);
   check(row&&(await hash(token)===row.owner || (row.state==='PAID'&&cfg.live&&await emailKey(row)===token)),403,absent);
   return row;
  }
  async function available(ids){
   return (await Promise.all(ids.map(id=>io.hasFile(id,files[id])))).every(Boolean);
  }
  async function describe(row,session){
   const paid=row.state==='PAID',unlocked=paid&&cfg.live;
   const delivery=unlocked?await receipt(row):'off';
   return json({id:row.id,mode:row.mode,ids:products(row),amount:row.total,currency:'INR',status:row.state,
    attempt:row.attempt,delivery,files:unlocked?items(row).map(k=>({id:k,name:files[k].name})):[],
    canResume:!!row.canResume&&cfg.mode===active.mode,checkout:row.state==='ACTIVE'?session:undefined});
  }
  if(method==='GET'&&path==='/api/shop'){
   const stock=await available(Object.keys(files));
   return json({mode:cfg.live?'production':'sandbox',stock,ready:cfg.valid&&!!db&&(!cfg.live||stock),mail:cfg.mail,support:emailOK(env.SUPPORT_EMAIL)?env.SUPPORT_EMAIL:null});
  }
  if(method==='POST'&&['/api/payu/return','/api/payu/webhook'].includes(path)){
   const form=new URLSearchParams(decoder.decode(await bytes(req,131072)));
   const f=Object.fromEntries(form);
   check([...new Set(form.keys())].length===[...form.keys()].length&&idPattern.test(f.txnid||''),400,'Invalid payment reference.');
   const found=await first('SELECT mode FROM orders WHERE id=?',f.txnid);
   check(found,404,'Unknown order.');
   cfg=config(env,found.mode);
   check(cfg.valid&&f.key===cfg.app,403,'Invalid payment environment.');
   const extra=f.additionalCharges||f.additional_charges;
   const signature=await digest([...(extra?[extra]:[]),cfg.secret,f.status,...Array(5).fill(''),f.udf5,f.udf4,f.udf3,f.udf2,f.udf1,f.email,f.firstname,f.productinfo,f.amount,f.txnid,f.key]);
   const row=await rowFor(f.txnid);
   check(f.hash?.toLowerCase()===signature&&expectAmount(f.amount,row.total),403,'Invalid PayU response. Check My orders in the original browser.');
   try{
    const confirmed=await verify(row);
    if(confirmed.state==='PAID')await receipt(confirmed);
    if(path.endsWith('/webhook')){
     check(f.status!=='success'||confirmed.state==='PAID',503,'Verification pending.');
     return json({received:true});
    }
   }catch(err){if(path.endsWith('/webhook'))throw err}
   return new Response(null,{status:303,headers:{Location:cfg.origin+'/?order_id='+row.id,'Cache-Control':'no-store'}});
  }
  check(method==='POST'&&['/api/support','/api/orders','/api/order','/api/download','/api/retry'].includes(path),404,'Not found.');
  check(req.headers.get('origin')===(cfg.origin||url.origin)&&!['cross-site','same-site'].includes(req.headers.get('sec-fetch-site')),403,'Please use the original store address.');
  check(req.headers.get('content-type')?.split(';')[0].trim()==='application/json',415,'JSON required.');
  const v=parse(await bytes(req,6000));
  if(path==='/api/support'){
   await throttle('contact',4);
   check(emailOK(v.email)&&typeof v.message==='string'&&v.message.trim().length>=8&&v.message.length<=1200,400,'Check your email and enter a message of 8 to 1,200 characters.');
   const ticket='HELP-'+crypto.randomUUID().slice(0,12);
   await run('INSERT INTO support(id,email,message,created) VALUES(?,?,?,?)',ticket,v.email,v.message.trim(),now());
   return json({ticket});
  }
  // Only the stored order selects its verification keys. No cross-mode retries.
  if(['/api/order','/api/download'].includes(path)&&idPattern.test(v.id||'')){
   const previous=await first('SELECT mode FROM orders WHERE id=?',v.id);
   if(previous?.mode==='production')cfg=config(env,'production');
  }
  check(cfg.valid&&db,503,'Payments are not open yet. Your cart is saved.');
  if(path==='/api/orders'){
   check(req.headers.get('x-pannapop-mode')===cfg.mode,409,'The checkout mode changed. Refresh before proceeding.');
   const token=key(),owner=await hash(token),id='PP'+(await hash('payu:'+cfg.mode+owner)).slice(0,18);
   check(Object.keys(v).every(k=>['ids','name','email','phone'].includes(k)),400,'Please refresh your cart.');
   let offer;
   try{offer=catalog.quote(v.ids)}catch{throw new ShopError(400,'Please check the items in your cart.')}
   const name=typeof v.name==='string'?v.name.trim():'',phone=String(v.phone||'').replace(/[\s-]/g,'').replace(/^\+91/,'');
   check(/^[\p{L}\p{M} .'-]{1,60}$/u.test(name)&&/\p{L}/u.test(name)&&emailOK(v.email)&&/^[6-9]\d{9}$/.test(phone),400,'Check your name, email and Indian mobile number.');
   await throttle('create',12);
   const fingerprint=await hash(JSON.stringify([name,v.email,phone,offer.ids,offer.total,cfg.origin]));
   if(cfg.live)check(await available(fileIds(offer.ids)),503,'A book is temporarily unavailable. No payment has been started.');
   await run("INSERT INTO orders(id,mode,owner,products,total,email,fingerprint,request_key,created,state) VALUES(?,?,?,?,?,?,?,?,?,'NEW') ON CONFLICT(id) DO NOTHING",id,cfg.mode,owner,JSON.stringify(offer.ids),offer.total,v.email,fingerprint,crypto.randomUUID(),now());
   let row=await authorize(id);
   check(row.fingerprint===fingerprint,409,'The order details changed. Check the previous order first.');
   await run('INSERT INTO customers(order_id,mode,name,email,phone,created) VALUES(?,?,?,?,?,?) ON CONFLICT(order_id) DO NOTHING',row.id,row.mode,name,v.email,'+91'+phone,row.created);
   if(stopped.has(row.state))return describe(row);
   if(row.state==='NEW'){
    await run("UPDATE orders SET state='ACTIVE' WHERE id=? AND state='NEW'",id);
    row=await rowFor(id);
   }else{
    row=await verify(row);
    if(!row.canResume)return describe(row);
   }
   return describe(row,await checkout(row));
  }
  let row=await authorize(v.id);
  if(path==='/api/download'){
   check(cfg.live&&row.state==='PAID'&&items(row).includes(v.book),403,'This book is not available for this order.');
   const entry=files[v.book],content=await io.file(v.book,entry);
   check(content,503,'This download is temporarily unavailable. Please contact the store.');
   return new Response(content,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+entry.name+'"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  }
  await throttle('status',55);
  if(stopped.has(row.state))return describe(row);
  row=await verify(row);
  if(path==='/api/retry'&&row.canResume)return describe(row,await checkout(row));
  return describe(row);
 }catch(e){
  if(e instanceof ShopError)return json({error:e.message},e.status);
  console.warn('Store request failed',e?.name||'Error');
  return json({error:'The store is temporarily unavailable. Please check your order before paying again.'},503);
 }
}

