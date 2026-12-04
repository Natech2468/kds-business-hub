/**
 * KD's Business Hub - Central Platform Configuration
 * Reads from window.KD_ENV (optional Vercel/static injection) or localStorage (Admin Settings).
 * Default currency: Ghana Cedis (GHS / GH₵).
 */

window.KD_CONFIG = {
  getSupabaseUrl() {
    return (
      localStorage.getItem("kds_supabase_url") ||
      window.KD_ENV?.SUPABASE_URL ||
      ""
    ).trim();
  },

  getSupabaseAnonKey() {
    return (
      localStorage.getItem("kds_supabase_anon_key") ||
      window.KD_ENV?.SUPABASE_ANON_KEY ||
      ""
    ).trim();
  },

  isSupabaseConfigured() {
    const url = this.getSupabaseUrl();
    const key = this.getSupabaseAnonKey();
    return Boolean(
      url &&
      key &&
      url.startsWith("https://") &&
      !url.includes("your-project") &&
      !key.includes("your-anon")
    );
  },

  getPaystackPublicKey() {
    return (
      localStorage.getItem("kds_paystack_public_key") ||
      window.KD_ENV?.PAYSTACK_PUBLIC_KEY ||
      ""
    ).trim();
  },

  isPaystackConfigured() {
    const key = this.getPaystackPublicKey();
    return Boolean(
      key &&
      (key.startsWith("pk_test_") || key.startsWith("pk_live_")) &&
      !key.includes("sample_key") &&
      !key.includes("placeholder") &&
      !key.includes("xxxx")
    );
  },

  getDefaultCurrency() {
    return localStorage.getItem("kds_currency") || window.KD_ENV?.CURRENCY || "GHS";
  },

  getAdminPin() {
    return localStorage.getItem("kds_admin_pin") || "1234";
  },

  setAdminPin(newPin) {
    if (newPin && newPin.trim().length >= 4) {
      localStorage.setItem("kds_admin_pin", newPin.trim());
      return true;
    }
    return false;
  },

  savePlatformKeys({ supabaseUrl, supabaseAnonKey, paystackPublicKey, currency }) {
    if (typeof supabaseUrl === "string") {
      localStorage.setItem("kds_supabase_url", supabaseUrl.trim());
    }
    if (typeof supabaseAnonKey === "string") {
      localStorage.setItem("kds_supabase_anon_key", supabaseAnonKey.trim());
    }
    if (typeof paystackPublicKey === "string") {
      localStorage.setItem("kds_paystack_public_key", paystackPublicKey.trim());
    }
    if (typeof currency === "string" && currency.trim()) {
      localStorage.setItem("kds_currency", currency.trim());
    }
  }
};

// Shared HTML escaping helper to prevent XSS in dynamic templates
window.escapeHtml = function (str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};
