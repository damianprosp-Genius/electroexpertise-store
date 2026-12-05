const WA_NUMBER = "5491100000000";
let PRODUCTS = [], CART = JSON.parse(localStorage.getItem("ee_cart") || "[]"), activeCat = "Todas";
const fmt = n => "$" + Number(n || 0).toLocaleString("es-AR");

async function init() {
  const res = await fetch("data/products.json");
  PRODUCTS = await res.json();
  buildCats(); render(); updateCartUI();
}

function buildCats() {
  const set = new Set(["Todas"]);
  PRODUCTS.forEach(p => { const top = (p.categorias || "Componentes").split(">")[0].trim(); if (top) set.add(top); });
  document.getElementById("cat-list").innerHTML = [...set].map(c =>
    `<button class="cat-btn ${c===activeCat?'active':''}" onclick="setCat('${c.replace(/'/g,"\\'")}')">${c}</button>`
  ).join("");
}

function setCat(c) { activeCat = c; buildCats(); render(); }

function render() {
  const q = document.getElementById("q").value.trim().toLowerCase();
  const sort = document.getElementById("sort").value;
  let list = PRODUCTS.filter(p => {
    const top = (p.categorias || "Componentes").split(">")[0].trim();
    if (activeCat !== "Todas" && top !== activeCat) return false;
    return !q || (p.nombre + " " + p.sku + " " + p.categorias + " " + p.tags).toLowerCase().includes(q);
  });
  if (sort === "asc") list.sort((a,b) => a.precio - b.precio);
  if (sort === "desc") list.sort((a,b) => b.precio - a.precio);

  document.getElementById("grid").innerHTML = list.map(p => {
    const img = (p.imagenes && p.imagenes[0]) || "";
    return `<article class="card">
      <div class="card-img" onclick="openModal('${p.sku}')"><img src="${img}" alt="${p.nombre}" loading="lazy" /></div>
      <div class="card-body">
        <div class="card-cat">${(p.categorias || "").split(">").pop().trim()}</div>
        <h2 class="card-title" onclick="openModal('${p.sku}')">${p.nombre}</h2>
        <div class="card-sku">SKU: ${p.sku} · Stock: ${p.stock}</div>
        <div class="card-price">${fmt(p.precio)}</div>
        <div class="card-sub">${fmt(Math.round(p.precio * 0.9))} con transferencia</div>
        <div class="card-actions">
          <button class="btn btn-detail" onclick="openModal('${p.sku}')">Ver ficha</button>
          <button class="btn btn-add" onclick="addCart('${p.sku}')">+ Agregar</button>
        </div>
      </div></article>`;
  }).join("");
}

function openModal(sku) {
  const p = PRODUCTS.find(x => x.sku === sku); if (!p) return;
  const imgs = p.imagenes || [];
  document.getElementById("modal-content").innerHTML = `<button class="close-x" onclick="closeModal()">✕</button>
    <div class="modal-grid">
      <div>
        <div class="gallery-main"><img id="m-main" src="${imgs[0] || ''}" alt="${p.nombre}" /></div>
        <div class="thumbs">${imgs.map((s,i)=>`<img src="${s}" class="${i===0?'active':''}" onclick="document.getElementById('m-main').src='${s}';this.parentNode.querySelectorAll('img').forEach(x=>x.classList.remove('active'));this.classList.add('active')" />`).join("")}</div>
      </div>
      <div>
        <div class="card-cat">${p.categorias}</div>
        <h2 style="margin:6px 0 8px">${p.nombre}</h2>
        <div class="card-sku">SKU: ${p.sku} · Marca: ${p.marca} · Stock: ${p.stock}</div>
        <div class="card-price" style="font-size:1.7rem;margin:10px 0 4px">${fmt(p.precio)}</div>
        <div class="card-sub" style="margin-bottom:14px">${fmt(Math.round(p.precio*0.9))} abonando por transferencia</div>
        <button class="btn btn-add" style="width:100%;padding:12px" onclick="addCart('${p.sku}');closeModal();toggleCart(true)">🛒 Agregar al carrito</button>
        <div class="desc-html">${p.descripcion_html || ""}</div>
      </div>
    </div>`;
  document.getElementById("modal-bg").classList.add("open");
}

function closeModal() { document.getElementById("modal-bg").classList.remove("open"); }
function toggleCart(open) { document.getElementById("drawer").classList.toggle("open", open); }
function addCart(sku) { const f = CART.find(x => x.sku === sku); if (f) f.qty++; else CART.push({ sku, qty: 1 }); saveCart(); }
function chgQty(sku, d) { const i = CART.findIndex(x => x.sku === sku); if (i < 0) return; CART[i].qty += d; if (CART[i].qty <= 0) CART.splice(i, 1); saveCart(); }
function saveCart() { localStorage.setItem("ee_cart", JSON.stringify(CART)); updateCartUI(); }

function updateCartUI() {
  let count = 0, total = 0;
  document.getElementById("cart-items").innerHTML = CART.map(c => {
    const p = PRODUCTS.find(x => x.sku === c.sku); if (!p) return "";
    count += c.qty; total += p.precio * c.qty;
    return `<div class="c-item"><div style="flex:1;min-width:0"><div style="font-size:.85rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${p.nombre}</div><div style="font-size:.8rem;color:var(--accent)">${fmt(p.precio)} c/u</div></div><div class="qty-box"><button onclick="chgQty('${c.sku}',-1)">-</button><span>${c.qty}</span><button onclick="chgQty('${c.sku}',1)">+</button></div></div>`;
  }).join("") || `<p style="color:var(--muted);text-align:center;margin-top:30px">Tu carrito está vacío.</p>`;
  document.getElementById("cart-count").textContent = count;
  document.getElementById("cart-total").textContent = fmt(total);
  document.getElementById("cart-transf").textContent = fmt(Math.round(total * 0.9));
}

async function payMercadoPago() {
  if (!CART.length) return alert("Agregá al menos un producto al carrito.");
  const btn = document.getElementById("btn-mp"); btn.disabled = true; btn.textContent = "Conectando con Mercado Pago...";
  try {
    const items = CART.map(c => { const p = PRODUCTS.find(x => x.sku === c.sku); return { id: p.sku, title: p.nombre, quantity: c.qty, unit_price: p.precio, currency_id: "ARS" }; });
    const res = await fetch("/api/create_preference", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
    const data = await res.json();
    if (data && data.init_point) { window.location.href = data.init_point; return; }
    alert("Configurá MP_ACCESS_TOKEN en Cloudflare Pages para activar el cobro automático con Mercado Pago.");
  } catch (e) {
    alert("Configurá MP_ACCESS_TOKEN en Cloudflare Pages para activar el cobro automático. Podés pedir ahora por WhatsApp.");
  } finally { btn.disabled = false; btn.textContent = "💳 Pagar con Mercado Pago"; }
}

function payWhatsApp() {
  if (!CART.length) return alert("Agregá al menos un producto al carrito.");
  let total = 0;
  const lines = CART.map(c => { const p = PRODUCTS.find(x => x.sku === c.sku); total += p.precio * c.qty; return `• ${c.qty}x ${p.nombre} (${p.sku}) - ${fmt(p.precio * c.qty)}`; });
  window.open(`https://wa.me{WA_NUMBER}?text=${encodeURIComponent(`Hola ElectroExpertise! Pedido:\n\n${lines.join("\n")}\n\nTotal: ${fmt(total)} (${fmt(Math.round(total*0.9))} transf.)`)}`, "_blank");
}

document.getElementById("q").addEventListener("input", render);
init();
