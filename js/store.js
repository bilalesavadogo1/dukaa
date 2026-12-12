(() => {
"use strict";
const $=s=>document.querySelector(s),params=new URLSearchParams(location.search),slug=params.get("shop");
let shop=null,products=[],cart={};const key=()=>`dukaa-cart-${slug||"unknown"}`;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>`${new Intl.NumberFormat("fr-FR",{maximumFractionDigits:0}).format(Number(n)||0)} ${shop?.devise||""}`;
const msg=(t,bad=false)=>{const e=$("#checkout-message");e.textContent=t;e.classList.toggle("error",bad);};
function loadCart(){try{cart=JSON.parse(localStorage.getItem(key())||"{}");}catch(_){cart={};}}
function saveCart(){localStorage.setItem(key(),JSON.stringify(cart));renderCartBar();}
function qty(id){return Math.max(0,Number(cart[id])||0);}
function total(){return products.reduce((s,p)=>s+Number(p.prix)*qty(p.id),0);}
function renderCartBar(){const count=Object.values(cart).reduce((a,b)=>a+Number(b),0);$("#cart-bar").classList.toggle("hidden",count===0);$("#cart-count").textContent=`${count} article${count>1?"s":""}`;$("#cart-total").textContent=money(total());}
function renderStore(){
 document.title=`${shop.nom} — Dukaa`;document.documentElement.style.setProperty("--store-color",shop.theme_couleur||"#0B6B4F");if(shop.theme_mode==="sombre")document.body.classList.add("store-dark");
 const cats=["Tous",...new Set(products.map(p=>p.categorie).filter(Boolean))];
 $("#store-root").innerHTML=`<section class="store-hero">${shop.logo_url?`<img class="store-logo" src="${esc(shop.logo_url)}" alt="Logo ${esc(shop.nom)}">`:`<div class="store-logo-fallback">${esc(shop.nom.slice(0,1).toUpperCase())}</div>`}<div><span class="store-location">${esc(shop.ville||"Boutique en ligne")}</span><h1>${esc(shop.nom)}</h1><p>${esc(shop.description||"Bienvenue dans notre boutique. Choisissez vos articles et envoyez-nous votre commande.")}</p><span class="store-contact">Commande directe sur WhatsApp</span></div></section>
 <section class="store-catalog"><div class="catalog-head"><div><p class="eyebrow">NOTRE SÉLECTION</p><h2>Les produits</h2></div><input id="product-search" type="search" placeholder="Rechercher un produit…" aria-label="Rechercher un produit"></div>
 <div class="category-tabs" id="category-tabs">${cats.map((c,i)=>`<button class="category-tab ${i===0?"active":""}" data-category="${esc(c)}">${esc(c)}</button>`).join("")}</div>
 <div id="store-products" class="store-products">${products.length?"":"<div class='empty-state'>Cette boutique n’a pas encore ajouté de produits.</div>"}</div></section>`;
 renderProducts();
 $("#product-search").addEventListener("input",renderProducts);
 $("#category-tabs").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;$$(".category-tab").forEach(x=>x.classList.toggle("active",x===b));renderProducts();});
}
const $$=s=>[...document.querySelectorAll(s)];
function renderProducts(){const q=$("#product-search")?.value.toLowerCase()||"",cat=$(".category-tab.active")?.dataset.category||"Tous";const list=products.filter(p=>(cat==="Tous"||p.categorie===cat)&&(`${p.nom} ${p.description||""}`).toLowerCase().includes(q));
 $("#store-products").innerHTML=list.length?list.map(p=>`<article class="store-product">${p.photo_url?`<img class="store-product-photo" src="${esc(p.photo_url)}" alt="${esc(p.nom)}" loading="lazy">`:`<div class="store-product-photo product-placeholder">${esc(p.nom.slice(0,1).toUpperCase())}</div>`}<div class="store-product-info"><span class="product-category">${esc(p.categorie||"Produit")}</span><h3>${esc(p.nom)}</h3><p>${esc(p.description||"")}</p><strong>${money(p.prix)}</strong><div class="quantity-control"><button data-minus="${p.id}" aria-label="Retirer un ${esc(p.nom)}">−</button><span>${qty(p.id)}</span><button data-plus="${p.id}" aria-label="Ajouter un ${esc(p.nom)}">+</button></div></div></article>`).join(""):"<div class='empty-state'>Aucun produit ne correspond à votre recherche.</div>";
}
$("#store-root").addEventListener("click",e=>{const plus=e.target.closest("[data-plus]"),minus=e.target.closest("[data-minus]");if(!plus&&!minus)return;const id=(plus||minus).dataset[plus?"plus":"minus"];cart[id]=Math.max(0,qty(id)+(plus?1:-1));if(!cart[id])delete cart[id];saveCart();renderProducts();});
$("#open-cart").addEventListener("click",()=>{renderCheckout();$("#cart-dialog").showModal();});
function renderCheckout(){const chosen=products.filter(p=>qty(p.id));$("#cart-lines").innerHTML=chosen.map(p=>`<div class="cart-line"><div><strong>${esc(p.nom)}</strong><small>${qty(p.id)} × ${money(p.prix)}</small></div><strong>${money(p.prix*qty(p.id))}</strong></div>`).join("");$("#checkout-subtotal").textContent=money(total());$("#checkout-total").textContent=money(total());}
$("#checkout-form").addEventListener("submit",async e=>{e.preventDefault();const chosen=products.filter(p=>qty(p.id));if(!chosen.length){msg("Votre panier est vide.",true);return;}const name=$("#customer-name").value.trim(),tel=$("#customer-phone").value.trim();if(!name||!tel){msg("Indiquez votre nom et votre téléphone.",true);return;}$("#place-order").disabled=true;msg("Enregistrement de votre commande…");
 try{const payload={p_slug:slug,p_articles:chosen.map(p=>({produit_id:p.id,quantite:qty(p.id)})),p_nom:name,p_tel:tel,p_adresse:$("#customer-address").value.trim(),p_note:$("#customer-note").value.trim()};
 const {data,error}=await db.rpc("passer_commande",payload);if(error)throw error;const result=Array.isArray(data)?data[0]:data;if(!result?.numero)throw new Error("La base n’a pas retourné de numéro de commande.");
 const lines=chosen.map(p=>`- ${p.nom} × ${qty(p.id)} : ${money(p.prix*qty(p.id))}`).join("\n");
 const text=`Bonjour ${shop.nom}, je souhaite confirmer cette commande.\nCommande n° ${result.numero}\n${lines}\nTotal des produits : ${money(result.total)}\nNom : ${name}\nTéléphone : ${tel}\nAdresse : ${$("#customer-address").value.trim()||"À préciser"}\nRemarque : ${$("#customer-note").value.trim()||"Aucune"}\nMerci de me confirmer les modalités de livraison et de paiement.`;
 cart={};saveCart();$("#cart-dialog").close();window.location.href=`https://wa.me/${String(shop.whatsapp).replace(/\D/g,"")}?text=${encodeURIComponent(text)}`;
 }catch(err){msg(err.message||"Impossible d’enregistrer la commande. Réessayez.",true);}finally{$("#place-order").disabled=false;}
});
$$("[data-close]").forEach(b=>b.addEventListener("click",()=>$("#"+b.dataset.close).close()));
async function boot(){if(!slug){$("#store-root").innerHTML="<div class='empty-state'>Lien de boutique incomplet.</div>";return;}if(!window.dukaaConfigured){$("#store-root").innerHTML="<div class='empty-state'>La boutique n’est pas encore connectée à sa base de données.</div>";return;}
 loadCart();const {data,error}=await db.from("boutiques").select("id,slug,nom,whatsapp,devise,description,ville,logo_url,theme_couleur,theme_mode").eq("slug",slug).maybeSingle();if(error||!data){$("#store-root").innerHTML="<div class='empty-state'>Cette boutique est introuvable ou n’est pas disponible.</div>";return;}shop=data;
 const {data:p,error:pe}=await db.from("produits").select("id,boutique_id,nom,description,prix,photo_url,categorie,actif,ordre").eq("boutique_id",shop.id).eq("actif",true).order("ordre");if(pe){$("#store-root").innerHTML="<div class='empty-state'>Impossible de charger les produits.</div>";return;}products=p||[];renderStore();renderCartBar();}
boot();
})();