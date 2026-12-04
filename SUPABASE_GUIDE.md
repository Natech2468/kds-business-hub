# How to Host Backend, Auth, Database & Private Chat on Supabase

Follow these steps to connect **KD's Business Hub** to a free **Supabase** project for real customer accounts, Forgot Password / PIN reset emails, Pickup Points, Products & Flash Deals, KD Tokens, Orders, and Private Per-Item Chats.

---

## Step 1: Create a Free Supabase Project
1. Go to [supabase.com](https://supabase.com) and sign in.
2. Click **New Project**, name it `kds-business-hub`, choose a strong database password, and pick the closest region (e.g., *West EU / Frankfurt*).
3. Wait ~1-2 minutes for the database to finish provisioning.

---

## Step 2: Run `supabase_schema.sql`
1. In your Supabase Dashboard, open **SQL Editor ➔ New query**.
2. Copy the entire contents of [`supabase_schema.sql`](file:///C:/Users/nanak/.gemini/antigravity/scratch/kds-business-hub/supabase_schema.sql) and paste it into the editor.
3. Click **Run**.
4. Check **Table Editor** — you will see:
   - `profiles` (Customer accounts + `token_balance` + `is_admin`)
   - `pickup_points`
   - `products` (Flash deals, `available_at_pickup`, `pickup_point_ids`, token rules)
   - `delivery_settings`
   - `orders`
   - `token_transactions`
   - `product_chats` & `product_chat_messages` (with Row-Level Security so customers can NEVER see other customers' messages)
   - `banner_slides` & `promo_config`

---

## Step 3: Configure Auth & "Forgot Password / Reset PIN"
1. Go to **Authentication ➔ URL Configuration** in Supabase.
2. Set **Site URL** to your live Vercel URL (e.g. `https://kds-business-hub.vercel.app`) and add `http://localhost:3000/**` under **Redirect URLs** for local testing.
3. Under **Authentication ➔ Email Templates ➔ Reset Password**, customize the subject (e.g., `Reset Your KD's Business Hub PIN / Password`).
4. When a customer clicks **Forgot PIN / Password?**, Supabase emails them a recovery link that opens the **Set New Password / PIN** screen directly on your site.

---

## Step 4: Make Yourself Admin in Supabase
1. Sign up on your store using your own email.
2. In Supabase **Table Editor ➔ `profiles`**, find your row and set `is_admin` to `true`.

---

## Step 5: Connect Supabase Keys in Admin Dashboard
1. In Supabase, go to **Project Settings ➔ API**.
2. Copy your **Project URL** (`https://xxxx.supabase.co`) and **anon public key**.
3. Open `admin.html` ➔ **🔑 Paystack & Supabase**, paste both keys, and click **Save**.
