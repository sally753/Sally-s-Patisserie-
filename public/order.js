const o=document.querySelector("#o"),ref=new URLSearchParams(location.search).get("reference")||"";
async function check(){
  o.textContent="Checking your payment…";
  try{
    const r=await fetch("/api/verify?reference="+encodeURIComponent(ref)),d=await r.json();
    if(!r.ok)throw Error(d.error);
    if(!d.paid)throw Error("We have not received a successful payment for this order.");
    try{localStorage.removeItem("cart")}catch{}
    const text=`Hello Sally’s Pâtisserie, I have paid for order ${ref} (GH₵${d.total}). I am attaching my payment confirmation screenshot.`;
    o.innerHTML=`<h2>Payment received</h2><p>Order <strong></strong><br>Total paid: GH₵${d.total}</p><p>Take a screenshot of this page. Then open WhatsApp, <b>attach the screenshot</b> and send it.</p><a class="btn" href="https://wa.me/233243049866?text=${encodeURIComponent(text)}">Send confirmation on WhatsApp</a>`;
    o.querySelector("strong").textContent=ref;
  }catch(e){
    o.innerHTML=`<p></p><button class="btn">Check again</button> <a class="btn" href="https://wa.me/233243049866">Ask on WhatsApp</a>`;
    o.querySelector("p").textContent=e.message+" If money left your account, do not pay again; contact us.";
    o.querySelector("button").onclick=check;
  }
}
check();
