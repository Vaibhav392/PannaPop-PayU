/* Shared checkout catalog. Prices in whole INR. */
(()=>{

const unit=79, price=199;
const books=[
 {id:'cash',category:'Money',name:'Paisa Kahan Gaya?',color:'#8ae7d8',blurb:'Find the little spends that add up. Plan bills, set savings goals and log daily expenses in rupees.',pages:[4,5,9,10,11],labels:['Savings goal','Bill calendar','January budget','Daily cash log','Balance check']},
 {id:'health',category:'Habits',name:'Kal Se Pakka!',color:'#ffae6f',blurb:'Build a routine around movement, sleep and meals. Use daily check-ins to see what sticks.',pages:[4,5,9,10,11],labels:['Movement menu','Bedtime routine','January routine','Daily check-in','Monthly review']},
 {id:'mind',category:'Feelings',name:'Dil, Tu Theek Hai?',color:'#ffa9d1',blurb:'Read 24 short stories about tough days, with a line to keep and space for your own thoughts.',pages:[3,4,9,10,11],labels:['The last bus home','A fresh start','Two cups, no lecture','Quiet company','The pink bicycle']},
 {id:'days',category:'Memories',name:'Yaad Hai Na?',color:'#9ac8ff',blurb:'A 2027 calendar and a spot for one memory every day. Keep all 365 little moments in one place.',pages:[2,3,4,27,28],labels:['Year at a glance','January calendar','January 1–10','July calendar','July 1–10']},
 {id:'food',category:'Meals',name:'Protein Ki Rasoi',color:'#c6e684',blurb:'Try 40 vegetarian recipes using everyday Indian ingredients, with protein estimates and a shopping list.',pages:[3,5,16,25,37],labels:['Recipe index','Paneer pocket chilla','Rajma chawal bowl','Dahi chana chaat','Soya tomato curry']},
 {id:'workout',category:'Strength',name:'Rep by Rep!',color:'#ffdc38',blurb:'Choose from 40 gym exercises and 40 equipment-free home moves. Includes two routines and four weeks of logs.',pages:[3,4,22,45,46],labels:['Exercise index','Squat pair','Row pair','Home plan','Weekly log']}
];
const comic={id:'comic',category:'Comic',name:'Gilli & Tuk • One More Take!',color:'#ff88b2',blurb:'One minute, two best friends and a flying elephant. A 40-page comic sold separately from the workbook bundle.',pages:[2,3,4,5,6],labels:['The trunk','The first audience','An invitation','One spot left','The first fan']};
const allTitles=[...books,comic];
const ids=books.map(b=>b.id);
const bundle={id:'bundle',name:'The 2027 workbook bundle',blurb:'6 digital workbooks · 300 pages',price};
const INR=x=>'₹'+x.toLocaleString('en-IN');
function quote(input){
 if(!Array.isArray(input)||!input.length||new Set(input).size!==input.length||!input.every(k=>ids.includes(k)||k==='bundle'||k==='comic'))throw new Error('Invalid cart');
 const isBundle=input.includes('bundle'),hasComic=input.includes('comic');
 const singles=input.filter(k=>ids.includes(k));
 if(isBundle&&singles.length)throw new Error('Duplicate workbooks');
 if(singles.length*unit>=price)throw new Error('Use the cheaper bundle');
 const booksOnly=isBundle?books:singles.map(k=>books.find(b=>b.id===k));
 const items=isBundle?[bundle]:booksOnly.map(b=>({...b,price:unit}));
 if(hasComic)items.push({...comic,price:unit});
 const subtotal=isBundle?price:booksOnly.length*unit;
 return {items,isBundle,hasComic,subtotal,total:subtotal+(hasComic?unit:0),count:booksOnly.length+Number(hasComic),booksOnly,ids:items.map(i=>i.id)};
}
function addTitle(cart,id){
 const hasComic=cart.includes('comic')||id==='comic';
 const singles=ids.filter(k=>cart.includes(k)||k===id);
 const upgrade=cart.includes('bundle')||id==='bundle'||singles.length*unit>=price;
 return quote([...(upgrade?['bundle']:singles),...(hasComic?['comic']:[])]).ids;
}
const included=(cart,id)=>cart.includes(id)||(cart.includes('bundle')&&ids.includes(id));
const api={books,ids,comic,allTitles,unit,price,INR,quote,bundle,addTitle,included};
globalThis.PopCatalog=api;
})();
