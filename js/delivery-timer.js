/**
 * KD's Business Hub - Pickup Point & Per-Product Dual-Time Promise Engine
 * Supports:
 * - Admin-managed Pickup Points (selection, fees, landmarks, instructions)
 * - Per-product OR global default "Order before {Time A} to receive it at {Time B}"
 *   where BOTH Time A and Time B can independently be: Countdown, Specific Date/Time, or Constant Text.
 */

(function () {
  let ticker = null;

  function formatDuration(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const days = Math.floor(s / 86400);
    const hours = Math.floor((s % 86400) / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const hms = `${String(hours).padStart(2, "0")}h : ${String(mins).padStart(2, "0")}m : ${String(secs).padStart(2, "0")}s`;
    return days > 0 ? `${days}d ${hms}` : hms;
  }

  function formatDateString(dtStr) {
    if (!dtStr) return "Soon";
    const d = new Date(dtStr);
    if (Number.isNaN(d.getTime())) return dtStr;
    return d.toLocaleString("en-GB", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
  }

  function resolveCountdownSeconds(slotKey, hours, minutes, datetimeStr) {
    if (datetimeStr) {
      const target = new Date(datetimeStr).getTime();
      if (!Number.isNaN(target) && target > Date.now()) {
        return Math.floor((target - Date.now()) / 1000);
      }
    }
    const duration = Math.max(60, ((parseInt(hours, 10) || 0) * 3600) + ((parseInt(minutes, 10) || 0) * 60));
    const anchorKey = `kds_timer_anchor_${slotKey}`;
    let anchor = parseInt(localStorage.getItem(anchorKey) || "0", 10);
    if (!anchor || Date.now() >= anchor) {
      anchor = Date.now() + duration * 1000;
      localStorage.setItem(anchorKey, String(anchor));
    }
    return Math.max(0, Math.floor((anchor - Date.now()) / 1000));
  }

  window.DeliveryTimer = {
    settings: null,
    pickupPoints: [],
    selectedPickupPointId: localStorage.getItem("kds_selected_pickup_id") || "",

    async init() {
      await this.reload();

      window.addEventListener("storage", (e) => {
        if (e.key === "kds_delivery_v2" || e.key === "kds_pickup_points" || e.key === "kds_products") {
          this.reload();
        }
      });
    },

    async reload() {
      this.settings = await window.KD_DB.getDeliverySettings();
      this.pickupPoints = await window.KD_DB.getPickupPoints(true);

      if (
        !this.selectedPickupPointId ||
        !this.pickupPoints.some((p) => p.id === this.selectedPickupPointId)
      ) {
        this.selectedPickupPointId = this.pickupPoints[0]?.id || "";
        if (this.selectedPickupPointId) {
          localStorage.setItem("kds_selected_pickup_id", this.selectedPickupPointId);
        }
      }

      this.renderLocationSelector();
      this.renderDeliveryBanner();
      this.startTimer();
    },

    getSelectedPickupPoint() {
      return (
        this.pickupPoints.find((p) => p.id === this.selectedPickupPointId) ||
        this.pickupPoints[0] || {
          id: "default",
          name: "Main Campus Gate Hub",
          landmark: "Campus Entrance",
          instructions: "",
          hours: "8:00 AM - 8:00 PM",
          fee: 0
        }
      );
    },

    getPickupPointById(id) {
      return this.pickupPoints.find((p) => p.id === id) || null;
    },

    setPickupPoint(pointId) {
      const exists = this.pickupPoints.some((p) => p.id === pointId);
      if (!exists) return;
      this.selectedPickupPointId = pointId;
      localStorage.setItem("kds_selected_pickup_id", pointId);

      const headerSelect = document.getElementById("header-location-select");
      if (headerSelect) headerSelect.value = pointId;

      this.renderDeliveryBanner();
      if (window.App) {
        window.App.renderCartDrawer();
        window.App.refreshOpenProductModalPickupStatus?.();
      }
    },

    getPromiseParts(product = null) {
      const useCustom = Boolean(product && product.custom_delivery && product.custom_delivery.enabled);
      const s = useCustom ? product.custom_delivery : (this.settings || {});
      const prefix = useCustom ? `p_${product.id}_` : "";

      let orderBeforeText = s.order_before_constant || "4:00 PM Today";
      if (s.order_before_mode === "countdown") {
        const secs = resolveCountdownSeconds(
          `${prefix}order_before`,
          s.order_before_hours,
          s.order_before_minutes,
          s.order_before_datetime
        );
        orderBeforeText = formatDuration(secs);
      } else if (s.order_before_mode === "date") {
        orderBeforeText = formatDateString(s.order_before_datetime);
      }

      let receiveAtText = s.receive_at_constant || "5:30 PM Today";
      if (s.receive_at_mode === "countdown") {
        const secs = resolveCountdownSeconds(
          `${prefix}receive_at`,
          s.receive_at_hours,
          s.receive_at_minutes,
          s.receive_at_datetime
        );
        receiveAtText = `in ${formatDuration(secs)}`;
      } else if (s.receive_at_mode === "date") {
        receiveAtText = formatDateString(s.receive_at_datetime);
      }

      return {
        orderBeforeText,
        receiveAtText,
        orderBeforeMode: s.order_before_mode || "countdown",
        receiveAtMode: s.receive_at_mode || "constant",
        isCustom: useCustom
      };
    },

    renderLocationSelector() {
      const container = document.getElementById("campus-location-selector");
      if (!container) return;

      container.innerHTML = `
        <select id="header-location-select" class="bg-black/80 text-yellow-400 border border-yellow-500/30 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-yellow-400 cursor-pointer max-w-[190px] truncate">
          ${this.pickupPoints.map((pt) => `
            <option value="${pt.id}" ${pt.id === this.selectedPickupPointId ? "selected" : ""}>
              📍 ${window.escapeHtml(pt.name)} ${pt.fee > 0 ? `(GH₵ ${Number(pt.fee).toFixed(0)})` : "(Free)"}
            </option>
          `).join("")}
        </select>
      `;

      document.getElementById("header-location-select")?.addEventListener("change", (e) => {
        this.setPickupPoint(e.target.value);
      });
    },

    renderDeliveryBanner() {
      const container = document.getElementById("campus-delivery-banner");
      if (!container) return;

      const pt = this.getSelectedPickupPoint();
      const { orderBeforeText, receiveAtText } = this.getPromiseParts();

      container.innerHTML = `
        <div class="glass-panel bg-gradient-to-r from-black via-zinc-900 to-black border-l-4 border-l-yellow-400 p-3 sm:p-4 rounded-xl shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div class="flex items-start sm:items-center gap-3">
            <div class="w-10 h-10 rounded-full bg-yellow-400/10 border border-yellow-400/40 flex items-center justify-center text-yellow-400 text-lg flex-shrink-0">
              ⚡
            </div>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[10px] uppercase tracking-widest text-yellow-400 font-bold bg-yellow-400/10 px-2 py-0.5 rounded border border-yellow-400/30">
                  Default Campus Schedule
                </span>
                <span class="text-xs text-zinc-400">
                  Pickup Point: <b class="text-white">${window.escapeHtml(pt.name)}</b>
                  ${pt.fee > 0 ? `<span class="text-yellow-400">(GH₵ ${Number(pt.fee).toFixed(2)})</span>` : `<span class="text-emerald-400">(Free Pickup)</span>`}
                </span>
              </div>
              <p class="text-xs sm:text-sm font-medium text-zinc-200 mt-1">
                Order before
                <span class="promise-order-before font-bold text-yellow-400 font-mono bg-black/70 px-2 py-0.5 rounded border border-yellow-500/30">${window.escapeHtml(orderBeforeText)}</span>
                to receive it at
                <span class="promise-receive-at font-bold text-yellow-300 font-mono bg-black/70 px-2 py-0.5 rounded border border-yellow-500/30">${window.escapeHtml(receiveAtText)}</span>
                <span class="text-[11px] text-zinc-400 block sm:inline sm:ml-1">(Individual items may vary — tap an item for exact timing)</span>
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select onchange="DeliveryTimer.setPickupPoint(this.value)" class="lg:hidden bg-black/80 text-yellow-400 border border-yellow-500/30 rounded-lg px-2.5 py-1.5 text-xs font-semibold">
              ${this.pickupPoints.map((p) => `
                <option value="${p.id}" ${p.id === this.selectedPickupPointId ? "selected" : ""}>📍 ${window.escapeHtml(p.name)}</option>
              `).join("")}
            </select>
            <a href="#catalog" class="text-xs bg-gold-gradient text-black font-extrabold px-4 py-2 rounded-lg hover:brightness-110 transition whitespace-nowrap">
              Order Now →
            </a>
          </div>
        </div>
      `;
    },

    startTimer() {
      if (ticker) clearInterval(ticker);

      const updateAll = () => {
        // 1. Update global banner placeholders
        const globalParts = this.getPromiseParts(null);
        document.querySelectorAll(".promise-order-before:not([data-promise-product])").forEach((el) => {
          el.textContent = globalParts.orderBeforeText;
        });
        document.querySelectorAll(".promise-receive-at:not([data-promise-product])").forEach((el) => {
          el.textContent = globalParts.receiveAtText;
        });

        // 2. Update per-product placeholders (Product Cards, Quick View Modal, Checkout)
        document.querySelectorAll("[data-promise-product]").forEach((el) => {
          const prodId = el.getAttribute("data-promise-product");
          const role = el.getAttribute("data-promise-role"); // 'ob' | 'ra'
          const prod = window.App?.getProduct(prodId) || null;
          const parts = this.getPromiseParts(prod);
          el.textContent = role === "ob" ? parts.orderBeforeText : parts.receiveAtText;
        });

        // 3. Flash deals global timer
        const flashEl = document.querySelectorAll(".global-countdown-sync");
        if (flashEl.length > 0) {
          let flashText = globalParts.orderBeforeText;
          if (window.App?.products) {
            const flashWithEnd = window.App.products.find((p) => p.is_flash_deal && p.flash_end_at);
            if (flashWithEnd) {
              const diff = Math.floor((new Date(flashWithEnd.flash_end_at).getTime() - Date.now()) / 1000);
              if (diff > 0) flashText = formatDuration(diff);
            }
          }
          flashEl.forEach((el) => (el.textContent = flashText));
        }
      };

      updateAll();
      ticker = setInterval(updateAll, 1000);
    }
  };
})();
