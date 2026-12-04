/**
 * KD's Business Hub - Admin Dashboard Controller
 * Manages:
 * - Products (Add + Full Edit of existing items + Flash Deals + Pickup Stock + Token rules)
 * - Pickup Points & Dual-mode Delivery Promise ("Order before ... receive at ...")
 * - Customer Orders
 * - Customer Reward Tokens
 * - Private Per-Item Customer Chats
 * - Hero Banners, Promo Pop-up & Paystack/Supabase Keys
 */

window.AdminApp = {
  currentTab: "products",
  activeChatId: null,
  productsCache: [],
  pickupPointsCache: [],

  async init() {
    this.bindTabs();
    this.switchTab("products");
    const allowed = await this.checkAuthGate();
    if (allowed) {
      await this.refreshAll();
    }

    setInterval(() => {
      if (this.currentTab === "chats" && this.currentAdminUser?.is_admin) {
        this.renderChatInbox();
      }
    }, 4500);
  },

  currentAdminUser: null,

  async checkAuthGate() {
    const user = await window.KD_DB.getCurrentUser();
    this.currentAdminUser = user;
    const lockEl = document.getElementById("admin-lock-screen");
    const deniedBox = document.getElementById("admin-denied-box");
    const loginForm = document.getElementById("admin-login-form");
    const subtitle = document.getElementById("admin-gate-subtitle");

    if (user && user.is_admin) {
      if (lockEl) lockEl.classList.add("hidden");
      return true;
    }

    if (lockEl) lockEl.classList.remove("hidden");
    if (user && !user.is_admin) {
      if (deniedBox) deniedBox.classList.remove("hidden");
      if (loginForm) loginForm.classList.add("hidden");
      if (subtitle) subtitle.textContent = `Signed in as ${user.email}.`;
    } else {
      if (deniedBox) deniedBox.classList.add("hidden");
      if (loginForm) loginForm.classList.remove("hidden");
      if (subtitle) subtitle.textContent = "Sign in with your Admin account to access the dashboard.";
    }
    return false;
  },

  async loginAdmin(e) {
    e.preventDefault();
    const email = document.getElementById("admin-login-email").value.trim();
    const password = document.getElementById("admin-login-password").value;
    const errBox = document.getElementById("admin-login-error");
    try {
      const user = await window.KD_DB.signIn({ email, password });
      if (!user || !user.is_admin) {
        if (errBox) {
          errBox.textContent = "This account does not have Admin access.";
          errBox.classList.remove("hidden");
        }
        await this.checkAuthGate();
        return;
      }
      if (errBox) errBox.classList.add("hidden");
      await this.checkAuthGate();
      await this.refreshAll();
    } catch (err) {
      if (errBox) {
        errBox.textContent = err.message || "Invalid login credentials.";
        errBox.classList.remove("hidden");
      }
    }
  },

  async signOutAdmin() {
    await window.KD_DB.signOut();
    this.currentAdminUser = null;
    await this.checkAuthGate();
  },

  async refreshAll() {
    const modeLabel = document.getElementById("admin-mode-indicator");
    if (modeLabel) {
      modeLabel.textContent = window.KD_DB.isSupabase()
        ? "Storage Mode: Connected to Supabase PostgreSQL"
        : "Storage Mode: Local Preview (Connect Supabase in Settings tab when ready)";
    }

    await this.renderStats();
    await this.renderPickupManager();
    await this.renderProductManager();
    await this.renderDeliverySettings();
    await this.renderOrders();
    await this.renderTokensManager();
    await this.renderChatInbox();
    await this.renderMarketing();
    this.renderPlatformSettings();
  },

  bindTabs() {
    document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.switchTab(btn.dataset.tab));
    });
  },

  switchTab(tabId) {
    this.currentTab = tabId;
    document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
      if (btn.dataset.tab === tabId) {
        btn.className = "admin-tab-btn flex items-center gap-2 px-4 py-2.5 rounded-xl bg-yellow-400 text-black font-extrabold text-xs shadow-md whitespace-nowrap";
      } else {
        btn.className = "admin-tab-btn flex items-center gap-2 px-4 py-2.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 text-xs font-semibold transition whitespace-nowrap";
      }
    });
    document.querySelectorAll(".admin-panel").forEach((p) => {
      p.classList.toggle("hidden", p.id !== `panel-${tabId}`);
    });
  },

  async renderStats() {
    const [orders, products, pickupPts, chats] = await Promise.all([
      window.KD_DB.getOrders(),
      window.KD_DB.getProducts(true),
      window.KD_DB.getPickupPoints(false),
      window.KD_DB.getAllProductChatsAdmin()
    ]);

    const revenue = orders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);
    const flashCount = products.filter((p) => p.is_flash_deal).length;
    const unreadChats = chats.filter((c) => c.unread_by_admin).length;

    const badge = document.getElementById("admin-chat-count");
    if (badge) {
      badge.textContent = unreadChats;
      badge.classList.toggle("hidden", unreadChats === 0);
    }

    const grid = document.getElementById("admin-stats-grid");
    if (!grid) return;

    const cards = [
      { label: "Total Revenue", val: `GH₵ ${revenue.toFixed(2)}`, sub: `${orders.length} orders`, color: "text-yellow-400" },
      { label: "Store Items", val: products.length, sub: `${flashCount} on Flash Deal`, color: "text-white" },
      { label: "Pickup Ready Items", val: products.filter((p) => p.available_at_pickup).length, sub: "Stocked at points", color: "text-emerald-400" },
      { label: "Pickup Points", val: pickupPts.filter((p) => p.active !== false).length, sub: `${pickupPts.length} total`, color: "text-yellow-300" },
      { label: "Unread Item Chats", val: unreadChats, sub: `${chats.length} total threads`, color: unreadChats > 0 ? "text-red-400" : "text-zinc-300" }
    ];

    grid.innerHTML = cards
      .map(
        (c) => `
      <div class="bg-[#14141a] border border-zinc-800 rounded-2xl p-4">
        <span class="text-[11px] text-zinc-400 font-semibold">${c.label}</span>
        <div class="text-xl font-black font-heading mt-1 ${c.color}">${c.val}</div>
        <span class="text-[10px] text-zinc-500">${c.sub}</span>
      </div>
    `
      )
      .join("");
  },

  // =========================================================================
  // 1. PRODUCTS & FLASH DEALS (ADD + FULL EDIT)
  // =========================================================================
  renderProductPickupCheckboxes(selectedIds = []) {
    const box = document.getElementById("prod-pickup-checkboxes");
    if (!box) return;
    if (this.pickupPointsCache.length === 0) {
      box.innerHTML = `<span class="text-[11px] text-zinc-500">No pickup points created yet.</span>`;
      return;
    }
    box.innerHTML = this.pickupPointsCache
      .map(
        (pt) => `
      <label class="flex items-center gap-2 text-zinc-200 cursor-pointer">
        <input type="checkbox" class="prod-pp-check accent-emerald-400" value="${pt.id}" ${selectedIds.includes(pt.id) ? "checked" : ""}>
        <span class="truncate">${window.escapeHtml(pt.name)}</span>
      </label>
    `
      )
      .join("");
  },

  async renderProductManager() {
    this.productsCache = await window.KD_DB.getProducts(true);
    this.pickupPointsCache = await window.KD_DB.getPickupPoints(false);
    const editingId = document.getElementById("prod-id")?.value;
    if (!editingId) {
      this.renderProductPickupCheckboxes([]);
    }

    const filter = document.getElementById("admin-prod-filter")?.value || "all";
    let items = [...this.productsCache];
    if (filter === "flash") items = items.filter((p) => p.is_flash_deal);
    if (filter === "pickup") items = items.filter((p) => p.available_at_pickup);
    if (filter === "tokens") items = items.filter((p) => p.token_eligible);

    const tbody = document.getElementById("admin-products-table");
    if (!tbody) return;

    if (items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="py-8 text-center text-xs text-zinc-500">No products match this filter.</td></tr>`;
      return;
    }

    const describeDelivery = (p) => {
      const cd = p.custom_delivery;
      if (!cd || !cd.enabled) return `<span class="text-zinc-400">Store Default</span>`;
      const fmt = (m, h, mn, dt, cs) =>
        m === "countdown" ? (dt ? "Target Countdown" : `${h}h ${mn}m`) : m === "date" ? (dt ? dt.replace("T", " ") : "Date") : (cs || "Constant");
      return `<span class="text-yellow-300 font-bold block">⚡ Custom</span><span class="text-[10px] text-zinc-400">${window.escapeHtml(fmt(cd.order_before_mode, cd.order_before_hours, cd.order_before_minutes, cd.order_before_datetime, cd.order_before_constant))} → ${window.escapeHtml(fmt(cd.receive_at_mode, cd.receive_at_hours, cd.receive_at_minutes, cd.receive_at_datetime, cd.receive_at_constant))}</span>`;
    };

    tbody.innerHTML = items
      .map((p) => {
        const ptNames = (p.pickup_point_ids || [])
          .map((id) => this.pickupPointsCache.find((pt) => pt.id === id)?.name)
          .filter(Boolean);
        return `
        <tr class="border-b border-zinc-800/80 hover:bg-zinc-900/50 transition text-xs">
          <td class="py-3 px-3">
            <div class="flex items-center gap-2.5">
              <img src="${window.escapeHtml(p.image_url)}" alt="" class="w-11 h-11 rounded-lg object-cover bg-black flex-shrink-0">
              <div>
                <div class="font-bold text-white line-clamp-1">${window.escapeHtml(p.title)}</div>
                <div class="text-[10px] text-yellow-400/80">${window.escapeHtml(p.category)} ${p.active === false ? "• (Hidden)" : ""}</div>
              </div>
            </div>
          </td>
          <td class="py-3 px-3 font-mono font-bold text-white">
            GH₵ ${(Number(p.price) || 0).toFixed(2)}
            ${p.original_price ? `<span class="block text-[10px] text-zinc-500 line-through">GH₵ ${Number(p.original_price).toFixed(2)}</span>` : ""}
          </td>
          <td class="py-3 px-3 font-mono text-zinc-300">${p.stock}</td>
          <td class="py-3 px-3">
            <button onclick="AdminApp.quickToggleFlash('${p.id}')" class="px-2 py-1 rounded-lg text-[10px] font-bold border ${
          p.is_flash_deal
            ? "bg-yellow-400/20 border-yellow-400 text-yellow-300"
            : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-white"
        }">
              ${p.is_flash_deal ? "⚡ Flash ON" : "Set Flash"}
            </button>
          </td>
          <td class="py-3 px-3">
            ${p.available_at_pickup
              ? `<span class="text-emerald-400 font-bold text-[11px] block">✓ Yes</span><span class="text-[10px] text-zinc-400">${ptNames.length ? window.escapeHtml(ptNames.join(", ")) : "All points"}</span>`
              : `<span class="text-zinc-500">No</span>`}
          </td>
          <td class="py-3 px-3">${describeDelivery(p)}</td>
          <td class="py-3 px-3">
            ${p.token_eligible
              ? `<span class="text-yellow-300 font-bold text-[11px]">🪙 ${p.tokens_required} (-GH₵ ${Number(p.token_discount_ghs).toFixed(0)})</span>`
              : `<span class="text-zinc-500">No</span>`}
          </td>
          <td class="py-3 px-3">
            <div class="flex items-center gap-1.5">
              <button onclick="AdminApp.editProduct('${p.id}')" class="px-2.5 py-1 rounded-lg bg-yellow-400/15 hover:bg-yellow-400 text-yellow-300 hover:text-black font-bold transition">
                ✏️ Edit
              </button>
              <button onclick="AdminApp.deleteProduct('${p.id}')" class="px-2 py-1 rounded-lg bg-red-600/15 hover:bg-red-600 text-red-300 hover:text-white transition">
                🗑️
              </button>
            </div>
          </td>
        </tr>
      `;
      })
      .join("");
  },

  toggleProductDeliveryFields() {
    const enabled = document.getElementById("prod-custom-delivery").checked;
    document.getElementById("prod-custom-delivery-wrap").classList.toggle("hidden", !enabled);
    if (enabled) {
      this.toggleProductSlotFields("ob");
      this.toggleProductSlotFields("ra");
    }
  },

  toggleProductSlotFields(prefix) {
    const mode = document.getElementById(`prod-${prefix}-mode`).value;
    document.getElementById(`prod-${prefix}-countdown-wrap`).classList.toggle("hidden", mode !== "countdown");
    document.getElementById(`prod-${prefix}-datetime-wrap`).classList.toggle("hidden", mode === "constant");
    document.getElementById(`prod-${prefix}-constant-wrap`).classList.toggle("hidden", mode !== "constant");
  },

  editProduct(id) {
    const p = this.productsCache.find((item) => item.id === id);
    if (!p) return;

    document.getElementById("prod-id").value = p.id;
    document.getElementById("prod-title").value = p.title || "";
    document.getElementById("prod-cat").value = p.category || "Campus Tech";
    document.getElementById("prod-variants").value = (p.variants || []).join(", ");
    document.getElementById("prod-price").value = p.price ?? "";
    document.getElementById("prod-orig-price").value = p.original_price ?? "";
    document.getElementById("prod-stock").value = p.stock ?? 10;
    document.getElementById("prod-claimed").value = p.claimed_pct ?? 60;
    document.getElementById("prod-img").value = p.image_url || "";
    document.getElementById("prod-gallery").value = (p.gallery_urls || []).join(", ");
    document.getElementById("prod-desc").value = p.description || "";
    document.getElementById("prod-flash").checked = Boolean(p.is_flash_deal);
    document.getElementById("prod-flash-end").value = p.flash_end_at ? String(p.flash_end_at).slice(0, 16) : "";
    document.getElementById("prod-active").checked = p.active !== false;
    document.getElementById("prod-pickup-avail").checked = Boolean(p.available_at_pickup);
    document.getElementById("prod-token-eligible").checked = Boolean(p.token_eligible);
    document.getElementById("prod-tokens-req").value = p.tokens_required || 15;
    document.getElementById("prod-token-disc").value = p.token_discount_ghs || 15;

    const cd = p.custom_delivery;
    const hasCustom = Boolean(cd && cd.enabled);
    document.getElementById("prod-custom-delivery").checked = hasCustom;
    document.getElementById("prod-ob-mode").value = cd?.order_before_mode || "countdown";
    document.getElementById("prod-ob-hours").value = cd?.order_before_hours ?? 1;
    document.getElementById("prod-ob-mins").value = cd?.order_before_minutes ?? 30;
    document.getElementById("prod-ob-datetime").value = cd?.order_before_datetime || "";
    document.getElementById("prod-ob-constant").value = cd?.order_before_constant || "3:00 PM Today";
    document.getElementById("prod-ra-mode").value = cd?.receive_at_mode || "constant";
    document.getElementById("prod-ra-hours").value = cd?.receive_at_hours ?? 2;
    document.getElementById("prod-ra-mins").value = cd?.receive_at_minutes ?? 0;
    document.getElementById("prod-ra-datetime").value = cd?.receive_at_datetime || "";
    document.getElementById("prod-ra-constant").value = cd?.receive_at_constant || "5:00 PM Today";
    this.toggleProductDeliveryFields();

    this.renderProductPickupCheckboxes(p.pickup_point_ids || []);

    document.getElementById("product-form-heading").textContent = `Editing Item: ${p.title}`;
    document.getElementById("save-product-btn").textContent = "✓ Save Item Changes";
    document.getElementById("cancel-edit-product-btn").classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  resetProductForm() {
    document.getElementById("prod-id").value = "";
    document.getElementById("prod-title").value = "";
    document.getElementById("prod-variants").value = "";
    document.getElementById("prod-price").value = "";
    document.getElementById("prod-orig-price").value = "";
    document.getElementById("prod-stock").value = "15";
    document.getElementById("prod-claimed").value = "65";
    document.getElementById("prod-img").value = "";
    document.getElementById("prod-gallery").value = "";
    document.getElementById("prod-desc").value = "";
    document.getElementById("prod-flash").checked = false;
    document.getElementById("prod-flash-end").value = "";
    document.getElementById("prod-active").checked = true;
    document.getElementById("prod-pickup-avail").checked = false;
    document.getElementById("prod-token-eligible").checked = false;
    document.getElementById("prod-tokens-req").value = "15";
    document.getElementById("prod-token-disc").value = "15";
    document.getElementById("prod-custom-delivery").checked = false;
    document.getElementById("prod-ob-mode").value = "countdown";
    document.getElementById("prod-ob-hours").value = "1";
    document.getElementById("prod-ob-mins").value = "30";
    document.getElementById("prod-ob-datetime").value = "";
    document.getElementById("prod-ob-constant").value = "";
    document.getElementById("prod-ra-mode").value = "constant";
    document.getElementById("prod-ra-hours").value = "2";
    document.getElementById("prod-ra-mins").value = "0";
    document.getElementById("prod-ra-datetime").value = "";
    document.getElementById("prod-ra-constant").value = "";
    this.toggleProductDeliveryFields();
    this.renderProductPickupCheckboxes([]);

    document.getElementById("product-form-heading").textContent = "Add New Item";
    document.getElementById("save-product-btn").textContent = "+ Add Product to Catalog";
    document.getElementById("cancel-edit-product-btn").classList.add("hidden");
  },

  async handleSaveProduct(e) {
    e.preventDefault();
    const id = document.getElementById("prod-id").value.trim() || undefined;
    const title = document.getElementById("prod-title").value.trim();
    const category = document.getElementById("prod-cat").value;
    const variantsRaw = document.getElementById("prod-variants").value;
    const variants = variantsRaw.split(",").map((s) => s.trim()).filter(Boolean);
    const price = parseFloat(document.getElementById("prod-price").value) || 0;
    const origPrice = parseFloat(document.getElementById("prod-orig-price").value) || null;
    const stock = parseInt(document.getElementById("prod-stock").value, 10) || 0;
    const claimedPct = parseInt(document.getElementById("prod-claimed").value, 10) || 60;
    const imgUrl = document.getElementById("prod-img").value.trim();
    const galleryRaw = document.getElementById("prod-gallery").value;
    const galleryUrls = galleryRaw.split(",").map((s) => s.trim()).filter(Boolean);
    const desc = document.getElementById("prod-desc").value.trim();
    const isFlash = document.getElementById("prod-flash").checked;
    const flashEnd = document.getElementById("prod-flash-end").value;
    const active = document.getElementById("prod-active").checked;
    const availableAtPickup = document.getElementById("prod-pickup-avail").checked;
    const pickupPointIds = Array.from(document.querySelectorAll(".prod-pp-check:checked")).map((c) => c.value);
    const tokenEligible = document.getElementById("prod-token-eligible").checked;
    const tokensReq = parseInt(document.getElementById("prod-tokens-req").value, 10) || 0;
    const tokenDisc = parseFloat(document.getElementById("prod-token-disc").value) || 0;

    const useCustomDelivery = document.getElementById("prod-custom-delivery").checked;
    const customDelivery = useCustomDelivery
      ? {
          enabled: true,
          order_before_mode: document.getElementById("prod-ob-mode").value,
          order_before_hours: parseInt(document.getElementById("prod-ob-hours").value, 10) || 0,
          order_before_minutes: parseInt(document.getElementById("prod-ob-mins").value, 10) || 0,
          order_before_datetime: document.getElementById("prod-ob-datetime").value,
          order_before_constant: document.getElementById("prod-ob-constant").value.trim(),
          receive_at_mode: document.getElementById("prod-ra-mode").value,
          receive_at_hours: parseInt(document.getElementById("prod-ra-hours").value, 10) || 0,
          receive_at_minutes: parseInt(document.getElementById("prod-ra-mins").value, 10) || 0,
          receive_at_datetime: document.getElementById("prod-ra-datetime").value,
          receive_at_constant: document.getElementById("prod-ra-constant").value.trim()
        }
      : null;

    const saved = await window.KD_DB.saveProduct({
      id,
      title,
      category,
      variants,
      price,
      original_price: origPrice,
      stock,
      claimed_pct: claimedPct,
      image_url: imgUrl,
      gallery_urls: galleryUrls,
      description: desc,
      is_flash_deal: isFlash,
      flash_end_at: flashEnd ? new Date(flashEnd).toISOString() : null,
      active,
      available_at_pickup: availableAtPickup,
      pickup_point_ids: pickupPointIds,
      token_eligible: tokenEligible,
      tokens_required: tokensReq,
      token_discount_ghs: tokenDisc,
      custom_delivery: customDelivery
    });

    if (saved?.id) {
      localStorage.removeItem(`kds_timer_anchor_p_${saved.id}_order_before`);
      localStorage.removeItem(`kds_timer_anchor_p_${saved.id}_receive_at`);
    }

    this.resetProductForm();
    this.showToast(id ? "Item updated!" : "New item added!");
    await this.renderProductManager();
    await this.renderStats();
  },

  async quickToggleFlash(id) {
    const p = this.productsCache.find((item) => item.id === id);
    if (!p) return;
    await window.KD_DB.saveProduct({ ...p, is_flash_deal: !p.is_flash_deal });
    this.showToast(p.is_flash_deal ? "Removed from Flash Deals" : "Added to Flash Deals!");
    await this.renderProductManager();
    await this.renderStats();
  },

  async deleteProduct(id) {
    if (!confirm("Delete this item from KD's Business Hub?")) return;
    await window.KD_DB.deleteProduct(id);
    this.showToast("Item deleted.");
    await this.renderProductManager();
    await this.renderStats();
  },

  // =========================================================================
  // 2. PICKUP POINTS & DUAL-TIME DELIVERY RULES
  // =========================================================================
  async renderDeliverySettings() {
    const s = await window.KD_DB.getDeliverySettings();
    document.getElementById("ob-mode").value = s.order_before_mode || "countdown";
    document.getElementById("ob-hours").value = s.order_before_hours ?? 2;
    document.getElementById("ob-mins").value = s.order_before_minutes ?? 15;
    document.getElementById("ob-datetime").value = s.order_before_datetime || "";
    document.getElementById("ob-constant").value = s.order_before_constant || "4:00 PM Today";

    document.getElementById("ra-mode").value = s.receive_at_mode || "constant";
    document.getElementById("ra-hours").value = s.receive_at_hours ?? 4;
    document.getElementById("ra-mins").value = s.receive_at_minutes ?? 0;
    document.getElementById("ra-datetime").value = s.receive_at_datetime || "";
    document.getElementById("ra-constant").value = s.receive_at_constant || "5:30 PM Today";

    document.getElementById("admin-free-threshold").value = s.free_delivery_threshold ?? 150;

    this.toggleTimeSlotFields("ob");
    this.toggleTimeSlotFields("ra");
    this.updateDeliveryPreview(s);
  },

  toggleTimeSlotFields(prefix) {
    const mode = document.getElementById(`${prefix}-mode`).value;
    document.getElementById(`${prefix}-countdown-wrap`).classList.toggle("hidden", mode !== "countdown");
    document.getElementById(`${prefix}-datetime-wrap`).classList.toggle("hidden", mode === "constant");
    document.getElementById(`${prefix}-constant-wrap`).classList.toggle("hidden", mode !== "constant");
  },

  updateDeliveryPreview(s) {
    const el = document.getElementById("admin-delivery-preview");
    if (!el) return;
    const fmt = (mode, hrs, mins, dt, cst) => {
      if (mode === "countdown") return dt ? `Countdown to ${dt}` : `Live Countdown (${hrs}h ${mins}m)`;
      if (mode === "date") return dt ? new Date(dt).toLocaleString() : "Selected Date";
      return cst || "Fixed Time";
    };
    el.innerHTML = `
      <span class="text-yellow-400 font-bold">Customer Preview:</span>
      Order before <b class="text-white underline">${window.escapeHtml(fmt(s.order_before_mode, s.order_before_hours, s.order_before_minutes, s.order_before_datetime, s.order_before_constant))}</b>
      to receive it at <b class="text-yellow-300 underline">${window.escapeHtml(fmt(s.receive_at_mode, s.receive_at_hours, s.receive_at_minutes, s.receive_at_datetime, s.receive_at_constant))}</b>
    `;
  },

  async saveDeliverySettings(e) {
    e.preventDefault();
    const updated = {
      order_before_mode: document.getElementById("ob-mode").value,
      order_before_hours: parseInt(document.getElementById("ob-hours").value, 10) || 0,
      order_before_minutes: parseInt(document.getElementById("ob-mins").value, 10) || 0,
      order_before_datetime: document.getElementById("ob-datetime").value,
      order_before_constant: document.getElementById("ob-constant").value.trim(),
      receive_at_mode: document.getElementById("ra-mode").value,
      receive_at_hours: parseInt(document.getElementById("ra-hours").value, 10) || 0,
      receive_at_minutes: parseInt(document.getElementById("ra-mins").value, 10) || 0,
      receive_at_datetime: document.getElementById("ra-datetime").value,
      receive_at_constant: document.getElementById("ra-constant").value.trim(),
      free_delivery_threshold: parseFloat(document.getElementById("admin-free-threshold").value) || 0
    };

    // Reset session anchors so new countdown values start fresh
    localStorage.removeItem("kds_timer_anchor_order_before");
    localStorage.removeItem("kds_timer_anchor_receive_at");

    await window.KD_DB.saveDeliverySettings(updated);
    this.updateDeliveryPreview(updated);
    this.showToast("Delivery time rules saved!");
  },

  async renderPickupManager() {
    this.pickupPointsCache = await window.KD_DB.getPickupPoints(false);
    const list = document.getElementById("admin-pickup-list");
    if (!list) return;

    list.innerHTML = this.pickupPointsCache
      .map(
        (pt) => `
      <div class="p-3.5 rounded-xl bg-black/50 border ${pt.active !== false ? "border-zinc-800" : "border-red-900/50 opacity-70"} flex items-start justify-between gap-3">
        <div class="space-y-1 text-xs">
          <div class="font-bold text-white flex items-center gap-2">
            <span>📍 ${window.escapeHtml(pt.name)}</span>
            <span class="px-1.5 py-0.5 rounded text-[10px] ${pt.fee > 0 ? "bg-yellow-400/15 text-yellow-300" : "bg-emerald-500/15 text-emerald-300"}">
              ${pt.fee > 0 ? `GH₵ ${Number(pt.fee).toFixed(2)}` : "FREE"}
            </span>
          </div>
          <div class="text-[11px] text-zinc-400">${window.escapeHtml(pt.landmark)} • ${window.escapeHtml(pt.hours)}</div>
          ${pt.instructions ? `<div class="text-[11px] text-zinc-500">${window.escapeHtml(pt.instructions)}</div>` : ""}
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button onclick="AdminApp.editPickupPoint('${pt.id}')" class="px-2 py-1 rounded bg-zinc-800 hover:bg-yellow-400 hover:text-black text-[11px] font-bold">Edit</button>
          <button onclick="AdminApp.deletePickupPoint('${pt.id}')" class="px-2 py-1 rounded bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white text-[11px]">🗑️</button>
        </div>
      </div>
    `
      )
      .join("");
  },

  editPickupPoint(id) {
    const pt = this.pickupPointsCache.find((p) => p.id === id);
    if (!pt) return;
    document.getElementById("pp-id").value = pt.id;
    document.getElementById("pp-name").value = pt.name || "";
    document.getElementById("pp-landmark").value = pt.landmark || "";
    document.getElementById("pp-fee").value = pt.fee ?? 0;
    document.getElementById("pp-hours").value = pt.hours || "";
    document.getElementById("pp-instructions").value = pt.instructions || "";
    document.getElementById("pp-active").checked = pt.active !== false;
    document.getElementById("save-pp-btn").textContent = "✓ Update Point";
    document.getElementById("cancel-edit-pp-btn").classList.remove("hidden");
  },

  resetPickupForm() {
    document.getElementById("pp-id").value = "";
    document.getElementById("pp-name").value = "";
    document.getElementById("pp-landmark").value = "";
    document.getElementById("pp-fee").value = "0";
    document.getElementById("pp-hours").value = "8:00 AM - 8:00 PM";
    document.getElementById("pp-instructions").value = "";
    document.getElementById("pp-active").checked = true;
    document.getElementById("save-pp-btn").textContent = "+ Save Point";
    document.getElementById("cancel-edit-pp-btn").classList.add("hidden");
  },

  async handleSavePickupPoint(e) {
    e.preventDefault();
    const id = document.getElementById("pp-id").value.trim() || undefined;
    await window.KD_DB.savePickupPoint({
      id,
      name: document.getElementById("pp-name").value,
      landmark: document.getElementById("pp-landmark").value,
      fee: document.getElementById("pp-fee").value,
      hours: document.getElementById("pp-hours").value,
      instructions: document.getElementById("pp-instructions").value,
      active: document.getElementById("pp-active").checked
    });
    this.resetPickupForm();
    this.showToast("Pickup point saved!");
    await this.renderPickupManager();
    await this.renderProductManager();
    await this.renderStats();
  },

  async deletePickupPoint(id) {
    if (!confirm("Delete this pickup point?")) return;
    await window.KD_DB.deletePickupPoint(id);
    this.showToast("Pickup point deleted.");
    await this.renderPickupManager();
    await this.renderProductManager();
    await this.renderStats();
  },

  // =========================================================================
  // 3. ORDERS
  // =========================================================================
  async renderOrders() {
    const orders = await window.KD_DB.getOrders();
    const tbody = document.getElementById("admin-orders-list");
    if (!tbody) return;

    if (orders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-xs text-zinc-500">No orders yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = orders
      .map(
        (ord) => `
      <tr class="border-b border-zinc-800/80 hover:bg-zinc-900/50 text-xs">
        <td class="py-3 px-3 font-mono font-bold text-yellow-400">
          ${window.escapeHtml(ord.order_code)}
          ${ord.tokens_used > 0 ? `<span class="block text-[10px] text-yellow-300">🪙 ${ord.tokens_used} tokens used</span>` : ""}
        </td>
        <td class="py-3 px-3 font-medium text-white">${window.escapeHtml(ord.customer_name)}</td>
        <td class="py-3 px-3 text-zinc-300">${window.escapeHtml(ord.pickup_point_name || ord.campus_location || "")}</td>
        <td class="py-3 px-3 font-mono text-emerald-400">${window.escapeHtml(ord.customer_phone)}</td>
        <td class="py-3 px-3 font-mono font-bold text-white">GH₵ ${(Number(ord.total_amount) || 0).toFixed(2)}</td>
        <td class="py-3 px-3">
          <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
            ord.payment_status === "Paid"
              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
              : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
          }">${window.escapeHtml(ord.payment_method)} (${window.escapeHtml(ord.payment_status)})</span>
        </td>
        <td class="py-3 px-3">
          <select onchange="AdminApp.updateOrderStatus('${ord.id}', this.value)" class="bg-black/70 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-white">
            <option value="Processing" ${ord.order_status === "Processing" ? "selected" : ""}>⏳ Processing</option>
            <option value="Packed" ${ord.order_status === "Packed" ? "selected" : ""}>📦 Packed</option>
            <option value="Ready at Pickup" ${ord.order_status === "Ready at Pickup" ? "selected" : ""}>📍 Ready at Pickup</option>
            <option value="Collected" ${ord.order_status === "Collected" ? "selected" : ""}>✓ Collected</option>
          </select>
        </td>
      </tr>
    `
      )
      .join("");
  },

  async updateOrderStatus(orderId, status) {
    await window.KD_DB.updateOrderStatus(orderId, status);
    this.showToast(`Order updated to ${status}`);
  },

  // =========================================================================
  // 4. CUSTOMER TOKENS
  // =========================================================================
  async renderTokensManager() {
    const [customers, txs] = await Promise.all([
      window.KD_DB.getAllCustomers(),
      window.KD_DB.getTokenTransactions()
    ]);

    const sel = document.getElementById("token-customer-select");
    if (sel) {
      sel.innerHTML =
        `<option value="">-- Select registered customer --</option>` +
        customers
          .map(
            (c) =>
              `<option value="${window.escapeHtml(c.email)}">${window.escapeHtml(c.full_name)} (${window.escapeHtml(c.email)}) — ${c.token_balance || 0} 🪙</option>`
          )
          .join("");
    }

    const custList = document.getElementById("admin-customers-list");
    if (custList) {
      custList.innerHTML = customers.length
        ? customers
            .map(
              (c) => `
          <div class="flex items-center justify-between bg-black/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs">
            <div>
              <div class="font-bold text-white">${window.escapeHtml(c.full_name)}</div>
              <div class="text-[10px] text-zinc-400">${window.escapeHtml(c.email)} • ${window.escapeHtml(c.phone || "")}</div>
            </div>
            <span class="font-mono font-black text-yellow-400">🪙 ${c.token_balance || 0}</span>
          </div>
        `
            )
            .join("")
        : `<p class="text-xs text-zinc-500">No customers registered yet.</p>`;
    }

    const txList = document.getElementById("admin-token-tx-list");
    if (txList) {
      txList.innerHTML = txs.length
        ? txs
            .map(
              (t) => `
          <div class="flex items-center justify-between bg-black/40 border border-zinc-800 rounded-xl px-3 py-2 text-xs">
            <div>
              <span class="font-bold text-white">${window.escapeHtml(t.customer_email)}</span>
              <span class="text-zinc-400"> — ${window.escapeHtml(t.note)}</span>
              <span class="block text-[10px] text-zinc-500">${new Date(t.created_at).toLocaleString()}</span>
            </div>
            <span class="font-mono font-black ${t.amount >= 0 ? "text-emerald-400" : "text-amber-400"}">
              ${t.amount >= 0 ? `+${t.amount}` : t.amount} 🪙
            </span>
          </div>
        `
            )
            .join("")
        : `<p class="text-xs text-zinc-500">No token transactions yet.</p>`;
    }
  },

  async handleAwardTokens(e) {
    e.preventDefault();
    const email = document.getElementById("token-customer-email").value.trim();
    const amount = parseInt(document.getElementById("token-amount").value, 10);
    const note = document.getElementById("token-note").value.trim();

    try {
      await window.KD_DB.awardTokens({ email, amount, note });
      this.showToast(`Awarded ${amount} tokens to ${email}!`);
      await this.renderTokensManager();
    } catch (err) {
      alert(err.message);
    }
  },

  // =========================================================================
  // 5. PRIVATE PER-ITEM CHATS INBOX
  // =========================================================================
  async renderChatInbox() {
    const chats = await window.KD_DB.getAllProductChatsAdmin();
    const threadsEl = document.getElementById("admin-chat-threads");
    if (!threadsEl) return;

    if (chats.length === 0) {
      threadsEl.innerHTML = `<div class="text-xs text-zinc-500 py-8 text-center">No customer item chats yet.</div>`;
    } else {
      threadsEl.innerHTML = chats
        .map(
          (c) => `
        <button onclick="AdminApp.openAdminChatThread('${c.id}')" class="w-full text-left p-2.5 rounded-xl border transition flex items-center gap-2.5 ${
            this.activeChatId === c.id
              ? "bg-yellow-400/15 border-yellow-400"
              : c.unread_by_admin
              ? "bg-zinc-900 border-yellow-500/60"
              : "bg-black/50 border-zinc-800 hover:border-zinc-700"
          }">
          <img src="${window.escapeHtml(c.product_image)}" class="w-10 h-10 rounded-lg object-cover flex-shrink-0">
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="text-xs font-bold text-white truncate">${window.escapeHtml(c.customer_name)}</span>
              ${c.unread_by_admin ? `<span class="w-2 h-2 rounded-full bg-red-500"></span>` : ""}
            </div>
            <div class="text-[10px] text-yellow-400 truncate">${window.escapeHtml(c.product_title)}</div>
            <div class="text-[10px] text-zinc-400 truncate">${window.escapeHtml(c.last_message || "New thread")}</div>
          </div>
        </button>
      `
        )
        .join("");
    }

    if (this.activeChatId) {
      await this.renderActiveAdminThread();
    }
  },

  async openAdminChatThread(chatId) {
    this.activeChatId = chatId;
    await window.KD_DB.markProductChatRead(chatId, "admin");
    await this.renderStats();
    await this.renderChatInbox();
  },

  async renderActiveAdminThread() {
    const detail = document.getElementById("admin-chat-detail");
    if (!detail || !this.activeChatId) return;

    const chats = await window.KD_DB.getAllProductChatsAdmin();
    const chat = chats.find((c) => c.id === this.activeChatId);
    if (!chat) return;

    const msgs = await window.KD_DB.getProductChatMessages(chat.id, "admin", true);

    detail.innerHTML = `
      <div class="flex items-center justify-between pb-3 border-b border-zinc-800">
        <div class="flex items-center gap-2.5">
          <img src="${window.escapeHtml(chat.product_image)}" class="w-10 h-10 rounded-lg object-cover">
          <div>
            <div class="text-xs font-bold text-white">${window.escapeHtml(chat.customer_name)} ${chat.customer_email ? `(${window.escapeHtml(chat.customer_email)})` : ""}</div>
            <div class="text-[11px] text-yellow-400">Item: ${window.escapeHtml(chat.product_title)} • GH₵ ${(Number(chat.product_price) || 0).toFixed(2)}</div>
          </div>
        </div>
        <span class="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">🔒 Private Thread</span>
      </div>

      <div id="admin-chat-msg-stream" class="flex-1 overflow-y-auto py-3 space-y-2 max-h-[340px]">
        ${msgs.length === 0
          ? `<div class="text-center text-xs text-zinc-500 py-8">No messages yet.</div>`
          : msgs
              .map((m) => {
                const isAdmin = m.sender_role === "admin";
                return `
              <div class="flex ${isAdmin ? "justify-end" : "justify-start"}">
                <div class="${
                  isAdmin
                    ? "bg-yellow-500/20 border border-yellow-500/40 text-yellow-100 rounded-2xl rounded-tr-none"
                    : "bg-zinc-800 border border-zinc-700 text-white rounded-2xl rounded-tl-none"
                } px-3.5 py-2 max-w-[80%] text-xs">
                  <div class="text-[10px] font-bold mb-0.5 ${isAdmin ? "text-yellow-400" : "text-emerald-400"}">
                    ${isAdmin ? "KD (You)" : window.escapeHtml(chat.customer_name)}
                  </div>
                  <p class="whitespace-pre-wrap">${window.escapeHtml(m.message)}</p>
                </div>
              </div>
            `;
              })
              .join("")}
      </div>

      <form onsubmit="AdminApp.sendAdminChatReply(event)" class="pt-3 border-t border-zinc-800 flex gap-2">
        <input type="text" id="admin-chat-reply-input" required placeholder="Reply privately to ${window.escapeHtml(chat.customer_name)}..." class="flex-1 bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-xs text-white focus:outline-none">
        <button type="submit" class="px-4 py-2 bg-gold-gradient text-black font-black text-xs rounded-xl">Send Reply</button>
      </form>
    `;

    const stream = document.getElementById("admin-chat-msg-stream");
    if (stream) stream.scrollTop = stream.scrollHeight;
  },

  async sendAdminChatReply(e) {
    e.preventDefault();
    if (!this.activeChatId) return;
    const input = document.getElementById("admin-chat-reply-input");
    const text = input?.value.trim();
    if (!text) return;
    input.value = "";

    await window.KD_DB.sendProductChatMessage({
      chatId: this.activeChatId,
      senderRole: "admin",
      senderId: "kd-admin",
      message: text
    });

    await this.renderActiveAdminThread();
    await this.renderChatInbox();
    this.showToast("Private reply sent!");
  },

  // =========================================================================
  // 6. BANNERS & PROMO POP-UP
  // =========================================================================
  async renderMarketing() {
    const [banners, promo] = await Promise.all([
      window.KD_DB.getBanners(),
      window.KD_DB.getPromoConfig()
    ]);

    const slidesEl = document.getElementById("admin-slides-list");
    if (slidesEl) {
      slidesEl.innerHTML = banners
        .map(
          (b) => `
        <div class="flex items-center gap-3 p-2.5 bg-black/50 border border-zinc-800 rounded-xl">
          <img src="${window.escapeHtml(b.image_url)}" class="w-16 h-12 rounded-lg object-cover">
          <div class="flex-1 min-w-0">
            <div class="text-xs font-bold text-white truncate">${window.escapeHtml(b.title)}</div>
            <div class="text-[10px] text-zinc-400 truncate">${window.escapeHtml(b.subtitle)}</div>
          </div>
          <button onclick="AdminApp.deleteSlide('${b.id}')" class="px-2.5 py-1 bg-red-600/20 text-red-300 rounded-lg text-xs">Delete</button>
        </div>
      `
        )
        .join("");
    }

    if (promo) {
      document.getElementById("promo-active").checked = Boolean(promo.active);
      document.getElementById("promo-badge").value = promo.badge_text || "";
      document.getElementById("promo-title").value = promo.title || "";
      document.getElementById("promo-desc").value = promo.description || "";
      document.getElementById("promo-img").value = promo.image_url || "";
      document.getElementById("promo-code").value = promo.coupon_code || "";
      document.getElementById("promo-btn-text").value = promo.button_text || "";
    }
  },

  async handleAddSlide(e) {
    e.preventDefault();
    await window.KD_DB.saveBanner({
      title: document.getElementById("slide-title").value.trim(),
      subtitle: document.getElementById("slide-subtitle").value.trim(),
      image_url: document.getElementById("slide-img").value.trim(),
      badge: document.getElementById("slide-badge").value.trim() || "🔥 DEAL",
      button_text: document.getElementById("slide-btn").value.trim() || "Shop Now"
    });
    e.target.reset();
    this.showToast("Slide added!");
    await this.renderMarketing();
  },

  async deleteSlide(id) {
    await window.KD_DB.deleteBanner(id);
    this.showToast("Slide removed.");
    await this.renderMarketing();
  },

  async savePromoConfig(e) {
    e.preventDefault();
    await window.KD_DB.savePromoConfig({
      active: document.getElementById("promo-active").checked,
      badge_text: document.getElementById("promo-badge").value.trim(),
      title: document.getElementById("promo-title").value.trim(),
      description: document.getElementById("promo-desc").value.trim(),
      image_url: document.getElementById("promo-img").value.trim(),
      coupon_code: document.getElementById("promo-code").value.trim().toUpperCase(),
      button_text: document.getElementById("promo-btn-text").value.trim()
    });
    this.showToast("Promo pop-up saved!");
  },

  // =========================================================================
  // 7. PLATFORM KEYS & ADMIN PIN
  // =========================================================================
  renderPlatformSettings() {
    document.getElementById("cfg-paystack-key").value = window.KD_CONFIG.getPaystackPublicKey();
    document.getElementById("cfg-supabase-url").value = window.KD_CONFIG.getSupabaseUrl();
    document.getElementById("cfg-supabase-anon").value = window.KD_CONFIG.getSupabaseAnonKey();
    document.getElementById("cfg-currency").value = window.KD_CONFIG.getDefaultCurrency();
  },

  async savePlatformSettings(e) {
    e.preventDefault();
    window.KD_CONFIG.savePlatformKeys({
      paystackPublicKey: document.getElementById("cfg-paystack-key").value,
      supabaseUrl: document.getElementById("cfg-supabase-url").value,
      supabaseAnonKey: document.getElementById("cfg-supabase-anon").value,
      currency: document.getElementById("cfg-currency").value
    });
    window.KD_DB.resetClient();
    this.showToast("Paystack & Supabase settings saved!");
    await this.refreshAll();
  },

  async handleChangeAdminPassword(e) {
    e.preventDefault();
    const newPass = document.getElementById("cfg-new-admin-password").value;
    if (!newPass || newPass.length < 4) {
      alert("Password / PIN must be at least 4 characters.");
      return;
    }
    try {
      if (window.KD_DB.isSupabase()) {
        await window.KD_DB.updatePasswordSupabase(newPass);
      } else if (this.currentAdminUser) {
        await window.KD_DB.updateProfile(this.currentAdminUser.id, { pin_hash: newPass });
      }
      document.getElementById("cfg-new-admin-password").value = "";
      this.showToast("Admin password updated!");
    } catch (err) {
      alert(err.message || "Failed to update password.");
    }
  },

  showToast(msg) {
    const toast = document.createElement("div");
    toast.className = "fixed bottom-5 right-5 z-50 bg-yellow-400 text-black font-extrabold px-4 py-2.5 rounded-xl shadow-2xl text-xs";
    toast.textContent = `⚡ ${msg}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2400);
  }
};
