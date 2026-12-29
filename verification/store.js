(() => {
'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const {books,ids,unit,price,bundle,quote,INR,comic,allTitles,addTitle,included}=PopCatalog;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const icon=(id,cl='icon')=>`<svg class="${cl}" aria-hidden="true"><use href="#${id}"/></svg>`;
const asset=name=>window.embeddedAssets?.[name]||'assets/'+name;
const cover=(b,cls='cover')=>`<img class="${cls}" src="${asset(b.id+'-1.webp')}" width="748" height="1060" loading="lazy" alt="${esc(b.name)} cover">`;
const closeBtn=`<button class="mini" data-act="close" aria-label="Close">${icon('close')}</button>`;
const panel=$('#panel'),shop=$('#shop'),checkout=$('#checkout');
let cart=[],bookIndex=0,sample=0,busy=false,timer,touchStart,details={};
const cartKey='pannapop-cart-v1';
try{const saved=JSON.parse(localStorage.getItem(cartKey));if(saved?.length)cart=quote(saved).ids}catch{}
let still=matchMedia('(prefers-reduced-motion: reduce)').matches;
try{const old=localStorage.getItem('pop-motion');if(old)still=old==='off'}catch{}
function motion(){
 document.documentElement.classList.toggle('still',still);
 document.documentElement.classList.toggle('play',!still);
 $('#motion').innerHTML=icon(still?'play':'pause');$('#motion').title=still?'Play animations':'Pause animations';
 $('#motion').setAttribute('aria-label',$('#motion').title);
}
motion();
$('#motion').onclick=()=>{still=!still;motion();try{localStorage.setItem('pop-motion',still?'off':'on')}catch{}};
const menu=$('#hamburger');
function toggleMenu(open){
 menu.setAttribute('aria-expanded',String(open));$('#nav').classList.toggle('expanded',open);menu.innerHTML=icon(open?'close':'menu');
}
menu.onclick=()=>toggleMenu(!$('#nav').classList.contains('expanded'));
function notice(msg){clearTimeout(timer);$('#notice').textContent=msg;$('#notice').classList.add('visible');timer=setTimeout(()=>$('#notice').classList.remove('visible'),3000)}
function show(cls,html){
 panel.className=cls;panel.innerHTML=html;panel.scrollTop=0;
 if(!panel.open)panel.showModal();
 (panel.querySelector('[data-act=close]')||panel.querySelector('button'))?.focus({preventScroll:true});
}
panel.addEventListener('click',e=>{
 if(e.target!==panel||busy)return;
 const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
});
panel.oncancel=e=>{if(busy)e.preventDefault()};
for (let [a,v] of Object.entries({price:INR(price),unit:INR(unit),full:INR(unit*books.length),savings:'Save '+INR(unit*books.length-price)})){
 all('[data-'+a+']').forEach(n=>n.textContent=v);
}
const summary=['Money journal with monthly budgets','Sleep, meals and movement tracker','24 illustrated stories and reflections','2027 calendar and daily memory diary','40 vegetarian recipes and a meal planner','40 gym exercises, 40 home moves and training logs'];
$('#fan').innerHTML=[0,1,2,3,4,5].map((n,i)=>`<div style="--i:${i-2.5};--j:${Math.abs(i-2.5)}">${cover(books[n])}</div>`).join('');
$('#includes').innerHTML=summary.map(t=>`<li>${icon('check')} ${t}</li>`).join('');
$('#collection').innerHTML=books.map((b,i)=>`<article id="book-${b.id}" class="book" style="--color:${b.color}">
 <button class="front" data-act="preview" data-i="${i}" aria-label="Preview ${esc(b.name)}">${cover(b)}</button>
 <small>${b.category}</small><h3>${esc(b.name)}</h3><p>${esc(b.blurb)}</p>
 <div class="cardBtns"><button class="link" data-act="preview" data-i="${i}" aria-label="Preview five pages of ${esc(b.name)}">${icon('eye')} Preview</button>
 <button class="btn" data-act="add" data-id="${b.id}">Add</button></div></article>`).join('');
$('#comicCover').insertAdjacentHTML('afterbegin',cover(comic));
$('#questions').innerHTML=[
 ['What do I get with the bundle?',`All six digital workbooks for ${INR(price)}. Each has 50 illustrated pages in PDF format. The files are designed for typing or printing. There’s no physical delivery.`],
 ['Is the comic in the bundle?','Gilli & Tuk is sold separately. Add it to the same cart as the bundle or order just the comic.'],
 ['Do I need equipment to use Rep by Rep?','The home options use body weight, your hands, a floor and sometimes a sturdy wall. The gym options use weights or machines. Each exercise has written steps and a muscle map.'],
 ['Can I see the pages before buying?','Yes. Choose Preview on any cover to read five real pages. Use the book tabs to switch workbooks, or zoom in to read the details.'],
 ['Can I fill them in on my phone?','Open the full files in a PDF reader that supports fillable forms. Save a copy to keep your entries. The shop previews are read-only.'],
 ['Are the workbooks in English or Hindi?','The worksheets and stories are in English, with Hinglish titles, jokes and comic dialogue.'],
 ['Which books are dated for 2027?','The money journal, health planner and memory diary follow the 2027 calendar. The comic, workout guide, stories and recipe book can be used any year.'],
 ['How does payment work?','Online payments are not available yet. You can browse previews and save your cart without entering payment or personal details.'],
 ['Where are my downloads?','Downloads of purchased PDFs will become available after checkout launches and payment is confirmed. The sample pages are available now.']
].map(([q,a])=>`<details><summary>${q}${icon('plus')}</summary><p>${a}</p></details>`).join('');
$('#amounts').innerHTML=[1,2,3,4,5,6].map(i=>`<button class="btn" data-act="calc" data-i="${i}">${i}</button>`).join('');
function calculate(n){
 all('#amounts button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.i)===n)));
 const diff=n*unit-price;
 $('#totals').innerHTML=`<div>${n} × ${INR(unit)} = <b>${INR(n*unit)}</b> separately</div><div>All six in the bundle = <b>${INR(price)}</b></div><strong>${diff>0?'Save '+INR(diff)+' with the bundle.':'Save '+INR(-diff)+' by buying '+(n===1?'one book.':'two books.')}</strong>`;
 $('#calcBtn').dataset.act=diff>0?'bundle':'browse';$('#calcBtn').innerHTML=diff>0?icon('bag')+' Add all 6 to cart for '+INR(price):'Choose individual books';
 if(!still) $('.calcArt').animate?.([{transform:'scale(1)'},{transform:'rotate(4deg) scale(1.055)'},{transform:'scale(1)'}],{duration:390});
}
calculate(6);
if('IntersectionObserver' in window){
 const io=new IntersectionObserver(entries=>{for(let e of entries)if(e.isIntersecting){e.target.classList.add('show');io.unobserve(e.target)}},{threshold:.2});
 io.observe($('#fan'));all('.book').forEach((b,i)=>{b.style.setProperty('--delay',i*.065+'s');io.observe(b)});
}
function sync(){
 try{localStorage.setItem(cartKey,JSON.stringify(cart))}catch{}
 $('#qty').textContent=cart.length;$('#cartBtn').setAttribute('aria-label','Cart, '+cart.length+(cart.length===1?' item':' items'));
 all('.cardBtns [data-act=add],#comicAdd').forEach(btn=>{
 const b=allTitles.find(x=>x.id===btn.dataset.id),added=included(cart,b.id);
 btn.innerHTML=added?icon('check')+' In cart':b.id==='comic'?icon('bag')+' Add comic · '+INR(unit):icon('plus')+' '+INR(unit);
 btn.setAttribute('aria-label',added?'View '+b.name+' in cart':'Add '+b.name+' for '+INR(unit));
 });
}
sync();
function head(title){return `<div class="between panelHead"><h2 id="panelTitle">${title}</h2>${closeBtn}</div>`}
function lines(o,edit){
 return o.items.map(b=>`<div class="item">
 ${b.id==='bundle'?'<div class="stack">'+[books[1],books[3],books[0]].map(x=>cover(x,'smallCover')).join('')+'</div>':cover(b,'smallCover')}
 <div><b>${esc(b.name)}</b><span>${b.id==='bundle'?bundle.blurb:b.id==='comic'?'40-page comic · Separate PDF':'50 pages · Digital PDF'}</span>
 ${edit?`<button class="remove link" data-act="remove" data-id="${b.id}" aria-label="Remove ${esc(b.name)}">Remove</button>`:''}</div>
 <b>${INR(b.price)}</b></div>`).join('');
}
function bill(o){
 return `<div class="bill">
 ${o.isBundle?`<div class="between"><span>6 workbooks separately</span><span>${INR(books.length*unit)}</span></div><div class="between saving"><span>Bundle savings</span><b>−${INR(unit*books.length-price)}</b></div>`:''}
 ${o.isBundle&&o.hasComic?`<div class="between"><span>Separate comic</span><span>${INR(unit)}</span></div>`:''}
 <div class="between"><span>Digital delivery</span><b>Free</b></div>
 <div class="between total"><b>Total</b><b>${INR(o.total)}</b></div></div>`;
}
function drawCart(note=''){
 let body=`<div class="empty">${icon('bag')}<h3>Your cart is empty</h3><p>Preview a few pages and pick a favourite.</p><button class="btn buy" data-act="browse">Browse workbooks</button></div>`;
 if(cart.length){
 const o=quote(cart);
 body=`${note?'<p class="callout" role="status">'+note+'</p>':''}${lines(o,true)}
 ${o.isBundle?`<div class="bundleList"><b>In the workbook bundle</b>${books.map(b=>`<div>${icon('check')}${esc(b.name)}</div>`).join('')}</div>`:o.booksOnly.length?`<div class="upsell"><b>Get all six workbooks for ${INR(price-o.subtotal)} more</b><button class="link" data-act="bundle">Switch to the bundle</button></div>`:''}
 <div class="cartBottom">${bill(o)}<button class="btn buy full" data-act="checkout">View checkout availability · ${INR(o.total)}</button>
 <button class="link center" data-act="close">Keep browsing</button></div>`;
 }
 show('drawer',head('Your cart')+body);
}
function add(id,go=false){
 let msg='';
 const prev=cart;
 cart=addTitle(cart,id);
 if(cart.includes('bundle')&&!prev.includes('bundle')&&prev.some(k=>ids.includes(k))){
  msg=id==='bundle'?'Your workbooks are now in the bundle.':'Six workbooks cost less than three singles. We switched you to the bundle.';
  if(cart.includes('comic'))msg+=' Your comic stays separate.';
 }
 sync();if(!still)$('#cartBtn').animate?.([{transform:'scale(1)'},{transform:'scale(1.17)'},{transform:'scale(1)'}],{duration:310});
 if(go){goCheckout()}else drawCart(msg);
}
function preview(i){
 bookIndex=i;sample=0;
 show('reader',head(i===books.length?'Inside the comic':'Inside the workbooks')+
 `<div class="readerNav" aria-label="Choose title">${allTitles.map((b,j)=>`<button data-act="select" data-i="${j}" style="--color:${b.color}">${b.category}</button>`).join('')}</div>
 <div class="viewer"><div class="frame" id="frame"><button data-act="zoom" id="paper" aria-label="Zoom in on page"><img id="sheet" alt=""></button></div>
 <button class="mini zoom" data-act="zoom" aria-label="Zoom page">${icon('zoom')}</button>
 <div class="note"><h3 id="readName"></h3><p id="readInfo"></p><button id="readAdd" class="btn buy" data-act="add"></button></div></div>
 <div class="pager"><button class="mini" aria-label="Previous page" data-act="prev">${icon('prev')}</button><div aria-live="polite" id="counter"></div><button class="mini" aria-label="Next page" data-act="next">${icon('next')}</button></div>`);
 flip();
}
function flip(direction=1){
 const b=allTitles[bookIndex],n=b.pages[sample],im=$('#sheet');
 $('#panelTitle').textContent=b.id==='comic'?'Comic · Sold separately':'Inside the workbooks';
 panel.classList.remove('zoomed');$('.zoom').setAttribute('aria-label','Zoom page');$('#frame').scrollTop=0;$('#frame').scrollLeft=0;
 $('#paper').setAttribute('aria-label','Zoom in on page');
 im.src=asset(b.id+'-'+n+'.webp');im.alt=b.name+' • page '+n+' • '+b.labels[sample];
 $('#counter').innerHTML=`<b>${esc(b.labels[sample])}</b><span>Sample ${sample+1} of 5 · Book page ${n}</span>`;
 all('.readerNav button').forEach((t,i)=>t.setAttribute('aria-pressed',String(i===bookIndex)));
 $('#readInfo').textContent=b.blurb;$('#readName').textContent=b.name;
 $('#readAdd').dataset.id=b.id;
 $('#readAdd').innerHTML=icon('bag')+((included(cart,b.id))?'View cart':'Add for '+INR(unit));
 if(!still)im.animate?.([{transform:'perspective(700px) rotateY('+direction*42+'deg)',opacity:.3},{transform:'perspective(700px) rotateY(0deg)',opacity:1}],{duration:260,easing:'ease-out'});
}
function turn(d){sample=(sample+d+5)%5;flip(d)}
panel.addEventListener('touchstart',e=>{touchStart=e.touches.length===1&&e.target.closest('#paper')&&!panel.classList.contains('zoomed')?e.touches[0].clientX:null},{passive:true});
panel.addEventListener('touchend',e=>{if(touchStart!=null&&e.changedTouches.length){const dx=e.changedTouches[0].clientX-touchStart;if(Math.abs(dx)>55)turn(dx<0?1:-1)}touchStart=null},{passive:true});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')toggleMenu(false);
 if(!panel.open||!panel.classList.contains('reader')||panel.classList.contains('zoomed'))return;
 if(e.key==='ArrowRight')turn(1);if(e.key==='ArrowLeft')turn(-1);
});

const back='<a href="#workbooks" class="link">Back to the shop</a>';
function readForm(){}
function goCheckout(){ panel.close(); if(location.hash==='#checkout')route();else location.hash='checkout'; }
function formPage(){
 const recap=cart.length?lines(quote(cart),false)+bill(quote(cart)):'<p>Your cart is empty.</p>';
 checkout.innerHTML=`<div class="between">${back}</div><h2>Checkout <em>coming soon</em></h2><div class="box history"><p>Online payments are not available yet. No order has been placed and no money has been collected.</p>${recap}<button class="btn buy" disabled>Payments unavailable</button><p><a class="link" href="/contact.html">Contact customer support</a></p></div>`;
}
function route(){
 if(panel.open)panel.close();
 const id=location.hash.slice(1)||'home';
 const oldPolicies=['terms','privacy','delivery','refunds','contact'];
 const oldPage=new URLSearchParams(location.search).get('page');
 if(oldPolicies.includes(oldPage||id)){ location.replace('/'+(oldPage||id)+'.html');return; }
 const special=id==='checkout'||id==='orders'||id.startsWith('order/');
 shop.hidden=special; checkout.hidden=!special;
 document.title=(special?'Checkout availability':'Comic Workbooks & Stories')+' | PannaPop!';
 if(special){formPage();window.scrollTo({top:0,behavior:'instant'});$('#main').focus({preventScroll:true});}
 else{checkout.replaceChildren();if(id==='home')window.scrollTo({top:0,behavior:'instant'});else requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView());}
}
window.addEventListener('pageshow',e=>{if(e.persisted)route()});

