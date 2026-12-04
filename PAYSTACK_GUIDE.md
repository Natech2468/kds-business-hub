# How to Add Paystack Payment (Ghana Cedis - GH₵) to KD's Business Hub

Follow these steps to accept **MTN Mobile Money, Telecel Cash, AirtelTigo Money, Visa, Mastercard, and Bank Transfers** in **Ghana Cedis (GHS)** using your Paystack account.

---

## Step 1: Create / Log In to Your Paystack Account
1. Visit [paystack.com](https://paystack.com) and create a **Ghana** business account (or log in).
2. Choose **Starter Business** (if you are a student/campus seller without business registration papers) or **Registered Business**.
3. Go to **Settings ➔ Payout Accounts** and add your bank account or Mobile Money settlement details so Paystack sends your payouts automatically.

---

## Step 2: Copy Your Paystack API Keys
1. In your Paystack Dashboard, go to **Settings ➔ API Keys & Webhooks**.
2. You will see:
   - **Test Public Key**: `pk_test_...` and **Test Secret Key**: `sk_test_...` (for testing without real money).
   - **Live Public Key**: `pk_live_...` and **Live Secret Key**: `sk_live_...` (once your account is approved for live payments).

---

## Step 3: Connect Paystack to KD's Business Hub
1. Open `index.html` and click **Sign In / Join** using your Admin account (or visit `admin.html` directly).
2. Click **👑 Admin** once signed in.
3. Go to **🔑 Paystack & Supabase**.
4. Paste your **Paystack Public Key** (`pk_test_...` or `pk_live_...`).
5. Ensure **Default Store Currency** is set to **Ghana Cedis (`GHS`)**.
6. Click **Save Paystack & Supabase Configuration**.

> **Important Security Note for Vercel:** Never paste your `sk_live_...` Secret Key into frontend JavaScript! Instead, add `PAYSTACK_SECRET_KEY` inside Vercel Environment Variables so `/api/paystack-verify` verifies payments securely on the server.

---

## Step 4: Test Checkout
1. Add any item to your cart on `index.html`.
2. Choose your **Pickup Point** and click **Proceed to Checkout**.
3. Select **Paystack (MoMo & Cards)** and click **Confirm & Pay**.
4. Paystack's secure Ghana checkout modal will appear with **Mobile Money** and **Card** options in **GH₵**.
