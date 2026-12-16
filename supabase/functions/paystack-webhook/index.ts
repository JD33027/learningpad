import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const AUTHORITATIVE_CREDIT_PACKS: Record<string, { priceGHS: number; credits: number; name: string }> = {
  "starter-pack": { priceGHS: 5, credits: 8, name: "Sunday Starter" },
  "monthly-pass": { priceGHS: 25, credits: 50, name: "Monthly Teacher" },
  "term-pass": { priceGHS: 60, credits: 250, name: "Full Term Pass" },
  "school-pack": { priceGHS: 350, credits: 1500, name: "School Staff Pack" },
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

async function computeHmacSha512Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    if (!paystackSecret) {
      return new Response("Missing PAYSTACK_SECRET_KEY", { status: 500 });
    }

    const rawBody = await req.text();
    const signature = (req.headers.get("x-paystack-signature") || "").trim().toLowerCase();
    const expectedSig = await computeHmacSha512Hex(paystackSecret, rawBody);

    if (!signature || !timingSafeEqual(signature, expectedSig)) {
      return new Response("Invalid signature", { status: 401 });
    }

    const event = JSON.parse(rawBody);
    if (event?.event !== "charge.success") {
      return new Response(JSON.stringify({ received: true, ignored: event?.event || "unknown" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const tx = event.data || {};
    if (String(tx.currency || "").toUpperCase() !== "GHS") {
      return new Response(JSON.stringify({ received: true, ignored: "non-GHS" }), { status: 200 });
    }

    const reference = String(tx.reference || "").trim();
    const paidPesewas = Number(tx.amount || 0);
    const meta = tx.metadata || {};
    const customerEmail = String(tx.customer?.email || "").trim().toLowerCase();

    if (!reference) {
      return new Response(JSON.stringify({ received: true, ignored: "no-reference" }), { status: 200 });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // CASE 1: Marketplace Resource Purchase (80/20 Split)
    if (meta.mode === "marketplace" && meta.listing_id && meta.buyer_user_id) {
      const listingId = String(meta.listing_id);
      const buyerUserId = String(meta.buyer_user_id);

      const { data: listing } = await supabaseAdmin
        .from("marketplace_listings")
        .select("*")
        .eq("id", listingId)
        .maybeSingle();

      if (!listing) {
        return new Response(JSON.stringify({ received: true, note: "listing-not-found" }), { status: 200 });
      }

      const expectedPrice = Number(listing.price_ghs);
      if (paidPesewas < Math.round(expectedPrice * 100)) {
        return new Response(JSON.stringify({ received: true, note: "underpaid" }), { status: 200 });
      }

      const { data: existing } = await supabaseAdmin
        .from("marketplace_purchases")
        .select("id")
        .eq("listing_id", listingId)
        .eq("buyer_user_id", buyerUserId)
        .maybeSingle();

      if (!existing) {
        const platformFee = round2(expectedPrice * 0.2);
        const sellerEarnings = round2(expectedPrice - platformFee);
        const subaccountCode = String(tx.subaccount?.subaccount_code || "");

        const { error: insErr } = await supabaseAdmin.from("marketplace_purchases").insert({
          listing_id: listingId,
          buyer_user_id: buyerUserId,
          seller_user_id: listing.seller_user_id,
          paystack_reference: reference,
          amount_ghs: expectedPrice,
          platform_fee_ghs: platformFee,
          seller_earnings_ghs: sellerEarnings,
          subaccount_code: subaccountCode,
          status: "completed",
        });

        if (!insErr) {
          await supabaseAdmin
            .from("marketplace_listings")
            .update({ sales_count: Number(listing.sales_count || 0) + 1 })
            .eq("id", listingId);

          if (listing.source_type === "learningpad_doc") {
            const { data: asset } = await supabaseAdmin
              .from("marketplace_listing_assets")
              .select("full_doc_payload")
              .eq("listing_id", listingId)
              .maybeSingle();

            if (asset?.full_doc_payload) {
              await supabaseAdmin.from("generated_documents").insert({
                user_id: buyerUserId,
                doc_type:
                  listing.doc_type === "bundle" || listing.doc_type === "worksheet"
                    ? "lesson_plan"
                    : listing.doc_type,
                format_type: listing.level_key === "shs" ? "shs" : "basic_jhs",
                class_name: listing.class_name,
                subject: listing.subject,
                title: `[Purchased] ${listing.title}`,
                payload: asset.full_doc_payload,
              });
            }
          }
        }
      }

      return new Response(JSON.stringify({ received: true, handled: "marketplace" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // CASE 2: Document Credit Pack Top-Up
    const planId = String(meta.plan_id || "").trim();
    const pack = AUTHORITATIVE_CREDIT_PACKS[planId];
    if (pack && paidPesewas >= Math.round(pack.priceGHS * 100)) {
      const { data: existingTx } = await supabaseAdmin
        .from("credit_transactions")
        .select("id")
        .eq("paystack_reference", reference)
        .maybeSingle();

      if (!existingTx) {
        let targetUserId = String(meta.user_id || "").trim();
        let currentCredits = 0;

        if (targetUserId) {
          const { data: prof } = await supabaseAdmin
            .from("teacher_profiles")
            .select("user_id, credits_balance")
            .eq("user_id", targetUserId)
            .maybeSingle();
          if (prof) currentCredits = Number(prof.credits_balance || 0);
        } else if (customerEmail) {
          const { data: prof } = await supabaseAdmin
            .from("teacher_profiles")
            .select("user_id, credits_balance")
            .eq("email", customerEmail)
            .maybeSingle();
          if (prof) {
            targetUserId = prof.user_id;
            currentCredits = Number(prof.credits_balance || 0);
          }
        }

        if (targetUserId) {
          const { error: txErr } = await supabaseAdmin.from("credit_transactions").insert({
            user_id: targetUserId,
            paystack_reference: reference,
            plan_id: planId,
            amount_ghs: pack.priceGHS,
            credits_added: pack.credits,
            status: "completed",
          });

          if (!txErr) {
            await supabaseAdmin
              .from("teacher_profiles")
              .update({
                credits_balance: currentCredits + pack.credits,
                is_paid_member: true,
              })
              .eq("user_id", targetUserId);
          }
        }
      }

      return new Response(JSON.stringify({ received: true, handled: "credits" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ received: true, handled: "none" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Webhook error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
