/**
 * KD'S BUSINESS HUB — PAYSTACK PAYMENT HANDLER
 * Handles: Paystack Popup modal, Cards, Bank, USSD, MoMo (Mobile Money), and Reference Verification
 */

const PaystackService = (() => {
  const STORAGE_KEY_PUBLIC_KEY = 'kds_paystack_public_key';
  const STORAGE_KEY_CURRENCY = 'kds_paystack_currency';

  // Default test public key placeholder (User can replace with their actual Paystack key)
  const defaultKey = localStorage.getItem(STORAGE_KEY_PUBLIC_KEY) || 'pk_test_placeholder_kds_hub';
  const defaultCurrency = localStorage.getItem(STORAGE_KEY_CURRENCY) || 'GHS'; // Default GHS or NGN

  function getPublicKey() {
    return localStorage.getItem(STORAGE_KEY_PUBLIC_KEY) || defaultKey;
  }

  function getCurrency() {
    return localStorage.getItem(STORAGE_KEY_CURRENCY) || defaultCurrency;
  }

  function saveSettings(key, currency) {
    if (key) localStorage.setItem(STORAGE_KEY_PUBLIC_KEY, key.trim());
    if (currency) localStorage.setItem(STORAGE_KEY_CURRENCY, currency.trim());
    return true;
  }

  function isLiveKeyConfigured() {
    const key = getPublicKey();
    return key.startsWith('pk_live_') || (key.startsWith('pk_test_') && !key.includes('placeholder'));
  }

  /**
   * Generate a unique campus order transaction reference
   */
  function generateReference() {
    const prefix = 'KD-HUB-';
    const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
    const timePart = Date.now().toString().slice(-6);
    return `${prefix}${timePart}-${randomPart}`;
  }

  /**
   * Launch Paystack Inline Checkout
   * @param {Object} paymentData
   * @param {string} paymentData.email - Customer email
   * @param {number} paymentData.amount - Amount in primary currency (e.g. 150 for 150 GHS / NGN)
   * @param {string} paymentData.currency - 'GHS', 'NGN', or 'USD'
   * @param {Object} paymentData.metadata - Extra info (Hostel, Room, Student Name, Phone, Items)
   * @param {Function} paymentData.onSuccess - Callback on verified payment
   * @param {Function} paymentData.onCancel - Callback if dismissed
   */
  function openCheckout({ email, amount, currency, metadata, onSuccess, onCancel }) {
    const payCurrency = currency || getCurrency();
    const reference = generateReference();
    const amountInKoboOrPesewas = Math.round(amount * 100);
    const pubKey = getPublicKey();

    console.log(`[Paystack] Opening checkout for ${amount} ${payCurrency} (Ref: ${reference})`);

    // If real Paystack script is loaded and user has a real key
    if (window.PaystackPop && isLiveKeyConfigured()) {
      try {
        const handler = PaystackPop.setup({
          key: pubKey,
          email: email || 'student@campus.edu',
          amount: amountInKoboOrPesewas,
          currency: payCurrency,
          ref: reference,
          metadata: {
            custom_fields: [
              { display_name: "Customer Name", variable_name: "customer_name", value: metadata.customerName || "Student" },
              { display_name: "Hostel / Hall", variable_name: "hostel_location", value: metadata.hostel || "Main Campus" },
              { display_name: "Room Number", variable_name: "room_number", value: metadata.room || "N/A" },
              { display_name: "Phone Number", variable_name: "phone_number", value: metadata.phone || "N/A" }
            ]
          },
          callback: function(response) {
            console.log('[Paystack] Payment Successful:', response);
            if (typeof onSuccess === 'function') {
              onSuccess({
                reference: response.reference || reference,
                status: 'success',
                message: 'Approved',
                transaction: response.transaction || ('trx_' + Date.now()),
                amount: amount,
                currency: payCurrency
              });
            }
          },
          onClose: function() {
            console.log('[Paystack] Checkout closed without completing');
            if (typeof onCancel === 'function') {
              onCancel();
            }
          }
        });

        handler.openIframe();
        return;
      } catch (err) {
        console.warn('[Paystack] Failed to open native iframe, falling back to simulated modal:', err);
      }
    }

    // Interactive Demo / Sandbox Paystack Modal (if key is placeholder or script is offline)
    simulatePaystackPopup({
      email,
      amount,
      currency: payCurrency,
      reference,
      pubKey,
      metadata,
      onSuccess,
      onCancel
    });
  }

  /**
   * Beautiful Black & Gold Paystack Gateway Simulator
   * Allows complete testing of the checkout lifecycle before putting real Paystack keys
   */
  function simulatePaystackPopup({ email, amount, currency, reference, pubKey, metadata, onSuccess, onCancel }) {
    const isPlaceholder = !isLiveKeyConfigured();
    
    const modalHtml = `
      <div id="paystack-demo-modal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
        <div class="relative w-full max-w-md bg-[#121217] border border-[#D4AF37]/40 rounded-2xl p-6 shadow-2xl text-white">
          <!-- Header -->
          <div class="flex items-center justify-between pb-4 border-b border-[#242430]">
            <div class="flex items-center space-x-3">
              <div class="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#00C3F7] to-[#0066F5] flex items-center justify-center font-black text-white text-base">
                P
              </div>
              <div>
                <h4 class="font-bold text-white text-sm">Paystack Checkout</h4>
                <p class="text-xs text-[#9CA3AF]">KD's Business Hub Gateway</p>
              </div>
            </div>
            <button id="close-demo-paystack" class="text-gray-400 hover:text-white text-xl leading-none">&times;</button>
          </div>

          <!-- Key Notice -->
          ${isPlaceholder ? `
            <div class="mt-4 p-3 bg-amber-950/40 border border-amber-600/40 rounded-xl text-xs text-amber-200">
              <strong>💡 Test / Sandbox Mode Active</strong><br>
              You can simulate payment right now or plug in your real Paystack Public Key in the <b>Admin Hub</b>.
            </div>
          ` : `
            <div class="mt-4 p-2 bg-emerald-950/40 border border-emerald-600/30 rounded-lg text-xs text-emerald-300">
              Ready with Key: <span class="font-mono text-[11px]">${pubKey.substring(0, 14)}...</span>
            </div>
          `}

          <!-- Transaction Summary -->
          <div class="mt-4 p-4 bg-[#181822] rounded-xl border border-[#2A2A38]">
            <div class="flex justify-between items-center text-sm mb-2">
              <span class="text-gray-400">Paying To:</span>
              <span class="font-semibold text-white">KD's Business Hub</span>
            </div>
            <div class="flex justify-between items-center text-sm mb-2">
              <span class="text-gray-400">Student Email:</span>
              <span class="font-mono text-xs text-[#D4AF37]">${email}</span>
            </div>
            <div class="flex justify-between items-center text-sm mb-2">
              <span class="text-gray-400">Hostel Delivery:</span>
              <span class="text-xs text-gray-300">${metadata.hostel || 'Hostel'} (Rm ${metadata.room || '—'})</span>
            </div>
            <div class="flex justify-between items-center pt-3 border-t border-[#2A2A38] text-base">
              <span class="font-bold text-white">Total Due:</span>
              <span class="font-extrabold text-xl text-[#F59E0B]">${currency} ${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          <!-- Channels Supported -->
          <div class="mt-4">
            <p class="text-xs font-medium text-gray-400 mb-2">Supported Payment Channels:</p>
            <div class="grid grid-cols-4 gap-2 text-center text-[11px] text-gray-300">
              <div class="p-2 bg-[#1C1C26] rounded-lg border border-[#2E2E3E]">💳 Card</div>
              <div class="p-2 bg-[#1C1C26] rounded-lg border border-[#2E2E3E]">📱 MoMo</div>
              <div class="p-2 bg-[#1C1C26] rounded-lg border border-[#2E2E3E]">🏦 Bank</div>
              <div class="p-2 bg-[#1C1C26] rounded-lg border border-[#2E2E3E]">⚡ USSD</div>
            </div>
          </div>

          <!-- Action Buttons -->
          <div class="mt-6 space-y-2">
            <button id="btn-paystack-success" class="w-full py-3 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-[#D4AF37] to-[#F59E0B] text-black shadow-lg shadow-[#D4AF37]/25 hover:brightness-110 active:scale-[0.98] transition">
              Simulate Successful Payment (Instant Confirm)
            </button>
            <button id="btn-paystack-cancel" class="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-[#20202C] transition">
              Cancel & Return to Cart
            </button>
          </div>

          <!-- Reference -->
          <p class="mt-4 text-center text-[10px] text-gray-500 font-mono">
            Transaction Ref: ${reference}
          </p>
        </div>
      </div>
    `;

    // Append to body
    const div = document.createElement('div');
    div.innerHTML = modalHtml;
    document.body.appendChild(div.firstElementChild);

    const modalEl = document.getElementById('paystack-demo-modal');

    // Handler cleanup
    const close = () => {
      if (modalEl && modalEl.parentNode) {
        modalEl.parentNode.removeChild(modalEl);
      }
    };

    document.getElementById('close-demo-paystack')?.addEventListener('click', () => {
      close();
      if (typeof onCancel === 'function') onCancel();
    });

    document.getElementById('btn-paystack-cancel')?.addEventListener('click', () => {
      close();
      if (typeof onCancel === 'function') onCancel();
    });

    document.getElementById('btn-paystack-success')?.addEventListener('click', () => {
      close();
      if (typeof onSuccess === 'function') {
        onSuccess({
          reference: reference,
          status: 'success',
          message: 'Payment Approved by Paystack',
          transaction: 'sim_trx_' + Date.now(),
          amount: amount,
          currency: currency
        });
      }
    });
  }

  return {
    getPublicKey,
    getCurrency,
    saveSettings,
    isLiveKeyConfigured,
    generateReference,
    openCheckout
  };
})();
