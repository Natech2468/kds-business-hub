# How to Host KD's Business Hub on Vercel (Free)

Vercel hosts your static storefront (`index.html`, `admin.html`, `css/`, `js/`) AND the `/api/paystack-verify.js` serverless verification endpoint automatically with free HTTPS.

---

## Step 1: Upload Your Folder to GitHub
1. Create a free account at [github.com](https://github.com) and create a new repository named `kds-business-hub`.
2. In PowerShell inside `C:\Users\nanak\.gemini\antigravity\scratch\kds-business-hub`:
   ```powershell
   git init
   git add .
   git commit -m "KD's Business Hub marketplace"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/kds-business-hub.git
   git push -u origin main
   ```

---

## Step 2: Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) and sign in with GitHub.
2. Click **Add New... ➔ Project**, select `kds-business-hub`, and click **Import**.
3. Keep **Framework Preset** as **Other** and **Root Directory** as `./`.
4. Under **Environment Variables**, add:
   - `PAYSTACK_SECRET_KEY` = `sk_live_...` (or `sk_test_...` while testing — used securely by `api/paystack-verify.js`)
5. Click **Deploy**.
6. Within ~30 seconds, Vercel gives you your live HTTPS domain (e.g. `https://kds-business-hub.vercel.app`).

---

## Step 3: Post-Deploy Checklist
1. Open your live Vercel URL (`https://your-site.vercel.app/admin.html`), enter your Admin PIN (and change it from `1234` immediately!).
2. Enter your **Paystack Public Key** and **Supabase URL + Anon Key** in **🔑 Paystack & Supabase**.
3. Copy your live Vercel URL into **Supabase ➔ Authentication ➔ URL Configuration ➔ Site URL** so Forgot Password / PIN reset links redirect cleanly.
4. Test placing an order and verifying it in your Paystack & Supabase dashboards!
