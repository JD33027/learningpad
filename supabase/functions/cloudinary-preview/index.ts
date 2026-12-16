import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sha1Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-1', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function buildThumbUrl(secureUrl: string): string {
  if (!secureUrl || !secureUrl.includes('/upload/')) return secureUrl;
  return secureUrl.replace(
    '/upload/',
    '/upload/c_fill,g_north,w_560,h_320,f_auto,q_auto/'
  );
}

function buildDisplayUrl(secureUrl: string): string {
  if (!secureUrl || !secureUrl.includes('/upload/')) return secureUrl;
  return secureUrl.replace('/upload/', '/upload/f_auto,q_auto,w_900/');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const cloudName = (Deno.env.get('CLOUDINARY_CLOUD_NAME') || '').trim();
    const apiKey = (Deno.env.get('CLOUDINARY_API_KEY') || '').trim();
    const apiSecret = (Deno.env.get('CLOUDINARY_API_SECRET') || '').trim();

    if (!cloudName || !apiKey || !apiSecret) {
      return new Response(
        JSON.stringify({
          configured: false,
          error:
            'Cloudinary secrets (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are not configured yet.',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Authenticate caller using Supabase JWT
    const authHeader = req.headers.get('Authorization') || '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    if (!authHeader || !supabaseUrl || !supabaseAnonKey) {
      return new Response(JSON.stringify({ error: 'Authentication required.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authErr,
    } = await userClient.auth.getUser();

    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Please sign in first.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));
    const fileDataUrl = String(body.fileDataUrl || '').trim();
    const isPdf = Boolean(body.isPdf) || /^data:application\/pdf/i.test(fileDataUrl);
    const alreadyBaked = Boolean(body.alreadyBaked);

    if (!fileDataUrl || !fileDataUrl.startsWith('data:')) {
      return new Response(JSON.stringify({ error: 'Valid fileDataUrl is required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Basic size safety check (~14 MB base64 ceiling for Edge memory safety)
    if (fileDataUrl.length > 14_500_000) {
      return new Response(
        JSON.stringify({ error: 'Preview file is too large (max 10 MB for auto-preview).' }),
        { status: 413, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'learningpad/market-previews';
    const publicId = `${user.id.slice(0, 8)}_${Date.now()}`;

    // Incoming transformation bakes Page-1 extraction + watermark + bottom blur BEFORE storing!
    // That guarantees buyers can NEVER strip URL params or access Page 2+ of a paid PDF!
    const watermarkChain = alreadyBaked
      ? 'w_900,c_limit'
      : isPdf
        ? 'pg_1,w_920,c_limit/e_blur_region:900,g_south,h_0.36,w_1.0/l_text:Arial_36_bold:LEARNINGPAD%20PREVIEW%20ONLY,co_rgb:0f766e,o_24,a_-28,fl_tiled'
        : 'w_920,c_limit/e_blur_region:900,g_south,h_0.36,w_1.0/l_text:Arial_36_bold:LEARNINGPAD%20PREVIEW%20ONLY,co_rgb:0f766e,o_24,a_-28,fl_tiled';

    const format = 'jpg';

    // Cloudinary signature: alphabetical params joined by '&' + apiSecret (no file, api_key, resource_type)
    const signParams: Record<string, string> = {
      folder,
      format,
      public_id: publicId,
      timestamp: String(timestamp),
      transformation: watermarkChain,
    };

    const paramStr = Object.keys(signParams)
      .sort()
      .map((k) => `${k}=${signParams[k]}`)
      .join('&');

    const signature = await sha1Hex(`${paramStr}${apiSecret}`);

    const formData = new FormData();
    formData.append('file', fileDataUrl);
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('public_id', publicId);
    formData.append('format', format);
    formData.append('transformation', watermarkChain);
    formData.append('signature', signature);

    const cldRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );

    const cldJson = await cldRes.json().catch(() => ({}));
    if (!cldRes.ok || !cldJson?.secure_url) {
      return new Response(
        JSON.stringify({
          error: cldJson?.error?.message || `Cloudinary upload failed (${cldRes.status})`,
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const secureUrl = String(cldJson.secure_url);
    return new Response(
      JSON.stringify({
        configured: true,
        publicId: cldJson.public_id,
        previewUrl: buildDisplayUrl(secureUrl),
        thumbUrl: buildThumbUrl(secureUrl),
        pages: Number(cldJson.pages || 1),
        width: cldJson.width,
        height: cldJson.height,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
