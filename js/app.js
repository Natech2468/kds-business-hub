/**
 * KD's Business Hub - Main Storefront Engine (AliExpress & Jumia Style)
 * Currency default: Ghana Cedis (GH₵ / GHS)
 */

window.App = {
  products: [],
  cart: JSON.parse(localStorage.getItem("kds_cart") || "[]"),
  wishlist: JSON.parse(localStorage.getItem("kds_wishlist") || "[]"),
  currentCategory: "All",
  searchQuery: "",
  sortBy: "featured",
  onlyPickupReady: false,
  onlyWishlist: false,
  currency: localStorage.getItem("kds_currency") || "GHS",
  currencyRates: {
    GHS: { symbol: "GH₵", rate: 1 },
    NGN: { symbol: "₦", rate: 105 },
    USD: { symbol: "$", rate: 0.065 },
    KES: { symbol: "KSh", rate: 8.5 }
  },
  appliedDiscount: 0,
  appliedPromoCode: "",
  openProductId: null,
  selectedVariant: "",

  async init() {
    this.products = await window.KD_DB.getProducts();
    this.renderCategoryPills();
    this.renderFlashDeals();
    this.renderCatalog();
    this.updateCartBadge();
    this.updateWishlistBadge();
    this.initSearch();
    this.initCurrencySelector();

    window.addEventListener("storage", (e) => {
      if (e.key === "kds_products" || e.key === "kds_pickup_points") {
        this.reloadProducts();
      }
    });
  },

  async reloadProducts() {
    this.products = await window.KD_DB.getProducts();
    this.renderFlashDeals();
    this.renderCatalog();
    this.renderCartDrawer();
  },

  formatPrice(amountGHS) {
    const cur = this.currencyRates[this.currency] || this.currencyRates.GHS;
    const converted = (Number(amountGHS) || 0) * cur.rate;
    return `${cur.symbol} ${converted.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  },

  setCurrency(newCur) {
    if (this.currencyRates[newCur]) {
      this.currency = newCur;
      localStorage.setItem("kds_currency", newCur);
      this.renderFlashDeals();
      this.renderCatalog();
      this.renderCartDrawer();
      const selector = document.getElementById("currency-select");
      if (selector) selector.value = newCur;
    }
  },

  initCurrencySelector() {
    const selector = document.getElementById("currency-select");
    if (!selector) return;
    selector.value = this.currency;
    selector.addEventListener("change", (e) => this.setCurrency(e.target.value));
  },

  renderCategoryPills() {
    const container = document.getElementById("category-pills");
    if (!container) return;

    const categories = [
      { name: "All", icon: '<i data-icon="grid"></i>' },
      { name: "Campus Tech", icon: '<i data-icon="bolt"></i>' },
      { name: "Dorm Essentials", icon: '<i data-icon="home"></i>' },
      { name: "Campus Fashion", icon: '<i data-icon="tag"></i>' },
      { name: "Snacks & Drinks", icon: '<i data-icon="box"></i>' },
      { name: "Books & Stationery", icon: '<i data-icon="receipt"></i>' }
    ];

    container.innerHTML = categories
      .map(
        (cat) => `
      <button onclick="App.filterCategory('${cat.name}')" class="category-pill flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
          this.currentCategory === cat.name && !this.onlyWishlist
            ? "bg-yellow-400 text-black font-extrabold shadow-lg shadow-yellow-500/30"
            : "bg-raised text-zinc-300 hover:text-white border border-zinc-800 hover:border-yellow-500/40"
        }">
        <span>${cat.icon}</span>
        <span>${cat.name}</span>
      </button>
    `
      )
      .join("") +
      `
      <button onclick="App.togglePickupFilter()" class="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
        this.onlyPickupReady
          ? "bg-emerald-400 text-black font-extrabold"
          : "bg-raised text-emerald-300 border border-emerald-500/30 hover:border-emerald-400"
      }">
        <i data-icon="pin"></i>
        <span>At Pickup Points Now</span>
      </button>
    `;
  },

  filterCategory(catName) {
    this.onlyWishlist = false;
    this.currentCategory = catName;
    this.renderCategoryPills();
    this.renderCatalog();
  },

  togglePickupFilter() {
    this.onlyPickupReady = !this.onlyPickupReady;
    this.renderCategoryPills();
    this.renderCatalog();
  },

  toggleWishlistFilter() {
    this.onlyWishlist = !this.onlyWishlist;
    this.renderCategoryPills();
    this.renderCatalog();
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  },

  initSearch() {
    const searchInput = document.getElementById("search-input");
    if (!searchInput) return;
    searchInput.addEventListener("input", (e) => {
      this.searchQuery = e.target.value.toLowerCase().trim();
      this.renderCatalog();
    });
  },

  setSort(sortType) {
    this.sortBy = sortType;
    this.renderCatalog();
  },

  buildProductBadges(p) {
    const parts = window.DeliveryTimer?.getPromiseParts(p) || { receiveAtText: "Today" };
    return `
      <div class="flex flex-wrap gap-1 mt-1.5">
        ${p.available_at_pickup ? `
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
            <i data-icon="pin"></i> Available at Pickup Points
          </span>
        ` : ""}
        ${p.token_eligible && p.tokens_required > 0 ? `
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-yellow-400/15 border border-yellow-500/40 text-yellow-300 text-[10px] font-bold">
            🪙 ${p.tokens_required} Tokens = -${this.formatPrice(p.token_discount_ghs)}
          </span>
        ` : ""}
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 text-[10px]">
          <i data-icon="clock"></i> <span data-promise-product="${p.id}" data-promise-role="ra">${window.escapeHtml(parts.receiveAtText)}</span>
        </span>
      </div>
    `;
  },

  renderFlashDeals() {
    const container = document.getElementById("flash-deals-grid");
    const section = document.getElementById("flash-deals");
    if (!container) return;

    const flashItems = this.products.filter((p) => p.is_flash_deal);
    if (section) section.classList.toggle("hidden", flashItems.length === 0);

    container.innerHTML = flashItems
      .map(
        (p) => `
      <div class="product-card group relative bg-card border border-zinc-800 rounded-2xl overflow-hidden p-3 flex flex-col justify-between">
        <div class="absolute top-3 left-3 z-10 flex flex-col gap-1">
          ${p.discount_pct ? `
            <span class="bg-red-600 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-md uppercase tracking-wider shadow">
              -${p.discount_pct}% OFF
            </span>
          ` : ""}
          <span class="bg-yellow-400 text-black font-bold text-[9px] px-1.5 py-0.5 rounded shadow">
            ⚡ Flash Deal
          </span>
        </div>

        <button onclick="App.toggleWishlist('${p.id}')" aria-label="Save item" data-saved="${this.wishlist.includes(p.id)}" class="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm border border-zinc-700 hover:border-yellow-400 flex items-center justify-center text-zinc-300 hover:text-yellow-400 transition">
          <i data-icon="heart"></i>
        </button>

        <div class="relative w-full aspect-square rounded-xl overflow-hidden bg-black/40 mb-3 cursor-pointer" onclick="App.openQuickView('${p.id}')">
          <img src="${window.escapeHtml(p.image_url)}" alt="${window.escapeHtml(p.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
        </div>

        <div>
          <span class="text-[11px] text-yellow-400/80 font-medium">${window.escapeHtml(p.category)}</span>
          <h3 onclick="App.openQuickView('${p.id}')" class="text-xs sm:text-sm font-semibold text-white group-hover:text-yellow-400 transition cursor-pointer line-clamp-2 mt-0.5">
            ${window.escapeHtml(p.title)}
          </h3>
          ${this.buildProductBadges(p)}

          <div class="flex items-baseline gap-2 mt-2 mb-2">
            <span class="text-base sm:text-lg font-black text-white font-heading">${this.formatPrice(p.price)}</span>
            ${p.original_price ? `<span class="text-xs text-zinc-500 line-through">${this.formatPrice(p.original_price)}</span>` : ""}
          </div>

          <div class="mb-3">
            <div class="flex justify-between text-[10px] text-zinc-400 mb-1">
              <span>🔥 Claimed: ${p.claimed_pct || 75}%</span>
              <span class="text-red-400 font-bold">${p.stock} Left</span>
            </div>
            <div class="deal-progress-bar">
              <div class="deal-progress-fill" style="width: ${p.claimed_pct || 75}%"></div>
            </div>
          </div>
        </div>

        <div class="flex gap-2">
          <button onclick="App.openQuickView('${p.id}')" class="flex-1 py-2 px-3 bg-yellow-400 hover:bg-yellow-300 text-black font-extrabold text-xs rounded-xl transition flex items-center justify-center gap-1.5 shadow-md">
            <span>View & Order</span>
          </button>
          <button onclick="CustomerChat.openProductChat(App.getProduct('${p.id}'))" class="px-2.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-yellow-300 rounded-xl text-xs transition" title="Chat privately with KD about this item">
            <i data-icon="chat"></i>
          </button>
        </div>
      </div>
    `
      )
      .join("");
  },

  renderCatalog() {
    const container = document.getElementById("catalog-grid");
    const countEl = document.getElementById("catalog-count");
    if (!container) return;

    let items = [...this.products];

    if (this.onlyWishlist) {
      items = items.filter((p) => this.wishlist.includes(p.id));
    } else if (this.currentCategory !== "All") {
      items = items.filter((p) => p.category === this.currentCategory);
    }

    if (this.onlyPickupReady) {
      items = items.filter((p) => p.available_at_pickup);
    }

    if (this.searchQuery) {
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(this.searchQuery) ||
          p.category.toLowerCase().includes(this.searchQuery) ||
          (p.description && p.description.toLowerCase().includes(this.searchQuery))
      );
    }

    if (this.sortBy === "low") items.sort((a, b) => a.price - b.price);
    else if (this.sortBy === "high") items.sort((a, b) => b.price - a.price);
    else if (this.sortBy === "rating") items.sort((a, b) => (b.rating || 0) - (a.rating || 0));

    if (countEl) countEl.textContent = `${items.length} items${this.onlyWishlist ? " (Wishlist)" : ""}`;

    if (items.length === 0) {
      container.innerHTML = `
        <div class="col-span-full py-16 text-center">
          <div class="text-4xl mb-3">🔍</div>
          <h3 class="text-lg font-bold text-white mb-1">No products found</h3>
          <p class="text-xs text-zinc-400">Try clearing filters or searching another keyword.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = items
      .map(
        (p) => `
      <div class="product-card group relative bg-card border border-zinc-800 rounded-2xl overflow-hidden p-3 flex flex-col justify-between">
        <div class="absolute top-3 left-3 z-10 flex flex-col gap-1">
          ${p.discount_pct ? `
            <span class="bg-red-600 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-md uppercase tracking-wider shadow">
              -${p.discount_pct}% OFF
            </span>
          ` : ""}
          ${p.is_flash_deal ? `
            <span class="bg-yellow-400 text-black font-bold text-[9px] px-1.5 py-0.5 rounded shadow">⚡ Flash</span>
          ` : p.rating >= 4.8 ? `
            <span class="bg-yellow-400 text-black font-bold text-[9px] px-1.5 py-0.5 rounded shadow">★ Top Pick</span>
          ` : ""}
        </div>

        <button onclick="App.toggleWishlist('${p.id}')" aria-label="Save item" data-saved="${this.wishlist.includes(p.id)}" class="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm border border-zinc-700 hover:border-yellow-400 flex items-center justify-center text-zinc-300 hover:text-yellow-400 transition">
          <i data-icon="heart"></i>
        </button>

        <div class="relative w-full aspect-square rounded-xl overflow-hidden bg-black/40 mb-3 cursor-pointer" onclick="App.openQuickView('${p.id}')">
          <img src="${window.escapeHtml(p.image_url)}" alt="${window.escapeHtml(p.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
        </div>

        <div>
          <div class="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
            <span class="text-yellow-400/90 font-medium">${window.escapeHtml(p.category)}</span>
            <span class="flex items-center gap-1 text-yellow-300 font-bold">
              ★ ${p.rating || 4.8} <span class="text-zinc-500 font-normal">(${p.reviews_count || 12})</span>
            </span>
          </div>

          <h3 onclick="App.openQuickView('${p.id}')" class="text-xs sm:text-sm font-semibold text-white group-hover:text-yellow-400 transition cursor-pointer line-clamp-2">
            ${window.escapeHtml(p.title)}
          </h3>
          ${this.buildProductBadges(p)}

          <div class="flex items-baseline gap-2 mt-2 mb-3">
            <span class="text-base sm:text-lg font-black text-white font-heading">${this.formatPrice(p.price)}</span>
            ${p.original_price ? `<span class="text-xs text-zinc-500 line-through">${this.formatPrice(p.original_price)}</span>` : ""}
          </div>
        </div>

        <div class="flex gap-1.5">
          <button onclick="App.addToCart('${p.id}')" class="flex-1 py-2 px-2.5 bg-yellow-400 hover:bg-yellow-300 text-black font-extrabold text-xs rounded-xl transition flex items-center justify-center gap-1 shadow-md">
            <i data-icon="cart"></i><span>Add</span>
          </button>
          <button onclick="App.openQuickView('${p.id}')" class="px-2.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs transition" title="View Item & Pickup Options">
            <i data-icon="eye"></i>
          </button>
          <button onclick="CustomerChat.openProductChat(App.getProduct('${p.id}'))" class="px-2.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-yellow-300 rounded-xl text-xs transition" title="Chat privately with KD">
            <i data-icon="chat"></i>
          </button>
        </div>
      </div>
    `
      )
      .join("");
  },

  getProduct(productId) {
    return this.products.find((p) => p.id === productId) || null;
  },

  // =========================================================================
  // PRODUCT DETAIL / QUICK VIEW MODAL
  // Exact pre-order sequence:
  // 1) Available at Pickup Points (if selected by admin)
  // 2) Order before {time} to receive it at {time}
  // 3) Select Pickup Point
  // 4) Chat with KD about this item (private per-item chat)
  // =========================================================================
  openQuickView(productId) {
    const p = this.getProduct(productId);
    if (!p) return;

    this.openProductId = productId;
    const variants = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants : [];
    this.selectedVariant = variants[0] || "";

    const gallery = [p.image_url, ...(Array.isArray(p.gallery_urls) ? p.gallery_urls : [])].filter(Boolean);
    const uniqueGallery = [...new Set(gallery)];

    const pickupPoints = window.DeliveryTimer?.pickupPoints || [];
    const selectedPt = window.DeliveryTimer?.getSelectedPickupPoint();
    const { orderBeforeText, receiveAtText, isCustom } = window.DeliveryTimer?.getPromiseParts(p) || {
      orderBeforeText: "Soon",
      receiveAtText: "Today",
      isCustom: false
    };

    const stockedPoints = (p.pickup_point_ids || [])
      .map((id) => pickupPoints.find((pt) => pt.id === id))
      .filter(Boolean);

    let modal = document.getElementById("quick-view-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "quick-view-modal";
      modal.className = "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm";
      document.body.appendChild(modal);
    }

    const userTokens = window.Auth?.currentUser?.token_balance || 0;

    modal.innerHTML = `
      <div class="relative w-full max-w-3xl bg-card border border-yellow-500/40 rounded-2xl overflow-hidden shadow-2xl p-5 sm:p-6 animate-pop-in max-h-[92vh] overflow-y-auto">
        <button onclick="App.closeQuickView()" class="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-black/70 text-zinc-400 hover:text-white border border-zinc-700 flex items-center justify-center">✕</button>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <!-- Left: Gallery & Private Chat Button -->
          <div class="space-y-3">
            <div class="rounded-xl overflow-hidden border border-zinc-800 bg-black aspect-square">
              <img id="qv-main-img" src="${window.escapeHtml(uniqueGallery[0])}" alt="${window.escapeHtml(p.title)}" class="w-full h-full object-cover">
            </div>

            ${uniqueGallery.length > 1 ? `
              <div class="flex gap-2 overflow-x-auto pb-1">
                ${uniqueGallery.map((url, idx) => `
                  <button onclick="document.getElementById('qv-main-img').src='${window.escapeHtml(url)}'" class="w-14 h-14 rounded-lg overflow-hidden border ${idx === 0 ? "border-yellow-400" : "border-zinc-700"} flex-shrink-0">
                    <img src="${window.escapeHtml(url)}" class="w-full h-full object-cover">
                  </button>
                `).join("")}
              </div>
            ` : ""}

            <!-- Private Per-Item Chat Button -->
            <button onclick="CustomerChat.openProductChat(App.getProduct('${p.id}'))" class="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-yellow-500/40 text-yellow-300 font-bold text-xs flex items-center justify-center gap-2 transition">
              <span>💬</span>
              <span>Chat Privately with KD About This Item</span>
            </button>
          </div>

          <!-- Right: Details, Availability, Promise Time & Pickup Selector -->
          <div class="flex flex-col justify-between space-y-4">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[10px] uppercase tracking-wider text-yellow-400 font-bold bg-yellow-400/10 px-2 py-0.5 rounded border border-yellow-500/20">
                  ${window.escapeHtml(p.category)}
                </span>
                ${p.is_flash_deal ? `<span class="text-[10px] font-black bg-red-600 text-white px-2 py-0.5 rounded">⚡ FLASH DEAL</span>` : ""}
              </div>

              <h2 class="text-lg sm:text-xl font-black text-white font-heading mt-2">
                ${window.escapeHtml(p.title)}
              </h2>

              <div class="flex items-center gap-2 mt-1.5 mb-3 text-xs">
                <span class="text-yellow-400 font-bold">★ ${p.rating || 4.8}</span>
                <span class="text-zinc-500">(${p.reviews_count || 12} reviews)</span>
                <span class="text-zinc-600">•</span>
                <span class="${p.stock > 0 ? "text-emerald-400" : "text-red-400"} font-semibold">
                  ${p.stock > 0 ? `✓ In Stock (${p.stock})` : "Out of Stock"}
                </span>
              </div>

              <div class="flex items-baseline gap-3 mb-3">
                <span class="text-2xl font-black text-white font-heading">${this.formatPrice(p.price)}</span>
                ${p.original_price ? `<span class="text-sm text-zinc-500 line-through">${this.formatPrice(p.original_price)}</span>` : ""}
              </div>

              ${variants.length > 0 ? `
                <div class="mb-3">
                  <span class="block text-[11px] font-semibold text-zinc-400 mb-1.5">Select Option:</span>
                  <div class="flex flex-wrap gap-2" id="qv-variants">
                    ${variants.map((v, i) => `
                      <button type="button" onclick="App.selectQuickViewVariant(this, '${window.escapeHtml(v)}')" class="qv-variant-btn px-3 py-1 rounded-lg text-xs font-bold border transition ${i === 0 ? "bg-yellow-400 text-black border-yellow-400" : "bg-black/60 text-zinc-300 border-zinc-700 hover:border-yellow-400"}">
                        ${window.escapeHtml(v)}
                      </button>
                    `).join("")}
                  </div>
                </div>
              ` : ""}

              ${p.token_eligible && p.tokens_required > 0 ? `
                <div class="mb-3 p-2.5 rounded-xl bg-yellow-400/10 border border-yellow-500/40 text-xs">
                  <div class="font-bold text-yellow-300">🪙 KD Token Discount Eligible</div>
                  <p class="text-[11px] text-zinc-300 mt-0.5">
                    Use <b>${p.tokens_required} tokens</b> in cart to save <b class="text-yellow-300">${this.formatPrice(p.token_discount_ghs)}</b> on this item.
                    ${window.Auth?.currentUser ? `<span class="text-emerald-300">(Your balance: ${userTokens} tokens)</span>` : `<button onclick="Auth.openAuthModal('login')" class="underline text-yellow-400 ml-1">Sign in to use tokens</button>`}
                  </p>
                </div>
              ` : ""}

              <!-- 1. Available at Pickup Points (shown for admin-selected items) -->
              ${p.available_at_pickup ? `
                <div class="mb-3 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs">
                  <div class="font-extrabold text-emerald-300 flex items-center gap-1.5">
                    <span>📍</span>
                    <span>Available at Pickup Points</span>
                  </div>
                  <p class="text-[11px] text-zinc-300 mt-1">
                    ${stockedPoints.length > 0
                      ? `Already stocked at: <b class="text-white">${stockedPoints.map((pt) => window.escapeHtml(pt.name)).join(", ")}</b>`
                      : "This item is stocked and ready at campus pickup points!"}
                  </p>
                </div>
              ` : ""}

              <!-- 2. Order before {time} to receive it at {time} (Per-Item Delivery Schedule) -->
              <div class="bg-black/70 border border-yellow-500/35 rounded-xl p-3 mb-3 text-xs space-y-2">
                <div class="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-zinc-400 font-bold">
                  <span>${isCustom ? "⚡ Item Delivery Schedule" : "🕒 Standard Campus Delivery"}</span>
                </div>
                <div class="text-zinc-200 leading-relaxed">
                  ⏰ Order before
                  <span data-promise-product="${p.id}" data-promise-role="ob" class="promise-order-before font-mono font-bold text-yellow-400 bg-zinc-900 px-1.5 py-0.5 rounded border border-yellow-500/30">${window.escapeHtml(orderBeforeText)}</span>
                  to receive it at
                  <span data-promise-product="${p.id}" data-promise-role="ra" class="promise-receive-at font-mono font-bold text-yellow-300 bg-zinc-900 px-1.5 py-0.5 rounded border border-yellow-500/30">${window.escapeHtml(receiveAtText)}</span>
                </div>

                <!-- 3. Select Pickup Point (right below the message) -->
                <div class="pt-2 border-t border-zinc-800">
                  <label class="block text-[11px] font-bold text-yellow-400 mb-1">Select Pickup Point *</label>
                  <select id="qv-pickup-select" onchange="DeliveryTimer.setPickupPoint(this.value)" class="w-full bg-card border border-zinc-700 focus:border-yellow-400 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none">
                    ${pickupPoints.map((pt) => `
                      <option value="${pt.id}" ${pt.id === selectedPt?.id ? "selected" : ""}>
                        📍 ${window.escapeHtml(pt.name)} ${pt.fee > 0 ? `(GH₵ ${Number(pt.fee).toFixed(2)})` : "(Free)"}
                      </option>
                    `).join("")}
                  </select>
                  <div id="qv-pickup-status" class="mt-1.5 text-[11px]"></div>
                </div>
              </div>

              <p class="text-xs text-zinc-300 leading-relaxed">
                ${window.escapeHtml(p.description || "High-grade campus essential with fast pickup and buyer protection.")}
              </p>
            </div>

            <div class="space-y-2 pt-2">
              <button onclick="App.addToCart('${p.id}', App.selectedVariant); App.closeQuickView(); App.openCartDrawer();" class="w-full py-3 bg-gold-gradient text-black font-black text-sm rounded-xl shadow-lg shadow-yellow-500/20 hover:brightness-110 transition">
                ⚡ Buy Now (Paystack / Pickup)
              </button>
              <button onclick="App.addToCart('${p.id}', App.selectedVariant); App.closeQuickView();" class="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs rounded-xl transition">
                🛒 Add to Cart
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    modal.classList.remove("hidden");
    this.refreshOpenProductModalPickupStatus();
  },

  refreshOpenProductModalPickupStatus() {
    const statusEl = document.getElementById("qv-pickup-status");
    const selectEl = document.getElementById("qv-pickup-select");
    if (!statusEl || !this.openProductId) return;

    const p = this.getProduct(this.openProductId);
    const pt = window.DeliveryTimer?.getSelectedPickupPoint();
    if (!p || !pt) return;

    if (selectEl) selectEl.value = pt.id;

    const isStockedHere =
      p.available_at_pickup &&
      (!p.pickup_point_ids || p.pickup_point_ids.length === 0 || p.pickup_point_ids.includes(pt.id));

    statusEl.innerHTML = isStockedHere
      ? `<span class="text-emerald-400 font-bold">✓ Already available at ${window.escapeHtml(pt.name)}!</span> <span class="text-zinc-400">${window.escapeHtml(pt.landmark || "")}</span>`
      : `<span class="text-zinc-400">Landmark: ${window.escapeHtml(pt.landmark || pt.name)} • Hours: ${window.escapeHtml(pt.hours || "Daily")}</span>`;
  },

  selectQuickViewVariant(btn, variant) {
    this.selectedVariant = variant;
    document.querySelectorAll(".qv-variant-btn").forEach((el) => {
      el.className = "qv-variant-btn px-3 py-1 rounded-lg text-xs font-bold border transition bg-black/60 text-zinc-300 border-zinc-700 hover:border-yellow-400";
    });
    btn.className = "qv-variant-btn px-3 py-1 rounded-lg text-xs font-bold border transition bg-yellow-400 text-black border-yellow-400";
  },

  closeQuickView() {
    const modal = document.getElementById("quick-view-modal");
    if (modal) modal.classList.add("hidden");
    this.openProductId = null;
  },

  // =========================================================================
  // CART, TOKEN REDEMPTION & WISHLIST
  // =========================================================================
  addToCart(productId, variant = "") {
    const product = this.getProduct(productId);
    if (!product) return;

    const chosenVariant = variant || (Array.isArray(product.variants) && product.variants[0]) || "";
    const existing = this.cart.find((item) => item.id === productId && (item.variant || "") === chosenVariant);
    if (existing) {
      existing.quantity += 1;
    } else {
      this.cart.push({
        id: product.id,
        title: product.title,
        price: product.price,
        image_url: product.image_url,
        variant: chosenVariant,
        use_tokens: false,
        quantity: 1
      });
    }

    localStorage.setItem("kds_cart", JSON.stringify(this.cart));
    this.updateCartBadge();
    this.renderCartDrawer();
    this.showToast(`Added "${product.title}" to cart!`);
  },

  updateQuantity(index, delta) {
    const item = this.cart[index];
    if (!item) return;
    item.quantity += delta;
    if (item.quantity <= 0) this.cart.splice(index, 1);
    localStorage.setItem("kds_cart", JSON.stringify(this.cart));
    this.updateCartBadge();
    this.renderCartDrawer();
  },

  removeFromCart(index) {
    this.cart.splice(index, 1);
    localStorage.setItem("kds_cart", JSON.stringify(this.cart));
    this.updateCartBadge();
    this.renderCartDrawer();
  },

  toggleCartItemTokens(index) {
    const item = this.cart[index];
    if (!item) return;
    const product = this.getProduct(item.id);
    if (!product || !product.token_eligible || !product.tokens_required) return;

    if (!window.Auth?.currentUser) {
      window.Auth.openAuthModal("login");
      return;
    }

    if (item.use_tokens) {
      item.use_tokens = false;
    } else {
      const usedElsewhere = this.cart.reduce((sum, ci, idx) => {
        if (idx === index || !ci.use_tokens) return sum;
        const p = this.getProduct(ci.id);
        return sum + (p?.tokens_required || 0);
      }, 0);
      const avail = (window.Auth.currentUser.token_balance || 0) - usedElsewhere;
      if (avail < product.tokens_required) {
        alert(`You need ${product.tokens_required} available tokens for this item (you have ${avail} left).`);
        return;
      }
      item.use_tokens = true;
    }

    localStorage.setItem("kds_cart", JSON.stringify(this.cart));
    this.renderCartDrawer();
  },

  computeCartTotals() {
    const subtotalGHS = this.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const settings = window.DeliveryTimer?.settings || {};
    const pickupPt = window.DeliveryTimer?.getSelectedPickupPoint() || { fee: 0 };
    const freeThresh = Number(settings.free_delivery_threshold ?? 150);
    const baseFee = Number(pickupPt.fee || 0);
    const deliveryFeeGHS = subtotalGHS >= freeThresh ? 0 : baseFee;

    const promoDiscountGHS = this.appliedDiscount > 0 ? (subtotalGHS * this.appliedDiscount) / 100 : 0;

    let tokenDiscountGHS = 0;
    let tokensUsed = 0;
    const userTokens = window.Auth?.currentUser?.token_balance || 0;

    for (const item of this.cart) {
      if (!item.use_tokens) continue;
      const p = this.getProduct(item.id);
      if (p && p.token_eligible && p.tokens_required > 0 && tokensUsed + p.tokens_required <= userTokens) {
        tokensUsed += p.tokens_required;
        tokenDiscountGHS += Math.min(item.price * item.quantity, Number(p.token_discount_ghs || 0));
      }
    }

    const totalGHS = Math.max(0, subtotalGHS - promoDiscountGHS - tokenDiscountGHS + deliveryFeeGHS);
    return { subtotalGHS, deliveryFeeGHS, promoDiscountGHS, tokenDiscountGHS, tokensUsed, totalGHS };
  },

  updateCartBadge() {
    const totalCount = this.cart.reduce((sum, item) => sum + item.quantity, 0);
    document.querySelectorAll(".cart-count-badge").forEach((b) => {
      b.textContent = totalCount;
      b.classList.toggle("hidden", totalCount === 0);
    });
  },

  toggleWishlist(productId) {
    const idx = this.wishlist.indexOf(productId);
    if (idx !== -1) {
      this.wishlist.splice(idx, 1);
      this.showToast("Removed from wishlist");
    } else {
      this.wishlist.push(productId);
      this.showToast("Saved to wishlist ❤️");
    }
    localStorage.setItem("kds_wishlist", JSON.stringify(this.wishlist));
    this.updateWishlistBadge();
    this.renderFlashDeals();
    this.renderCatalog();
  },

  updateWishlistBadge() {
    document.querySelectorAll(".wishlist-count-badge").forEach((b) => {
      b.textContent = this.wishlist.length;
      b.classList.toggle("hidden", this.wishlist.length === 0);
    });
  },

  openCartDrawer() {
    const drawer = document.getElementById("cart-drawer");
    if (drawer) {
      drawer.classList.remove("translate-x-full");
      this.renderCartDrawer();
    }
  },

  closeCartDrawer() {
    const drawer = document.getElementById("cart-drawer");
    if (drawer) drawer.classList.add("translate-x-full");
  },

  renderCartDrawer() {
    const container = document.getElementById("cart-drawer-items");
    const subtotalEl = document.getElementById("cart-subtotal");
    const totalEl = document.getElementById("cart-total");
    const deliveryFeeEl = document.getElementById("cart-delivery-fee");
    const discountRow = document.getElementById("cart-discount-row");
    const discountValEl = document.getElementById("cart-discount-val");
    const tokenRow = document.getElementById("cart-token-row");
    const tokenValEl = document.getElementById("cart-token-val");
    if (!container) return;

    if (this.cart.length === 0) {
      container.innerHTML = `
        <div class="py-16 text-center">
          <div class="text-5xl mb-3">🛒</div>
          <h4 class="text-sm font-bold text-white mb-1">Your cart is empty</h4>
          <p class="text-xs text-zinc-400 mb-4">Add items to enjoy fast campus pickup & token discounts!</p>
          <a href="#catalog" onclick="App.closeCartDrawer()" class="inline-block py-2 px-4 bg-yellow-400 text-black font-extrabold text-xs rounded-xl">
            Start Shopping
          </a>
        </div>
      `;
      if (subtotalEl) subtotalEl.textContent = this.formatPrice(0);
      if (totalEl) totalEl.textContent = this.formatPrice(0);
      if (deliveryFeeEl) deliveryFeeEl.textContent = this.formatPrice(0);
      if (discountRow) discountRow.classList.add("hidden");
      if (tokenRow) tokenRow.classList.add("hidden");
      return;
    }

    const totals = this.computeCartTotals();

    container.innerHTML = this.cart
      .map((item, idx) => {
        const prod = this.getProduct(item.id);
        const canUseTokens = prod && prod.token_eligible && prod.tokens_required > 0;
        return `
        <div class="p-3 bg-black/50 border border-zinc-800 rounded-xl space-y-2">
          <div class="flex items-center gap-3">
            <img src="${window.escapeHtml(item.image_url)}" alt="" class="w-16 h-16 rounded-lg object-cover flex-shrink-0">
            <div class="flex-1 min-w-0">
              <h5 class="text-xs font-semibold text-white truncate">${window.escapeHtml(item.title)}</h5>
              ${item.variant ? `<span class="text-[10px] text-zinc-400 block">${window.escapeHtml(item.variant)}</span>` : ""}
              <span class="text-xs font-bold text-yellow-400">${this.formatPrice(item.price)}</span>
              <div class="flex items-center gap-2 mt-1.5">
                <button onclick="App.updateQuantity(${idx}, -1)" class="w-6 h-6 rounded bg-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center text-xs">-</button>
                <span class="text-xs font-bold text-white">${item.quantity}</span>
                <button onclick="App.updateQuantity(${idx}, 1)" class="w-6 h-6 rounded bg-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center text-xs">+</button>
              </div>
            </div>
            <button onclick="App.removeFromCart(${idx})" class="text-zinc-500 hover:text-red-400 p-1 text-xs">🗑️</button>
          </div>
          ${canUseTokens ? `
            <button onclick="App.toggleCartItemTokens(${idx})" class="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition flex items-center justify-between ${
              item.use_tokens
                ? "bg-yellow-400/20 border-yellow-400 text-yellow-300"
                : "bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-yellow-500/50"
            }">
              <span>🪙 ${item.use_tokens ? "Tokens Applied" : `Redeem ${prod.tokens_required} Tokens`}</span>
              <span class="text-emerald-400">-${this.formatPrice(prod.token_discount_ghs)}</span>
            </button>
          ` : ""}
        </div>
      `;
      })
      .join("");

    if (subtotalEl) subtotalEl.textContent = this.formatPrice(totals.subtotalGHS);
    if (deliveryFeeEl) {
      deliveryFeeEl.textContent = totals.deliveryFeeGHS === 0 ? "FREE" : this.formatPrice(totals.deliveryFeeGHS);
    }

    if (totals.promoDiscountGHS > 0 && discountRow) {
      discountRow.classList.remove("hidden");
      if (discountValEl) discountValEl.textContent = `-${this.formatPrice(totals.promoDiscountGHS)} (${this.appliedDiscount}%)`;
    } else if (discountRow) {
      discountRow.classList.add("hidden");
    }

    if (totals.tokenDiscountGHS > 0 && tokenRow) {
      tokenRow.classList.remove("hidden");
      if (tokenValEl) tokenValEl.textContent = `-${this.formatPrice(totals.tokenDiscountGHS)} (${totals.tokensUsed} 🪙)`;
    } else if (tokenRow) {
      tokenRow.classList.add("hidden");
    }

    if (totalEl) totalEl.textContent = this.formatPrice(totals.totalGHS);
  },

  applyCoupon() {
    const input = document.getElementById("coupon-input");
    if (!input) return;
    const code = input.value.trim().toUpperCase();
    const promoConfig = window.PromoPopup?.config;
    if (code === "KDSTUDENT" || (promoConfig && code === promoConfig.coupon_code)) {
      this.appliedDiscount = promoConfig?.discount_pct || 15;
      this.appliedPromoCode = code;
      this.showToast(`Voucher ${code} applied! ${this.appliedDiscount}% OFF.`);
      this.renderCartDrawer();
    } else {
      alert("Invalid campus voucher code. Try 'KDSTUDENT'!");
    }
  },

  // =========================================================================
  // CHECKOUT MODAL (With Pre-Order Promise + Select Pickup Point + Paystack)
  // =========================================================================
  openCheckoutModal() {
    if (this.cart.length === 0) {
      alert("Your cart is empty! Add products first.");
      return;
    }
    this.closeCartDrawer();

    let modal = document.getElementById("checkout-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "checkout-modal";
      modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm";
      document.body.appendChild(modal);
    }

    const totals = this.computeCartTotals();
    const pickupPoints = window.DeliveryTimer?.pickupPoints || [];
    const selectedPt = window.DeliveryTimer?.getSelectedPickupPoint();

    const itemPromisesHtml = this.cart
      .map((ci) => {
        const prod = this.getProduct(ci.id);
        const parts = window.DeliveryTimer?.getPromiseParts(prod) || {
          orderBeforeText: "Soon",
          receiveAtText: "Today"
        };
        return `
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-1.5 border-b border-zinc-800/70 last:border-b-0 text-[11px]">
            <span class="font-semibold text-white truncate">${window.escapeHtml(ci.title)}</span>
            <span class="text-zinc-300 flex-shrink-0">
              Order before <b data-promise-product="${ci.id}" data-promise-role="ob" class="text-yellow-400 font-mono">${window.escapeHtml(parts.orderBeforeText)}</b>
              → Receive <b data-promise-product="${ci.id}" data-promise-role="ra" class="text-yellow-300 font-mono">${window.escapeHtml(parts.receiveAtText)}</b>
            </span>
          </div>
        `;
      })
      .join("");

    const user = window.Auth?.currentUser;
    const defaultName = user?.full_name || localStorage.getItem("kds_customer_name") || "";
    const defaultPhone = user?.phone || localStorage.getItem("kds_customer_phone") || "";
    const defaultEmail = user?.email || "";

    modal.innerHTML = `
      <div class="relative w-full max-w-lg bg-card border border-yellow-500/40 rounded-2xl overflow-hidden shadow-2xl p-6 animate-pop-in max-h-[92vh] overflow-y-auto">
        <button onclick="App.closeCheckoutModal()" class="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-black/70 text-zinc-400 hover:text-white border border-zinc-700 flex items-center justify-center">✕</button>

        <div class="flex items-center gap-2.5 mb-4">
          <div class="w-8 h-8 rounded-full bg-gold-gradient text-black font-black flex items-center justify-center">KD</div>
          <div>
            <h3 class="text-lg font-black text-white font-heading">Checkout & Pickup Point</h3>
            <p class="text-[11px] text-zinc-400">${this.cart.length} item(s) • Total ${this.formatPrice(totals.totalGHS)}</p>
          </div>
        </div>

        <!-- Per-Item Pre-order Promise Messages before selecting Pickup Point -->
        <div class="bg-black/70 border border-yellow-500/35 rounded-xl p-3 mb-4 text-xs">
          <div class="text-[10px] uppercase tracking-wider font-bold text-yellow-400 mb-1">⏰ Item Delivery Schedule</div>
          ${itemPromisesHtml}
        </div>

        <form onsubmit="App.handleProcessOrder(event)" class="space-y-3.5">
          <!-- Select Pickup Point -->
          <div>
            <label class="block text-xs font-bold text-yellow-400 mb-1">Select Pickup Point *</label>
            <select id="order-pickup-point" onchange="DeliveryTimer.setPickupPoint(this.value); App.updateCheckoutTotalDisplay();" class="w-full bg-black/70 border border-yellow-500/40 focus:border-yellow-400 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none">
              ${pickupPoints.map((pt) => `
                <option value="${pt.id}" ${pt.id === selectedPt?.id ? "selected" : ""}>
                  📍 ${window.escapeHtml(pt.name)} — ${window.escapeHtml(pt.landmark || "")} ${pt.fee > 0 ? `(Fee: GH₵ ${Number(pt.fee).toFixed(2)})` : "(Free)"}
                </option>
              `).join("")}
            </select>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-zinc-300 mb-1">Full Name *</label>
              <input type="text" id="order-name" required value="${window.escapeHtml(defaultName)}" placeholder="e.g. Kwame Mensah" class="w-full bg-black/60 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-xs text-white focus:outline-none">
            </div>
            <div>
              <label class="block text-xs font-semibold text-zinc-300 mb-1">WhatsApp Phone *</label>
              <input type="tel" id="order-phone" required value="${window.escapeHtml(defaultPhone)}" placeholder="024 123 4567" class="w-full bg-black/60 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-xs text-white focus:outline-none">
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-zinc-300 mb-1">Email (for receipt)</label>
              <input type="email" id="order-email" value="${window.escapeHtml(defaultEmail)}" placeholder="student@campus.edu.gh" class="w-full bg-black/60 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-xs text-white focus:outline-none">
            </div>
            <div>
              <label class="block text-xs font-semibold text-zinc-300 mb-1">Pickup Note (Optional)</label>
              <input type="text" id="order-note" placeholder="e.g. Coming at 5:30 PM" class="w-full bg-black/60 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-xs text-white focus:outline-none">
            </div>
          </div>

          ${totals.tokenDiscountGHS > 0 ? `
            <div class="p-2.5 rounded-xl bg-yellow-400/10 border border-yellow-500/30 text-xs flex justify-between text-yellow-300 font-bold">
              <span>🪙 Redeeming ${totals.tokensUsed} KD Tokens:</span>
              <span>-${this.formatPrice(totals.tokenDiscountGHS)}</span>
            </div>
          ` : ""}

          <div>
            <label class="block text-xs font-semibold text-zinc-300 mb-2">Payment Method</label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label class="cursor-pointer border border-yellow-500/50 bg-yellow-400/10 rounded-xl p-3 flex items-start gap-2.5">
                <input type="radio" name="payment_method" value="paystack" checked class="mt-0.5 accent-yellow-400">
                <div>
                  <span class="block text-xs font-bold text-yellow-300">Paystack (MoMo & Cards)</span>
                  <span class="block text-[10px] text-zinc-400 mt-0.5">MTN, Telecel, AirtelTigo, Visa/MC (GH₵)</span>
                </div>
              </label>
              <label class="cursor-pointer border border-zinc-700 bg-black/40 hover:border-zinc-500 rounded-xl p-3 flex items-start gap-2.5">
                <input type="radio" name="payment_method" value="cash_on_pickup" class="mt-0.5 accent-yellow-400">
                <div>
                  <span class="block text-xs font-bold text-white">Pay at Pickup Point</span>
                  <span class="block text-[10px] text-zinc-400 mt-0.5">Pay MoMo or Cash upon collection</span>
                </div>
              </label>
            </div>
          </div>

          <button id="checkout-submit-btn" type="submit" class="w-full py-3.5 bg-gold-gradient text-black font-black text-sm rounded-xl shadow-lg shadow-yellow-500/25 hover:brightness-110 transition">
            Confirm & Pay (${this.formatPrice(totals.totalGHS)})
          </button>
        </form>
      </div>
    `;

    modal.classList.remove("hidden");
  },

  updateCheckoutTotalDisplay() {
    const totals = this.computeCartTotals();
    const btn = document.getElementById("checkout-submit-btn");
    if (btn) btn.textContent = `Confirm & Pay (${this.formatPrice(totals.totalGHS)})`;
  },

  closeCheckoutModal() {
    const modal = document.getElementById("checkout-modal");
    if (modal) modal.classList.add("hidden");
  },

  async handleProcessOrder(e) {
    e.preventDefault();
    const totals = this.computeCartTotals();
    const pickupPtId = document.getElementById("order-pickup-point").value;
    const pickupPt = window.DeliveryTimer?.getPickupPointById(pickupPtId) || window.DeliveryTimer?.getSelectedPickupPoint();
    const receiveSummaries = this.cart.map((ci) => {
      const prod = this.getProduct(ci.id);
      const parts = window.DeliveryTimer?.getPromiseParts(prod) || { receiveAtText: "Today" };
      return `${ci.title.slice(0, 22)}: ${parts.receiveAtText}`;
    });
    const receiveAtText = receiveSummaries.join(" | ");

    const name = document.getElementById("order-name").value.trim();
    const phone = document.getElementById("order-phone").value.trim();
    const email = document.getElementById("order-email").value.trim();
    const note = document.getElementById("order-note").value.trim();
    const paymentMethod = document.querySelector('input[name="payment_method"]:checked').value;

    localStorage.setItem("kds_customer_name", name);
    localStorage.setItem("kds_customer_phone", phone);

    const orderCode = "KD-" + Math.floor(10000 + Math.random() * 90000);
    const orderData = {
      order_code: orderCode,
      user_id: window.Auth?.currentUser?.id || null,
      customer_name: name,
      customer_phone: phone,
      customer_email: email,
      pickup_point_id: pickupPt.id,
      pickup_point_name: pickupPt.name,
      delivery_note: note,
      items: this.cart,
      subtotal_ghs: totals.subtotalGHS,
      delivery_fee_ghs: totals.deliveryFeeGHS,
      promo_discount_ghs: totals.promoDiscountGHS,
      token_discount_ghs: totals.tokenDiscountGHS,
      tokens_used: totals.tokensUsed,
      total_amount: totals.totalGHS,
      currency: "GHS",
      payment_method: paymentMethod === "paystack" ? "Paystack (MoMo/Card)" : "Pay at Pickup Point",
      payment_status: paymentMethod === "paystack" ? "Pending" : "Unpaid (Pickup)",
      expected_receive_text: receiveAtText
    };

    const completeCreation = async (finalOrderData) => {
      const createdOrder = await window.KD_DB.createOrder(finalOrderData);
      if (finalOrderData.tokens_used > 0 && window.Auth?.currentUser) {
        await window.KD_DB.redeemTokens({
          userId: window.Auth.currentUser.id,
          email: window.Auth.currentUser.email,
          amount: finalOrderData.tokens_used,
          note: `Redeemed on order ${createdOrder.order_code}`
        });
        await window.Auth.refreshUser();
      }
      this.finalizeOrder(createdOrder, pickupPt);
    };

    if (paymentMethod === "paystack") {
      window.PaystackPayment.processPayment({
        order: orderData,
        onSuccess: async (response) => {
          orderData.payment_status = "Paid";
          orderData.paystack_ref = response.reference;
          await completeCreation(orderData);
        },
        onClose: () => {
          this.showToast("Payment cancelled — you can retry or pay at pickup.");
        }
      });
    } else {
      await completeCreation(orderData);
    }
  },

  finalizeOrder(order, pickupPt) {
    this.cart = [];
    this.appliedDiscount = 0;
    this.appliedPromoCode = "";
    localStorage.removeItem("kds_cart");
    this.updateCartBadge();
    this.renderCartDrawer();
    this.closeCheckoutModal();
    this.showOrderSuccessModal(order, pickupPt);
  },

  showOrderSuccessModal(order, pickupPt) {
    let modal = document.getElementById("order-success-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "order-success-modal";
      modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm";
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="relative w-full max-w-md bg-card border-2 border-yellow-500 rounded-2xl overflow-hidden shadow-2xl p-6 text-center animate-pop-in">
        <div class="w-16 h-16 mx-auto rounded-full bg-yellow-400 text-black flex items-center justify-center text-3xl mb-4 font-extrabold">✓</div>
        <span class="text-xs font-bold text-yellow-400 uppercase tracking-widest bg-yellow-400/10 px-3 py-1 rounded-full border border-yellow-400/30">Order Confirmed!</span>
        <h3 class="text-xl font-black text-white font-heading mt-3 mb-1">Thank you, ${window.escapeHtml(order.customer_name)}!</h3>
        <p class="text-xs text-zinc-300 mb-4">Order Code: <b class="font-mono text-yellow-300">${window.escapeHtml(order.order_code)}</b></p>

        <div class="bg-black/60 border border-yellow-500/30 rounded-xl p-4 mb-5 text-left text-xs space-y-2">
          <div class="flex justify-between gap-2">
            <span class="text-zinc-400">Pickup Point:</span>
            <span class="font-bold text-white text-right">${window.escapeHtml(order.pickup_point_name)}</span>
          </div>
          ${pickupPt?.landmark ? `
            <div class="flex justify-between gap-2">
              <span class="text-zinc-400">Landmark:</span>
              <span class="text-zinc-200 text-right">${window.escapeHtml(pickupPt.landmark)}</span>
            </div>
          ` : ""}
          <div class="flex justify-between gap-2">
            <span class="text-zinc-400">Receive At:</span>
            <span class="font-bold text-yellow-300 text-right">${window.escapeHtml(order.expected_receive_text)}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-zinc-400">Total Paid/Due:</span>
            <span class="font-bold text-emerald-400 text-right">GH₵ ${(Number(order.total_amount) || 0).toFixed(2)} (${window.escapeHtml(order.payment_status)})</span>
          </div>
        </div>

        <button onclick="document.getElementById('order-success-modal').classList.add('hidden')" class="w-full py-3 bg-gold-gradient text-black font-extrabold text-xs rounded-xl">
          Continue Shopping
        </button>
      </div>
    `;
    modal.classList.remove("hidden");
  },

  showToast(msg) {
    let toast = document.getElementById("toast-notification");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "toast-notification";
      toast.className = "fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-black/95 border border-yellow-500/50 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 transition-all duration-300 opacity-0 pointer-events-none";
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<span>⚡</span><span>${window.escapeHtml(msg)}</span>`;
    toast.classList.remove("opacity-0", "pointer-events-none");
    setTimeout(() => toast.classList.add("opacity-0", "pointer-events-none"), 2800);
  }
};
