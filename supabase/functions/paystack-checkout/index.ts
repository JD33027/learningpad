import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AUTHORITATIVE_CREDIT_PACKS: Record<string, { priceGHS: number; credits: number; name: string }> = {
  "starter-pack": { priceGHS: 5, credits: 8, name: "Sunday Starter" },
  "monthly-pass": { priceGHS: 25, credits: 50, name: "Monthly Teacher" },
  "term-pass": { priceGHS: 60, credits: 250, name: "Full Term Pass" },
  "school-pack": { priceGHS: 350, credits: 1500, name: "School Staff Pack" },
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return jsonResponse({ error: "Please sign in first to complete checkout." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY") || "";

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return jsonResponse({ error: "Session expired. Please sign in again." }, 401);
    }
    const user = userData.user;

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");

    if (!paystackSecret) {
      return jsonResponse(
        {
          error:
            "PAYSTACK_SECRET_KEY is not configured in Supabase Edge Function Secrets yet.",
          code: "MISSING_PAYSTACK_SECRET",
        },
        503
      );
    }

    // 1. Initialize server-locked Marketplace split payment (80% Seller Subaccount / 20% LearningPad)
    if (action === "initialize_marketplace") {
      const listingId = String(body.listingId || "").trim();
      const callbackUrl = String(body.callbackUrl || "").trim();
      if (!listingId) {
        return jsonResponse({ error: "Missing listingId." }, 400);
      }

      const { data: listing, error: listErr } = await supabaseAdmin
        .from("marketplace_listings")
        .select("*")
        .eq("id", listingId)
        .eq("status", "approved")
        .maybeSingle();

      if (listErr || !listing) {
        return jsonResponse({ error: "This marketplace resource is no longer available." }, 404);
      }

      if (listing.seller_user_id === user.id) {
        return jsonResponse({ error: "You already own this resource as its creator." }, 400);
      }

      // Check if buyer already purchased
      const { data: existingPurchase } = await supabaseAdmin
        .from("marketplace_purchases")
        .select("id")
        .eq("listing_id", listingId)
        .eq("buyer_user_id", user.id)
        .eq("status", "completed")
        .maybeSingle();

      if (existingPurchase) {
        return jsonResponse({ alreadyPurchased: true, listingId });
      }

      // Fetch seller Paystack Subaccount code
      const { data: sellerProfile } = await supabaseAdmin
        .from("teacher_profiles")
        .select("paystack_subaccount_code")
        .eq("user_id", listing.seller_user_id)
        .maybeSingle();

      const subaccountCode = (sellerProfile?.paystack_subaccount_code || "").trim();
      const priceGHS = Number(listing.price_ghs);
      const amountPesewas = Math.round(priceGHS * 100);
      const reference = `LPMKT_${Date.now()}_${Math.floor(Math.random() * 900000 + 100000)}`;

      const initPayload: Record<string, unknown> = {
        email: user.email || "teacher@learningpad.gh",
        amount: amountPesewas,
        currency: "GHS",
        reference,
        channels: ["mobile_money", "card"],
        metadata: {
          mode: "marketplace",
          listing_id: listing.id,
          listing_title: listing.title,
          buyer_user_id: user.id,
          seller_user_id: listing.seller_user_id,
        },
      };

      if (callbackUrl) {
        initPayload.callback_url = callbackUrl;
      }
      if (subaccountCode) {
        initPayload.subaccount = subaccountCode;
        // Paystack takes its transaction fee from subaccount or main account cleanly;
        // percentage_charge (20%) was locked on subaccount creation so LearningPad keeps 20% and Seller receives 80%.
        initPayload.bearer = "subaccount";
      }

      const psRes = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${paystackSecret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(initPayload),
      });
      const psJson = await psRes.json().catch(() => ({}));
      if (!psRes.ok || !psJson?.status || !psJson?.data?.access_code) {
        return jsonResponse(
          { error: psJson?.message || "Could not initialize Paystack checkout." },
          400
        );
      }

      return jsonResponse({
        reference,
        access_code: psJson.data.access_code,
        authorization_url: psJson.data.authorization_url,
        amountGHS: priceGHS,
        amountPesewas,
        subaccountCode,
      });
    }

    // 2. Server-side verification for BOTH Credit Packs AND Marketplace Purchases
    if (action === "verify") {
      const reference = String(body.reference || "").trim();
      const mode = String(body.mode || "credits");
      if (!reference) {
        return jsonResponse({ error: "Missing Paystack payment reference." }, 400);
      }

      const verifyRes = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: { Authorization: `Bearer ${paystackSecret}` },
        }
      );
      const verifyJson = await verifyRes.json().catch(() => ({}));
      const tx = verifyJson?.data;

      if (!verifyRes.ok || !verifyJson?.status || tx?.status !== "success") {
        return jsonResponse(
          { error: verifyJson?.message || "Payment has not been confirmed by Paystack yet." },
          400
        );
      }

      if (String(tx.currency || "").toUpperCase() !== "GHS") {
        return jsonResponse({ error: "Unexpected payment currency." }, 400);
      }

      const paidPesewas = Number(tx.amount || 0);

      // MODE A: Credit Pack Top-Up Verification
      if (mode === "credits") {
        const planId = String(body.planId || tx?.metadata?.plan_id || "").trim();
        const pack = AUTHORITATIVE_CREDIT_PACKS[planId];
        if (!pack) {
          return jsonResponse({ error: "Unknown credit pack plan." }, 400);
        }

        if (paidPesewas < Math.round(pack.priceGHS * 100)) {
          return jsonResponse({ error: "Verified payment amount does not match selected pack." }, 400);
        }

        // Idempotency check
        const { data: existingTx } = await supabaseAdmin
          .from("credit_transactions")
          .select("id")
          .eq("paystack_reference", reference)
          .maybeSingle();

        const { data: profileRow } = await supabaseAdmin
          .from("teacher_profiles")
          .select("credits_balance")
          .eq("user_id", user.id)
          .maybeSingle();

        if (existingTx) {
          return jsonResponse({
            verified: true,
            alreadyCredited: true,
            creditsBalance: Number(profileRow?.credits_balance ?? 0),
          });
        }

        const newBalance = Number(profileRow?.credits_balance ?? 0) + pack.credits;

        const { error: txErr } = await supabaseAdmin.from("credit_transactions").insert({
          user_id: user.id,
          paystack_reference: reference,
          plan_id: planId,
          amount_ghs: pack.priceGHS,
          credits_added: pack.credits,
          status: "completed",
        });

        if (txErr) {
          return jsonResponse({ error: txErr.message }, 500);
        }

        await supabaseAdmin
          .from("teacher_profiles")
          .update({
            credits_balance: newBalance,
            is_paid_member: true,
          })
          .eq("user_id", user.id);

        return jsonResponse({
          verified: true,
          creditsAdded: pack.credits,
          creditsBalance: newBalance,
          planName: pack.name,
        });
      }

      // MODE B: Marketplace Purchase Verification & Unlock
      if (mode === "marketplace") {
        const listingId = String(body.listingId || tx?.metadata?.listing_id || "").trim();
        if (!listingId) {
          return jsonResponse({ error: "Missing listingId for purchase verification." }, 400);
        }

        const { data: listing } = await supabaseAdmin
          .from("marketplace_listings")
          .select("*")
          .eq("id", listingId)
          .maybeSingle();

        if (!listing) {
          return jsonResponse({ error: "Listing not found." }, 404);
        }

        const expectedPrice = Number(listing.price_ghs);
        if (paidPesewas < Math.round(expectedPrice * 100)) {
          return jsonResponse({ error: "Verified payment amount is less than the listing price." }, 400);
        }

        const platformFee = round2(expectedPrice * 0.2);
        const sellerEarnings = round2(expectedPrice - platformFee);
        const subaccountCode = String(tx?.subaccount?.subaccount_code || "");

        // Check if already unlocked
        const { data: existingPurchase } = await supabaseAdmin
          .from("marketplace_purchases")
          .select("id")
          .eq("listing_id", listingId)
          .eq("buyer_user_id", user.id)
          .maybeSingle();

        if (!existingPurchase) {
          const { error: insertErr } = await supabaseAdmin.from("marketplace_purchases").insert({
            listing_id: listingId,
            buyer_user_id: user.id,
            seller_user_id: listing.seller_user_id,
            paystack_reference: reference,
            amount_ghs: expectedPrice,
            platform_fee_ghs: platformFee,
            seller_earnings_ghs: sellerEarnings,
            subaccount_code: subaccountCode,
            status: "completed",
          });

          if (insertErr) {
            return jsonResponse({ error: insertErr.message }, 500);
          }

          await supabaseAdmin
            .from("marketplace_listings")
            .update({ sales_count: Number(listing.sales_count || 0) + 1 })
            .eq("id", listingId);
        }

        // Fetch locked asset now that purchase is verified!
        const { data: asset } = await supabaseAdmin
          .from("marketplace_listing_assets")
          .select("*")
          .eq("listing_id", listingId)
          .maybeSingle();

        let signedDownloadUrl = "";
        if (asset?.storage_file_path) {
          const { data: signed } = await supabaseAdmin.storage
            .from("marketplace-files")
            .createSignedUrl(asset.storage_file_path, 3600, {
              download: asset.file_name || true,
            });
          signedDownloadUrl = signed?.signedUrl || "";
        }

        // If it's a LearningPad editable doc, also copy it straight into the buyer's saved Library!
        let clonedDocId = null;
        if (!existingPurchase && listing.source_type === "learningpad_doc" && asset?.full_doc_payload) {
          const { data: cloned } = await supabaseAdmin
            .from("generated_documents")
            .insert({
              user_id: user.id,
              doc_type: listing.doc_type === "bundle" || listing.doc_type === "worksheet" ? "lesson_plan" : listing.doc_type,
              format_type: listing.level_key === "shs" ? "shs" : "basic_jhs",
              class_name: listing.class_name,
              subject: listing.subject,
              title: `[Purchased] ${listing.title}`,
              payload: asset.full_doc_payload,
            })
            .select("id")
            .single();
          clonedDocId = cloned?.id || null;
        }

        return jsonResponse({
          verified: true,
          listingId,
          sourceType: listing.source_type,
          fullDocPayload: asset?.full_doc_payload || null,
          signedDownloadUrl,
          fileName: asset?.file_name || "",
          clonedDocId,
        });
      }

      return jsonResponse({ error: "Unsupported verification mode." }, 400);
    }

    return jsonResponse({ error: "Unsupported checkout action." }, 400);
  } catch (err: any) {
    return jsonResponse({ error: err?.message || "Unexpected checkout server error." }, 500);
  }
});
