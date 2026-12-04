# KD's Business Hub — Black & Gold Campus Marketplace

An **AliExpress & Jumia-inspired** campus e-commerce platform built for **KD's Business Hub** in **Ghana Cedis (GH₵)**, featuring:

- **Black & Gold Luxury Theme** (`index.html` storefront + `admin.html` control center)
- **Flash Deals & Full Product Editor** (add, completely edit existing items, toggle Flash Deals, variants, gallery images)
- **Admin-Managed Pickup Points & Per-Item Delivery Schedule**:
  - Displays `"Available at Pickup Points"` on items you choose as already stocked there (down to specific pickup points)
  - Supports a **custom delivery time system per individual item** (`"Order before {Time A} to receive it at {Time B}"` where each time can independently be a **Live Countdown**, **Specific Date/Time**, or **Constant Text**)
  - Customer **Select Pickup Point** right underneath before ordering
- **Unified Owner & Customer Sign-In**:
  - Customers never see an Admin Dashboard link on the storefront
  - Sign in with your Admin account (`admin@kdsbusinesshub.com` / `kdadmin` in local preview, or your Supabase `is_admin = true` account) via the normal Sign In button to unlock `👑 Admin` access automatically
- **Customer Accounts & Session** (Sign Up, Log In, **Forgot Password / Reset PIN**, Profile & Order History)
- **KD Reward Tokens** (Award tokens to customers in Admin; customers redeem them for item-specific GH₵ discounts at checkout)
- **Private Per-Item Customer-to-Owner Chat**:
  - Every item modal has a **Chat Privately with KD** button
  - Opening a new item opens a separate private thread for that item
  - Customers can revisit previous item chats anytime; other customers can never view another customer's messages
- **Paystack GH₵ Checkout** (MTN MoMo, Telecel, AirtelTigo, Visa/Mastercard) + **Supabase** + **Vercel** ready

## Quick Local Run
```powershell
cd C:\Users\nanak\.gemini\antigravity\scratch\kds-business-hub
python -m http.server 3000
```
Then open:
- Storefront: `http://localhost:3000/index.html`
- Admin Sign In: Click **Sign In / Join** on `index.html` (or visit `http://localhost:3000/admin.html`) using `admin@kdsbusinesshub.com` / `kdadmin` (Local Preview), or your Supabase account with `is_admin = true`.

## Guides
- [PAYSTACK_GUIDE.md](PAYSTACK_GUIDE.md)
- [SUPABASE_GUIDE.md](SUPABASE_GUIDE.md)
- [VERCEL_DEPLOYMENT_GUIDE.md](VERCEL_DEPLOYMENT_GUIDE.md)
