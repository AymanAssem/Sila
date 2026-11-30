// send-push: triggered by a Database Webhook on `notifications` INSERT.
// Sends Web Push (VAPID) to web subscriptions and FCM HTTP v1 to Android/iOS tokens.
// Respects accounts.notify settings. Never puts names or favor text in the payload:
// the push only says that something is waiting; the app shows the details after sign-in.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import webpush from "npm:web-push@3.6.7";
import { SignJWT, importPKCS8 } from "npm:jose@5.9.6";

type Payload = { type: "INSERT"; table: "notifications"; record: { id: string; account_id: string; kind: string; ref_id: string | null } };

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = Deno.env.get("SITE_URL") ?? "";

webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, Deno.env.get("NEXT_PUBLIC_VAPID_PUBLIC_KEY") ?? Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);

const TEXT: Record<string, { ar: string; en: string }> = {
  confirm_request: { ar: "طلب تأكيد صلة بانتظارك", en: "A link is waiting for your confirmation" },
  relationship_confirmed: { ar: "تم تأكيد صلة", en: "A link was confirmed" },
  favor: { ar: "أحد ناسك يطلب خدمة", en: "Someone in your circles asked for a favor" },
  favor_answer: { ar: "رد جديد على طلبك", en: "New answer on your favor" },
  helper_chosen: { ar: "تم اختيارك للمساعدة", en: "You were chosen to help" },
  reveal: { ar: "تمت مشاركة وسيلة تواصل معك لمدة ٢٤ ساعة", en: "A contact was shared with you for 24 hours" },
  reminder: { ar: "حان وقت السؤال عن أحد أقاربك", en: "Time to check in with someone" },
  moment: { ar: "مناسبة عائلية جديدة", en: "A new family moment" },
  invite_claimed: { ar: "انضم أحد أقاربك من دعوتك", en: "A relative joined from your invite" },
};
const SETTING: Record<string, string | undefined> = { favor: "favors", favor_answer: "favors", helper_chosen: "favors", reminder: "reminders", moment: "moments" };

let fcmToken: { value: string; exp: number } | null = null;
async function fcmAccessToken(sa: { client_email: string; private_key: string }) {
  if (fcmToken && fcmToken.exp > Date.now() + 60_000) return fcmToken.value;
  const key = await importPKCS8(sa.private_key, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const json = await res.json();
  fcmToken = { value: json.access_token, exp: Date.now() + json.expires_in * 1000 };
  return fcmToken.value;
}

Deno.serve(async (req) => {
  const body = (await req.json()) as Payload;
  const n = body.record;
  const { data: acc } = await supabase.from("accounts").select("language, notify").eq("id", n.account_id).single();
  if (!acc || !acc.notify?.push) return new Response("push off", { status: 200 });
  const setting = SETTING[n.kind];
  if (setting && acc.notify[setting] === false) return new Response("muted", { status: 200 });
  const lang = acc.language === "en" ? "en" : "ar";
  const title = "Sila | صِلَة";
  const text = TEXT[n.kind]?.[lang] ?? TEXT.confirm_request[lang];
  const url = `${SITE}/${lang}/`;

  const { data: tokens } = await supabase.from("push_tokens").select("platform, token").eq("account_id", n.account_id);
  const sa = Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
  for (const t of tokens ?? []) {
    try {
      if (t.platform === "web") {
        await webpush.sendNotification(JSON.parse(t.token), JSON.stringify({ title, body: text, url }));
      } else if (sa) {
        const cred = JSON.parse(sa);
        const access = await fcmAccessToken(cred);
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${cred.project_id}/messages:send`, {
          method: "POST",
          headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
          body: JSON.stringify({ message: { token: t.token, notification: { title, body: text }, data: { url } } }),
        });
        if (r.status === 404) await supabase.from("push_tokens").delete().eq("token", t.token);
      }
    } catch (e) {
      // Expired web subscription → remove it. Never log personal data.
      if ((e as { statusCode?: number }).statusCode === 410) await supabase.from("push_tokens").delete().eq("token", t.token);
      console.error("push failed", t.platform, (e as Error).message);
    }
  }
  return new Response("ok");
});
