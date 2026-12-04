-- =========================================================================
-- KD's Business Hub - Complete Supabase PostgreSQL Schema
-- Run in Supabase Dashboard > SQL Editor > New Query
-- =========================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Customer Profiles (linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT 'Campus Customer',
    email TEXT UNIQUE NOT NULL,
    phone TEXT DEFAULT '',
    default_pickup_point_id TEXT DEFAULT '',
    token_balance INTEGER NOT NULL DEFAULT 0,
    is_admin BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Automatically create profile row when a new user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, default_pickup_point_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Campus Customer'),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'default_pickup_point_id', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Pickup Points Table (Admin-managed campus pickup locations)
CREATE TABLE IF NOT EXISTS pickup_points (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    landmark TEXT DEFAULT '',
    instructions TEXT DEFAULT '',
    hours TEXT DEFAULT '8:00 AM - 8:00 PM',
    fee NUMERIC(10, 2) DEFAULT 0.00,
    active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Products Table (Flash Deals, Variants, Pickup Stock, Token Discounts)
CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL,
    original_price NUMERIC(10, 2),
    discount_pct INTEGER DEFAULT 0,
    rating NUMERIC(2, 1) DEFAULT 4.8,
    reviews_count INTEGER DEFAULT 12,
    stock INTEGER DEFAULT 25,
    claimed_pct INTEGER DEFAULT 45,
    image_url TEXT NOT NULL,
    gallery_urls JSONB DEFAULT '[]'::JSONB,
    variants JSONB DEFAULT '[]'::JSONB,
    description TEXT DEFAULT '',
    is_flash_deal BOOLEAN DEFAULT false,
    flash_end_at TIMESTAMPTZ,
    available_at_pickup BOOLEAN DEFAULT false,
    pickup_point_ids JSONB DEFAULT '[]'::JSONB,
    token_eligible BOOLEAN DEFAULT false,
    tokens_required INTEGER DEFAULT 0,
    token_discount_ghs NUMERIC(10, 2) DEFAULT 0.00,
    custom_delivery JSONB DEFAULT NULL,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Safe migration if products table already existed
ALTER TABLE products ADD COLUMN IF NOT EXISTS custom_delivery JSONB DEFAULT NULL;

-- 4. Delivery & Pickup Time Rules Table
CREATE TABLE IF NOT EXISTS delivery_settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    order_before_mode TEXT DEFAULT 'countdown', -- 'countdown' | 'date' | 'constant'
    order_before_hours INTEGER DEFAULT 2,
    order_before_minutes INTEGER DEFAULT 15,
    order_before_datetime TEXT DEFAULT '',
    order_before_constant TEXT DEFAULT '5:00 PM Today',
    receive_at_mode TEXT DEFAULT 'constant', -- 'countdown' | 'date' | 'constant'
    receive_at_hours INTEGER DEFAULT 4,
    receive_at_minutes INTEGER DEFAULT 0,
    receive_at_datetime TEXT DEFAULT '',
    receive_at_constant TEXT DEFAULT '7:30 PM Today',
    free_delivery_threshold NUMERIC(10, 2) DEFAULT 150.00,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Orders Table
CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_code TEXT UNIQUE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT DEFAULT '',
    customer_phone TEXT NOT NULL,
    pickup_point_id TEXT NOT NULL,
    pickup_point_name TEXT NOT NULL,
    delivery_note TEXT DEFAULT '',
    items JSONB NOT NULL,
    subtotal_ghs NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    delivery_fee_ghs NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    promo_discount_ghs NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    token_discount_ghs NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    tokens_used INTEGER NOT NULL DEFAULT 0,
    total_amount NUMERIC(10, 2) NOT NULL,
    currency TEXT DEFAULT 'GHS',
    payment_method TEXT NOT NULL,
    payment_status TEXT DEFAULT 'Pending',
    order_status TEXT DEFAULT 'Processing',
    paystack_ref TEXT DEFAULT '',
    expected_receive_text TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Customer Token Transactions Table
CREATE TABLE IF NOT EXISTS token_transactions (
    id TEXT PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    customer_email TEXT NOT NULL,
    customer_name TEXT DEFAULT '',
    amount INTEGER NOT NULL,
    type TEXT NOT NULL, -- 'award' | 'redeem'
    product_id TEXT DEFAULT '',
    note TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Private Per-Item Customer-to-Owner Chats
CREATE TABLE IF NOT EXISTS product_chats (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT DEFAULT '',
    product_id TEXT NOT NULL,
    product_title TEXT NOT NULL,
    product_image TEXT DEFAULT '',
    product_price NUMERIC(10, 2) DEFAULT 0.00,
    last_message TEXT DEFAULT '',
    unread_by_admin BOOLEAN DEFAULT false,
    unread_by_customer BOOLEAN DEFAULT false,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (customer_id, product_id)
);

CREATE TABLE IF NOT EXISTS product_chat_messages (
    id TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL REFERENCES product_chats(id) ON DELETE CASCADE,
    sender_role TEXT NOT NULL, -- 'customer' | 'admin'
    sender_id TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Hero Carousel Banners
CREATE TABLE IF NOT EXISTS banner_slides (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    image_url TEXT NOT NULL,
    button_text TEXT DEFAULT 'Shop Now',
    link_url TEXT DEFAULT '#catalog',
    badge TEXT DEFAULT '🔥 HOT CAMPUS DEAL',
    sort_order INTEGER DEFAULT 1,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Promo Pop-up Configuration
CREATE TABLE IF NOT EXISTS promo_config (
    id INTEGER PRIMARY KEY DEFAULT 1,
    active BOOLEAN DEFAULT true,
    badge_text TEXT DEFAULT '⚡ CAMPUS FLASH PROMO',
    title TEXT DEFAULT 'Get 15% OFF Your First Campus Order!',
    description TEXT DEFAULT 'Use code KDSTUDENT at checkout. Pick up fast at your preferred campus pickup point!',
    image_url TEXT DEFAULT 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
    coupon_code TEXT DEFAULT 'KDSTUDENT',
    discount_pct INTEGER DEFAULT 15,
    button_text TEXT DEFAULT 'Shop Flash Deals',
    button_url TEXT DEFAULT '#flash-deals',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =========================================================================
-- Helper Function: Check if current authenticated user is Admin
-- =========================================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_admin = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =========================================================================
-- Enable Row Level Security (RLS)
-- =========================================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE pickup_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE token_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE banner_slides ENABLE ROW LEVEL SECURITY;
ALTER TABLE promo_config ENABLE ROW LEVEL SECURITY;

-- Public Read Catalog / Config
CREATE POLICY "Public read pickup_points" ON pickup_points FOR SELECT USING (true);
CREATE POLICY "Public read products" ON products FOR SELECT USING (true);
CREATE POLICY "Public read delivery_settings" ON delivery_settings FOR SELECT USING (true);
CREATE POLICY "Public read banners" ON banner_slides FOR SELECT USING (true);
CREATE POLICY "Public read promo" ON promo_config FOR SELECT USING (true);

-- Admin Write Access for Catalog / Config
CREATE POLICY "Admin manage pickup_points" ON pickup_points FOR ALL USING (public.is_admin());
CREATE POLICY "Admin manage products" ON products FOR ALL USING (public.is_admin());
CREATE POLICY "Admin manage delivery_settings" ON delivery_settings FOR ALL USING (public.is_admin());
CREATE POLICY "Admin manage banners" ON banner_slides FOR ALL USING (public.is_admin());
CREATE POLICY "Admin manage promo" ON promo_config FOR ALL USING (public.is_admin());

-- Profiles: Users read/update own profile; Admins read/update all (e.g. award tokens)
CREATE POLICY "Users read own profile" ON profiles FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users update own profile" ON profiles FOR UPDATE USING (auth.uid() = id OR public.is_admin());

-- Orders: Users create orders and view their own orders; Admins manage all
CREATE POLICY "Create orders" ON orders FOR INSERT WITH CHECK (auth.uid() IS NULL OR auth.uid() = user_id);
CREATE POLICY "Read own orders" ON orders FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Admin update orders" ON orders FOR UPDATE USING (public.is_admin());

-- Token Transactions: Users see own; Admins manage all
CREATE POLICY "Read own token transactions" ON token_transactions FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Insert token transactions" ON token_transactions FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- PRIVATE PER-ITEM CHATS: Strict isolation so other customers CANNOT see messages!
CREATE POLICY "Private read own chats" ON product_chats
  FOR SELECT USING (customer_id = auth.uid()::text OR public.is_admin());

CREATE POLICY "Private insert own chats" ON product_chats
  FOR INSERT WITH CHECK (customer_id = auth.uid()::text OR public.is_admin());

CREATE POLICY "Private update own chats" ON product_chats
  FOR UPDATE USING (customer_id = auth.uid()::text OR public.is_admin());

CREATE POLICY "Private read own chat messages" ON product_chat_messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM product_chats c
      WHERE c.id = chat_id
        AND (c.customer_id = auth.uid()::text OR public.is_admin())
    )
  );

CREATE POLICY "Private insert own chat messages" ON product_chat_messages
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM product_chats c
      WHERE c.id = chat_id
        AND (c.customer_id = auth.uid()::text OR public.is_admin())
    )
  );

-- =========================================================================
-- Seed Initial Data (Ghana Cedis - GHS)
-- =========================================================================

INSERT INTO pickup_points (id, name, landmark, instructions, hours, fee, active, sort_order) VALUES
('pp-main-gate', 'Main Campus Gate Hub', 'Beside Security Post / Shuttle Stop', 'Show your Order Code at the KD Gold Booth.', '7:30 AM - 9:00 PM', 0.00, true, 1),
('pp-pent-hall', 'Pent Hall Pickup Desk', 'Pentagon Block B Courtyard', 'Meet KD runner at Block B entrance.', '8:00 AM - 9:30 PM', 5.00, true, 2),
('pp-library', 'Balme / Central Library Square', 'Under the shade canopy near main stairs', 'Quick pickup between lectures.', '8:30 AM - 7:30 PM', 0.00, true, 3),
('pp-jean-nelson', 'Jean Nelson Hall Gate', 'Main Porter Lodge Entrance', 'Call runner number on arrival.', '8:00 AM - 9:00 PM', 5.00, true, 4),
('pp-evandy', 'Evandy / TF Hostel Hub', 'Front Pharmacy Junction', 'Evening batch drop-off point.', '9:00 AM - 9:30 PM', 8.00, true, 5)
ON CONFLICT (id) DO NOTHING;

INSERT INTO delivery_settings (
  id, order_before_mode, order_before_hours, order_before_minutes, order_before_constant,
  receive_at_mode, receive_at_hours, receive_at_minutes, receive_at_constant, free_delivery_threshold
) VALUES (
  1, 'countdown', 2, 15, '4:00 PM Today',
  'constant', 4, 0, '5:30 PM Today', 150.00
) ON CONFLICT (id) DO NOTHING;

INSERT INTO promo_config (id, active, badge_text, title, description, image_url, coupon_code, discount_pct, button_text, button_url)
VALUES (
  1, true, '⚡ CAMPUS EXCLUSIVE', 'Get 15% OFF Your Campus Order!',
  'Use code KDSTUDENT at checkout or redeem your KD Reward Tokens on eligible items!',
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
  'KDSTUDENT', 15, 'Shop Flash Deals', '#flash-deals'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO banner_slides (id, title, subtitle, image_url, button_text, link_url, badge, sort_order) VALUES
('slide-1', 'Top Campus Tech & Gadget Deals', 'Powerbanks, ANC earbuds, smart chargers & accessories ready at campus pickup points.', 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1200&q=80', 'Explore Tech', '#catalog', '🔥 FLASH SALE IN GH₵', 1),
('slide-2', 'Hostel & Dorm Room Essentials', 'Study lamps, surge protectors, mini kettles & backpacks built for campus life.', 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80', 'Shop Dorm', '#catalog', '✨ STUDENT FAVORITES', 2),
('slide-3', 'Earn KD Tokens & Unlock Discounts', 'Chat directly with KD on any item and redeem awarded tokens on special products.', 'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=1200&q=80', 'View Flash Deals', '#flash-deals', '🪙 TOKEN REWARDS', 3)
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (
  id, title, category, price, original_price, discount_pct, rating, reviews_count, stock, claimed_pct,
  image_url, variants, description, is_flash_deal, available_at_pickup, pickup_point_ids,
  token_eligible, tokens_required, token_discount_ghs
) VALUES
(
  'p1', 'Pro Anker 20000mAh Fast Charging Power Bank', 'Campus Tech', 165.00, 250.00, 34, 4.9, 48, 8, 88,
  'https://images.unsplash.com/photo-1609592426868-b7a4be4df3e5?auto=format&fit=crop&w=800&q=80',
  '["Obsidian Black", "Gold Trim"]'::JSONB,
  'High-capacity dual USB fast charger. Already stocked at key campus pickup points for rapid collection.',
  true, true, '["pp-main-gate", "pp-library"]'::JSONB, true, 20, 25.00
),
(
  'p2', 'Wireless ANC Bluetooth Earbuds (Black & Gold Edition)', 'Campus Tech', 95.00, 160.00, 40, 4.8, 35, 5, 92,
  'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80',
  '["Black & Gold", "Matte Black"]'::JSONB,
  'Deep bass, Bluetooth 5.3, touch controls, and 30-hour battery life for library study sessions.',
  true, true, '["pp-main-gate", "pp-pent-hall"]'::JSONB, true, 15, 15.00
),
(
  'p3', 'Smart Rechargeable LED Desk & Study Lamp', 'Dorm Essentials', 65.00, 100.00, 35, 4.7, 22, 14, 65,
  'https://images.unsplash.com/photo-1534073828943-f801091bb18c?auto=format&fit=crop&w=800&q=80',
  '["Warm White", "Cool Daylight"]'::JSONB,
  '3 color temperatures with touch dimmer and phone holder base.',
  true, false, '[]'::JSONB, false, 0, 0.00
),
(
  'p4', 'Anti-Theft Water-Resistant Campus Laptop Backpack', 'Campus Fashion', 120.00, 180.00, 33, 4.9, 19, 11, 75,
  'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
  '["Stealth Black", "Charcoal Grey"]'::JSONB,
  'External USB port, hidden security pocket, fits 15.6-inch laptops.',
  false, true, '["pp-main-gate"]'::JSONB, true, 25, 20.00
),
(
  'p5', 'Electric Fast-Boil Mini Kettle 1.2L for Hostels', 'Dorm Essentials', 80.00, 115.00, 30, 4.6, 15, 7, 70,
  'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80',
  '["Black Steel", "Silver"]'::JSONB,
  'Boils water in under 3 minutes with auto shut-off.',
  false, false, '[]'::JSONB, false, 0, 0.00
),
(
  'p6', 'Campus Study Snack Bundle (Noodles, Chips, Drinks)', 'Snacks & Drinks', 45.00, 60.00, 25, 5.0, 62, 28, 40,
  'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=800&q=80',
  '["Spicy Pack", "Classic Mix"]'::JSONB,
  'Midnight exam fuel bundle ready for fast pickup.',
  true, true, '["pp-pent-hall", "pp-jean-nelson", "pp-evandy"]'::JSONB, true, 10, 8.00
),
(
  'p7', 'Scientific Calculator FX-991EX ClassWiz', 'Books & Stationery', 90.00, 130.00, 31, 4.9, 27, 12, 60,
  'https://images.unsplash.com/photo-1611125832047-1d7ad1e8e485?auto=format&fit=crop&w=800&q=80',
  '["Standard Black"]'::JSONB,
  'Approved for engineering, business, and science examinations.',
  false, true, '["pp-library", "pp-main-gate"]'::JSONB, false, 0, 0.00
),
(
  'p8', 'Heavy-Duty Surge Protector Extension (4 Sockets + 4 USB)', 'Dorm Essentials', 75.00, 110.00, 32, 4.8, 38, 15, 80,
  'https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=800&q=80',
  '["2M Cable", "3M Cable"]'::JSONB,
  'Fireproof PC casing with overload switch for laptops and appliances.',
  false, false, '[]'::JSONB, true, 12, 10.00
)
ON CONFLICT (id) DO NOTHING;
