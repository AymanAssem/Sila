// send-invite-sms: optional SMS delivery for an invite the caller created.
// Most invites go through WhatsApp / the share sheet from the device; this is a fallback.
// Requires the caller's JWT; checks ownership through RLS (invites are visible to their creator only).
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

Deno.serve(async (req) => {
  const auth = req.headers.get("authorization") ?? "";
  const { code, phone } = await req.json();
  if (!/^\+[1-9]\d{7,14}$/.test(phone ?? "")) return new Response("invalid_phone", { status: 400 });
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { authorization: auth } } });
  const { data: inv } = await userClient.from("invites").select("code").eq("code", code).maybeSingle();
  if (!inv) return new Response("forbidden", { status: 403 });
  const site = Deno.env.get("SITE_URL") ?? "";
  const text = `صِلَة: أضافك أحد أقاربك. أكّد صلة القرابة ${site}/ar/invite/?code=${code}\nSila: a relative added you. Confirm: ${site}/en/invite/?code=${code}`;
  // Twilio (or any provider): credentials are Supabase secrets, never in the client.
  const sid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const token = Deno.env.get("TWILIO_AUTH_TOKEN");
  const from = Deno.env.get("TWILIO_FROM");
  if (!sid || !token || !from) return new Response("sms_not_configured", { status: 501 });
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { authorization: `Basic ${btoa(`${sid}:${token}`)}`, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ To: phone, From: from, Body: text }),
  });
  await createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!).from("invites").update({ sent_to_phone: phone }).eq("code", code);
  return new Response(r.ok ? "sent" : "provider_error", { status: r.ok ? 200 : 502 });
});
