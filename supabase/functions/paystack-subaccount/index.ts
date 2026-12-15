import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const FALLBACK_GHANA_PAYOUT_CHANNELS = {
  mobileMoney: [
    { name: "MTN Mobile Money", code: "MTN", channel: "mtn" },
    { name: "Telecel Cash (Vodafone)", code: "VOD", channel: "telecel" },
    { name: "AT Money (AirtelTigo)", code: "ATL", channel: "at" },
  ],
  banks: [
    { name: "GCB Bank PLC", code: "GH040100" },
    { name: "Ecobank Ghana", code: "GH130100" },
    { name: "Fidelity Bank Ghana", code: "GH240100" },
    { name: "Stanbic Bank Ghana", code: "GH190100" },
    { name: "Absa Bank Ghana", code: "GH030100" },
    { name: "CalBank PLC", code: "GH140100" },
    { name: "Zenith Bank Ghana", code: "GH120100" },
    { name: "Consolidated Bank Ghana (CBG)", code: "GH340100" },
    { name: "Access Bank Ghana", code: "GH280100" },
    { name: "Guaranty Trust Bank (GTBank)", code: "GH230100" },
    { name: "Republic Bank Ghana", code: "GH110100" },
    { name: "Agricultural Development Bank (ADB)", code: "GH080100" },
    { name: "United Bank for Africa (UBA)", code: "GH060100" },
  ],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "list_banks");
    const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY") || "";

    // Action 1: List live Ghana Mobile Money & Bank settlement options
    if (action === "list_banks") {
      if (!paystackSecret) {
        return jsonResponse({
          ...FALLBACK_GHANA_PAYOUT_CHANNELS,
          configured: false,
        });
      }

      try {
        const [momoRes, bankRes] = await Promise.all([
          fetch("https://api.paystack.co/bank?country=ghana&type=mobile_money", {
            headers: { Authorization: `Bearer ${paystackSecret}` },
          }),
          fetch("https://api.paystack.co/bank?country=ghana&type=ghipss", {
            headers: { Authorization: `Bearer ${paystackSecret}` },
          }),
        ]);
        const momoJson = await momoRes.json().catch(() => ({}));
        const bankJson = await bankRes.json().catch(() => ({}));

        const mobileMoney =
          Array.isArray(momoJson?.data) && momoJson.data.length > 0
            ? momoJson.data
                .filter((b: any) => b.active !== false)
                .map((b: any) => ({ name: b.name, code: b.code }))
            : FALLBACK_GHANA_PAYOUT_CHANNELS.mobileMoney;

        const banks =
          Array.isArray(bankJson?.data) && bankJson.data.length > 0
            ? bankJson.data
                .filter((b: any) => b.active !== false)
                .map((b: any) => ({ name: b.name, code: b.code }))
            : FALLBACK_GHANA_PAYOUT_CHANNELS.banks;

        return jsonResponse({ mobileMoney, banks, configured: true });
      } catch {
        return jsonResponse({
          ...FALLBACK_GHANA_PAYOUT_CHANNELS,
          configured: true,
        });
      }
    }

    // All write actions require an authenticated LearningPad teacher
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return jsonResponse({ error: "Please sign in first to connect your payout wallet." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return jsonResponse({ error: "Session expired. Please sign in again." }, 401);
    }
    const user = userData.user;

    if (action === "resolve_account") {
      if (!paystackSecret) {
        return jsonResponse({ resolved: false, message: "Paystack key not configured." });
      }
      const bankCode = String(body.bankCode || "").trim();
      const rawNumber = String(body.accountNumber || "").replace(/[^0-9]/g, "");
      if (!bankCode || rawNumber.length < 9 || rawNumber.length > 16) {
        return jsonResponse({ resolved: false, message: "Enter a full account or MoMo number." });
      }

      try {
        const res = await fetch(
          `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(rawNumber)}&bank_code=${encodeURIComponent(bankCode)}`,
          {
            headers: { Authorization: `Bearer ${paystackSecret}` },
          }
        );
        const json = await res.json().catch(() => ({}));
        if (res.ok && json?.status && json?.data?.account_name) {
          return jsonResponse({
            resolved: true,
            accountName: String(json.data.account_name),
            accountNumber: String(json.data.account_number || rawNumber),
          });
        }
        return jsonResponse({
          resolved: false,
          message: json?.message || "Could not verify account name right now.",
        });
      } catch {
        return jsonResponse({
          resolved: false,
          message: "Account verification service momentarily unavailable.",
        });
      }
    }

    if (action === "register") {
      if (!paystackSecret) {
        return jsonResponse(
          {
            error:
              "Paystack Secret Key is not yet configured on the server. Add PAYSTACK_SECRET_KEY in Supabase Edge Function Secrets to enable live MoMo Subaccount payouts.",
            code: "MISSING_PAYSTACK_SECRET",
          },
          503
        );
      }

      const channel = String(body.channel || "mtn").toLowerCase();
      const bankCode = String(body.bankCode || "").trim();
      const rawNumber = String(body.accountNumber || "").replace(/[^0-9]/g, "");
      const businessName = String(body.businessName || user.user_metadata?.full_name || "LearningPad Educator")
        .trim()
        .slice(0, 80);

      if (!bankCode || rawNumber.length < 9 || rawNumber.length > 16) {
        return jsonResponse(
          { error: "Enter a valid Ghana Mobile Money number (10 digits) or bank account number." },
          400
        );
      }

      // Create Paystack Subaccount with 20% platform commission (80% goes directly to the teacher!)
      const psRes = await fetch("https://api.paystack.co/subaccount", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${paystackSecret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          business_name: businessName,
          settlement_bank: bankCode,
          account_number: rawNumber,
          percentage_charge: 20,
          description: `LearningPad GH Educator Store (${user.email || user.id})`,
          primary_contact_email: user.email || undefined,
          primary_contact_name: businessName,
        }),
      });

      const psJson = await psRes.json().catch(() => ({}));
      if (!psRes.ok || !psJson?.status || !psJson?.data?.subaccount_code) {
        return jsonResponse(
          {
            error:
              psJson?.message ||
              "Paystack could not verify that Mobile Money / Bank account. Double-check the number and network/bank.",
          },
          400
        );
      }

      const subaccountCode = String(psJson.data.subaccount_code);
      const verifiedName = String(psJson.data.account_name || businessName);

      const { error: updateErr } = await supabaseAdmin
        .from("teacher_profiles")
        .upsert(
          {
            user_id: user.id,
            email: (user.email || "").toLowerCase(),
            full_name: verifiedName,
            paystack_subaccount_code: subaccountCode,
            payout_channel: channel,
            payout_bank_code: bankCode,
            payout_account_number: rawNumber,
            payout_account_name: verifiedName,
          },
          { onConflict: "user_id" }
        );

      if (updateErr) {
        return jsonResponse({ error: updateErr.message }, 500);
      }

      return jsonResponse({
        success: true,
        subaccountCode,
        accountName: verifiedName,
        channel,
        bankCode,
        accountNumber: rawNumber,
        platformSplitPercent: 20,
        sellerSplitPercent: 80,
      });
    }

    return jsonResponse({ error: "Unsupported action." }, 400);
  } catch (err: any) {
    return jsonResponse({ error: err?.message || "Unexpected server error." }, 500);
  }
});
