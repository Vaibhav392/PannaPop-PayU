import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { resolve,dirname,extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, readdirSync, mkdirSync, existsSync, createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { shop } from './commerce/api.mjs';
import files from './commerce/library.mjs';
const root=dirname(fileURLToPath(import.meta.url));
export function database(file=':memory:'){
 const db=new DatabaseSync(file);
 db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS _applied(name TEXT PRIMARY KEY)');
 for(const name of readdirSync(resolve(root,'drizzle')).filter(f=>f.endsWith('.sql')).sort()){
  if(!db.prepare('SELECT name FROM _applied WHERE name=?').get(name)){
   db.exec('BEGIN IMMEDIATE');
   try{
    db.exec(readFileSync(resolve(root,'drizzle',name),'utf8'));
    db.prepare('INSERT INTO _applied VALUES(?)').run(name);db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e}
  }
 }
 return {raw:db,prepare(sql){const stat=db.prepare(sql);return {bind(...args){return {first:()=>stat.get(...args),run:()=>stat.run(...args)}}}}};
}
export function localFiles(){
 const valid=new Set();
 for(const [id,b] of Object.entries(files)){
  const path=resolve(root,'private',b.name);
  if(existsSync(path)&&createHash('sha256').update(readFileSync(path)).digest('hex')===b.digest)valid.add(id);
  else console.warn('Missing or changed PDF',b.name);
 }
 return {
  hasFile:(id,b)=>valid.has(id)&&existsSync(resolve(root,'private',b.name)),
  file:(id,b)=>valid.has(id)&&existsSync(resolve(root,'private',b.name))?Readable.toWeb(createReadStream(resolve(root,'private',b.name))):null
 };
}
const types={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
export function publicFile(path){
 if(path==='/'||path==='/index.html')return new Response(readFileSync(resolve(root,'shop.html')),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}});
 if(!/^\/(assets\/)?[a-zA-Z0-9_-]+\.(?:js|css|webp|woff2|txt|svg)$/.test(path))return new Response('Not found',{status:404});
 const file=resolve(root,'public',path.slice(1));
 if(!existsSync(file))return new Response('Not found',{status:404});
 return new Response(readFileSync(file),{headers:{'Content-Type':types[extname(file)],'Cache-Control':path.startsWith('/assets/')?'public, max-age=3600':'no-cache'}});
}
export function appServer(env,io){
 return createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,env.SITE_URL);
   if(url.origin!==new URL(env.SITE_URL).origin||!req.url.startsWith('/')){res.writeHead(400);res.end();return}
   let out;
   if(url.pathname.startsWith('/api/')){
    const method=req.method,body=['GET','HEAD'].includes(method)?undefined:Readable.toWeb(req);
    const request=new Request(url,{method,headers:req.headers,body,duplex:'half'});
    const ip=env.TRUST_PROXY==='true'&&req.headers['x-forwarded-for']?req.headers['x-forwarded-for'].split(',').at(-1).trim():req.socket.remoteAddress;
    out=await shop(request,env,{...io,ip});
   }else out=['GET','HEAD'].includes(req.method)?publicFile(url.pathname):new Response('Method not allowed',{status:405});
   res.writeHead(out.status,{'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'SAMEORIGIN',...Object.fromEntries(out.headers)});
   if(!out.body||req.method==='HEAD'){res.end();return}
   Readable.fromWeb(out.body).on('error',()=>res.destroy()).pipe(res);
  }catch{if(!res.headersSent)res.writeHead(500);res.end()}
 });
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 process.umask(0o077);
 if(existsSync(resolve(root,'.env')))process.loadEnvFile(resolve(root,'.env'));
 const port=Number(process.env.PORT||8080),host=process.env.HOST||'127.0.0.1';
 const dir=resolve(root,process.env.DATA_DIR||'data');mkdirSync(dir,{recursive:true});
 const db=database(resolve(dir,'store.sqlite'));
 if(process.argv.includes('--customers')){
  const mode=process.env.PAYU_ENV||'sandbox';
  const full=process.argv.includes('--full');
  const rows=db.raw.prepare('SELECT c.created,c.order_id,c.name,c.email,c.phone,o.state,o.total,o.products FROM customers c JOIN orders o ON c.order_id=o.id WHERE c.mode=? ORDER BY c.created DESC LIMIT 100').all(mode);
  console.log(mode,'· most recent 100 checkouts, including unpaid orders');
  for(const c of rows){
   c.created=new Date(c.created).toISOString();
   if(!full){c.name=c.name.slice(0,1)+'…';c.email=c.email.slice(0,1)+'…@…';c.phone='…'+c.phone.slice(-4)}
  }
  console.table(rows);db.raw.close()
 }
 else if(process.argv.includes('--support')){console.table(db.raw.prepare('SELECT * FROM support ORDER BY created DESC LIMIT 50').all());db.raw.close()}
 else{
  const env={...process.env,DB:db,SITE_URL:process.env.SITE_URL||'http://localhost:'+port};
  const io=localFiles();
  appServer(env,io).listen(port,host,()=>console.log('PannaPop listening on '+host+':'+port+' · '+(env.PAYU_ENV||'sandbox')+' · '+env.SITE_URL));
 }
}