window.addEventListener('hashchange',route);
document.addEventListener('click',e=>{
 if(!menu.contains(e.target))toggleMenu(false);
 const t=e.target.closest('[data-act]');if(!t||busy)return;
 const {act,id}=t.dataset,i=Number(t.dataset.i||0);
 switch(act){
 case 'cart':readForm();drawCart();break;
 case 'close':panel.close();break;
 case 'order':add('bundle',true);break;
 case 'bundle':add('bundle');break;
 case 'add':add(id);break;
 case 'remove':cart=cart.filter(k=>k!==id);sync();drawCart();break;
 case 'preview':preview(i);break;
 case 'select':bookIndex=i;sample=0;flip();break;
 case 'prev':turn(-1);break;case 'next':turn(1);break;
 case 'zoom':{
  const zoom=panel.classList.toggle('zoomed');
  $('.zoom').setAttribute('aria-label',zoom?'Fit page':'Zoom page');
  $('#paper').setAttribute('aria-label',zoom?'Fit whole page':'Zoom in on page');
  if(zoom){$('#frame').scrollLeft=($('#frame').scrollWidth-$('#frame').clientWidth)/2;$('#frame').scrollTop=0}
  break;
 }
 case 'calc':calculate(i);break;
 case 'browse':panel.close();if(location.hash==='#workbooks')$('#workbooks').scrollIntoView();else location.hash='workbooks';break;
 case 'checkout':goCheckout();break;
 }
});
panel.addEventListener('close',()=>{if(location.hash==='#checkout'&&panel.classList.contains('drawer'))formPage()});
route();
})();
