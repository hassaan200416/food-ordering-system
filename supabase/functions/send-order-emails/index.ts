import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (request) => {
  const workerSecret = Deno.env.get("ORDER_EMAIL_WORKER_SECRET");
  if (!workerSecret || request.headers.get("Authorization") !== "Bearer " + workerSecret) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const apiKey = Deno.env.get("BREVO_API_KEY");
  const sender = Deno.env.get("ORDER_EMAIL_FROM");
  if (!apiKey || !sender) return new Response("Email delivery is not configured", { status: 503 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await db.rpc("claim_canteen_emails");
  if (error) return new Response("Unable to claim email jobs", { status: 500 });

  let sent = 0;
  for (const job of data) {
    let deliveryError: string | null = null;
    try {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: { email: sender, name: "FoodOrder" },
          headers: { idempotencyKey: job.id },
          to: [{ email: job.recipient }],
          subject: job.order_number + " · " + job.status,
          textContent: "Order " + job.order_number + " is now " + job.status + ".",
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        if (failure?.code !== "duplicate_parameter") {
          deliveryError = "Provider returned HTTP " + response.status;
        }
      }
    } catch {
      deliveryError = "Could not reach email provider";
    }
    const result = await db.rpc("finish_canteen_email", {
      p_id: job.id, p_attempt: job.attempts, p_error: deliveryError,
    });
    if (result.error) console.error("Email job result could not be recorded", job.id);
    else if (!deliveryError) sent++;
  }
  return Response.json({ sent, claimed: data.length });
});
