import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {shop} from '../commerce/api.mjs';
import {database,publicFile,localFiles,appServer} from '../node-server.mjs';
import catalog from '../commerce/catalog.mjs';
import books from '../commerce/library.mjs';
const base='https://shop.example',order={name:'Test Reader',email:'buyer@example.com',phone:'+91 99999 99999',ids:['bundle','comic']};
const random=()=>randomBytes(32).toString('hex');
function fixture(mode='production'){
 const env={SITE_URL:base,PAYU_ENV:mode,PAYU_TEST_KEY:'test-id',PAYU_TEST_SALT:random(),PAYU_LIVE_KEY:'live-id',PAYU_LIVE_SALT:random(),DB:database(),EMAIL_FROM:'billing@example.com',RESEND_API_KEY:random()};
 const key=random();
 const mock={api:[],mail:[],state:'ACTIVE',attempts:[],bad:{},missing:false};
 const io={hasFile:async()=>!mock.missing,file:async(id,entry)=>new Uint8Array([1,2,3]),ip:'test',
  fetch:async(url,opt)=>{
   if(url==='https://api.resend.com/emails'){
    mock.mail.push(opt);return Response.json({id:'test'});
   }
   mock.api.push({url,opt});

   const id=new URLSearchParams(opt.body).get('var1');
   const t={txnid:id,mihpayid:'123456',transaction_amount:mock.fields?.amount||'278.00',status:mock.state==='PAID'?'success':'Not Found',unmappedstatus:'captured',...mock.bad};
   return Response.json({status:1,transaction_details:{[id]:t}});
  }};
 const call=(endpoint,body,token=key,headers={})=>shop(new Request(base+'/api/'+endpoint,{method:body?'POST':'GET',headers:{origin:base,'x-pannapop-mode':mode,'x-pannapop-access':token,'content-type':'application/json',...headers},body:body?JSON.stringify(body):undefined}),env,io);

 const start=async(v=order)=>{const r=await (await call('orders',v)).json();mock.fields=r.checkout?.fields;return r};
 async function hook(path='webhook',edit={}){
  const f=mock.fields;
  const salt=mode==='production'?env.PAYU_LIVE_SALT:env.PAYU_TEST_SALT;
  const hash=createHash('sha512').update([salt,'success',...Array(9).fill(''),f.udf1,f.email,f.firstname,f.productinfo,f.amount,f.txnid,f.key].join('|')).digest('hex');
  return shop(new Request(base+'/api/payu/'+path,{method:'POST',body:new URLSearchParams({...f,status:'success',hash,...edit})}),env,io);
 }
 return {env,key,mock,io,call,start,hook};
}
test('all 127 selections match published pricing and the browser catalog',()=>{
 const ctx={};runInNewContext(readFileSync('public/catalog.js','utf8'),ctx);
 assert.equal(JSON.stringify(ctx.PopCatalog.allTitles),JSON.stringify(catalog.allTitles));
 for(let m=1;m<128;m++){
  const picks=catalog.allTitles.filter((x,i)=>m&(1<<i)).map(t=>t.id);
  const ids=picks.reduce(catalog.addTitle,[]),has=picks.includes('comic');
  const total=Math.min(199,79*(picks.length-Number(has)))+(has?79:0);
  assert.equal(catalog.quote(ids).total,total);
  assert.equal(ctx.PopCatalog.quote(ids).total,total);
  assert.equal(catalog.quote(ids).hasComic,has);
 }
 for(const t of catalog.allTitles)for(const n of [1,...t.pages])assert.equal(publicFile('/assets/'+t.id+'-'+n+'.webp').status,200);
});
test('missing keys fail closed, mode and origin are validated',async()=>{
 for(const cfg of [{PAYU_LIVE_SALT:''},{PAYU_ENV:'wrong'},{SITE_URL:'http://shop.example'},{SITE_URL:'https://bad.test/path'}]){
  const x=fixture();Object.assign(x.env,cfg);
  assert.equal((await (await x.call('shop')).json()).ready,false);
  assert.equal((await x.call('orders',order)).status,503);assert.equal(x.mock.api.length,0);
 }
});
test('bad carts, prices, cross-origin posts and invalid mobile numbers fail',async()=>{
 const x=fixture();
 for(const v of [{amount:1},{ids:['bundle','food']},{ids:[]},{ids:['missing']},{ids:['comic','comic']},{phone:'1234'},{email:'bad'},{name:'<script>'}]){
  assert.equal((await x.call('orders',{...order,...v})).status,400);
 }
 assert.equal((await x.call('orders',order,x.key,{origin:'https://another.example'})).status,403);
 assert.equal(x.mock.api.length,0);
});
test('a production order is stopped if the private file is unavailable',async()=>{
 const x=fixture();x.mock.missing=true;
 assert.equal((await x.call('orders',order)).status,503);assert.equal(x.mock.api.length,0);
});

