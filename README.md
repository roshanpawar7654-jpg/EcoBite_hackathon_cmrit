# EcoBite — AI-Powered Surplus Food Rescue Marketplace

**"Every Meal Saved. Every Carbon Footprint Reduced."**

EcoBite is a hyperlocal Bengaluru marketplace connecting food vendors (bakeries, cafés, restaurants, grocery stores) with nearby consumers and NGO partners to rescue unsold surplus food via pickup-only QR verification.

## Quick Start (Zero External Setup Required)

EcoBite uses an embedded **SQLite** database via Prisma ORM and auto-seeds Bengaluru demo data on startup, so you can present it immediately without installing Postgres or Docker.

```bash
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Optional Live Gemini Vision AI:** Copy `.env.example` to `.env` and add `GEMINI_API_KEY="your-key"`. If omitted, EcoBite automatically uses its built-in Smart Surplus Analyzer so the **Snap & List** demo works seamlessly offline too.

## Judge Demo Guide

Use the **Demo Switcher** in the top navigation bar (or `/login`) to switch between roles in 1 click:

1. **Landing Page (`/`)**: Live platform counters fetched from `ImpactLogs` (Meals Rescued, Food Waste Diverted, CO₂e Avoided, Vendor Revenue Recovered).
2. **Consumer Marketplace (`/consumer`)**:
   - Filter Bengaluru deals by neighborhood, category, discount %, dietary tags, and pickup deadline.
   - Toggle between **Grid View** and **Interactive Bengaluru Map View** (Leaflet + OpenStreetMap).
   - Reserve a surplus box with mock UPI/Card/EcoWallet checkout to generate a scannable **Digital QR Pickup Pass**.
   - View pre-seeded QR pass (`ECO-BLR-DEMO-2026`) in **My Pickups** and carbon charts in **My Impact**.
3. **Vendor Studio (`/vendor`)**:
   - **Snap & List (AI)**: Upload a food photo or select a sample tray, click **Analyze Food Photo with AI**, apply the **Smart Green Drop** dynamic discount (30%–70%), and publish live.
   - **Active Listings & Smart NGO Fallback**: Apply Smart Green Drop or toggle **Route to NGO** for expiring batches.
   - **QR Verification**: Scan via camera (`html5-qrcode`) or verify a pending token (e.g., `ECO-BLR-DEMO-2026`) to credit vendor revenue and record CO₂e avoided in `ImpactLogs`.
4. **NGO Hub (`/ngo`)**: Claim surplus batches routed by vendors at ₹0 for community distribution.

## Carbon Impact Formula

`CO2e_avoided = quantity_picked_up * unit_weight_kg * emission_factor`

- **Dairy / Café / Beverages:** `2.8 kg CO₂e / kg`
- **Prepared Meals / Mixed:** `2.5 kg CO₂e / kg`
- **Bakery / Grains:** `1.4 kg CO₂e / kg`
- **Produce / Fruits & Veg:** `1.1 kg CO₂e / kg`
