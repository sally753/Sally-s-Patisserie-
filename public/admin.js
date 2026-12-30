const $=s=>document.querySelector(s);let pw="";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const LABEL={paid:"Paid",preparing:"Preparing",ready:"Ready",out_for_delivery:"Out for delivery",completed:"Completed"};
async function api(body){
  const r=await fetch("/api/admin",{method:body?"POST":"GET",headers:{"x-admin-password":pw,"content-type":"application/json"},body:body&&JSON.stringify(body)});
  const d=await r.json();if(!r.ok)throw Error(d.error);return d;
}
async function load(){
  const{orders}=await api();
  $("#list").innerHTML=orders.map(o=>`<article><h3>${esc(o.ref)}: ${LABEL[o.status]}</h3><p>${esc(o.name)}, ${esc(o.phone)}<br>${o.lines.map(l=>`${esc(l.name)} × ${l.qty}`).join(", ")}<br>GH₵${o.amount/100}, ${o.fulfilment} on ${esc(o.date)} ${esc(o.address)}<br>${esc(o.notes)}<br>${Object.entries(o.sms||{}).map(([k,v])=>`SMS (${LABEL[k]}): ${v}`).join("; ")}</p><p>${Object.keys(LABEL).slice(1).filter(s=>s!="out_for_delivery"||o.fulfilment=="delivery").map(s=>`<button class="btn" data-ref="${o.ref}" data-s="${s}">${LABEL[s]}</button>`).join(" ")}</p></article>`).join("")||"<p>No paid orders yet.</p>";
}
$("#login").onsubmit=async e=>{e.preventDefault();pw=e.target.pw.value;$("#msg").textContent="";try{await load()}catch(x){$("#msg").textContent=x.message}};
$("#list").onclick=async e=>{
  const b=e.target.closest("[data-s]");if(!b)return;b.disabled=true;
  try{const d=await api({ref:b.dataset.ref,status:b.dataset.s});await load();$("#msg").textContent=d.message;scrollTo(0,0)}
  catch(x){$("#msg").textContent=x.message;b.disabled=false}
};
