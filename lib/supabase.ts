/**
 * Supabase client for the production backend. Used when NEXT_PUBLIC_SUPABASE_URL/ANON_KEY
 * are set (otherwise the app runs in demo mode, see lib/config.ts). On native the session
 * is persisted with @capacitor/preferences; on web with localStorage.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { IS_DEMO, SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (IS_DEMO) throw new Error("Supabase is not configured (demo mode)");
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
    });
  }
  return client;
}

/** Calls an RPC and turns `raise exception 'code'` into a SilaError-compatible code. */
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase().rpc(fn, args);
  if (error) {
    const code = /^[a-z_]+$/.test(error.message) ? error.message : "unknown";
    throw Object.assign(new Error(code), { code });
  }
  return data as T;
}

/** Typed wrappers for the RPCs in supabase/migrations/*_rpc.sql. */
export const api = {
  sendOtp: (phone: string) => supabase().auth.signInWithOtp({ phone }),
  verifyOtp: (phone: string, token: string) => supabase().auth.verifyOtp({ phone, token, type: "sms" }),
  completeOnboarding: (a: { displayName: string; gender: string; birthYear: number | null; city: string | null; language: string; privacy: string; adult: boolean }) =>
    rpc<string>("complete_onboarding", { p_display_name: a.displayName, p_gender: a.gender, p_birth_year: a.birthYear, p_city: a.city, p_language: a.language, p_privacy: a.privacy, p_adult: a.adult }),
  addRelative: (anchor: string, relation: string, name: string, gender?: string, birthYear?: number | null, isMinor = false) =>
    rpc<string>("add_relative", { p_anchor: anchor, p_relation: relation, p_display_name: name, p_gender: gender ?? null, p_birth_year: birthYear ?? null, p_is_minor: isMinor }),
  linkExisting: (a: string, b: string, type: string) => rpc<string>("link_existing", { p_person_a: a, p_person_b: b, p_type: type }),
  respondRelationship: (id: string, action: "confirm" | "decline" | "correct", newType?: string) =>
    rpc<void>("respond_relationship", { p_id: id, p_action: action, p_new_type: newType ?? null }),
  createInvite: (personId: string, phone?: string) => rpc<{ code: string; path: string }>("create_invite", { p_person: personId, p_phone: phone ?? null }),
  invitePreview: (code: string) => rpc<{ status: string; inviter?: string; name?: string }>("invite_preview", { p_code: code }),
  claimInvite: (code: string) => rpc<string>("claim_invite", { p_code: code }),
  relationPath: (target: string) => rpc<Array<{ person_id: string; display_name: string | null; gender: "male" | "female"; step: string }> | null>("relation_path", { p_target: target }),
  scanRelate: (token: string) => rpc<{ person_id: string; path: unknown }>("scan_relate", { p_token: token }),
  createFavor: (f: { category: string; body: string; city?: string; maxDegree: 1 | 2; circleIds: string[]; expiresIn: string; requestId: string }) =>
    rpc<string>("create_favor", { p_category: f.category, p_body: f.body, p_city: f.city ?? null, p_max_degree: f.maxDegree, p_circle_ids: f.circleIds, p_expires_in: f.expiresIn, p_request_id: f.requestId }),
  answerFavor: (id: string, answer: string) => rpc<void>("answer_favor", { p_favor: id, p_answer: answer }),
  chooseHelper: (id: string, responder: string) => rpc<void>("choose_helper", { p_favor: id, p_responder: responder }),
  revealContact: (id: string, channel: string) => rpc<string>("reveal_contact", { p_favor: id, p_channel: channel }),
  getRevealedContact: (id: string) => rpc<{ channel: string; value: string; expires_at: string } | null>("get_revealed_contact", { p_reveal: id }),
  setReminder: (personId: string, days: number | null) => rpc<void>("set_reminder", { p_person: personId, p_every_days: days }),
  logContact: (personId: string) => rpc<void>("log_contact", { p_person: personId }),
  postMoment: (kind: string, personId: string) => rpc<string>("post_moment", { p_kind: kind, p_person: personId }),
  exportMyData: () => rpc<unknown>("export_my_data"),
  deleteMyAccount: () => rpc<void>("delete_my_account"),
};
