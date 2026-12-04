/**
 * KD's Business Hub - Hybrid Supabase & LocalStorage Data Engine
 * Supports real Supabase Auth + PostgreSQL + RLS when configured,
 * and falls back seamlessly to LocalStorage for instant offline/local preview.
 */

(function () {
  const SCHEMA_VERSION = "2.1";

  const DEFAULT_PICKUP_POINTS = [
    {
      id: "pp-main-gate",
      name: "Main Campus Gate Hub",
      landmark: "Beside Security Post / Shuttle Stop",
      instructions: "Show your Order Code at the KD Gold Booth.",
      hours: "7:30 AM - 9:00 PM",
      fee: 0.0,
      active: true,
      sort_order: 1
    },
    {
      id: "pp-pent-hall",
      name: "Pent Hall Pickup Desk",
      landmark: "Pentagon Block B Courtyard",
      instructions: "Meet KD runner at Block B entrance.",
      hours: "8:00 AM - 9:30 PM",
      fee: 5.0,
      active: true,
      sort_order: 2
    },
    {
      id: "pp-library",
      name: "Central Library Square",
      landmark: "Under the shade canopy near main stairs",
      instructions: "Quick pickup between lectures.",
      hours: "8:30 AM - 7:30 PM",
      fee: 0.0,
      active: true,
      sort_order: 3
    },
    {
      id: "pp-jean-nelson",
      name: "Jean Nelson Hall Gate",
      landmark: "Main Porter Lodge Entrance",
      instructions: "Call runner on arrival for quick handover.",
      hours: "8:00 AM - 9:00 PM",
      fee: 5.0,
      active: true,
      sort_order: 4
    },
    {
      id: "pp-evandy",
      name: "Evandy / TF Hostel Hub",
      landmark: "Front Pharmacy Junction",
      instructions: "Evening batch drop-off point.",
      hours: "9:00 AM - 9:30 PM",
      fee: 8.0,
      active: true,
      sort_order: 5
    }
  ];

  const DEFAULT_DELIVERY_SETTINGS = {
    id: 1,
    order_before_mode: "countdown", // 'countdown' | 'date' | 'constant'
    order_before_hours: 2,
    order_before_minutes: 15,
    order_before_datetime: new Date(Date.now() + 2 * 3600000 + 15 * 60000).toISOString().slice(0, 16),
    order_before_constant: "4:00 PM Today",
    receive_at_mode: "constant", // 'countdown' | 'date' | 'constant'
    receive_at_hours: 4,
    receive_at_minutes: 0,
    receive_at_datetime: new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 16),
    receive_at_constant: "5:30 PM Today",
    free_delivery_threshold: 150.0
  };

  const DEFAULT_PRODUCTS = [
    {
      id: "p1",
      title: "Pro Anker 20000mAh Fast Charging Power Bank",
      category: "Campus Tech",
      price: 165.0,
      original_price: 250.0,
      discount_pct: 34,
      rating: 4.9,
      reviews_count: 48,
      stock: 8,
      claimed_pct: 88,
      image_url: "https://images.unsplash.com/photo-1609592426868-b7a4be4df3e5?auto=format&fit=crop&w=800&q=80",
      gallery_urls: [
        "https://images.unsplash.com/photo-1609592426868-b7a4be4df3e5?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80"
      ],
      variants: ["Obsidian Black", "Gold Trim"],
      description: "High-capacity dual USB fast charger with intelligent temperature protection. Already stocked at key pickup points for fast collection.",
      is_flash_deal: true,
      flash_end_at: new Date(Date.now() + 6 * 3600000).toISOString(),
      available_at_pickup: true,
      pickup_point_ids: ["pp-main-gate", "pp-library"],
      token_eligible: true,
      tokens_required: 20,
      token_discount_ghs: 25.0,
      custom_delivery: {
        enabled: true,
        order_before_mode: "countdown",
        order_before_hours: 1,
        order_before_minutes: 30,
        order_before_datetime: "",
        order_before_constant: "",
        receive_at_mode: "constant",
        receive_at_hours: 3,
        receive_at_minutes: 0,
        receive_at_datetime: "",
        receive_at_constant: "4:00 PM Today"
      },
      active: true
    },
    {
      id: "p2",
      title: "Wireless ANC Bluetooth Earbuds (Black & Gold Edition)",
      category: "Campus Tech",
      price: 95.0,
      original_price: 160.0,
      discount_pct: 40,
      rating: 4.8,
      reviews_count: 35,
      stock: 5,
      claimed_pct: 92,
      image_url: "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80",
      gallery_urls: [
        "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80"
      ],
      variants: ["Black & Gold", "Matte Black"],
      description: "Deep bass, Bluetooth 5.3 pairing, touch controls, and 30-hour battery life. Built for quiet library study sessions.",
      is_flash_deal: true,
      flash_end_at: new Date(Date.now() + 5 * 3600000).toISOString(),
      available_at_pickup: true,
      pickup_point_ids: ["pp-main-gate", "pp-pent-hall"],
      token_eligible: true,
      tokens_required: 15,
      token_discount_ghs: 15.0,
      active: true
    },
    {
      id: "p3",
      title: "Smart Rechargeable LED Desk & Study Lamp",
      category: "Dorm Essentials",
      price: 65.0,
      original_price: 100.0,
      discount_pct: 35,
      rating: 4.7,
      reviews_count: 22,
      stock: 14,
      claimed_pct: 65,
      image_url: "https://images.unsplash.com/photo-1534073828943-f801091bb18c?auto=format&fit=crop&w=800&q=80",
      gallery_urls: [],
      variants: ["Warm White", "Cool Daylight"],
      description: "3 color temperatures with touch dimmer and phone holder base. Long battery backup for lights-out study hours.",
      is_flash_deal: true,
      flash_end_at: new Date(Date.now() + 8 * 3600000).toISOString(),
      available_at_pickup: false,
      pickup_point_ids: [],
      token_eligible: false,
      tokens_required: 0,
      token_discount_ghs: 0,
      active: true
    },
    {
      id: "p4",
      title: "Anti-Theft Water-Resistant Campus Laptop Backpack",
      category: "Campus Fashion",
      price: 120.0,
      original_price: 180.0,
      discount_pct: 33,
      rating: 4.9,
      reviews_count: 19,
      stock: 11,
      claimed_pct: 75,
      image_url: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80",
      gallery_urls: [],
      variants: ["Stealth Black", "Charcoal Grey"],
      description: "External USB charging port, hidden anti-theft pocket, cushioned straps, fits up to 15.6-inch laptops.",
      is_flash_deal: false,
      flash_end_at: null,
      available_at_pickup: true,
      pickup_point_ids: ["pp-main-gate"],
      token_eligible: true,
      tokens_required: 25,
      token_discount_ghs: 20.0,
      custom_delivery: {
        enabled: true,
        order_before_mode: "date",
        order_before_hours: 4,
        order_before_minutes: 0,
        order_before_datetime: new Date(Date.now() + 20 * 3600000).toISOString().slice(0, 16),
        order_before_constant: "",
        receive_at_mode: "date",
        receive_at_hours: 24,
        receive_at_minutes: 0,
        receive_at_datetime: new Date(Date.now() + 28 * 3600000).toISOString().slice(0, 16),
        receive_at_constant: ""
      },
      active: true
    },
    {
      id: "p5",
      title: "Electric Fast-Boil Mini Kettle 1.2L for Hostels",
      category: "Dorm Essentials",
      price: 80.0,
      original_price: 115.0,
      discount_pct: 30,
      rating: 4.6,
      reviews_count: 15,
      stock: 7,
      claimed_pct: 70,
      image_url: "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80",
      gallery_urls: [],
      variants: ["Black Steel", "Silver"],
      description: "Boils water for tea, coffee, and noodles in under 3 minutes with automatic boil-dry safety shutoff.",
      is_flash_deal: false,
      flash_end_at: null,
      available_at_pickup: false,
      pickup_point_ids: [],
      token_eligible: false,
      tokens_required: 0,
      token_discount_ghs: 0,
      active: true
    },
    {
      id: "p6",
      title: "Campus Study Snack Bundle (Noodles, Chips, Drinks)",
      category: "Snacks & Drinks",
      price: 45.0,
      original_price: 60.0,
      discount_pct: 25,
      rating: 5.0,
      reviews_count: 62,
      stock: 28,
      claimed_pct: 40,
      image_url: "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=800&q=80",
      gallery_urls: [],
      variants: ["Spicy Pack", "Classic Mix"],
      description: "The ultimate midnight exam fuel bundle! Ready at multiple hostel pickup hubs.",
      is_flash_deal: true,
      flash_end_at: new Date(Date.now() + 4 * 3600000).toISOString(),
      available_at_pickup: true,
      pickup_point_ids: ["pp-pent-hall", "pp-jean-nelson", "pp-evandy"],
      token_eligible: true,
      tokens_required: 10,
      token_discount_ghs: 8.0,
      custom_delivery: {
        enabled: true,
        order_before_mode: "countdown",
        order_before_hours: 0,
        order_before_minutes: 35,
        order_before_datetime: "",
        order_before_constant: "",
        receive_at_mode: "countdown",
        receive_at_hours: 0,
        receive_at_minutes: 55,
        receive_at_datetime: "",
        receive_at_constant: ""
      },
      active: true
    },
    {
      id: "p7",
      title: "Scientific Calculator FX-991EX ClassWiz",
      category: "Books & Stationery",
      price: 90.0,
      original_price: 130.0,
      discount_pct: 31,
      rating: 4.9,
      reviews_count: 27,
      stock: 12,
      claimed_pct: 60,
      image_url: "https://images.unsplash.com/photo-1611125832047-1d7ad1e8e485?auto=format&fit=crop&w=800&q=80",
      gallery_urls: [],
      variants: ["Standard Black"],
      description: "High-resolution display approved for engineering, business, and science campus examinations.",
      is_flash_deal: false,
      flash_end_at: null,
      available_at_pickup: true,
      pickup_point_ids: ["pp-library", "pp-main-gate"],
      token_eligible: false,
      tokens_required: 0,
      token_discount_ghs: 0,
      active: true
    },
    {
      id: "p8",
      title: "Heavy-Duty Surge Protector Extension (4 Sockets + 4 USB)",
      category: "Dorm Essentials",
      price: 75.0,
      original_price: 110.0,
      discount_pct: 32,
      rating: 4.8,
      reviews_count: 38,
      stock: 15,
      claimed_pct: 80,
      image_url: "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=800&q=80",
      gallery_urls: [],
      variants: ["2M Cable", "3M Cable"],
      description: "Fireproof PC casing with overload cut-off switch for laptops, phones, lamps, and fans.",
      is_flash_deal: false,
      flash_end_at: null,
      available_at_pickup: false,
      pickup_point_ids: [],
      token_eligible: true,
      tokens_required: 12,
      token_discount_ghs: 10.0,
      active: true
    }
  ];

  const DEFAULT_BANNERS = [
    {
      id: "slide-1",
      title: "Top Campus Tech & Gadget Deals",
      subtitle: "Powerbanks, ANC earbuds, chargers & accessories ready at campus pickup points.",
      image_url: "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1200&q=80",
      button_text: "Explore Tech",
      link_url: "#catalog",
      badge: "🔥 FLASH SALE IN GH₵",
      sort_order: 1,
      active: true
    },
    {
      id: "slide-2",
      title: "Hostel & Dorm Room Essentials",
      subtitle: "Study lamps, surge protectors, mini-kettles & backpacks built for student life.",
      image_url: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80",
      button_text: "Shop Dorm",
      link_url: "#catalog",
      badge: "✨ STUDENT FAVORITES",
      sort_order: 2,
      active: true
    },
    {
      id: "slide-3",
      title: "Earn KD Tokens & Unlock Discounts",
      subtitle: "Chat privately with KD on any item and redeem awarded tokens on special products.",
      image_url: "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=1200&q=80",
      button_text: "Shop Flash Deals",
      link_url: "#flash-deals",
      badge: "🪙 TOKEN REWARDS",
      sort_order: 3,
      active: true
    }
  ];

  const DEFAULT_PROMO = {
    id: 1,
    active: true,
    badge_text: "⚡ CAMPUS FLASH PROMO",
    title: "Grab 15% OFF Your Campus Order!",
    description: "Use voucher code KDSTUDENT at checkout or redeem KD Reward Tokens on selected items!",
    image_url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
    coupon_code: "KDSTUDENT",
    discount_pct: 15,
    button_text: "Shop Flash Deals",
    button_url: "#flash-deals"
  };

  const DEFAULT_USERS = [
    {
      id: "user-admin-kd",
      full_name: "KD Owner (Admin)",
      email: "admin@kdsbusinesshub.com",
      phone: "0240000000",
      pin_hash: "kdadmin",
      default_pickup_point_id: "pp-main-gate",
      token_balance: 0,
      is_admin: true,
      created_at: new Date(Date.now() - 86400000 * 5).toISOString()
    },
    {
      id: "user-demo-1",
      full_name: "Kwame Mensah",
      email: "kwame@campus.edu.gh",
      phone: "0241234567",
      pin_hash: "1234",
      default_pickup_point_id: "pp-main-gate",
      token_balance: 40,
      is_admin: false,
      created_at: new Date(Date.now() - 86400000 * 3).toISOString()
    }
  ];

  const DEFAULT_TOKEN_TX = [
    {
      id: "tx-1",
      user_id: "user-demo-1",
      customer_email: "kwame@campus.edu.gh",
      customer_name: "Kwame Mensah",
      amount: 40,
      type: "award",
      product_id: "",
      note: "Welcome campus loyalty reward from KD",
      created_at: new Date(Date.now() - 86400000 * 2).toISOString()
    }
  ];

  const DEFAULT_ORDERS = [
    {
      id: "ord-101",
      order_code: "KD-98214",
      user_id: "user-demo-1",
      customer_name: "Kwame Mensah",
      customer_email: "kwame@campus.edu.gh",
      customer_phone: "0241234567",
      pickup_point_id: "pp-main-gate",
      pickup_point_name: "Main Campus Gate Hub",
      delivery_note: "Will pick up after 4 PM lecture",
      items: [
        { id: "p2", title: "Wireless ANC Bluetooth Earbuds (Black & Gold Edition)", variant: "Black & Gold", quantity: 1, price: 95.0 }
      ],
      subtotal_ghs: 95.0,
      delivery_fee_ghs: 0.0,
      promo_discount_ghs: 0.0,
      token_discount_ghs: 0.0,
      tokens_used: 0,
      total_amount: 95.0,
      currency: "GHS",
      payment_method: "Paystack (MoMo/Card)",
      payment_status: "Paid",
      order_status: "Ready at Pickup",
      paystack_ref: "KD-HUB-98214",
      expected_receive_text: "5:30 PM Today",
      created_at: new Date(Date.now() - 3600000 * 2).toISOString()
    }
  ];

  function ensureLocalDb() {
    if (localStorage.getItem("kds_schema_version") !== SCHEMA_VERSION) {
      if (!localStorage.getItem("kds_pickup_points")) {
        localStorage.setItem("kds_pickup_points", JSON.stringify(DEFAULT_PICKUP_POINTS));
      }
      if (!localStorage.getItem("kds_products")) {
        localStorage.setItem("kds_products", JSON.stringify(DEFAULT_PRODUCTS));
      } else {
        // Migrate existing products cleanly with new fields
        const existing = JSON.parse(localStorage.getItem("kds_products") || "[]");
        const migrated = existing.map((p) => ({
          gallery_urls: [],
          variants: [],
          flash_end_at: p.is_flash_deal ? new Date(Date.now() + 6 * 3600000).toISOString() : null,
          available_at_pickup: false,
          pickup_point_ids: [],
          token_eligible: false,
          tokens_required: 0,
          token_discount_ghs: 0,
          custom_delivery: null,
          active: true,
          ...p
        }));
        localStorage.setItem("kds_products", JSON.stringify(migrated));
      }
      if (!localStorage.getItem("kds_delivery_v2")) {
        localStorage.setItem("kds_delivery_v2", JSON.stringify(DEFAULT_DELIVERY_SETTINGS));
      }
      if (!localStorage.getItem("kds_banners")) {
        localStorage.setItem("kds_banners", JSON.stringify(DEFAULT_BANNERS));
      }
      if (!localStorage.getItem("kds_promo")) {
        localStorage.setItem("kds_promo", JSON.stringify(DEFAULT_PROMO));
      }
      if (!localStorage.getItem("kds_users")) {
        localStorage.setItem("kds_users", JSON.stringify(DEFAULT_USERS));
      } else {
        const users = JSON.parse(localStorage.getItem("kds_users") || "[]");
        if (!users.some((u) => u.is_admin)) {
          users.unshift(DEFAULT_USERS[0]);
          localStorage.setItem("kds_users", JSON.stringify(users));
        }
      }
      if (!localStorage.getItem("kds_token_tx")) {
        localStorage.setItem("kds_token_tx", JSON.stringify(DEFAULT_TOKEN_TX));
      }
      if (!localStorage.getItem("kds_orders")) {
        localStorage.setItem("kds_orders", JSON.stringify(DEFAULT_ORDERS));
      }
      if (!localStorage.getItem("kds_product_chats")) {
        localStorage.setItem("kds_product_chats", JSON.stringify([]));
      }
      if (!localStorage.getItem("kds_product_chat_messages")) {
        localStorage.setItem("kds_product_chat_messages", JSON.stringify([]));
      }
      localStorage.setItem("kds_schema_version", SCHEMA_VERSION);
    }
  }
  ensureLocalDb();

  function getJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function setJson(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  // Build Supabase client dynamically if configured
  let sbClient = null;
  function getSupabase() {
    if (!window.KD_CONFIG?.isSupabaseConfigured()) return null;
    if (!window.supabase || typeof window.supabase.createClient !== "function") return null;
    if (!sbClient) {
      sbClient = window.supabase.createClient(
        window.KD_CONFIG.getSupabaseUrl(),
        window.KD_CONFIG.getSupabaseAnonKey()
      );
    }
    return sbClient;
  }

  function normalizePhone(p) {
    return String(p || "").replace(/\s+/g, "").replace(/^\+233/, "0");
  }

  window.KD_DB = {
    resetClient() {
      sbClient = null;
    },

    isSupabase() {
      return Boolean(getSupabase());
    },

    // =========================================================================
    // AUTHENTICATION & CUSTOMER PROFILES
    // =========================================================================
    async getCurrentUser() {
      const sb = getSupabase();
      if (sb) {
        const { data: { user } } = await sb.auth.getUser();
        if (!user) return null;
        const { data: profile } = await sb
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();
        return profile || {
          id: user.id,
          email: user.email,
          full_name: user.user_metadata?.full_name || "Customer",
          phone: user.user_metadata?.phone || "",
          token_balance: 0,
          is_admin: false
        };
      }
      const sessionId = localStorage.getItem("kds_session_user_id");
      if (!sessionId) return null;
      const users = getJson("kds_users", []);
      return users.find((u) => u.id === sessionId) || null;
    },

    async signUp({ fullName, email, phone, password, defaultPickupPointId }) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName,
              phone,
              default_pickup_point_id: defaultPickupPointId || ""
            }
          }
        });
        if (error) throw new Error(error.message);
        const profile = await this.getCurrentUser();
        return { user: profile || data.user, requiresEmailConfirm: !data.session };
      }

      const users = getJson("kds_users", []);
      if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        throw new Error("An account with this email already exists. Please log in.");
      }
      const newUser = {
        id: "user-" + Date.now(),
        full_name: fullName.trim(),
        email: cleanEmail,
        phone: phone.trim(),
        pin_hash: password,
        default_pickup_point_id: defaultPickupPointId || "",
        token_balance: 0,
        is_admin: false,
        created_at: new Date().toISOString()
      };
      users.push(newUser);
      setJson("kds_users", users);
      localStorage.setItem("kds_session_user_id", newUser.id);
      return { user: newUser, requiresEmailConfirm: false };
    },

    async signIn({ email, password }) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const sb = getSupabase();
      if (sb) {
        const { error } = await sb.auth.signInWithPassword({
          email: cleanEmail,
          password
        });
        if (error) throw new Error(error.message);
        return await this.getCurrentUser();
      }

      const users = getJson("kds_users", []);
      const found = users.find(
        (u) => u.email.toLowerCase() === cleanEmail && u.pin_hash === password
      );
      if (!found) {
        throw new Error("Invalid email or password/PIN.");
      }
      localStorage.setItem("kds_session_user_id", found.id);
      return found;
    },

    async signOut() {
      const sb = getSupabase();
      if (sb) {
        await sb.auth.signOut();
      }
      localStorage.removeItem("kds_session_user_id");
    },

    async updateProfile(userId, updates) {
      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb
          .from("profiles")
          .update({ ...updates, updated_at: new Date().toISOString() })
          .eq("id", userId)
          .select()
          .single();
        if (error) throw new Error(error.message);
        return data;
      }

      const users = getJson("kds_users", []);
      const idx = users.findIndex((u) => u.id === userId);
      if (idx === -1) return null;
      users[idx] = { ...users[idx], ...updates };
      setJson("kds_users", users);
      return users[idx];
    },

    async requestPasswordReset(email) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const sb = getSupabase();
      if (sb) {
        const redirectTo = window.location.origin + window.location.pathname + "#reset-password";
        const { error } = await sb.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
        if (error) throw new Error(error.message);
        return { mode: "supabase", email: cleanEmail };
      }

      const users = getJson("kds_users", []);
      const found = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!found) {
        throw new Error("No customer account found with that email.");
      }
      return { mode: "local", email: cleanEmail };
    },

    async resetPasswordLocal({ email, phone, newPassword }) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const users = getJson("kds_users", []);
      const idx = users.findIndex((u) => u.email.toLowerCase() === cleanEmail);
      if (idx === -1) throw new Error("Account not found.");
      if (normalizePhone(users[idx].phone) !== normalizePhone(phone)) {
        throw new Error("Phone number does not match the registered account.");
      }
      users[idx].pin_hash = newPassword;
      setJson("kds_users", users);
      return true;
    },

    async updatePasswordSupabase(newPassword) {
      const sb = getSupabase();
      if (!sb) throw new Error("Supabase is not connected.");
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);
      return true;
    },

    async getAllCustomers() {
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false });
        return data || [];
      }
      return getJson("kds_users", []);
    },

    // =========================================================================
    // REWARD TOKENS (AWARD & REDEEM)
    // =========================================================================
    async awardTokens({ email, amount, note }) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const pts = parseInt(amount, 10);
      if (!cleanEmail || Number.isNaN(pts) || pts === 0) {
        throw new Error("Provide a valid customer email and non-zero token amount.");
      }

      const sb = getSupabase();
      if (sb) {
        const { data: profile, error: pErr } = await sb
          .from("profiles")
          .select("*")
          .eq("email", cleanEmail)
          .single();
        if (pErr || !profile) throw new Error("Customer email not found in profiles.");

        const newBal = Math.max(0, (profile.token_balance || 0) + pts);
        const { error: uErr } = await sb
          .from("profiles")
          .update({ token_balance: newBal, updated_at: new Date().toISOString() })
          .eq("id", profile.id);
        if (uErr) throw new Error(uErr.message);

        const tx = {
          id: "tx-" + Date.now(),
          user_id: profile.id,
          customer_email: cleanEmail,
          customer_name: profile.full_name,
          amount: pts,
          type: pts >= 0 ? "award" : "redeem",
          product_id: "",
          note: note || "Awarded by KD Admin"
        };
        await sb.from("token_transactions").insert(tx);
        return { profile: { ...profile, token_balance: newBal }, tx };
      }

      const users = getJson("kds_users", []);
      const idx = users.findIndex((u) => u.email.toLowerCase() === cleanEmail);
      if (idx === -1) {
        throw new Error("Customer email not found. Ask the customer to create an account first.");
      }
      users[idx].token_balance = Math.max(0, (users[idx].token_balance || 0) + pts);
      setJson("kds_users", users);

      const txs = getJson("kds_token_tx", []);
      const newTx = {
        id: "tx-" + Date.now(),
        user_id: users[idx].id,
        customer_email: cleanEmail,
        customer_name: users[idx].full_name,
        amount: pts,
        type: pts >= 0 ? "award" : "redeem",
        product_id: "",
        note: note || "Awarded by KD Admin",
        created_at: new Date().toISOString()
      };
      txs.unshift(newTx);
      setJson("kds_token_tx", txs);
      return { profile: users[idx], tx: newTx };
    },

    async redeemTokens({ userId, email, amount, productId, note }) {
      const pts = Math.abs(parseInt(amount, 10) || 0);
      if (pts <= 0 || !userId) return false;

      const sb = getSupabase();
      if (sb) {
        const { data: profile } = await sb
          .from("profiles")
          .select("*")
          .eq("id", userId)
          .single();
        if (!profile || (profile.token_balance || 0) < pts) return false;
        const newBal = profile.token_balance - pts;
        await sb
          .from("profiles")
          .update({ token_balance: newBal, updated_at: new Date().toISOString() })
          .eq("id", userId);
        await sb.from("token_transactions").insert({
          id: "tx-" + Date.now(),
          user_id: userId,
          customer_email: email || profile.email,
          customer_name: profile.full_name,
          amount: -pts,
          type: "redeem",
          product_id: productId || "",
          note: note || "Redeemed on item checkout"
        });
        return true;
      }

      const users = getJson("kds_users", []);
      const idx = users.findIndex((u) => u.id === userId);
      if (idx === -1 || (users[idx].token_balance || 0) < pts) return false;
      users[idx].token_balance -= pts;
      setJson("kds_users", users);

      const txs = getJson("kds_token_tx", []);
      txs.unshift({
        id: "tx-" + Date.now(),
        user_id: userId,
        customer_email: users[idx].email,
        customer_name: users[idx].full_name,
        amount: -pts,
        type: "redeem",
        product_id: productId || "",
        note: note || "Redeemed on item checkout",
        created_at: new Date().toISOString()
      });
      setJson("kds_token_tx", txs);
      return true;
    },

    async getTokenTransactions(userId = null) {
      const sb = getSupabase();
      if (sb) {
        let q = sb.from("token_transactions").select("*").order("created_at", { ascending: false });
        if (userId) q = q.eq("user_id", userId);
        const { data } = await q;
        return data || [];
      }
      const txs = getJson("kds_token_tx", []);
      return userId ? txs.filter((t) => t.user_id === userId) : txs;
    },

    // =========================================================================
    // PICKUP POINTS CRUD
    // =========================================================================
    async getPickupPoints(onlyActive = false) {
      const sb = getSupabase();
      if (sb) {
        let q = sb.from("pickup_points").select("*").order("sort_order", { ascending: true });
        if (onlyActive) q = q.eq("active", true);
        const { data } = await q;
        return data || [];
      }
      const pts = getJson("kds_pickup_points", DEFAULT_PICKUP_POINTS);
      const sorted = [...pts].sort((a, b) => (a.sort_order || 1) - (b.sort_order || 1));
      return onlyActive ? sorted.filter((p) => p.active !== false) : sorted;
    },

    async savePickupPoint(point) {
      const payload = {
        id: point.id || "pp-" + Date.now(),
        name: point.name.trim(),
        landmark: (point.landmark || "").trim(),
        instructions: (point.instructions || "").trim(),
        hours: (point.hours || "8:00 AM - 8:00 PM").trim(),
        fee: parseFloat(point.fee || 0),
        active: point.active !== false,
        sort_order: parseInt(point.sort_order || 1, 10)
      };
      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb
          .from("pickup_points")
          .upsert(payload)
          .select()
          .single();
        if (error) throw new Error(error.message);
        return data;
      }

      const pts = getJson("kds_pickup_points", DEFAULT_PICKUP_POINTS);
      const idx = pts.findIndex((p) => p.id === payload.id);
      if (idx !== -1) pts[idx] = payload;
      else pts.push(payload);
      setJson("kds_pickup_points", pts);
      return payload;
    },

    async deletePickupPoint(id) {
      const sb = getSupabase();
      if (sb) {
        await sb.from("pickup_points").delete().eq("id", id);
        return true;
      }
      let pts = getJson("kds_pickup_points", DEFAULT_PICKUP_POINTS);
      pts = pts.filter((p) => p.id !== id);
      setJson("kds_pickup_points", pts);
      return true;
    },

    // =========================================================================
    // PRODUCTS (FULL ADD & EDIT + FLASH DEALS + PICKUP STOCK + TOKENS)
    // =========================================================================
    async getProducts(includeInactive = false) {
      const sb = getSupabase();
      if (sb) {
        let q = sb.from("products").select("*").order("created_at", { ascending: false });
        if (!includeInactive) q = q.eq("active", true);
        const { data } = await q;
        return data || [];
      }
      const products = getJson("kds_products", DEFAULT_PRODUCTS);
      return includeInactive ? products : products.filter((p) => p.active !== false);
    },

    async saveProduct(product) {
      const price = parseFloat(product.price) || 0;
      const orig = product.original_price ? parseFloat(product.original_price) : null;
      const discountPct =
        orig && orig > price ? Math.round(((orig - price) / orig) * 100) : parseInt(product.discount_pct || 0, 10);

      const payload = {
        id: product.id || "p-" + Date.now(),
        title: (product.title || "").trim(),
        category: product.category || "Campus Tech",
        price,
        original_price: orig,
        discount_pct: discountPct,
        rating: parseFloat(product.rating || 4.8),
        reviews_count: parseInt(product.reviews_count || 12, 10),
        stock: parseInt(product.stock ?? 10, 10),
        claimed_pct: parseInt(product.claimed_pct || 60, 10),
        image_url: (product.image_url || "").trim(),
        gallery_urls: Array.isArray(product.gallery_urls) ? product.gallery_urls : [],
        variants: Array.isArray(product.variants) ? product.variants : [],
        description: (product.description || "").trim(),
        is_flash_deal: Boolean(product.is_flash_deal),
        flash_end_at: product.flash_end_at || null,
        available_at_pickup: Boolean(product.available_at_pickup),
        pickup_point_ids: Array.isArray(product.pickup_point_ids) ? product.pickup_point_ids : [],
        token_eligible: Boolean(product.token_eligible),
        tokens_required: parseInt(product.tokens_required || 0, 10),
        token_discount_ghs: parseFloat(product.token_discount_ghs || 0),
        custom_delivery: product.custom_delivery?.enabled ? product.custom_delivery : null,
        active: product.active !== false,
        updated_at: new Date().toISOString()
      };

      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb.from("products").upsert(payload).select().single();
        if (error) throw new Error(error.message);
        return data;
      }

      const products = getJson("kds_products", DEFAULT_PRODUCTS);
      const idx = products.findIndex((p) => p.id === payload.id);
      if (idx !== -1) {
        products[idx] = { ...products[idx], ...payload };
      } else {
        payload.created_at = new Date().toISOString();
        products.unshift(payload);
      }
      setJson("kds_products", products);
      return payload;
    },

    async deleteProduct(id) {
      const sb = getSupabase();
      if (sb) {
        await sb.from("products").delete().eq("id", id);
        return true;
      }
      const products = getJson("kds_products", DEFAULT_PRODUCTS).filter((p) => p.id !== id);
      setJson("kds_products", products);
      return true;
    },

    // =========================================================================
    // DELIVERY & PICKUP TIME SETTINGS
    // =========================================================================
    async getDeliverySettings() {
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb.from("delivery_settings").select("*").eq("id", 1).single();
        return data || DEFAULT_DELIVERY_SETTINGS;
      }
      return getJson("kds_delivery_v2", DEFAULT_DELIVERY_SETTINGS);
    },

    async saveDeliverySettings(settings) {
      const payload = { ...DEFAULT_DELIVERY_SETTINGS, ...settings, id: 1, updated_at: new Date().toISOString() };
      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb.from("delivery_settings").upsert(payload).select().single();
        if (error) throw new Error(error.message);
        return data;
      }
      setJson("kds_delivery_v2", payload);
      return payload;
    },

    // =========================================================================
    // PRIVATE PER-ITEM CUSTOMER-TO-OWNER CHATS
    // =========================================================================
    async getOrCreateProductChat({ customerId, customerName, customerEmail, product }) {
      const sb = getSupabase();
      if (sb) {
        const { data: existing } = await sb
          .from("product_chats")
          .select("*")
          .eq("customer_id", customerId)
          .eq("product_id", product.id)
          .maybeSingle();
        if (existing) return existing;

        const newChat = {
          id: `chat-${customerId}-${product.id}`.slice(0, 64) + "-" + Date.now(),
          customer_id: customerId,
          customer_name: customerName || "Campus Shopper",
          customer_email: customerEmail || "",
          product_id: product.id,
          product_title: product.title,
          product_image: product.image_url,
          product_price: product.price,
          last_message: "",
          unread_by_admin: false,
          unread_by_customer: false
        };
        const { data, error } = await sb.from("product_chats").insert(newChat).select().single();
        if (error) throw new Error(error.message);
        return data;
      }

      const chats = getJson("kds_product_chats", []);
      let chat = chats.find((c) => c.customer_id === customerId && c.product_id === product.id);
      if (!chat) {
        chat = {
          id: "chat-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
          customer_id: customerId,
          customer_name: customerName || "Campus Shopper",
          customer_email: customerEmail || "",
          product_id: product.id,
          product_title: product.title,
          product_image: product.image_url,
          product_price: product.price,
          last_message: "",
          unread_by_admin: false,
          unread_by_customer: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        chats.unshift(chat);
        setJson("kds_product_chats", chats);
      }
      return chat;
    },

    async getMyProductChats(customerId) {
      if (!customerId) return [];
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb
          .from("product_chats")
          .select("*")
          .eq("customer_id", customerId)
          .order("updated_at", { ascending: false });
        return data || [];
      }
      const chats = getJson("kds_product_chats", []);
      return chats
        .filter((c) => c.customer_id === customerId)
        .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
    },

    async getAllProductChatsAdmin() {
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb
          .from("product_chats")
          .select("*")
          .order("updated_at", { ascending: false });
        return data || [];
      }
      const chats = getJson("kds_product_chats", []);
      return [...chats].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
    },

    async getProductChatMessages(chatId, requesterId, isAdmin = false) {
      const sb = getSupabase();
      if (sb) {
        const { data: chat } = await sb
          .from("product_chats")
          .select("*")
          .eq("id", chatId)
          .single();
        if (!chat) return [];
        if (!isAdmin && chat.customer_id !== requesterId) return [];

        const { data } = await sb
          .from("product_chat_messages")
          .select("*")
          .eq("chat_id", chatId)
          .order("created_at", { ascending: true });
        return data || [];
      }

      const chats = getJson("kds_product_chats", []);
      const chat = chats.find((c) => c.id === chatId);
      if (!chat) return [];
      // Privacy guard: customers can NEVER read another customer's item chat
      if (!isAdmin && chat.customer_id !== requesterId) return [];

      const msgs = getJson("kds_product_chat_messages", []);
      return msgs
        .filter((m) => m.chat_id === chatId)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    },

    async sendProductChatMessage({ chatId, senderRole, senderId, message }) {
      const text = String(message || "").trim();
      if (!text) return null;

      const sb = getSupabase();
      if (sb) {
        const msgRow = {
          id: "pmsg-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
          chat_id: chatId,
          sender_role: senderRole,
          sender_id: senderId,
          message: text
        };
        const { data, error } = await sb.from("product_chat_messages").insert(msgRow).select().single();
        if (error) throw new Error(error.message);

        await sb
          .from("product_chats")
          .update({
            last_message: text,
            unread_by_admin: senderRole === "customer",
            unread_by_customer: senderRole === "admin",
            updated_at: new Date().toISOString()
          })
          .eq("id", chatId);
        return data;
      }

      const msgs = getJson("kds_product_chat_messages", []);
      const newMsg = {
        id: "pmsg-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        chat_id: chatId,
        sender_role: senderRole,
        sender_id: senderId,
        message: text,
        created_at: new Date().toISOString()
      };
      msgs.push(newMsg);
      setJson("kds_product_chat_messages", msgs);

      const chats = getJson("kds_product_chats", []);
      const idx = chats.findIndex((c) => c.id === chatId);
      if (idx !== -1) {
        chats[idx].last_message = text;
        chats[idx].unread_by_admin = senderRole === "customer";
        chats[idx].unread_by_customer = senderRole === "admin";
        chats[idx].updated_at = new Date().toISOString();
        setJson("kds_product_chats", chats);
      }
      return newMsg;
    },

    async markProductChatRead(chatId, role) {
      const field = role === "admin" ? { unread_by_admin: false } : { unread_by_customer: false };
      const sb = getSupabase();
      if (sb) {
        await sb.from("product_chats").update(field).eq("id", chatId);
        return;
      }
      const chats = getJson("kds_product_chats", []);
      const idx = chats.findIndex((c) => c.id === chatId);
      if (idx !== -1) {
        chats[idx] = { ...chats[idx], ...field };
        setJson("kds_product_chats", chats);
      }
    },

    // =========================================================================
    // ORDERS
    // =========================================================================
    async getOrders(userId = null) {
      const sb = getSupabase();
      if (sb) {
        let q = sb.from("orders").select("*").order("created_at", { ascending: false });
        if (userId) q = q.eq("user_id", userId);
        const { data } = await q;
        return data || [];
      }
      const orders = getJson("kds_orders", DEFAULT_ORDERS);
      return userId ? orders.filter((o) => o.user_id === userId) : orders;
    },

    async createOrder(orderData) {
      const order = {
        id: "ord-" + Date.now(),
        order_code: orderData.order_code || "KD-" + Math.floor(10000 + Math.random() * 90000),
        order_status: "Processing",
        created_at: new Date().toISOString(),
        ...orderData
      };

      const sb = getSupabase();
      if (sb) {
        const { data, error } = await sb.from("orders").insert(order).select().single();
        if (error) throw new Error(error.message);
        return data;
      }

      const orders = getJson("kds_orders", DEFAULT_ORDERS);
      orders.unshift(order);
      setJson("kds_orders", orders);
      return order;
    },

    async updateOrderStatus(id, newStatus) {
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb
          .from("orders")
          .update({ order_status: newStatus })
          .eq("id", id)
          .select()
          .single();
        return data;
      }
      const orders = getJson("kds_orders", DEFAULT_ORDERS);
      const idx = orders.findIndex((o) => o.id === id);
      if (idx !== -1) {
        orders[idx].order_status = newStatus;
        setJson("kds_orders", orders);
        return orders[idx];
      }
      return null;
    },

    // =========================================================================
    // BANNERS & PROMO POP-UP
    // =========================================================================
    async getBanners() {
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb.from("banner_slides").select("*").order("sort_order", { ascending: true });
        return data || [];
      }
      return getJson("kds_banners", DEFAULT_BANNERS);
    },

    async saveBanner(slide) {
      const payload = {
        id: slide.id || "slide-" + Date.now(),
        title: slide.title,
        subtitle: slide.subtitle || "",
        image_url: slide.image_url,
        button_text: slide.button_text || "Shop Now",
        link_url: slide.link_url || "#catalog",
        badge: slide.badge || "🔥 DEAL",
        sort_order: slide.sort_order || 1,
        active: slide.active !== false
      };
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb.from("banner_slides").upsert(payload).select().single();
        return data;
      }
      const banners = getJson("kds_banners", DEFAULT_BANNERS);
      const idx = banners.findIndex((b) => b.id === payload.id);
      if (idx !== -1) banners[idx] = payload;
      else banners.push(payload);
      setJson("kds_banners", banners);
      return payload;
    },

    async deleteBanner(id) {
      const sb = getSupabase();
      if (sb) {
        await sb.from("banner_slides").delete().eq("id", id);
        return true;
      }
      const banners = getJson("kds_banners", DEFAULT_BANNERS).filter((b) => b.id !== id);
      setJson("kds_banners", banners);
      return true;
    },

    async getPromoConfig() {
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb.from("promo_config").select("*").eq("id", 1).single();
        return data || DEFAULT_PROMO;
      }
      return getJson("kds_promo", DEFAULT_PROMO);
    },

    async savePromoConfig(config) {
      const payload = { ...DEFAULT_PROMO, ...config, id: 1, updated_at: new Date().toISOString() };
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb.from("promo_config").upsert(payload).select().single();
        return data;
      }
      setJson("kds_promo", payload);
      return payload;
    }
  };
})();
