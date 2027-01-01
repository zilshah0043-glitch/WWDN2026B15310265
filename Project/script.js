(function(){
"use strict";
// All prices are integer paise. The prototype runs entirely in the browser.
const KEY = "batchprint-v1";
const campuses = ["ABES Engineering College", "AKTU Lucknow", "Delhi University"];
const hubs = ["Main Library Gate", "North Hostel Canteen", "Student Union Office"];
const slots = ["10 AM – 12 PM", "12 PM – 2 PM", "4 PM – 6 PM"];
const tiers = [
  {min:1,max:10,off:0,name:"Starter"},
  {min:11,max:30,off:25,name:"Team"},
  {min:31,max:75,off:45,name:"Batch"},
  {min:76,max:Infinity,off:60,name:"Mega batch"}
];
const statuses=["Pool Open","Printing in Progress","Out for Campus Drop","Ready for Pickup"];
const $=s=>document.querySelector(s), main=$("#main");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=p=>"₹"+(p/100).toFixed(2);
const tierFor=n=>n>=76?3:n>=31?2:n>=11?1:0;
const rate=(p,t=tierFor(p.people))=>Math.round(p.base*(100-tiers[t].off)/100);
const total=(p,t=tierFor(p.people))=>rate(p,t)*p.pages+p.bindingFee;
const baseTotal=p=>p.base*p.pages+p.bindingFee;
const remaining=p=>Math.max(0,p.end-Date.now());
const open=p=>remaining(p)>0&&p.status===statuses[0];
const timeText=p=>{
 let seconds=Math.ceil(remaining(p)/1000);
 if(!seconds)return "Closed";
 const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
 return `${String(h).padStart(2,"0")}h ${String(m).padStart(2,"0")}m ${String(s).padStart(2,"0")}s`;
};
function seed(){
 const now=Date.now();
 const make=(id,title,course,pages,people,hours,base,mode,sides,binding,bindingFee,campus,hub)=>({id,title,course,pages,people,end:now+hours*3600000,base,mode,sides,binding,bindingFee,campus,hub,status:statuses[0]});
 return {pools:[
  make("cs101","Data Structures Study Notes","CS101",120,38,4.37,200,"Black & White","Double-sided","Spiral binding",3000,campuses[0],hubs[0]),
  make("math102","Linear Algebra PYQ Pack","AS102",84,29,2.72,160,"Black & White","Double-sided","Staple",500,campuses[0],hubs[1]),
  make("phy151","Applied Physics Lab Manual","AS151",56,74,7.15,200,"Black & White","Single-sided","Spiral binding",3000,campuses[0],hubs[2]),
  make("ai101","Essentials of AI Revision Guide","AI101",96,8,10.25,180,"Black & White","Double-sided","Loose sheets",0,campuses[0],hubs[0]),
  make("ee101","Electrical Engineering Diagrams","EL101",48,82,16.50,500,"Color","Single-sided","Soft cover",4500,campuses[1],hubs[1]),
  make("cs-lab","C++ Lab Practice Workbook","CS151",64,35,-1,200,"Black & White","Double-sided","Staple",500,campuses[0],hubs[0])
 ],orders:[],wallet:0};
}
let state;
try{state=JSON.parse(localStorage.getItem(KEY))||seed();}catch{state=seed();}
if(!Array.isArray(state.pools)||!Array.isArray(state.orders))state=seed();
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{/* still works during session */}}
save();
let page="home",selected=null,campus=campuses[0],query="",step=0,draft=freshDraft(),toastTimer;
function freshDraft(){return {title:"",course:"",campus:campuses[0],hub:hubs[0],pages:120,file:"",mode:"Black & White",sides:"Double-sided",binding:"Loose sheets",duration:12};}
function draftPool(){return {...draft,base:draft.mode==="Color"? (draft.sides==="Double-sided"?450:500):(draft.sides==="Double-sided"?160:200),bindingFee:({"Loose sheets":0,"Staple":500,"Spiral binding":3000,"Soft cover":4500})[draft.binding],pages:Number(draft.pages)||1,people:1};}
function get(id){return state.pools.find(p=>p.id===id);}
function orderFor(id){return state.orders.find(o=>o.id===id);}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),3200);}
function optionList(list,selected){return list.map(v=>`<option ${v===selected?"selected":""}>${esc(v)}</option>`).join("");}
function nav(where,id=null,scroll=true){
 page=where;selected=id; if(where==="detail"&&id)history.replaceState(null,"","#pool="+encodeURIComponent(id));else history.replaceState(null,"",location.pathname+location.search);
 render(); if(scroll){window.scrollTo({top:0,behavior:"instant"});main.focus({preventScroll:true});}
}
function shareUrl(id){
 const p=get(id),params=new URLSearchParams({pool:id});
 if(p&&id.startsWith("pool-")){const {file,...snapshot}=p;params.set("snapshot",JSON.stringify(snapshot));}
 return location.href.split("#")[0]+"#"+params.toString();
}
async function copyInvite(id){
 const p=get(id);if(!p)return;const url=shareUrl(id);
 try{await navigator.clipboard.writeText(url);toast("Invite link copied.");}
 catch{window.prompt("Copy this pool invite link",url);}
}
function whatsapp(id){
 const p=get(id);if(!p)return;
 const message=`Join our BatchPrint pool: ${p.title} (${p.course}), ${p.pages} pages, ${money(rate(p))}/page. More students = lower prices! ${shareUrl(id)}`;
 window.open("https://wa.me/?text="+encodeURIComponent(message),"_blank","noopener,noreferrer");
}
function progress(p){
 const t=tierFor(p.people),next=tiers[t+1],target=next?next.min:p.people;
 const pct=Math.min(100,p.people/target*100);
 return `<div class="progress" role="progressbar" aria-label="Students toward next discount" aria-valuenow="${p.people}" aria-valuemin="0" aria-valuemax="${target}"><div class="progress-fill" style="width:${pct}%"></div></div>
 <div class="progress-text">${next?`${p.people}/${target} students joined · ${target-p.people} more to ${money(rate(p,t+1))}/page`:`${p.people} students joined · Mega discount unlocked!`}</div>`;
}
function poolCard(p){
 return `<article class="card pool-card">
 <div class="card-top"><span class="tag">${esc(p.course)}</span><span class="pill amber timer" data-timer="${esc(p.id)}">Ends in ${timeText(p)}</span></div>
 <div class="doc-row"><span class="doc-icon" aria-hidden="true">PDF</span><div><h3>${esc(p.title)}</h3><p class="meta">${p.pages} pages · ${esc(p.mode)} · ${esc(p.binding)}</p></div></div>
 <p class="meta">📍 ${esc(p.campus)} · ${esc(p.hub)}</p>
 <div class="price-row"><div><div class="strike">${money(p.base)}/page</div><div class="price">${money(rate(p))}<small>/page</small></div></div><div class="discount">${tiers[tierFor(p.people)].off}% OFF</div></div>
 ${progress(p)}
 <div class="actions"><button class="btn primary" data-detail="${esc(p.id)}">${orderFor(p.id)?"View pool":"Join pool"}</button><button class="btn share" data-share="${esc(p.id)}">WhatsApp</button></div>
 </article>`;
}
function home(){
 const active=state.pools.filter(open), list=active.filter(p=>(campus==="All campuses"||p.campus===campus)&&`${p.title} ${p.course}`.toLowerCase().includes(query.toLowerCase()));
 const featured=active.find(p=>p.id==="phy151")||active[0];
 return `<section class="hero"><div><p class="eyebrow">The campus print collective</p><h1>Print together.<br><span>Pay less.</span></h1><p>Unlock bulk discounts with your batchmates. Join a print pool, invite your friends and watch the price per page drop for everyone.</p>
 <label class="campus-label" for="campus">Choose your campus</label><select id="campus">${optionList(["All campuses",...campuses],campus)}</select>
 <div class="hero-controls"><button class="btn primary" data-scroll="pools">Join an active print pool</button><button class="btn secondary" data-nav="create">Start a new print pool</button></div></div>
 <div class="hero-card"><div class="live"><span class="pill green">● Live batch deal</span><span class="small muted">Up to 60% off</span></div>
 <div class="hero-price">${featured?money(rate(featured)):"₹0.80"} <small>/page</small></div><p class="strike">${featured?money(featured.base):"₹2.00"} regular price</p>
 <h3 style="margin-top:15px">${featured?esc(featured.title):"Start your next batch"}</h3>${featured?progress(featured):"<p>Invite your classmates to unlock prices.</p>"}<div class="hero-grid"><div><strong>${featured?featured.people:0}</strong><span class="small muted">Students joined</span></div><div><strong>60%</strong><span class="small muted">Maximum discount</span></div></div></div></section>
 <section class="stats" aria-label="Campus overview"><div class="stat"><div class="stat-icon">₹</div><div><strong>Up to 60% lower</strong><span>Group buying savings</span></div></div><div class="stat"><div class="stat-icon">#</div><div><strong>${active.length} active pools</strong><span>Across demo campuses</span></div></div><div class="stat"><div class="stat-icon">✓</div><div><strong>Campus pickup</strong><span>No courier fees</span></div></div></section>
 <section id="pools"><div class="section-head"><div><h2>Active print pools</h2><p>Find your subject and join before the deadline.</p></div><input type="search" id="search" aria-label="Search documents or courses" placeholder="Search notes or course code" value="${esc(query)}"></div><div class="grid" id="pool-grid">${list.length?list.map(poolCard).join(""):`<div class="card empty"><h3>No matching pools</h3><p>Try another campus or start your own pool.</p><button class="btn primary" data-nav="create">Start a pool</button></div>`}</div></section>
 <section><div class="section-head"><div><h2>How it works</h2><p>Three steps to a cheaper printout.</p></div></div><div class="how"><article class="card"><span class="number">1</span><strong>Join a pool</strong><p class="muted">Choose the document and pay the current price in the demo.</p></article><article class="card"><span class="number">2</span><strong>Invite your batch</strong><p class="muted">More classmates unlock lower tiers and automatic wallet refunds.</p></article><article class="card"><span class="number">3</span><strong>Collect your prints</strong><p class="muted">Show your pickup code at your selected campus hub.</p></article></div></section>`;
}
function tierList(p){
 const t=tierFor(p.people);
 return `<div class="tier-list">${tiers.map((v,i)=>`<div class="tier ${i===t?"current":i<t?"unlocked":""}"><span class="tier-index">${i<t?"✓":i+1}</span><div><strong>${v.name} · ${v.min}${v.max===Infinity?"+":"–"+v.max} students</strong><small>${i===t?"Current tier":i<t?"Unlocked":"Locked"} · ${v.off}% off</small></div><strong>${money(rate(p,i))}/pg</strong></div>`).join("")}</div>`;
}
function detail(){
 const p=get(selected);if(!p)return `<div class="panel"><h2>Pool not found</h2><p>This invitation is unavailable or invalid. Choose a sample pool or create one here.</p><button class="btn primary" data-nav="home">Explore pools</button></div>`;
 const joined=orderFor(p.id),joinPrice=!joined&&open(p)?total({...p,people:p.people+1}):total(p);
 return `<button class="btn ghost back" data-nav="home">‹ All pools</button>
 <div class="page-title"><div><span class="tag">${esc(p.course)}</span><h1 style="margin-top:9px">${esc(p.title)}</h1><p>${esc(p.campus)} · ${p.pages} pages · ${esc(p.mode)} · ${esc(p.sides)} · ${esc(p.binding)}</p></div><span class="pill ${open(p)?"amber":"green"} timer" data-timer="${esc(p.id)}">${open(p)?"Ends in "+timeText(p):"Pool closed"}</span></div>
 <div class="two-col"><div class="stack"><section class="panel"><div class="card-top"><h2>Live discount tracker</h2><span class="pill green">${tiers[tierFor(p.people)].off}% unlocked</span></div><div class="detail-price">${money(rate(p))}<small>/page</small></div>${progress(p)}${tierList(p)}<div class="actions" style="margin-top:16px"><button class="btn secondary" data-sim="${esc(p.id)}" ${open(p)?"":"disabled"}>+ Simulate student joining</button><button class="btn share" data-share="${esc(p.id)}">Share on WhatsApp</button><button class="btn secondary" data-copy="${esc(p.id)}">Copy invite</button></div><p class="small muted" style="margin-top:10px">Simulation adds one participant and applies any newly unlocked refund.</p></section>
 <section class="panel"><h2>Group buying guarantee</h2><p>Pay the current tier price now. If more students join and the price drops further before the timer ends, the difference is automatically refunded to your wallet.</p><div class="callout">Demo only: no actual payments, refunds, document transfer or printing takes place.</div></section></div>
 <aside class="stack"><section class="panel"><h2>${joined?"Your print order":"Join this print pool"}</h2>
 <div class="summary-row"><span class="muted">Prints (${p.pages} pages)</span><strong>${money(rate(p)*p.pages)}</strong></div><div class="summary-row"><span class="muted">${esc(p.binding)}</span><strong>${money(p.bindingFee)}</strong></div><div class="summary-row summary-total"><span>Current total</span><span>${money(total(p))}</span></div>
 ${joined?`<div class="summary-row"><span>Originally paid</span><strong>${money(joined.paid)}</strong></div><div class="summary-row"><span>Wallet refunds</span><strong class="discount">${money(joined.refund)}</strong></div><div class="callout success">You're in! ${joined.hub} · ${joined.slot}</div><button class="btn primary" data-nav="mine" style="width:100%">View my prints</button>`:open(p)?`<form id="checkout"><div class="field"><label for="pickup">Pickup point</label><select id="pickup" name="hub">${optionList(hubs,p.hub)}</select></div><div class="field"><label for="slot">Preferred pickup slot after fulfillment</label><select id="slot" name="slot">${optionList(slots,slots[0])}</select></div>${joinPrice<total(p)?`<div class="callout success">Your join will unlock a discount! New total ${money(joinPrice)}.</div>`:""}<button class="btn primary" style="width:100%" type="submit">Join & pay ${money(joinPrice)} (demo)</button><p class="small muted" style="margin-top:8px">You won't be charged real money.</p></form>`:`<div class="callout warn">This pool is closed. New joins are disabled.</div>`}</section></aside></div>`;
}
function field(id,label,type="text",extra=""){return `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${id}" type="${type}" value="${esc(draft[id])}" ${extra}></div>`;}
function selectField(id,label,list){return `<div class="field"><label for="${id}">${label}</label><select id="${id}" name="${id}">${optionList(list,draft[id])}</select></div>`;}
function create(){
 const p=draftPool(),labels=["Document","Print specs","Pricing","Launch"];
 let content="";
 if(step===0)content=`<h2>Upload or describe your PDF</h2><p class="muted">Select a PDF to simulate page-count detection, or enter the details manually.</p><div class="upload" id="drop"><strong>Drop a PDF here</strong><span class="small muted">or browse from your device · demo metadata only</span><input type="file" accept="application/pdf,.pdf" id="file" aria-label="Choose PDF"><small id="file-note">${draft.file?esc(draft.file):"No file selected"}</small></div>${field("title","Document title","text","required maxlength=100")}${field("course","Course code","text","required maxlength=24")}<div class="field-row">${field("pages","Page count","number","required min=1 max=2000")}${selectField("campus","Campus",campuses)}</div>${selectField("hub","Pickup zone",hubs)}`;
 if(step===1)content=`<h2>Choose print specifications</h2>${selectField("mode","Color mode",["Black & White","Color"])}${selectField("sides","Paper sides",["Single-sided","Double-sided"])}${selectField("binding","Binding",["Loose sheets","Staple","Spiral binding","Soft cover"])}<div class="callout">Duplex reduces the base price. Binding is a fixed per-student charge and isn't discounted.</div>`;
 if(step===2)content=`<h2>Review tiered pricing</h2><p class="muted">Everyone receives the best tier unlocked before closing.</p>${tierList(p)}<div class="table-wrap" style="margin-top:16px"><table><thead><tr><th>Students</th><th>Discount</th><th>Rate</th><th>Total incl. binding</th></tr></thead><tbody>${tiers.map((v,i)=>`<tr><td>${v.min}${v.max===Infinity?"+":"–"+v.max}</td><td>${v.off}%</td><td>${money(rate(p,i))}</td><td>${money(total(p,i))}</td></tr>`).join("")}</tbody></table></div><p class="small muted" style="margin-top:8px">Tier 3 covers 31–75; Mega begins at 76 to avoid a boundary overlap.</p>`;
 if(step===3)content=`<h2>Set the deadline and launch</h2><div class="field"><label for="duration">Pool duration</label><select id="duration" name="duration">${[6,12,24].map(v=>`<option value="${v}" ${v==draft.duration?"selected":""}>${v} hours</option>`).join("")}</select></div><div class="callout success">Launching creates a unique invite link. Join checkout to become the first participating student. No payment is collected automatically.</div><p class="muted">Share the link with classmates. The invitation carries a snapshot of the custom pool. Live participants and refunds are stored locally, not synchronized across devices.</p>`;
 return `<button class="btn ghost back" data-nav="home">‹ Explore pools</button><div class="page-title"><div><h1>Start a print pool</h1><p>Bring your batchmates together in four simple steps.</p></div></div>
 <div class="wizard-steps">${labels.map((s,i)=>`<div class="wizard-step ${i===step?"current":i<step?"done":""}">${i+1}. ${s}</div>`).join("")}</div>
 <div class="two-col"><section class="panel"><form id="wizard">${content}<div class="wizard-buttons">${step>0?`<button type="button" class="btn secondary" data-prev>Previous</button>`:""}<button class="btn primary" type="submit">${step===3?"Launch print pool":"Continue"}</button></div></form></section><aside class="panel" id="draft-summary">${draftSummary(p)}</aside></div>`;
}
function draftSummary(p){return `<h2>Print cost preview</h2><p class="muted">${esc(p.title||"Your document")} · ${p.pages} pages</p><div class="summary-row"><span>Base price/page</span><strong>${money(p.base)}</strong></div><div class="summary-row"><span>Binding</span><strong>${money(p.bindingFee)}</strong></div><div class="summary-row summary-total"><span>Starting total</span><span>${money(total(p,0))}</span></div><div class="callout success">Mega batch: ${money(total(p,3))} · save ${money(baseTotal(p)-total(p,3))}</div>`;}
function storeFields(form){for(const [k,v] of new FormData(form)){if(k in draft)draft[k]=v;}draft.pages=Number(draft.pages)||1;draft.duration=Number(draft.duration)||12;}
function handlePDF(file){
 if(!file)return;if(!/\.pdf$/i.test(file.name)&&file.type!=="application/pdf"){toast("Choose a PDF file.");return;}
 draft.file=file.name;draft.title=draft.title||file.name.replace(/\.pdf$/i,"").replace(/[-_]/g," ");
 // Explicit simulation: estimate from file size, editable by the user.
 draft.pages=Math.min(2000,Math.max(1,Math.ceil(file.size/35000)));
 const f=$("#wizard");if(f){$("#title").value=draft.title;$("#pages").value=draft.pages;$("#file-note").textContent=`${file.name} · estimated ${draft.pages} pages (editable, simulated)`;$("#draft-summary").innerHTML=draftSummary(draftPool());}
}
function launch(){
 const p=draftPool();p.id="pool-"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);p.people=0;p.end=Date.now()+draft.duration*3600000;p.status=statuses[0];state.pools.unshift(p);save();draft=freshDraft();step=0;nav("detail",p.id);toast("Pool launched! Copy the unique invite or share on WhatsApp.");
}
function applyRefund(p){
 const o=orderFor(p.id);if(!o)return 0;
 const amount=Math.max(0,o.paid-o.refund-total(p));o.refund+=amount;state.wallet+=amount;return amount;
}
function simulate(id){
 const p=get(id);if(!p||!open(p)){toast("This pool has closed.");render();return;}
 const old=rate(p);p.people++;const refund=applyRefund(p);save();render();
 toast(refund?`Price dropped! ${money(refund)} credited to your demo wallet.`:rate(p)<old?`Discount unlocked: ${money(rate(p))}/page!`:"One student joined.");
}
function join(form){
 const p=get(selected);if(!p||!open(p)||orderFor(p.id)){render();return;}
 const data=new FormData(form);p.people++;
 const paid=total(p);
 state.orders.push({id:p.id,paid,refund:0,hub:data.get("hub"),slot:data.get("slot"),code:"BP"+Math.random().toString(36).slice(2,10).toUpperCase().padEnd(8,"0")});
 save();render();toast(`Joined successfully! Demo payment: ${money(paid)}.`);
}
// A compact QR Code version 1-L encoder for the 10-character alphanumeric pickup code.
// Includes Reed–Solomon parity, finder/timing patterns, format information, and quiet zone.
function qrSvg(value){
 const alphabet="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:",data=[];
 const bits=(v,n)=>{for(let i=n-1;i>=0;i--)data.push(v>>i&1);};
 bits(2,4);bits(value.length,9);
 for(let i=0;i<value.length;i+=2){const a=alphabet.indexOf(value[i]);if(i+1<value.length)bits(a*45+alphabet.indexOf(value[i+1]),11);else bits(a,6);}
 bits(0,Math.min(4,152-data.length));while(data.length%8)data.push(0);
 const bytes=[];for(let i=0;i<data.length;i+=8)bytes.push(data.slice(i,i+8).reduce((a,b)=>a*2+b,0));
 for(let i=0;bytes.length<19;i++)bytes.push(i%2?17:236);
 function mul(a,b){let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);if((b>>>i)&1)z^=a;}return z;}
 const divisor=[127,122,154,164,11,68,117],rem=new Array(7).fill(0);
 bytes.forEach(v=>{const factor=v^rem.shift();rem.push(0);for(let i=0;i<7;i++)rem[i]^=mul(divisor[i],factor);});
 const stream=bytes.concat(rem).flatMap(v=>Array.from({length:8},(_,i)=>(v>>(7-i))&1));
 const n=21,m=Array.from({length:n},()=>Array(n).fill(null));
 const set=(x,y,v)=>{if(x>=0&&x<n&&y>=0&&y<n)m[y][x]=v?1:0;};
 for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
 for(const [cx,cy] of [[3,3],[17,3],[3,17]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){let d=Math.max(Math.abs(x),Math.abs(y));set(cx+x,cy+y,d!==2&&d!==4);}
 const format=0x77c4,fb=i=>(format>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,fb(i));set(8,7,fb(6));set(8,8,fb(7));set(7,8,fb(8));for(let i=9;i<15;i++)set(14-i,8,fb(i));
 for(let i=0;i<8;i++)set(n-1-i,8,fb(i));for(let i=8;i<15;i++)set(8,n-15+i,fb(i));set(8,n-8,1);
 let k=0;
 for(let right=n-1;right>=1;right-=2){if(right===6)right=5;for(let v=0;v<n;v++){const y=((right+1)&2)===0?n-1-v:v;for(let j=0;j<2;j++){let x=right-j;if(m[y][x]===null)set(x,y,(stream[k++]||0)^((x+y)%2===0));}}}
 let path="";for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m[y][x])path+=`M${x+4} ${y+4}h1v1h-1z`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" role="img" aria-label="Pickup QR code ${esc(value)}" shape-rendering="crispEdges"><rect width="29" height="29" fill="white"/><path d="${path}" fill="#000"/></svg>`;
}
function mine(){
 const orders=state.orders.filter(o=>get(o.id));const savings=orders.reduce((a,o)=>a+baseTotal(get(o.id))-(o.paid-o.refund),0);
 return `<div class="page-title"><div><h1>My prints</h1><p>Track your orders, savings, refunds and pickup codes.</p></div><button class="btn primary" data-nav="home">Find a print pool</button></div>
 <div class="stats"><div class="stat"><div class="stat-icon">#</div><div><strong>${orders.length}</strong><span>Joined pools</span></div></div><div class="stat"><div class="stat-icon">₹</div><div><strong>${money(savings)}</strong><span>Saved vs. base rates</span></div></div><div class="stat wallet"><div><span class="muted">Demo wallet cashback</span><strong>${money(state.wallet)}</strong></div></div></div>
 <div class="grid">${orders.length?orders.map(o=>{const p=get(o.id);return `<article class="card order-card"><div class="card-top"><span class="tag">${esc(p.course)}</span><span class="pill green">${open(p)?"Pool open":p.status===statuses[0]?"Pool closed":esc(p.status)}</span></div><h3 style="margin:12px 0">${esc(p.title)}</h3><p class="meta">${p.people} participants · ${p.pages} pages</p><div class="summary-row"><span>Current price/page</span><strong>${money(rate(p))}</strong></div><div class="summary-row"><span>Paid (net)</span><strong>${money(o.paid-o.refund)}</strong></div><div class="summary-row"><span>Refund received</span><strong class="discount">${money(o.refund)}</strong></div><div class="qr-wrap">${qrSvg(o.code)}<div><strong>Pickup code</strong><br><code>${esc(o.code)}</code><p class="small muted">${esc(o.hub)}<br>${esc(o.slot)}</p></div></div><p class="small muted">${p.status==="Ready for Pickup"?"Show your QR at pickup.":"QR reserved; collect when ready."}</p><button class="btn secondary" style="margin-top:12px;width:100%" data-detail="${esc(p.id)}">View pool</button></article>`;}).join(""):`<div class="panel empty"><h3>Your first print is waiting</h3><p>Join an active pool to see your order, discounts and pickup QR.</p><button class="btn primary" data-nav="home">Explore pools</button></div>`}</div>`;
}
function admin(){
 const closed=state.pools.filter(p=>!open(p)),groups={};
 closed.forEach(p=>{const key=[p.mode,p.binding,p.hub].join(" · ");(groups[key]??=[]).push(p);});
 const active=state.pools.filter(open);
 return `<div class="page-title"><div><h1>Print shop dashboard</h1><p>Batch jobs by specification and campus pickup hub.</p></div><span class="pill green">Operator demo</span></div><div class="stats"><div class="stat"><div class="stat-icon">#</div><div><strong>${closed.length}</strong><span>Closed print jobs</span></div></div><div class="stat"><div class="stat-icon">P</div><div><strong>${closed.reduce((s,p)=>s+p.pages*p.people,0).toLocaleString("en-IN")}</strong><span>Total printed pages</span></div></div><div class="stat"><div class="stat-icon">✓</div><div><strong>${closed.filter(p=>p.status===statuses[3]).length}</strong><span>Ready for pickup</span></div></div></div>
 <section class="panel"><h2>Closed pools · fulfillment batches</h2>${Object.keys(groups).length?Object.entries(groups).map(([key,ps])=>`<div class="admin-group"><h3>${esc(key)}</h3><div class="table-wrap"><table><thead><tr><th>Document</th><th>Students</th><th>Pages</th><th>Campus</th><th>Status</th></tr></thead><tbody>${ps.map(p=>`<tr><td><strong>${esc(p.title)}</strong><br><span class="small muted">${esc(p.sides)}</span></td><td>${p.people}</td><td>${p.pages*p.people}</td><td>${esc(p.campus)}</td><td><select aria-label="Fulfillment status for ${esc(p.title)}" data-status="${esc(p.id)}">${statuses.map(v=>`<option value="${v}" ${v===p.status?"selected":""}>${v===statuses[0]?"Pool closed — awaiting print":v}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table></div></div>`).join(""):"<p class='muted'>No closed pools yet.</p>"}</section>
 <section class="panel" style="margin-top:18px"><h2>Active pools</h2><p class="muted">Close a pool early for demo fulfillment testing.</p><div class="table-wrap"><table><thead><tr><th>Document</th><th>Students</th><th>Time left</th><th>Demo action</th></tr></thead><tbody>${active.map(p=>`<tr><td>${esc(p.title)}</td><td>${p.people}</td><td class="timer" data-timer="${esc(p.id)}">${timeText(p)}</td><td><button class="btn secondary" data-close="${esc(p.id)}">Close pool (demo)</button></td></tr>`).join("")}</tbody></table></div></section>`;
}
function about(){return `<div class="page-title"><div><h1>About BatchPrint</h1><p>Group buying for more affordable student printing.</p></div></div><section class="panel about-copy"><h2>Print together. Pay less.</h2><p>BatchPrint is a university print-pooling concept inspired by the Tuángòu team-purchase model. Students combine document orders to unlock volume discounts, while campus pickup hubs simplify distribution.</p><h3>Project features</h3><ul><li>Responsive campus pool browser with search and live countdowns.</li><li>Four-step print pool creation with simulated PDF page detection.</li><li>Dynamic per-page pricing, simulated checkout and wallet refunds.</li><li>Student order dashboard with pickup QR codes and print-shop fulfillment status.</li></ul><div class="about-credit"><strong>Student: Shahjil Shakeel</strong><br>Web Designing Workshop · AIML-5<br>ABES Engineering College<br><span class="small muted">HTML, CSS and vanilla JavaScript · Educational prototype</span></div><p class="muted">This project is a browser-only demonstration built with AI assistance. Login, real payments, network synchronization, document printing and payment refunds are not connected to a backend. Sample data is fictional.</p><button class="btn secondary" id="reset">Reset demo data</button></section>`;}
function render(){
 count=state.pools.filter(open).length;
 document.querySelectorAll("[data-nav].nav-link").forEach(el=>{el.classList.toggle("active",el.dataset.nav===page);if(el.dataset.nav===page)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current");});
 main.innerHTML=({home,detail,create,mine,admin,about}[page]||home)();
 if(page==="create"){
   const f=$("#wizard");
   f?.addEventListener("input",()=>{storeFields(f);$("#draft-summary").innerHTML=draftSummary(draftPool());});
   $("#file")?.addEventListener("change",e=>handlePDF(e.target.files[0]));
   const drop=$("#drop");drop?.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("drag");});drop?.addEventListener("dragleave",()=>drop.classList.remove("drag"));drop?.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("drag");handlePDF(e.dataTransfer.files[0]);});
 }
 if(page==="home"){
  $("#campus")?.addEventListener("change",e=>{campus=e.target.value;render();});
  $("#search")?.addEventListener("input",e=>{query=e.target.value;const list=state.pools.filter(p=>open(p)&&(campus==="All campuses"||p.campus===campus)&&`${p.title} ${p.course}`.toLowerCase().includes(query.toLowerCase()));$("#pool-grid").innerHTML=list.length?list.map(poolCard).join(""):`<div class="card empty">No matching pools.</div>`;});
 }
}
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.nav){if(b.dataset.nav==="create"&&page!=="create"){step=0;draft=freshDraft();}nav(b.dataset.nav);}
 else if(b.dataset.scroll)document.getElementById(b.dataset.scroll)?.scrollIntoView({behavior:"smooth"});
 else if(b.dataset.detail)nav("detail",b.dataset.detail);
 else if(b.dataset.share)whatsapp(b.dataset.share);
 else if(b.dataset.copy)copyInvite(b.dataset.copy);
 else if(b.dataset.sim)simulate(b.dataset.sim);
 else if(b.hasAttribute("data-prev")){storeFields($("#wizard"));step=Math.max(0,step-1);render();}
 else if(b.dataset.close){const p=get(b.dataset.close);if(p&&open(p)&&confirm("Close this demo pool now?")){p.end=Date.now();save();render();toast("Pool closed and queued for printing.");}}
 else if(b.id==="reset"&&confirm("Reset all demo orders, pools and refunds?")){state=seed();save();nav("home");toast("Demo data reset.");}
});
document.addEventListener("submit",e=>{
 if(e.target.id==="wizard"){e.preventDefault();storeFields(e.target);if(step===3)launch();else{step++;render();}}
 if(e.target.id==="checkout"){e.preventDefault();join(e.target);}
});
document.addEventListener("change",e=>{
 if(e.target.dataset.status){const p=get(e.target.dataset.status);if(p&&!open(p)&&statuses.includes(e.target.value)){p.status=e.target.value;save();render();toast("Fulfillment status updated.");}}
});
let count=state.pools.filter(open).length;
setInterval(()=>{
 const fresh=state.pools.filter(open).length;if(fresh!==count){count=fresh;render();}
 document.querySelectorAll("[data-timer]").forEach(el=>{const p=get(el.dataset.timer);if(p)el.textContent=open(p)?"Ends in "+timeText(p):"Closed";});
},1000);
function fromHash(){
 const params=new URLSearchParams(location.hash.slice(1)),id=params.get("pool");
 if(!id){nav("home",null,false);return;}
 if(!get(id)&&id.startsWith("pool-")&&params.has("snapshot")){
   try{
     const v=JSON.parse(params.get("snapshot"));
     if(v.id===id&&typeof v.title==="string"&&v.title.length<=100&&typeof v.course==="string"&&v.course.length<=24&&campuses.includes(v.campus)&&hubs.includes(v.hub)&&["Black & White","Color"].includes(v.mode)&&["Single-sided","Double-sided"].includes(v.sides)&&["Loose sheets","Staple","Spiral binding","Soft cover"].includes(v.binding)&&Number.isInteger(v.pages)&&v.pages>=1&&v.pages<=2000&&Number.isInteger(v.people)&&v.people>=0&&v.people<=100000&&[160,200,450,500].includes(v.base)&&[0,500,3000,4500].includes(v.bindingFee)&&Number.isFinite(v.end)&&statuses.includes(v.status)){
       state.pools.unshift({id,title:v.title,course:v.course,campus:v.campus,hub:v.hub,mode:v.mode,sides:v.sides,binding:v.binding,pages:v.pages,people:v.people,base:v.base,bindingFee:v.bindingFee,end:v.end,status:v.status});save();
     }
   }catch{/* Invalid invite data is never rendered. */}
 }
 nav("detail",id,false);
}
window.addEventListener("hashchange",fromHash);
fromHash();
})();

