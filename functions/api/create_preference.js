export async function onRequestPost({ request, env }) {
  if (!env.MP_ACCESS_TOKEN) return new Response(JSON.stringify({ error: "Falta MP_ACCESS_TOKEN" }), { status: 500 });
  const { items } = await request.json();
  const origin = new URL(request.url).origin;
  const r = await fetch("https://mercadopago.com", {
    method: "POST",
    headers: { "Authorization": `Bearer ${env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      items,
      back_urls: { success: `${origin}/?ok=1`, failure: `${origin}/?err=1`, pending: `${origin}/?pend=1` },
      auto_return: "approved"
    })
  });
  const d = await r.json();
  return new Response(JSON.stringify({ init_point: d.init_point }), { status: r.status, headers: { "Content-Type": "application/json" } });
}
