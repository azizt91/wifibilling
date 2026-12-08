-- ====================================================================
-- Migrasi: Skema Paket Sekali Beli (Pro Lifetime Rp 250.000 Unlimited) + Free Trial 14 Hari
-- File: supabase/migrations/2026120801_update_pro_lifetime_plan.sql
-- ====================================================================

-- 1. Pastikan Free Trial tetap 14 hari & maks 20 pelanggan
UPDATE public.saas_plans
SET name = 'Free Trial',
    price_monthly = 0.00,
    max_customers = 20,
    features = COALESCE(features, '{}'::jsonb) || '{"trial_days": 14, "billing_cycle": "trial"}'::jsonb,
    updated_at = NOW()
WHERE slug = 'free-trial';

-- 2. Ubah paket Pro menjadi Pro Lifetime (Rp 250.000 Sekali Bayar, Unlimited Pelanggan)
UPDATE public.saas_plans
SET name = 'Pro Lifetime',
    price_monthly = 250000.00,
    max_customers = NULL,
    features = COALESCE(features, '{}'::jsonb) || '{"billing_cycle": "lifetime", "unlimited_customers": true, "custom_footer": true, "thermal_print": true, "priority_support": true}'::jsonb,
    updated_at = NOW()
WHERE slug = 'pro';
