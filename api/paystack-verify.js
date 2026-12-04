/**
 * Vercel Serverless Function: /api/paystack-verify
 * Verifies a Paystack transaction reference securely using PAYSTACK_SECRET_KEY.
 * Set PAYSTACK_SECRET_KEY in Vercel Project Settings > Environment Variables.
 */

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ verified: false, error: "Method not allowed" });
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return res.status(501).json({
      verified: false,
      skipped: true,
      message: "PAYSTACK_SECRET_KEY is not configured in Vercel environment variables."
    });
  }

  try {
    const { reference } = req.body || {};
    if (!reference || typeof reference !== "string") {
      return res.status(400).json({ verified: false, error: "Transaction reference is required." });
    }

    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/json"
        }
      }
    );

    const payload = await response.json();
    const isPaid = Boolean(payload?.status && payload?.data?.status === "success");

    return res.status(200).json({
      verified: isPaid,
      status: payload?.data?.status || "unknown",
      amount: payload?.data?.amount ? payload.data.amount / 100 : 0,
      currency: payload?.data?.currency || "GHS",
      reference: payload?.data?.reference || reference
    });
  } catch (err) {
    return res.status(500).json({
      verified: false,
      error: err?.message || "Failed to verify Paystack transaction"
    });
  }
}
