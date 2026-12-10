import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const allowedOrigins = new Set(["https://ederteccelulares-creator.github.io"]);
const corsHeadersFor = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://ederteccelulares-creator.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
});

Deno.serve(async (req: Request) => {
  const corsHeaders = corsHeadersFor(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@silvia-ai.app";
  if (!supabaseUrl || !serviceKey || !publicKey || !privateKey) {
    return new Response(JSON.stringify({ error: "Missing server configuration" }), { status: 503, headers: corsHeaders });
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const now = new Date().toISOString();
  const { data: due, error } = await supabase.from("reminders")
    .select("id,user_id,title,details,due_at")
    .eq("is_done", false).is("notified_at", null).not("due_at", "is", null).lte("due_at", now)
    .order("due_at", { ascending: true }).limit(100);
  if (error) return new Response(JSON.stringify({ error: "Could not load due reminders" }), { status: 500, headers: corsHeaders });

  let sent = 0;
  let skipped = 0;
  for (const reminder of due || []) {
    const { data: subscriptions, error: subError } = await supabase.from("push_subscriptions")
      .select("id,endpoint,p256dh,auth").eq("user_id", reminder.user_id);
    if (subError || !subscriptions?.length) { skipped++; continue; }
    const payload = JSON.stringify({
      title: "Lembrete da Silvia",
      body: reminder.title + (reminder.details ? " — " + reminder.details : ""),
      url: "/?view=reminders",
      tag: "silvia-reminder-" + reminder.id
    });
    let delivered = false;
    for (const sub of subscriptions) {
      try {
        await webpush.sendNotification({
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth }
        }, payload);
        delivered = true;
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await supabase.from("push_subscriptions").delete().eq("id", sub.id);
        }
      }
    }
    if (delivered) await supabase.from("reminders").update({ notified_at: now }).eq("id", reminder.id).is("notified_at", null);
    else skipped++;
  }

  return new Response(JSON.stringify({ processed: due?.length || 0, notifications_sent: sent, skipped }), { status: 200, headers: corsHeaders });
});