test('signed callback still requires server verification and deduplicates receipts',async()=>{
 const x=fixture(),{id}=await x.start();
 assert.equal((await x.hook('webhook',{hash:'fake'})).status,403);
 assert.equal((await x.hook()).status,503);
 assert.equal((await x.call('download',{id,book:'comic'})).status,403);
 x.mock.state='PAID';
 assert.equal((await x.hook('return')).status,303);
 assert.equal((await x.hook()).status,200);
 assert.equal(x.mock.mail.length,1);
 assert.equal((await x.call('order',{id},random())).status,403);
});
test('mismatches and uncaptured payments never grant access',async()=>{
 for(const bad of [{txnid:'other'},{transaction_amount:'1.00'},{currency:'USD'},{mihpayid:null},{unmappedstatus:'auth'}]){
  const x=fixture(),{id}=await x.start();Object.assign(x.mock,{bad,state:'PAID'});
  await x.hook();assert.equal((await x.call('download',{id,book:'comic'})).status,403);
 }
});
test('sandbox orders cannot unlock books or send real email',async()=>{
 const x=fixture('sandbox'),{id}=await x.start();x.mock.state='PAID';
 assert.equal(x.mock.fields.key,x.env.PAYU_TEST_KEY);
 await x.hook();const r=await (await x.call('order',{id})).json();
 assert.equal(r.status,'PAID');assert.equal(r.files.length,0);assert.equal(x.mock.mail.length,0);
 assert.equal((await x.call('download',{id,book:'comic'})).status,403);
 x.env.PAYU_ENV='production';assert.equal((await x.call('order',{id})).status,403);
});
test('comic and bundle entitlements are disjoint and download headers are private',async()=>{
 for(const [first,allowed,denied,n,price] of [['comic','comic','workout',1,79],['bundle','workout','comic',6,199]]){
  const x=fixture(),{id}=await x.start({...order,ids:[first]});x.mock.state='PAID';x.env.RESEND_API_KEY='';
  const r=await (await x.call('order',{id})).json();assert.equal(r.files.length,n);assert.equal(r.amount,price);
  const f=await x.call('download',{id,book:allowed});
  assert.equal(f.status,200);assert.match(f.headers.get('cache-control'),/private, no-store/);assert.match(f.headers.get('content-disposition'),/attachment/);
  assert.equal((await x.call('download',{id,book:denied})).status,403);
  assert.equal((await x.call('download',{id,book:'../.env'})).status,403);
 }
});
test('support tickets are stored and have request limits',async()=>{
 const x=fixture();
 for(let i=0;i<5;i++)assert.equal((await x.call('support',{email:order.email,message:'Test order help'})).status,i<4?200:429);
 assert.equal(x.env.DB.raw.prepare('SELECT count(*) as n FROM support').get().n,4);
});
test('SQLite data survives opening the same database again',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pannapop-')),file=join(dir,'d.sqlite');
 try{const x=fixture();x.env.DB=database(file);const {id}=await x.start();x.env.DB.raw.close();
  x.env.DB=database(file);x.mock.state='PAID';assert.equal((await (await x.call('order',{id})).json()).status,'PAID');x.env.DB.raw.close();
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('standalone app serves the seven correct PDFs only through paid order access',async t=>{
 const p=localFiles();
 if(!Object.entries(books).every(([id,b])=>p.hasFile(id,b)))return t.skip('Hosted build uses R2');
 const x=fixture();const server=appServer(x.env,{...x.io,...p});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));const url='http://127.0.0.1:'+server.address().port;
 const post=(path,body)=>fetch(url+'/api/'+path,{method:'POST',body:JSON.stringify(body),headers:{origin:base,'x-pannapop-mode':'production','content-type':'application/json','x-pannapop-access':x.key}});
 try{
  for(const path of ['/.env','/node-server.mjs','/commerce/library.mjs','/data/store.sqlite','/private/'+books.comic.name])assert.equal((await fetch(url+path)).status,404);
  assert.equal((await fetch(url+'/')).status,200);
  const {id}=await (await post('orders',order)).json();assert.ok(id);x.mock.state='PAID';
  const result=await (await post('order',{id})).json();assert.equal(result.files.length,7);
  for(const b of result.files){
   const r=await post('download',{id,book:b.id});assert.equal(r.status,200);const buf=await r.arrayBuffer();
   assert.equal(createHash('sha256').update(new Uint8Array(buf)).digest('hex'),books[b.id].digest);
  }
 }finally{server.close()}
});

