"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Leaf,
  ShoppingBag,
  Store,
  Sparkles,
  QrCode,
  TrendingDown,
  Utensils,
  Scale,
  CloudOff,
  IndianRupee,
  ArrowRight,
  MapPin,
  Clock,
  ShieldCheck,
  HeartHandshake,
  Award,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

interface ImpactMetrics {
  mealsRescued: number;
  foodDivertedKg: number;
  co2eAvoidedKg: number;
  vendorRevenueRecoveredInr: number;
  verifiedVendorsCount: number;
  activeListingsCount: number;
}

interface PreviewListing {
  id: string;
  title: string;
  category: string;
  image_url: string;
  quantity_available: number;
  original_price_inr: number;
  discounted_price_inr: number;
  discount_percent: number;
  co2ePerUnitKg: number;
  distanceKm: number;
  pickup_window_end: string;
  vendor: {
    business_name: string;
    business_type: string;
    user: { address: string };
  };
}

export default function LandingPage() {
  const router = useRouter();
  const { user } = useApp();
  const [metrics, setMetrics] = useState<ImpactMetrics | null>(null);
  const [listings, setListings] = useState<PreviewListing[]>([]);
  const [loading, setLoading] = useState(true);

  const openPortal = (role: "CONSUMER" | "VENDOR", portalPath: string, loginPath: string) => {
    if (user?.role === role) {
      router.push(portalPath);
    } else {
      router.push(loginPath);
    }
  };

  useEffect(() => {
    Promise.all([
      fetch("/api/impact", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/listings", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([impactData, listData]) => {
        if (impactData?.platform) setMetrics(impactData.platform);
        if (Array.isArray(listData?.listings)) {
          setListings(listData.listings.slice(0, 4));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const statCards = [
    {
      label: "Meals Rescued",
      value: metrics ? metrics.mealsRescued.toLocaleString("en-IN") : "—",
      sub: "Verified QR pickups",
      icon: Utensils,
      accent: "bg-emerald-50 text-[#1B4332] border-emerald-200",
    },
    {
      label: "Food Waste Diverted",
      value: metrics ? `${metrics.foodDivertedKg} kg` : "—",
      sub: "Edible surplus saved from landfill",
      icon: Scale,
      accent: "bg-teal-50 text-[#2D6A4F] border-teal-200",
    },
    {
      label: "Est. CO₂e Avoided",
      value: metrics ? `${metrics.co2eAvoidedKg} kg` : "—",
      sub: "Category-weighted carbon savings",
      icon: CloudOff,
      accent: "bg-orange-50 text-[#E76F51] border-orange-200",
    },
    {
      label: "Vendor Revenue Recovered",
      value: metrics
        ? `₹${metrics.vendorRevenueRecoveredInr.toLocaleString("en-IN")}`
        : "—",
      sub: `Across ${metrics?.verifiedVendorsCount ?? 6} Bengaluru partners`,
      icon: IndianRupee,
      accent: "bg-amber-50 text-amber-800 border-amber-200",
    },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#1B4332] via-[#23533D] to-[#2D6A4F] text-white">
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-emerald-300 blur-3xl" />
          <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#E76F51] blur-3xl" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-emerald-100 text-xs font-semibold mb-6">
              <Sparkles className="w-3.5 h-3.5 text-[#E76F51]" />
              AI-Powered Hyperlocal Surplus Food Rescue • Bengaluru
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Every Meal Saved.{" "}
              <span className="text-emerald-300">
                Every Carbon Footprint Reduced.
              </span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-emerald-100/90 leading-relaxed max-w-2xl">
              EcoBite connects local Bengaluru bakeries, cafés, restaurants, and
              grocery stores with nearby residents to rescue fresh unsold food at
              30%–70% off — verified seamlessly via zero-packaging QR pickup.
            </p>

            {/* Dual Separate Portal CTAs */}
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              <button
                onClick={() =>
                  openPortal("CONSUMER", "/consumer", "/consumer/login")
                }
                className="text-left p-5 rounded-2xl bg-[#E76F51] hover:bg-[#d55d3f] text-white shadow-lg shadow-black/20 transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider bg-black/20 px-2.5 py-1 rounded-full">
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Consumer Login & App
                  </span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
                <p className="font-extrabold text-lg mt-3">
                  Rescue Food Nearby
                </p>
                <p className="text-xs text-white/90 mt-1">
                  Separate Consumer login. Order directly from stores, pay via
                  UPI QR, self-pickup & earn badges.
                </p>
              </button>

              <button
                onClick={() =>
                  openPortal("VENDOR", "/vendor", "/vendor/login")
                }
                className="text-left p-5 rounded-2xl bg-white text-[#1B4332] hover:bg-emerald-50 shadow-lg shadow-black/15 transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider bg-emerald-100 text-[#1B4332] px-2.5 py-1 rounded-full">
                    <Store className="w-3.5 h-3.5 text-[#E76F51]" />
                    Supplier Partner Login
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#2D6A4F] group-hover:translate-x-1 transition-transform" />
                </div>
                <p className="font-extrabold text-lg mt-3">
                  List Store Surplus
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  Separate Supplier login. AI trash-carbon analysis, UPI
                  preorders, QR scanner & supplier badges.
                </p>
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-5 text-xs text-emerald-100/80">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                {metrics?.activeListingsCount ?? 10} live surplus boxes nearby
              </span>
              <span className="flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-emerald-300" />
                UPI Preorder & Pickup QR verification
              </span>
              <span className="flex items-center gap-1.5">
                <Award className="w-4 h-4 text-emerald-300" />
                Credit Points & CO₂e Reduction Badges
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Impact Counter */}
      <section
        id="impact"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white rounded-2xl p-5 shadow-md border border-gray-100 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    {card.label}
                  </p>
                  {loading ? (
                    <div className="h-8 w-24 bg-gray-200 rounded animate-pulse mt-2" />
                  ) : (
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#1B4332] mt-1">
                      {card.value}
                    </p>
                  )}
                  <p className="text-xs text-gray-500 mt-1">{card.sub}</p>
                </div>
                <div className={`p-3 rounded-xl border ${card.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Bengaluru Deals Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#E76F51]">
              Hyperlocal Bengaluru Feed
            </span>
            <h2 className="text-2xl font-extrabold text-[#1B4332] mt-1">
              Active Surplus Rescue Boxes Near You
            </h2>
          </div>
          <Link
            href="/consumer"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2D6A4F] hover:text-[#1B4332]"
          >
            View all deals & map <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-gray-200 h-72 animate-pulse"
                />
              ))
            : listings.map((item) => (
                <Link
                  key={item.id}
                  href="/consumer"
                  className="group bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md hover:border-[#2D6A4F]/40 transition-all flex flex-col"
                >
                  <div className="relative h-40 bg-emerald-50 overflow-hidden">
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#E76F51] text-white text-xs font-extrabold shadow">
                      -{item.discount_percent}% OFF
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-[#1B4332]/90 text-emerald-100 text-[11px] font-bold flex items-center gap-1">
                      <Leaf className="w-3 h-3 text-emerald-300" />
                      ~{item.co2ePerUnitKg} kg CO₂e saved
                    </span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#2D6A4F]">
                        {item.vendor.business_name}
                      </p>
                      <h3 className="font-bold text-gray-900 text-sm mt-1 line-clamp-2">
                        {item.title}
                      </h3>
                    </div>
                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                      <div>
                        <span className="text-lg font-extrabold text-[#1B4332]">
                          ₹{item.discounted_price_inr}
                        </span>
                        <span className="text-xs text-gray-400 line-through ml-1.5">
                          ₹{item.original_price_inr}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#E76F51]" />
                        {item.distanceKm} km
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* How It Works + Carbon Formula Transparency */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F]">
            Circular Food Supply Chain
          </span>
          <h2 className="text-2xl font-extrabold text-[#1B4332] mt-1">
            How EcoBite Eliminates End-of-Day Waste
          </h2>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="p-4 rounded-xl bg-[#F8F9FA] border border-gray-100">
              <div className="w-10 h-10 rounded-xl bg-[#1B4332] text-white flex items-center justify-center mb-3">
                <Sparkles className="w-5 h-5 text-emerald-300" />
              </div>
              <h3 className="font-bold text-gray-900 text-sm">
                1. AI Snap & Green Drop
              </h3>
              <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                Vendors snap one photo. Gemini AI classifies items & weight while
                Smart Green Drop sets a 30%–70% urgency discount.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F9FA] border border-gray-100">
              <div className="w-10 h-10 rounded-xl bg-[#E76F51] text-white flex items-center justify-center mb-3">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-gray-900 text-sm">
                2. Instant Local Reserve
              </h3>
              <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                Nearby consumers discover deals by distance & map pin, pay in 1
                tap, and receive a unique Digital QR Pickup Pass.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F9FA] border border-gray-100">
              <div className="w-10 h-10 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center mb-3">
                <QrCode className="w-5 h-5 text-emerald-200" />
              </div>
              <h3 className="font-bold text-gray-900 text-sm">
                3. QR Scan & Carbon Log
              </h3>
              <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                At store pickup, scanning the QR token releases vendor payout and
                records verified CO₂e avoided in ImpactLogs.
              </p>
            </div>
          </div>
        </div>

        {/* Carbon Impact Methodology */}
        <div className="bg-[#1B4332] text-white rounded-2xl p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold uppercase tracking-wider">
              <TrendingDown className="w-4 h-4" />
              Verified Carbon Formula
            </div>
            <h3 className="text-xl font-extrabold mt-2">
              CO₂e Avoided Accounting
            </h3>
            <p className="text-xs text-emerald-100/80 mt-2 leading-relaxed">
              Every verified QR pickup logs:{" "}
              <code className="bg-black/25 px-1.5 py-0.5 rounded text-emerald-200">
                qty × unit_kg × factor
              </code>
            </p>

            <div className="mt-5 space-y-2.5 text-sm">
              {[
                { cat: "Café / Dairy / Beverages", factor: "2.8 kg CO₂e / kg" },
                { cat: "Prepared Meals / Mixed", factor: "2.5 kg CO₂e / kg" },
                { cat: "Bakery / Grains", factor: "1.4 kg CO₂e / kg" },
                { cat: "Produce / Fruits & Veg", factor: "1.1 kg CO₂e / kg" },
              ].map((row) => (
                <div
                  key={row.cat}
                  className="flex items-center justify-between bg-white/10 rounded-lg px-3 py-2 text-xs"
                >
                  <span className="text-emerald-50 font-medium">{row.cat}</span>
                  <span className="font-bold text-emerald-300">{row.factor}</span>
                </div>
              ))}
            </div>
          </div>

          <Link
            href="/login"
            className="mt-6 w-full py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-center text-xs font-bold tracking-wide transition-colors"
          >
            Sign In as Buyer or Store Partner →
          </Link>
        </div>
      </section>
    </div>
  );
}
