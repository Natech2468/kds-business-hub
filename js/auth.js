/**
 * KD's Business Hub - Customer Account, Session, PIN/Password Reset & Token Wallet
 */

window.Auth = {
  currentUser: null,
  activeView: "login", // 'login' | 'signup' | 'forgot' | 'reset-local' | 'reset-supabase'

  async init() {
    this.currentUser = await window.KD_DB.getCurrentUser();
    this.renderHeaderAuth();
    this.checkSupabaseRecoveryHash();

    window.addEventListener("storage", async (e) => {
      if (e.key === "kds_session_user_id" || e.key === "kds_users") {
        await this.refreshUser();
      }
    });
  },

  async refreshUser() {
    this.currentUser = await window.KD_DB.getCurrentUser();
    this.renderHeaderAuth();
    if (window.CustomerChat) await window.CustomerChat.refreshIdentity();
    if (window.App) window.App.renderCartDrawer();
  },

  getCustomerChatIdentity() {
    if (this.currentUser) {
      return {
        id: this.currentUser.id,
        name: this.currentUser.full_name || "Customer",
        email: this.currentUser.email || ""
      };
    }
    let guestId = localStorage.getItem("kds_guest_chat_id");
    if (!guestId) {
      guestId = "guest-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
      localStorage.setItem("kds_guest_chat_id", guestId);
    }
    return {
      id: guestId,
      name: localStorage.getItem("kds_customer_name") || "Campus Guest",
      email: ""
    };
  },

  checkSupabaseRecoveryHash() {
    const hash = window.location.hash || "";
    if (hash.includes("type=recovery") || hash.includes("reset-password")) {
      if (window.KD_DB.isSupabase()) {
        this.openAuthModal("reset-supabase");
      }
    }
  },

  renderHeaderAuth() {
    const slot = document.getElementById("header-auth-slot");
    if (!slot) return;

    if (this.currentUser) {
      const firstName = window.escapeHtml((this.currentUser.full_name || "Account").split(" ")[0]);
      const tokens = this.currentUser.token_balance || 0;
      const adminBtn = this.currentUser.is_admin
        ? `<a href="admin.html" class="hidden sm:inline-flex items-center gap-1 bg-yellow-400/20 hover:bg-yellow-400 text-yellow-300 hover:text-black border border-yellow-400/50 font-extrabold text-xs px-2.5 py-1.5 rounded-xl transition">👑 Admin</a>`
        : "";
      slot.innerHTML = `
        <div class="flex items-center gap-1.5">
          ${adminBtn}
          <button onclick="Auth.openAccountModal()" class="flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 border border-yellow-500/40 rounded-xl px-2.5 sm:px-3 py-1.5 transition">
            <span class="w-6 h-6 rounded-full bg-gold-gradient text-black font-black text-xs flex items-center justify-center">
              ${firstName.charAt(0).toUpperCase()}
            </span>
            <span class="hidden sm:inline text-xs font-bold text-white">${firstName}</span>
            <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-yellow-400/15 border border-yellow-400/40 text-yellow-300 font-extrabold text-[10px]">
              🪙 ${tokens}
            </span>
          </button>
        </div>
      `;
    } else {
      slot.innerHTML = `
        <button onclick="Auth.openAuthModal('login')" class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-yellow-500/30 hover:border-yellow-400 text-yellow-300 font-bold text-xs px-3 py-2 rounded-xl transition">
          <span>👤</span>
          <span class="hidden sm:inline">Sign In / Join</span>
          <span class="sm:hidden">Login</span>
        </button>
      `;
    }
  },

  openAuthModal(view = "login") {
    this.activeView = view;
    let modal = document.getElementById("auth-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "auth-modal";
      modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm";
      document.body.appendChild(modal);
    }
    modal.classList.remove("hidden");
    this.renderAuthModalBody();
  },

  closeAuthModal() {
    const modal = document.getElementById("auth-modal");
    if (modal) modal.classList.add("hidden");
  },

  async renderAuthModalBody() {
    const modal = document.getElementById("auth-modal");
    if (!modal) return;

    const pickupPoints = await window.KD_DB.getPickupPoints(true);

    let bodyHtml = "";
    if (this.activeView === "login") {
      bodyHtml = `
        <div class="flex gap-2 mb-5 bg-black/60 p-1 rounded-xl border border-zinc-800">
          <button onclick="Auth.openAuthModal('login')" class="flex-1 py-2 rounded-lg text-xs font-extrabold bg-yellow-400 text-black">Sign In</button>
          <button onclick="Auth.openAuthModal('signup')" class="flex-1 py-2 rounded-lg text-xs font-bold text-zinc-400 hover:text-white">Create Account</button>
        </div>

        <form onsubmit="Auth.handleLogin(event)" class="space-y-3.5">
          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-1">Email Address</label>
            <input type="email" id="auth-login-email" required placeholder="student@campus.edu.gh" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none">
          </div>
          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-1">Password / Security PIN</label>
            <input type="password" id="auth-login-password" required placeholder="Enter your password or PIN" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none">
          </div>
          <div class="flex items-center justify-between text-xs">
            <span class="text-zinc-500 text-[11px]">Demo account: kwame@campus.edu.gh / 1234</span>
            <button type="button" onclick="Auth.openAuthModal('forgot')" class="text-yellow-400 hover:underline font-semibold">
              Forgot PIN / Password?
            </button>
          </div>
          <div id="auth-error-box" class="hidden text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-xl p-2.5"></div>
          <button type="submit" class="w-full py-3 bg-gold-gradient text-black font-black text-sm rounded-xl shadow-lg shadow-yellow-500/20">
            Log In to KD's Business Hub
          </button>
        </form>
      `;
    } else if (this.activeView === "signup") {
      bodyHtml = `
        <div class="flex gap-2 mb-5 bg-black/60 p-1 rounded-xl border border-zinc-800">
          <button onclick="Auth.openAuthModal('login')" class="flex-1 py-2 rounded-lg text-xs font-bold text-zinc-400 hover:text-white">Sign In</button>
          <button onclick="Auth.openAuthModal('signup')" class="flex-1 py-2 rounded-lg text-xs font-extrabold bg-yellow-400 text-black">Create Account</button>
        </div>

        <form onsubmit="Auth.handleSignup(event)" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-1">Full Name *</label>
            <input type="text" id="auth-signup-name" required placeholder="e.g. Ama Serwaa" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none">
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-zinc-300 mb-1">Email *</label>
              <input type="email" id="auth-signup-email" required placeholder="you@campus.edu.gh" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none">
            </div>
            <div>
              <label class="block text-xs font-semibold text-zinc-300 mb-1">WhatsApp Phone *</label>
              <input type="tel" id="auth-signup-phone" required placeholder="024 123 4567" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none">
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-1">Default Campus Pickup Point</label>
            <select id="auth-signup-pickup" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none">
              ${pickupPoints.map((pt) => `<option value="${pt.id}">${window.escapeHtml(pt.name)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-1">Create Password / PIN (min 4 characters) *</label>
            <input type="password" id="auth-signup-password" required minlength="4" placeholder="Enter PIN or password" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none">
          </div>
          <div id="auth-error-box" class="hidden text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-xl p-2.5"></div>
          <button type="submit" class="w-full py-3 bg-gold-gradient text-black font-black text-sm rounded-xl shadow-lg shadow-yellow-500/20">
            Create Free Customer Account
          </button>
        </form>
      `;
    } else if (this.activeView === "forgot") {
      bodyHtml = `
        <div class="mb-4">
          <h4 class="text-base font-black text-white font-heading">Forgot Password / Reset PIN</h4>
          <p class="text-xs text-zinc-400 mt-1">
            Enter your account email. ${window.KD_DB.isSupabase()
              ? "We will send a secure reset link to your email."
              : "Verify your registered phone number to set a new PIN immediately."}
          </p>
        </div>

        <form onsubmit="Auth.handleForgotRequest(event)" class="space-y-3.5">
          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-1">Registered Email *</label>
            <input type="email" id="auth-forgot-email" required placeholder="student@campus.edu.gh" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none">
          </div>
          <div id="auth-error-box" class="hidden text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-xl p-2.5"></div>
          <div id="auth-success-box" class="hidden text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-2.5"></div>
          <button type="submit" class="w-full py-3 bg-gold-gradient text-black font-black text-sm rounded-xl">
            Continue PIN / Password Reset
          </button>
          <button type="button" onclick="Auth.openAuthModal('login')" class="w-full py-2 text-xs text-zinc-400 hover:text-white">
            ← Back to Sign In
          </button>
        </form>
      `;
    } else if (this.activeView === "reset-local") {
      const email = sessionStorage.getItem("kds_reset_email") || "";
      bodyHtml = `
        <div class="mb-4">
          <h4 class="text-base font-black text-white font-heading">Reset Your PIN / Password</h4>
          <p class="text-xs text-zinc-400 mt-1">Confirm your registered WhatsApp phone number for <b class="text-yellow-400">${window.escapeHtml(email)}</b>.</p>
        </div>
        <form onsubmit="Auth.handleLocalPinReset(event)" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-1">Registered WhatsApp Phone *</label>
            <input type="tel" id="auth-reset-phone" required placeholder="024 123 4567" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none">
          </div>
          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-1">New PIN / Password (min 4 chars) *</label>
            <input type="password" id="auth-reset-newpin" required minlength="4" placeholder="Enter new PIN" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none">
          </div>
          <div id="auth-error-box" class="hidden text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-xl p-2.5"></div>
          <button type="submit" class="w-full py-3 bg-gold-gradient text-black font-black text-sm rounded-xl">
            Save New PIN & Sign In
          </button>
        </form>
      `;
    } else if (this.activeView === "reset-supabase") {
      bodyHtml = `
        <div class="mb-4">
          <h4 class="text-base font-black text-white font-heading">Set New Password / PIN</h4>
          <p class="text-xs text-zinc-400 mt-1">Enter your new password or PIN below to complete recovery.</p>
        </div>
        <form onsubmit="Auth.handleSupabasePinReset(event)" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-1">New Password / PIN (min 6 chars) *</label>
            <input type="password" id="auth-sb-newpin" required minlength="6" placeholder="Enter new password" class="w-full bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none">
          </div>
          <div id="auth-error-box" class="hidden text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-xl p-2.5"></div>
          <button type="submit" class="w-full py-3 bg-gold-gradient text-black font-black text-sm rounded-xl">
            Update Password
          </button>
        </form>
      `;
    }

    modal.innerHTML = `
      <div class="relative w-full max-w-md bg-[#14141a] border border-yellow-500/40 rounded-2xl p-6 shadow-2xl animate-pop-in">
        <button onclick="Auth.closeAuthModal()" class="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/70 text-zinc-400 hover:text-white border border-zinc-700 flex items-center justify-center">✕</button>
        <div class="flex items-center gap-2.5 mb-5">
          <div class="w-9 h-9 rounded-xl bg-gold-gradient text-black font-black flex items-center justify-center">KD</div>
          <div>
            <h3 class="text-base font-black text-white font-heading">KD's Business Hub</h3>
            <p class="text-[11px] text-yellow-400/80">Customer Account & Token Wallet</p>
          </div>
        </div>
        ${bodyHtml}
      </div>
    `;
  },

  showAuthError(msg) {
    const el = document.getElementById("auth-error-box");
    if (el) {
      el.textContent = msg;
      el.classList.remove("hidden");
    }
  },

  async handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById("auth-login-email").value.trim();
    const password = document.getElementById("auth-login-password").value;
    try {
      const user = await window.KD_DB.signIn({ email, password });
      this.currentUser = user;
      if (user?.default_pickup_point_id && window.DeliveryTimer) {
        window.DeliveryTimer.setPickupPoint(user.default_pickup_point_id);
      }
      this.closeAuthModal();
      await this.refreshUser();
      window.App?.showToast(`Welcome back, ${user.full_name || "Shopper"}!`);
    } catch (err) {
      this.showAuthError(err.message || "Could not sign in.");
    }
  },

  async handleSignup(e) {
    e.preventDefault();
    const fullName = document.getElementById("auth-signup-name").value.trim();
    const email = document.getElementById("auth-signup-email").value.trim();
    const phone = document.getElementById("auth-signup-phone").value.trim();
    const defaultPickupPointId = document.getElementById("auth-signup-pickup").value;
    const password = document.getElementById("auth-signup-password").value;

    try {
      const res = await window.KD_DB.signUp({
        fullName,
        email,
        phone,
        password,
        defaultPickupPointId
      });
      if (res.requiresEmailConfirm) {
        this.showAuthError("Account created! Please check your email to confirm your account, then sign in.");
        return;
      }
      this.currentUser = res.user;
      if (defaultPickupPointId && window.DeliveryTimer) {
        window.DeliveryTimer.setPickupPoint(defaultPickupPointId);
      }
      this.closeAuthModal();
      await this.refreshUser();
      window.App?.showToast(`Account created! Welcome, ${fullName}!`);
    } catch (err) {
      this.showAuthError(err.message || "Could not create account.");
    }
  },

  async handleForgotRequest(e) {
    e.preventDefault();
    const email = document.getElementById("auth-forgot-email").value.trim();
    try {
      const res = await window.KD_DB.requestPasswordReset(email);
      if (res.mode === "supabase") {
        const okBox = document.getElementById("auth-success-box");
        if (okBox) {
          okBox.textContent = `Password reset link sent to ${res.email}. Check your inbox!`;
          okBox.classList.remove("hidden");
        }
      } else {
        sessionStorage.setItem("kds_reset_email", res.email);
        this.openAuthModal("reset-local");
      }
    } catch (err) {
      this.showAuthError(err.message || "Could not start reset.");
    }
  },

  async handleLocalPinReset(e) {
    e.preventDefault();
    const email = sessionStorage.getItem("kds_reset_email") || "";
    const phone = document.getElementById("auth-reset-phone").value.trim();
    const newPassword = document.getElementById("auth-reset-newpin").value;
    try {
      await window.KD_DB.resetPasswordLocal({ email, phone, newPassword });
      const user = await window.KD_DB.signIn({ email, password: newPassword });
      this.currentUser = user;
      this.closeAuthModal();
      await this.refreshUser();
      window.App?.showToast("PIN / Password reset successfully!");
    } catch (err) {
      this.showAuthError(err.message || "Verification failed.");
    }
  },

  async handleSupabasePinReset(e) {
    e.preventDefault();
    const newPassword = document.getElementById("auth-sb-newpin").value;
    try {
      await window.KD_DB.updatePasswordSupabase(newPassword);
      this.closeAuthModal();
      await this.refreshUser();
      window.App?.showToast("Password updated successfully!");
    } catch (err) {
      this.showAuthError(err.message || "Failed to update password.");
    }
  },

  async logout() {
    await window.KD_DB.signOut();
    this.currentUser = null;
    this.closeAccountModal();
    await this.refreshUser();
    window.App?.showToast("Signed out.");
  },

  // =========================================================================
  // CUSTOMER ACCOUNT WALLET & ORDERS MODAL
  // =========================================================================
  async openAccountModal() {
    if (!this.currentUser) {
      this.openAuthModal("login");
      return;
    }

    let modal = document.getElementById("account-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "account-modal";
      modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm";
      document.body.appendChild(modal);
    }

    const orders = await window.KD_DB.getOrders(this.currentUser.id);
    const tokenTxs = await window.KD_DB.getTokenTransactions(this.currentUser.id);
    const tokens = this.currentUser.token_balance || 0;

    modal.innerHTML = `
      <div class="relative w-full max-w-2xl bg-[#14141a] border border-yellow-500/40 rounded-2xl p-6 shadow-2xl animate-pop-in max-h-[90vh] overflow-y-auto">
        <button onclick="Auth.closeAccountModal()" class="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/70 text-zinc-400 hover:text-white border border-zinc-700 flex items-center justify-center">✕</button>

        <div class="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-800">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-gold-gradient text-black font-black text-lg flex items-center justify-center">
              ${window.escapeHtml((this.currentUser.full_name || "C").charAt(0).toUpperCase())}
            </div>
            <div>
              <h3 class="text-lg font-black text-white font-heading">${window.escapeHtml(this.currentUser.full_name)}</h3>
              <p class="text-xs text-zinc-400">${window.escapeHtml(this.currentUser.email)} • ${window.escapeHtml(this.currentUser.phone || "No phone")}</p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${this.currentUser.is_admin ? `
              <a href="admin.html" class="px-3 py-2 rounded-xl bg-gold-gradient text-black text-xs font-black transition">
                👑 Admin Dashboard
              </a>
            ` : ""}
            <button onclick="Auth.closeAccountModal(); CustomerChat.openInbox();" class="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-yellow-300 transition">
              💬 My Item Chats
            </button>
            <button onclick="Auth.logout()" class="px-3 py-2 rounded-xl bg-red-600/20 hover:bg-red-600 text-xs font-bold text-red-300 hover:text-white transition">
              Sign Out
            </button>
          </div>
        </div>

        <!-- KD Token Wallet -->
        <div class="mt-5 p-4 rounded-2xl bg-gradient-to-r from-yellow-500/15 via-black to-yellow-500/10 border border-yellow-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <span class="text-[11px] uppercase tracking-wider font-bold text-yellow-400">KD Reward Token Balance</span>
            <div class="text-2xl font-black text-white font-heading mt-0.5">🪙 ${tokens} Tokens</div>
            <p class="text-[11px] text-zinc-400 mt-0.5">Use your awarded tokens to get discounts on token-eligible items at checkout!</p>
          </div>
          <a href="#catalog" onclick="Auth.closeAccountModal()" class="px-4 py-2 bg-gold-gradient text-black font-extrabold text-xs rounded-xl whitespace-nowrap">
            Shop Token Deals →
          </a>
        </div>

        <!-- Token History -->
        <div class="mt-5">
          <h4 class="text-xs uppercase tracking-wider font-bold text-zinc-400 mb-2">Recent Token Activity</h4>
          ${tokenTxs.length === 0 ? `
            <p class="text-xs text-zinc-500 bg-black/40 p-3 rounded-xl border border-zinc-800">No token awards or redemptions yet.</p>
          ` : `
            <div class="space-y-2 max-h-36 overflow-y-auto pr-1">
              ${tokenTxs.map((tx) => `
                <div class="flex items-center justify-between bg-black/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs">
                  <div>
                    <span class="text-zinc-200 font-semibold">${window.escapeHtml(tx.note || (tx.amount > 0 ? "Token Award" : "Token Redeemed"))}</span>
                    <span class="block text-[10px] text-zinc-500">${new Date(tx.created_at).toLocaleString()}</span>
                  </div>
                  <span class="font-mono font-black ${tx.amount >= 0 ? "text-emerald-400" : "text-amber-400"}">
                    ${tx.amount >= 0 ? `+${tx.amount}` : tx.amount} 🪙
                  </span>
                </div>
              `).join("")}
            </div>
          `}
        </div>

        <!-- My Orders -->
        <div class="mt-6">
          <h4 class="text-xs uppercase tracking-wider font-bold text-zinc-400 mb-2">My Orders & Pickup Status (${orders.length})</h4>
          ${orders.length === 0 ? `
            <p class="text-xs text-zinc-500 bg-black/40 p-4 rounded-xl border border-zinc-800 text-center">You haven't placed an order yet.</p>
          ` : `
            <div class="space-y-3">
              ${orders.map((o) => `
                <div class="bg-black/50 border border-zinc-800 rounded-xl p-3.5 text-xs space-y-2">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span class="font-mono font-black text-yellow-400">${window.escapeHtml(o.order_code)}</span>
                      <span class="text-zinc-500 ml-2">${new Date(o.created_at).toLocaleDateString()}</span>
                    </div>
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-yellow-400/15 text-yellow-300 border border-yellow-500/30">
                      ${window.escapeHtml(o.order_status)}
                    </span>
                  </div>
                  <div class="text-zinc-300">
                    Pickup: <b class="text-white">${window.escapeHtml(o.pickup_point_name || o.campus_location || "Pickup Point")}</b>
                    ${o.expected_receive_text ? `<span class="text-zinc-400"> • Est: ${window.escapeHtml(o.expected_receive_text)}</span>` : ""}
                  </div>
                  <div class="flex items-center justify-between pt-2 border-t border-zinc-800/80">
                    <span class="text-zinc-400">${(o.items || []).length} item(s) • ${window.escapeHtml(o.payment_status)}</span>
                    <span class="font-black text-white font-heading">GH₵ ${(Number(o.total_amount) || 0).toFixed(2)}</span>
                  </div>
                </div>
              `).join("")}
            </div>
          `}
        </div>
      </div>
    `;

    modal.classList.remove("hidden");
  },

  closeAccountModal() {
    const modal = document.getElementById("account-modal");
    if (modal) modal.classList.add("hidden");
  }
};