test('stale browser cannot submit a test cart after switching live',async()=>{
 const x=fixture('sandbox');x.env.PAYU_ENV='production';
 assert.equal((await x.call('orders',order)).status,409);
 assert.equal(x.mock.api.length,0);
});
test('environment selects the right pair and never borrows credentials',async()=>{
 for(const mode of ['sandbox','production']){
  const x=fixture(mode),prefix=mode==='sandbox'?'PAYU_TEST_':'PAYU_LIVE_';

  const r=await x.start(),f=r.checkout.fields,salt=x.env[prefix+'SALT'];
  assert.equal(f.key,x.env[prefix+'KEY']);
  assert.equal(f.amount,'278.00');
  assert.equal(f.surl,base+'/api/payu/return');
  assert.ok(!JSON.stringify(r).includes(salt));
  const sign=v=>createHash('sha512').update(v).digest('hex');
  assert.equal(f.hash,sign([f.key,r.id,f.amount,f.productinfo,f.firstname,f.email,f.udf1].join('|')+'||||||||||'+salt));
  let posted;
  const ctx={window:{},document:{createElement:()=>({append(){},remove(){},submit(){posted=this.action}}),body:{append(){}}}};
  runInNewContext(readFileSync('public/checkout.js','utf8'),ctx);
  await ctx.window.PopPayment.launch(r);
  assert.equal(posted,'https://'+(mode==='production'?'secure':'test')+'.payu.in/_payment');
  await x.call('order',{id:r.id});
  const params=new URLSearchParams(x.mock.api[0].opt.body);
  assert.equal(params.get('hash'),sign([f.key,'verify_payment',r.id,salt].join('|')));
  delete x.env[prefix+'SALT'];
  assert.equal((await x.call('orders',order)).status,503);
 }
 const y=fixture();y.env.PAYU_LIVE_SALT=y.env.PAYU_TEST_SALT;
 assert.equal((await y.call('orders',order)).status,503);
});
test('customer contact is stored privately, keyed to the correct order and mode',async()=>{
 const x=fixture(),r=await x.start();await x.start();
 const rows=x.env.DB.raw.prepare('SELECT * FROM customers').all();
 assert.equal(rows.length,1);const c=rows[0];
 assert.equal(c.order_id,r.id);assert.equal(c.name,order.name);assert.equal(c.email,order.email);assert.equal(c.phone,'+919999999999');assert.equal(c.mode,'production');
 assert.equal(r.checkout.fields.email,c.email);
 assert.equal((await x.call('customers',{})).status,404);
});
test('live status callbacks still reconcile paid purchases after sandbox switch',async()=>{
 const x=fixture(),{id}=await x.start();
 x.env.PAYU_ENV='sandbox';x.mock.state='PAID';
 assert.equal((await x.hook()).status,200);
 assert.equal((await x.call('download',{id,book:'workout'})).status,200);
 assert.equal((await x.call('retry',{id})).status,403);
 assert.ok(x.mock.api.at(-1).url.startsWith('https://info.payu.in/'));
});
