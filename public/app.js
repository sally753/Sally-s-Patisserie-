const WA="233243049866";
const $=s=>document.querySelector(s),money=v=>"GH₵"+v.toFixed(2);
const priceText=p=>p.price==null?"Price to be confirmed":money(p.price)+(p.pack?` / ${p.pack} pieces`:"");
const f=$("#f"),pay=$("#pay"),dlg=$("#dlg"),items={};
let cart={};try{cart=JSON.parse(localStorage.cart||"{}")}catch{}
const today=new Date().toLocaleDateString("en-CA");pay.date.min=today;
function draw(){
  for(const k in cart)if(!items[k])delete cart[k];
  try{localStorage.cart=JSON.stringify(cart)}catch{}
  const names=Object.keys(cart),unpriced=names.filter(k=>items[k].price==null);
  $("#n").textContent=names.length;
  $("#basket").innerHTML=names.map(k=>`<div class="row"><span>${k}<br>${priceText(items[k])}${items[k].pack?`<br><small>${cart[k]} pack(s) = ${cart[k]*items[k].pack} pieces</small>`:""}</span><input type="number" min="1" max="500" value="${cart[k]}" data-q="${k}" aria-label="Quantity of ${k}"><button type="button" class="btn" data-r="${k}">Remove</button></div>`).join("")||"<p>Your basket is empty. Add treats from the menu.</p>";
  $("#total").textContent=!names.length?"":unpriced.length?`Online payment isn’t available for ${unpriced.join(", ")} yet. Use the enquiry form below to order on WhatsApp.`:"Total: "+money(names.reduce((s,k)=>s+items[k].price*cart[k],0));
  $("#paybtn").disabled=!names.length||unpriced.length>0;
  document.querySelectorAll("[data-add]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.add in cart));
  const notes=f.msg.value.split("\n").filter(l=>l&&!/ × \d+$/.test(l));
  f.msg.value=[...names.map(k=>`${k} × ${cart[k]}`),...notes].join("\n");
}
fetch("/catalog.json").then(r=>r.json()).then(cats=>{
  $("#cat").innerHTML=cats.map(c=>`<h2>${c.title}</h2><div class="grid">`+c.items.map(p=>{items[p.name]=p;return`<article class="item"><div class="pic"><button class="view" data-view="${p.name}" aria-label="About ${p.name}">${p.image?`<img loading="lazy" src="/img/${p.image}.jpg" alt="${p.name}">`:`<div class="none">Photo to come</div>`}</button><span class="price">${p.price==null?"Ask us":`GH₵${p.price}${p.pack?`<br>/ ${p.pack} pcs`:""}`}</span></div><button class="btn" data-add="${p.name}">${p.name}</button></article>`}).join("")+"</div>").join("");
  draw();
  options=Object.keys(items).map(n=>`<option>${n}</option>`).join("");addLine();
}).catch(()=>$("#cat").textContent="The menu could not load. Refresh the page.");
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-add],[data-r],[data-view],[data-close]");if(!b)return;
  const{add,r,view}=b.dataset;
  if(view){const p=items[view];dlg.innerHTML=`${p.image?`<img src="/img/${p.image}.jpg" alt="${p.name}">`:"<p>Photo to come</p>"}<h3>${p.name}</h3><p>${p.description}</p><p>${priceText(p)}</p><button class="btn" data-close>Close</button>`;return dlg.showModal()}
  if("close" in b.dataset)return dlg.close();
  if(add){add in cart?delete cart[add]:cart[add]=1}else delete cart[r];
  draw();
});
$("#basket").addEventListener("change",e=>{const k=e.target.dataset.q;if(k){cart[k]=Math.min(500,Math.max(1,parseInt(e.target.value)||1));draw()}});
pay.onsubmit=async e=>{
  e.preventDefault();const btn=$("#paybtn"),err=$("#payerr");err.textContent="";btn.disabled=true;
  try{
    const r=await fetch("/api/checkout",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...Object.fromEntries(new FormData(pay)),items:cart})});
    const d=await r.json();if(!r.ok)throw Error(d.error);
    location.href=d.url;
  }catch(x){err.textContent=x.message||"Checkout failed. Try again.";btn.disabled=false}
};
f.onsubmit=e=>{
  e.preventDefault();f.querySelectorAll(".err").forEach(x=>x.remove());$("#done").hidden=true;
  const d=Object.fromEntries(new FormData(f));let bad;
  const fail=(k,m)=>{f.elements[k].insertAdjacentHTML("afterend",`<span class="err" role="alert">${m}</span>`);bad??=f.elements[k]};
  if(d.name.trim().length<2)fail("name","Enter your name.");
  if(!/^\+?\d{9,15}$/.test(d.phone.replace(/[\s()-]/g,"")))fail("phone","Enter a phone number with 9 to 15 digits.");
  if(!d.date||d.date<today)fail("date","Choose today or a later date.");
  if(d.msg.trim().length<3)fail("msg","Tell us what you would like.");
  if(bad)return bad.focus();
  const text=`Hello Sally’s Pâtisserie,\n${d.msg}\nDate needed: ${d.date}\nName: ${d.name}\nPhone: ${d.phone}`;
  $("#out").textContent=text;$("#how").textContent="Your enquiry is ready. Tap Send on WhatsApp, then press send in WhatsApp.";
  const s=$("#send");s.hidden=false;s.href=`https://wa.me/${WA}?text=${encodeURIComponent(text)}`;$("#done").hidden=false;
};
$("#copy").onclick=e=>navigator.clipboard.writeText($("#out").textContent).then(()=>e.target.textContent="Copied");

const bf=$("#bulkf");let options="";bf.date.min=today;
function addLine(){
  $("#lines").insertAdjacentHTML("beforeend",`<fieldset class="line"><label>Product<select data-f="name" required><option value="">Choose a product</option>${options}</select></label><label>Quantity (pieces or items)<input data-f="qty" type="number" min="1" max="100000" step="1" required></label><label>Pack size or arrangement<input data-f="pack" maxlength="100" placeholder="e.g. boxes of 12"></label><button type="button" class="drop">Remove this product</button></fieldset>`);
}
$("#addline").onclick=addLine;
$("#lines").onclick=e=>{if(e.target.matches(".drop")&&$("#lines").children.length>1)e.target.parentElement.remove()};
bf.onsubmit=async e=>{
  e.preventDefault();const btn=$("#bulkbtn"),err=$("#bulkerr"),ok=$("#bulkok");err.textContent="";btn.disabled=true;
  const lines=[...document.querySelectorAll(".line")].map(l=>{const v=k=>l.querySelector(`[data-f=${k}]`).value;return{name:v("name"),qty:Number(v("qty")),pack:v("pack")}});
  try{
    const r=await fetch("/api/enquiry",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...Object.fromEntries(new FormData(bf)),lines})});
    const d=await r.json();if(!r.ok)throw Error(d.error);
    bf.hidden=true;ok.hidden=false;
    ok.innerHTML=`<h3>Enquiry received</h3><p>Thank you. Your reference is <b>${d.ref}</b>. We will contact you with a personalised quotation. You have not been charged.</p>`;ok.focus();
  }catch(x){err.textContent=x.message||"Your enquiry could not be sent. Please try again.";btn.disabled=false}
};
