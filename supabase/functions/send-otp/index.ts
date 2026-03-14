import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

interface SendOTPRequest {
  email: string;
  userId?: string;
}

const EMAILJS_SERVICE_ID = "service_dl0qva7";
const EMAILJS_TEMPLATE_ID = "template_5n2lykm";
const EMAILJS_PUBLIC_KEY = "UmaDeupHmxUmDWaXj";

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase configuration");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { email, userId }: SendOTPRequest = await req.json();

    if (!email) {
      throw new Error("Email is required");
    }

    console.log(`Generating OTP for email: ${email}`);

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 60 * 1000); // 60 seconds expiry

    let targetUserId = userId;
    if (!targetUserId) {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("email", email)
        .single();

      if (profileError || !profile) {
        console.error("User not found:", profileError);
        return new Response(
          JSON.stringify({ error: "User not found" }),
          { status: 404, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
      targetUserId = profile.user_id;
    }

    // Invalidate existing OTPs
    await supabase
      .from("otp_codes")
      .update({ verified: true })
      .eq("user_id", targetUserId)
      .eq("verified", false);

    // Store new OTP
    const { error: insertError } = await supabase.from("otp_codes").insert({
      user_id: targetUserId,
      code: otp,
      expires_at: expiresAt.toISOString(),
      verified: false,
    });

    if (insertError) {
      console.error("Failed to store OTP:", insertError);
      throw new Error("Failed to generate OTP");
    }

    // Send email via EmailJS REST API
    const emailjsPayload = {
      service_id: EMAILJS_SERVICE_ID,
      template_id: EMAILJS_TEMPLATE_ID,
      user_id: "UmaDeupHmxUmDWaXj",
      accessToken: "Y-AQmw1kM-Fr_oNVeC0jt",
      template_params: {
        to_email: email,
        otp_code: otp,
        message: `Your secure login code is: ${otp}. It expires in 60 seconds.`,
      },
    };

    const emailjsResponse = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(emailjsPayload),
    });

    if (!emailjsResponse.ok) {
      const errorText = await emailjsResponse.text();
      console.error("EmailJS API error:", errorText);
      throw new Error(`Failed to send email via EmailJS: ${errorText}`);
    }

    console.log(`OTP email sent successfully to ${email} via EmailJS`);

    return new Response(
      JSON.stringify({
        success: true,
        message: "OTP sent successfully to your email",
        expiresAt: expiresAt.toISOString(),
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: unknown) {
    console.error("Error in send-otp function:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
