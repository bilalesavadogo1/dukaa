// Supabase Edge Function: notifier
// Secrets à configurer dans Supabase > Edge Functions > Secrets :
// RESEND_API_KEY, RESEND_FROM. Ne jamais placer ces secrets dans les pages.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);

  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "Authentification requise" }, 401);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM");
  if (!resendKey || !from) return json({ ok: false, skipped: true, reason: "Resend non configuré" });

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: auth } } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user?.email) return json({ error: "Session invalide" }, 401);
  const admin = createClient(url, serviceKey);
  const { data: shop, error: shopError } = await admin.from("boutiques").select("id,nom,devise").eq("proprietaire", userData.user.id).maybeSingle();
  if (shopError || !shop) return json({ error: "Boutique non trouvée" }, 404);

  let body: { type?: string; order_id?: string };
  try { body = await req.json(); } catch { return json({ error: "Corps JSON invalide" }, 400); }

  let subject = "Bienvenue sur Dukaa";
  let html = `<p>Bonjour,</p><p>Votre boutique <strong>${escapeHtml(shop.nom)}</strong> est créée.</p><p>Vous pouvez maintenant ajouter vos produits et partager votre lien.</p>`;
  if (body.type === "order") {
    if (!body.order_id) return json({ error: "order_id requis" }, 400);
    const { data: order, error } = await admin.from("commandes").select("id,numero,total").eq("id", body.order_id).eq("boutique_id", shop.id).maybeSingle();
    if (error || !order) return json({ error: "Commande non trouvée pour cette boutique" }, 404);
    subject = `Nouvelle commande #${order.numero}`;
    html = `<p>Bonjour,</p><p>Une nouvelle commande <strong>#${escapeHtml(order.numero)}</strong> a été enregistrée pour votre boutique.</p><p>Montant : <strong>${Number(order.total).toLocaleString("fr-FR")} ${escapeHtml(shop.devise)}</strong></p><p>Ouvrez votre tableau de bord Dukaa pour la traiter.</p>`;
  } else if (body.type !== "welcome") {
    return json({ error: "Type de notification inconnu" }, 400);
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [userData.user.email], subject, html }),
    });
    if (!response.ok) {
      console.error("Resend failed", response.status, await response.text());
      return json({ ok: false, skipped: true });
    }
    return json({ ok: true });
  } catch (error) {
    console.error("Resend error", error);
    return json({ ok: false, skipped: true });
  }
});

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[char]!));
}
