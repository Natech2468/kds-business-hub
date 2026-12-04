/**
 * KD's Business Hub - Paystack Payment Integration Engine (Ghana Cedis - GHS)
 * Supports Mobile Money (MTN, Telecel, AirtelTigo), Cards, Bank Transfer, and USSD.
 * Reads Public Key dynamically from KD_CONFIG (Admin Hub or js/config.js).
 */

window.PaystackPayment = {
  async processPayment({ order, onSuccess, onClose }) {
    const publicKey = window.KD_CONFIG?.getPaystackPublicKey() || "";
    const isRealKey = window.KD_CONFIG?.isPaystackConfigured();
    const currency = order.currency || "GHS";
    const reference = order.order_code ? `${order.order_code}-${Date.now().toString().slice(-5)}` : `KD-${Date.now()}`;

    if (!isRealKey) {
      this.openSimulatorModal({ order, currency, reference, onSuccess, onClose });
      return;
    }

    if (typeof PaystackPop === "undefined") {
      alert("Paystack SDK is still loading or blocked by network. Please retry or choose Pay at Pickup Point.");
      if (onClose) onClose();
      return;
    }

    const handler = PaystackPop.setup({
      key: publicKey,
      email: order.customer_email || `${String(order.customer_phone || "0240000000").replace(/\D/g, "")}@kdsbusinesshub.com`,
      amount: Math.round(Number(order.total_amount) * 100), // Convert GHS to pesewas
      currency,
      ref: reference,
      channels: ["mobile_money", "card", "bank", "ussd"],
      metadata: {
        custom_fields: [
          { display_name: "Customer Name", variable_name: "customer_name", value: order.customer_name },
          { display_name: "WhatsApp Phone", variable_name: "customer_phone", value: order.customer_phone },
          { display_name: "Pickup Point", variable_name: "pickup_point", value: order.pickup_point_name },
          { display_name: "Order Code", variable_name: "order_code", value: order.order_code }
        ]
      },
      callback: async function (response) {
        // Optional Vercel server verification if /api/paystack-verify is deployed
        try {
          const verifyRes = await fetch("/api/paystack-verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference: response.reference })
          });
          if (verifyRes.ok) {
            const vData = await verifyRes.json();
            if (vData.verified === false && !vData.skipped) {
              alert("Payment verification failed. Contact KD with reference: " + response.reference);
              if (onClose) onClose();
              return;
            }
          }
        } catch {
          // Local Python server or static host without /api route — proceed with Paystack callback ref
        }
        onSuccess(response);
      },
      onClose: function () {
        if (onClose) onClose();
      }
    });

    handler.openIframe();
  },

  openSimulatorModal({ order, currency, reference, onSuccess, onClose }) {
    const existing = document.getElementById("paystack-sim-modal");
    if (existing) existing.remove();

    const modal = document.createElement("div");
    modal.id = "paystack-sim-modal";
    modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm";
    modal.innerHTML = `
      <div class="w-full max-w-md bg-[#121218] border border-yellow-500/40 rounded-2xl p-6 shadow-2xl animate-pop-in text-white">
        <div class="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-400 to-blue-600 flex items-center justify-center font-black text-white">P</div>
            <div>
              <h4 class="font-bold text-sm">Paystack Checkout (Test Preview)</h4>
              <p class="text-[11px] text-zinc-400">KD's Business Hub • Ghana Cedis (GH₵)</p>
            </div>
          </div>
          <button id="sim-close" class="text-zinc-400 hover:text-white text-lg">✕</button>
        </div>

        <div class="mt-4 p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-[11px] text-amber-200">
          Add your real Paystack Public Key (`pk_test_...` or `pk_live_...`) in <b>Admin Dashboard → Paystack & Supabase Setup</b> to charge real MoMo & Cards.
        </div>

        <div class="mt-4 p-4 rounded-xl bg-black/60 border border-zinc-800 space-y-2 text-xs">
          <div class="flex justify-between"><span class="text-zinc-400">Customer:</span><span class="font-bold">${window.escapeHtml(order.customer_name)}</span></div>
          <div class="flex justify-between"><span class="text-zinc-400">Pickup Point:</span><span class="text-yellow-300 font-semibold">${window.escapeHtml(order.pickup_point_name)}</span></div>
          <div class="flex justify-between pt-2 border-t border-zinc-800 text-sm">
            <span class="font-bold">Total Due:</span>
            <span class="font-black text-yellow-400 font-heading">GH₵ ${Number(order.total_amount).toFixed(2)}</span>
          </div>
        </div>

        <div class="mt-5 space-y-2">
          <button id="sim-approve" class="w-full py-3 bg-gold-gradient text-black font-black text-xs rounded-xl hover:brightness-110 transition">
            ✓ Simulate Successful MoMo / Card Payment
          </button>
          <button id="sim-cancel" class="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold text-xs rounded-xl transition">
            Cancel Payment
          </button>
        </div>

        <p class="mt-3 text-center text-[10px] text-zinc-500 font-mono">Ref: ${reference}</p>
      </div>
    `;
    document.body.appendChild(modal);

    const cleanup = () => modal.remove();
    document.getElementById("sim-close").onclick = () => { cleanup(); if (onClose) onClose(); };
    document.getElementById("sim-cancel").onclick = () => { cleanup(); if (onClose) onClose(); };
    document.getElementById("sim-approve").onclick = () => {
      cleanup();
      onSuccess({ reference, status: "success", currency });
    };
  }
};
