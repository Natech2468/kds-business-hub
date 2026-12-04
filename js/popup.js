/**
 * KD's Business Hub - AliExpress-Style Promo Pop-up Engine
 * Displays marketing notifications with badges, picture banners, promo codes,
 * and countdown incentives. Fully configurable from Admin.
 */

window.PromoPopup = {
  config: null,

  async init() {
    this.config = await window.KD_DB.getPromoConfig();
    
    // Check if dismissed in this session
    const isDismissed = sessionStorage.getItem("kds_promo_dismissed");
    
    if (this.config && this.config.active && !isDismissed) {
      // Trigger after short pleasant delay (1.5 seconds)
      setTimeout(() => {
        this.showPopup();
      }, 1500);
    }

    // Storage listener
    window.addEventListener("storage", (e) => {
      if (e.key === "kds_promo") {
        this.reload();
      }
    });
  },

  async reload() {
    this.config = await window.KD_DB.getPromoConfig();
  },

  showPopup(force = false) {
    if (!this.config) return;
    if (!this.config.active && !force) return;

    let modal = document.getElementById("aliexpress-promo-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "aliexpress-promo-modal";
      modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm transition-opacity duration-300";
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="relative w-full max-w-lg bg-[#14141a] border-2 border-yellow-500/40 rounded-2xl overflow-hidden shadow-2xl gold-glow animate-pop-in">
        <!-- Close Button -->
        <button onclick="PromoPopup.closePopup()" class="absolute top-3 right-3 z-30 w-8 h-8 rounded-full bg-black/80 text-zinc-300 hover:text-white border border-zinc-700 hover:border-yellow-400 flex items-center justify-center transition">
          ✕
        </button>

        <!-- Promo Banner Image -->
        <div class="relative h-48 sm:h-56 w-full overflow-hidden">
          <img src="${this.config.image_url}" alt="Promotion" class="w-full h-full object-cover">
          <div class="absolute inset-0 bg-gradient-to-t from-[#14141a] via-[#14141a]/40 to-transparent"></div>
          
          <!-- Badge overlay -->
          <div class="absolute top-4 left-4 z-20">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-400 text-black font-extrabold text-xs uppercase tracking-wider shadow-lg">
              ${this.config.badge_text || '⚡ SPECIAL OFFER'}
            </span>
          </div>
        </div>

        <!-- Pop-up Content -->
        <div class="p-6 pt-2 text-center">
          <h3 class="text-xl sm:text-2xl font-black text-white font-heading mb-2">
            ${this.config.title}
          </h3>
          <p class="text-zinc-300 text-sm mb-5 leading-relaxed">
            ${this.config.description}
          </p>

          <!-- Coupon Code Voucher Box -->
          ${this.config.coupon_code ? `
            <div class="bg-black/60 border border-dashed border-yellow-500/50 rounded-xl p-3 mb-5 flex items-center justify-between gap-3">
              <div class="text-left">
                <span class="text-[10px] uppercase font-bold text-yellow-400 tracking-wider block">Campus Promo Code</span>
                <span class="font-mono font-bold text-white text-base tracking-widest">${this.config.coupon_code}</span>
              </div>
              <button onclick="PromoPopup.copyCode('${this.config.coupon_code}')" id="copy-promo-btn" class="px-3 py-1.5 bg-yellow-400/20 hover:bg-yellow-400 text-yellow-300 hover:text-black font-bold text-xs rounded-lg border border-yellow-400/50 transition flex items-center gap-1">
                <span>Copy Code</span>
              </button>
            </div>
          ` : ''}

          <!-- Action Button -->
          <div class="flex flex-col sm:flex-row gap-2">
            <a href="${this.config.button_url || '#catalog'}" onclick="PromoPopup.closePopup()" class="w-full py-3 px-4 bg-gold-gradient text-black font-extrabold rounded-xl shadow-lg shadow-yellow-500/20 hover:scale-[1.02] transition transform text-center block text-sm">
              ${this.config.button_text || 'Claim Deal Now'}
            </a>
          </div>

          <!-- Don't show again link -->
          <button onclick="PromoPopup.closePopup(true)" class="mt-3 text-xs text-zinc-500 hover:text-zinc-300 transition">
            Don't show again this session
          </button>
        </div>
      </div>
    `;

    modal.classList.remove("hidden");
  },

  closePopup(permanent = false) {
    const modal = document.getElementById("aliexpress-promo-modal");
    if (modal) {
      modal.classList.add("hidden");
    }
    if (permanent) {
      sessionStorage.setItem("kds_promo_dismissed", "true");
    }
  },

  copyCode(code) {
    navigator.clipboard.writeText(code).then(() => {
      const btn = document.getElementById("copy-promo-btn");
      if (btn) {
        btn.innerHTML = `<span>✓ Copied!</span>`;
        btn.classList.add("bg-yellow-400", "text-black");
        setTimeout(() => {
          btn.innerHTML = `<span>Copy Code</span>`;
          btn.classList.remove("bg-yellow-400", "text-black");
        }, 2000);
      }
    });
  }
};
