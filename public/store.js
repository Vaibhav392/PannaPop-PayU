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
 ['How does payment work?','Checkout opens PayU. Choose from the options available there, such as UPI or cards. The checkout tells you if payments are paused or in test mode.'],
 ['Where are my downloads?','After a confirmed live payment, open My orders in the same browser. Save the PDFs on your device. Test orders never unlock the paid files.']
].map(([q,a])=>`<details><summary>${q}${icon('plus')}</summary><p>${a}</p></details>`).join('');
$('#amounts').innerHTML=[1,2,3,4,5,6].map(i=>`<button class="btn" data-act="calc" data-i="${i}">${i}</button>`).join('');
function calculate(n){
 all('#amounts button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.i)===n)));
 const diff=n*unit-price;
 $('#totals').innerHTML=`<div>${n} × ${INR(unit)} = <b>${INR(n*unit)}</b> separately</div><div>All six in the bundle = <b>${INR(price)}</b></div><strong>${diff>0?'Save '+INR(diff)+' with the bundle.':'Save '+INR(-diff)+' by buying '+(n===1?'one book.':'two books.')}</strong>`;
 $('#calcBtn').dataset.act=diff>0?'bundle':'browse';$('#calcBtn').innerHTML=diff>0?icon('bag')+' Get all 6 for '+INR(price):'Choose individual books';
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
 <div class="cartBottom">${bill(o)}<button class="btn buy full" data-act="checkout">Checkout · ${INR(o.total)}</button>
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

const pay=window.PopPayment;
let shownCart='',version=0,refreshTimer;
const back='<a href="#workbooks" class="link">Back to the shop</a>';
const orderLink='<a href="#orders" class="link">My orders</a>';
const policy=['terms','privacy','delivery','refunds','contact'];
const urlFor=id=>'#order/'+id;
const spinner='<span class="spin" aria-hidden="true"></span>';
function readForm(){
 if(!$('#form'))return;
 const f=new FormData($('#form'));details={name:f.get('customer').trim(),email:f.get('email').trim(),phone:f.get('phone').trim()};
}
function goCheckout(){
 panel.close();if(location.hash==='#checkout')route();else location.hash='checkout';
}
async function formPage(){
 const seq=++version;shownCart=cart.join(',');
 if(!cart.length){checkout.innerHTML='<div class="empty"><h2>Your cart is empty</h2>'+back+'</div>';return}
 const o=quote(cart);
 checkout.innerHTML=`<div class="between">${back}${orderLink}</div><h2>Almost <em>yours!</em></h2>
 <div class="checkoutGrid"><form class="box" id="form">
 <span class="label">Digital delivery</span><h3>Your details</h3>
 <p id="how">Download your PDFs from My orders after payment.</p>
 <label>Full name<input name="customer" maxlength="60" required autocomplete="name" placeholder="Aanya Kumar" value="${esc(details.name||'')}"></label>
 <label>Email address<input type="email" name="email" maxlength="180" required autocomplete="email" placeholder="you@example.com" value="${esc(details.email||'')}"></label>
 <label>Indian mobile number<input type="tel" name="phone" inputmode="tel" required maxlength="17" autocomplete="tel" placeholder="+91 98765 43210" value="${esc(details.phone||'')}"></label>
 <p class="small">By continuing, you agree to the <a href="/?page=terms" target="_blank" rel="noopener">terms</a> and <a href="/?page=refunds" target="_blank" rel="noopener">refund policy</a>. See our <a href="/?page=privacy" target="_blank" rel="noopener">privacy notice</a>.</p>
 <div id="state" class="status" role="status">${spinner} Checking availability…</div>
 <button type="submit" id="proceed" class="btn buy full" disabled>Pay with PayU · ${INR(o.total)}</button>
 <p class="small center">Choose UPI, card or another available method on PayU.</p></form>
 <aside class="box recap"><div class="between"><h3>Your order</h3><button class="link" data-act="cart">Edit cart</button></div>
 ${lines(o,false)}${bill(o)}<p class="unlock">${icon('book')} ${o.count} PDF${o.count>1?'s':''} · ${o.booksOnly.length*50+(o.hasComic?40:0)} pages</p>
 <div class="recapHelp"><b>Already tried paying?</b> Check ${orderLink} before trying again.</div></aside></div>`;
 const form=$('#form'),state=$('#state'),btn=$('#proceed');let cfg;
 try{cfg=await pay.config()}catch{}
 if(seq!==version)return;
 if(!cfg?.ready){
  state.textContent=cfg?'Checkout is paused. You can still preview books and save your cart.':'Could not reach the checkout server. Please refresh and try again.';
  btn.textContent='Payments unavailable';form.querySelectorAll('input').forEach(i=>i.disabled=true);
  $('#how').textContent='Your cart stays in this browser. No payment details are needed.';return;
 }
 const test=cfg.mode==='sandbox';
 if(test){
  state.textContent='PayU sandbox · Use test details only. No money or paid PDFs change hands.';
  btn.textContent='Test checkout · '+INR(o.total);$('#how').textContent='Enter sample details to test the payment flow.';
 }else{
  state.classList.add('ready');state.textContent='Live payment · PayU will collect '+INR(o.total)+' when you approve payment.';
  if(cfg.mail)$('#how').textContent='Your PDFs will be available here and we’ll email a private receipt link.';
 }
 const normal=btn.textContent;btn.disabled=false;
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||seq!==version)return;readForm();
  if(!/^[6-9]\d{9}$/.test(details.phone.replace(/[\s-]/g,'').replace(/^\+91/,''))){state.textContent='Enter a 10-digit Indian mobile number, optionally starting with +91.';return}
  let row;busy=true;btn.disabled=true;state.textContent='Creating your order…';btn.innerHTML=spinner+' Please wait';
  try{
   row=await pay.start({...details,ids:[...cart]},cfg.mode);
   if(seq!==version)return;
   if(row.amount!==o.total||row.mode!==cfg.mode||row.currency!=='INR')throw new Error('The price has changed. Review your order before paying.');
   state.textContent='Opening PayU…';
   if(await pay.launch(row))return;
   if(seq===version)location.hash=urlFor(row.id);
  }catch(err){
   state.textContent=err.message;
   if(row){state.append(' ');const a=document.createElement('a');a.href=urlFor(row.id);a.className='link';a.textContent='Check order';state.append(a)}
  }finally{busy=false;btn.disabled=false;btn.textContent=normal}
 };
}
function orders(){
 const entries=pay.saved();
 checkout.innerHTML=`${back}<h2>My <em>orders</em></h2><div class="box history"><p>Orders saved on this browser. Open an order to check payment or download your books.</p>${entries.map(x=>`<a class="purchase" href="${urlFor(x.id)}"><span><strong>${x.mode==='sandbox'?'Test order':'Order'}</strong> · ${new Date(x.date).toLocaleDateString('en-IN')}<br><code>${esc(x.id)}</code></span><b class="link">View</b></a>`).join('')||'<p>No orders here yet.</p>'}<a href="#contact" class="link">Need help with an order?</a></div>`;
}
async function orderPage(id,seq,step=0){
 if(step===0)checkout.innerHTML='<div class="box done" role="status">'+spinner+' Checking payment with PayU…</div>';
 let r;
 try{r=await pay.read(id)}catch(e){
  if(seq!==version)return;
  checkout.innerHTML=`<div class="box done"><h2>Check <em>order</em></h2><p>${esc(e.message)}</p><code>${esc(id)}</code><button class="btn buy" id="again">Check again</button><a class="link" href="#contact">Get help</a>${back}</div>`;
  $('#again').onclick=route;return;
 }
 if(seq!==version)return;
 const test=r.mode==='sandbox',paid=r.status==='PAID',active=r.status==='ACTIVE',waiting=active&&step<3&&!r.attempt,refund=r.status==='REFUNDED';
 const title=paid?(test?'Test complete':'Payment confirmed!'):refund?'Order refunded':active?(r.attempt==='FAILED'?'Payment failed':r.attempt==='USER_DROPPED'?'Checkout closed':'Payment unconfirmed'):'Order closed';
 const msg=paid?(test?'This was a sandbox transaction. No money was collected and full books are locked.':'Your books are ready. Save your PDFs on your device. You can return to My orders in this browser.'):refund?'This order has been refunded.':active?'Payment hasn’t been confirmed. If money left your account, wait and check again before retrying. Your cart is saved.':'This order is closed. Use your saved cart to start a new checkout. If you were charged, contact us with the order number.';
 if(paid&&!test){
  const key='pp-complete-'+r.id;
  try{if(!localStorage.getItem(key)){if(cart.join(',')===r.ids.join(',')){cart=[];sync()}localStorage.setItem(key,'1')}}catch{}
  details={};
 }
 checkout.innerHTML=`<div class="between">${back}${orderLink}</div><div class="box done receipt">
 <div class="stamp">${paid?icon('check'):waiting?spinner:icon('bag')}</div>
 <h2>${title}</h2><b>${test?'Sandbox · ':''}${INR(r.amount)}</b><code>${esc(id)}</code><p>${msg}</p>
 ${r.delivery==='sent'?'<p>We sent a link to your email.</p>':r.delivery==='error'?'<p>Email could not be sent. Download your books here.</p>':''}
 ${r.files.map(b=>`<button class="btn buy full file" data-book="${b.id}">${icon('book')} Download ${esc(allTitles.find(t=>t.id===b.id).name)}</button>`).join('')}
 <p id="progress" role="status"></p>${active?'<button class="btn buy" id="again">Check payment status</button>':''}
 ${active&&!waiting&&r.canResume?'<button class="link" id="resume">Resume on PayU</button>':''}
 <a class="link" href="#contact">Contact PannaPop</a></div>`;
 if($('#again'))$('#again').onclick=route;
 if($('#resume'))$('#resume').onclick=async e=>{
  const btn=e.currentTarget;btn.disabled=true;
  try{const response=await pay.read(id,true);if(seq===version){if(!await pay.launch(response)&&seq===version)route()}}
  catch(err){if(seq===version)$('#progress').textContent=err.message}finally{btn.disabled=false}
 };
 for(const button of all('.file'))button.onclick=async()=>{
  const book=r.files.find(b=>b.id===button.dataset.book);button.disabled=true;$('#progress').textContent='Preparing your download…';
  try{await pay.download(id,book);if(seq===version)$('#progress').textContent='Your PDF is ready. Check your downloads.'}
  catch(e){if(seq===version)$('#progress').textContent=e.message}finally{button.disabled=false}
 };
 if(waiting)refreshTimer=setTimeout(()=>orderPage(id,seq,step+1),[2500,4500,9000][step]);
}
const policies={
 terms:['Terms and conditions','PannaPop sells digital PDF workbooks and comics for personal use. You can keep copies on your devices and print them for yourself. Please do not resell or distribute the files.','Prices are displayed in Indian rupees. Check the cart for your final total. The bundle includes six workbooks. Gilli & Tuk is a separate purchase.','Payment is handled by PayU. A payment attempt alone does not confirm an order. Test orders do not entitle you to the full files.','The books are educational. For personal medical, fitness or financial decisions, seek qualified advice.'],
 refunds:['Refunds and cancellations','You can leave checkout before completing payment. If your account has been debited, check My orders before trying again.','For a duplicate charge, a missing or damaged file, a mistaken purchase or a cancellation request after payment, use Contact us. Include the order number and the email used at checkout. Never send card details, a PIN or an OTP.','We review requests against payment and delivery records. Approved refunds go back to the original payment method. Your bank or payment provider determines when the credit appears.'],
 privacy:['Privacy notice','We use your name, email address and mobile number to create an order with PayU. PayU collects payment details on its own checkout page. PannaPop does not ask for a card number, UPI PIN or OTP.','Our store saves your name, email, mobile number, order reference, payment status and purchased titles for fulfilment and support. Contact messages are stored for follow-up. If email delivery is enabled, we use Resend for the receipt.','This browser stores cart choices, motion preferences and private order access. Use a personal device. Clearing browser data can remove access to My orders. Contact us to ask about your data.'],
 delivery:['Digital delivery','These are downloadable PDF books. There are no physical parcels or shipping charges.','Once a live payment is confirmed, open My orders on this browser to download each book. Keep a local copy. If email receipts are enabled, a private link also goes to the email address you entered.','If a download is missing, reopen the order and check its status. Contact us with your order number if you need help.'],
 contact:['Contact us','Send a question about a book, payment or refund. Include your order number if you have one. Please leave out passwords, card numbers, PINs and OTPs.']
};
function policyPage(key){
 const [title,...body]=policies[key];
 checkout.innerHTML=`${back}<h2>${title}</h2><div class="box history">${body.map(p=>'<p>'+p+'</p>').join('')}${key!=='contact'?'<a class="link" href="#contact">Contact us</a>':`<div id="address"></div><form id="help">
 <label>Email address<input name="email" type="email" maxlength="180" required autocomplete="email"></label>
 <label>Your message<textarea rows="5" minlength="8" maxlength="1200" required name="message"></textarea></label>
 <button class="btn buy">Send message</button><p role="status" id="ticket"></p></form>`}</div>`;
 if(key==='contact'){
  pay.config().then(s=>{if(s.support&&$('#address'))$('#address').textContent='Email us at '+s.support}).catch(()=>{});
  $('#help').onsubmit=async e=>{
   e.preventDefault();const form=e.target,button=form.querySelector('button'),ticket=form.querySelector('#ticket');button.disabled=true;
   try{const result=await pay.contact(Object.fromEntries(new FormData(form)));ticket.textContent='Message received. Your reference is '+result.ticket+'.';form.reset()}
   catch(err){ticket.textContent=err.message}finally{button.disabled=false}
  };
 }
}
function route(){
 const seq=++version;clearTimeout(refreshTimer);
 if(panel.open)panel.close();
 const id=location.hash.slice(1)||'home',order=/^order\/PP[0-9a-f]{18}$/.test(id);
 const special=order||policy.includes(id)||['checkout','orders'].includes(id);
 shop.hidden=special;checkout.hidden=!special;
 document.title=(order?'Order status':id==='checkout'?'Checkout':id==='orders'?'My orders':policy.includes(id)?policies[id][0]:'Comic Workbooks & Stories')+' | PannaPop!';
 if(special){
  if(order)orderPage(id.split('/')[1],seq);else if(id==='orders')orders();else if(id==='checkout')formPage();else policyPage(id);
  window.scrollTo({top:0,behavior:'instant'});$('#main').focus({preventScroll:true});
 }else{
  checkout.replaceChildren();
  if(id==='home')window.scrollTo({top:0,behavior:'instant'});
  else requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView());
 }
}
try{pay.fromReturn()}catch{notice('Enable browser storage to open your order.')}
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
panel.addEventListener('close',()=>{if(location.hash==='#checkout'&&panel.classList.contains('drawer')&&shownCart!==cart.join(','))formPage()});
route();
})();
