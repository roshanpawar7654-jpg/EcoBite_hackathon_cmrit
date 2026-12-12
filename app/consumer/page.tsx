"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { QRCodeSVG } from "qrcode.react";
import {
  MapPin,
  LayoutGrid,
  Map as MapIcon,
  Search,
  Leaf,
  Clock,
  ShieldCheck,
  QrCode,
  Award,
  IndianRupee,
  Utensils,
  Scale,
  CloudOff,
  ExternalLink,
  Copy,
  Check,
  X,
  CreditCard,
  Smartphone,
  Wallet,
  Sparkles,
  Percent,
  Coins,
  Star,
  Navigation,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { BadgeShowcase } from "@/components/BadgeShowcase";
import type { SustainabilityBadge } from "@/lib/carbon";

const BengaluruMap = dynamic(() => import("@/components/BengaluruMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[460px] rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-sm font-semibold text-[#1B4332]">
      Loading interactive Bengaluru map...
    </div>
  ),
});

interface ListingItem {
  id: string;
  title: string;
  description: string;
  category: string;
  image_url: string;
  quantity_total: number;
  quantity_available: number;
  estimated_weight_kg_per_unit: number;
  original_price_inr: number;
  discounted_price_inr: number;
  discount_percent: number;
  pickup_window_start: string;
  pickup_window_end: string;
  expiry_time: string;
  dietary_tags: string;
  distanceKm: number;
  co2ePerUnitKg: number;
  co2eRangeLabel?: string;
  carKmEquivalent?: number;
  nearingExpiry: boolean;
  vendor: {
    id: string;
    business_name: string;
    business_type: string;
    verified_badge: boolean;
    rating: number;
    upi_id?: string;
    user: {
      address: string;
      location_lat: number;
      location_lng: number;
    };
  };
}

interface ReservationItem {
  id: string;
  quantity: number;
  total_paid_inr: number;
  qr_token: string;
  status: string;
  co2e_saved_kg: number;
  payment_method: string;
  payment_status?: string;
  payment_ref?: string | null;
  picked_up_at: string | null;
  created_at: string;
  listing: {
    id: string;
    title: string;
    category: string;
    image_url: string;
    pickup_window_end: string;
    original_price_inr: number;
  };
  vendor: {
    business_name: string;
    user: {
      address: string;
      location_lat: number;
      location_lng: number;
    };
  };
}

interface PersonalImpact {
  mealsRescued: number;
  foodDivertedKg: number;
  co2eAvoidedKg: number;
  trashFootprintPreventedKg: number;
  carbonReductionPercent: number;
  creditPoints: number;
  badges: SustainabilityBadge[];
  moneySavedInr: number;
  pickupsCount: number;
  byCategory: Record<string, number>;
}

const BENGALURU_HUBS = [
  { label: "Indiranagar (100ft Rd)", lat: 12.9718, lng: 77.6412 },
  { label: "Koramangala (4th Block)", lat: 12.9352, lng: 77.6245 },
  { label: "MG Road / Church St", lat: 12.9756, lng: 77.6066 },
  { label: "Jayanagar (4th Block)", lat: 12.9299, lng: 77.5824 },
  { label: "Malleshwaram", lat: 13.0031, lng: 77.5643 },
  { label: "HSR Layout", lat: 12.9121, lng: 77.6446 },
];

function formatCountdown(targetIso: string, nowMs: number) {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (diff <= 0) return "Ending soon";
  const hrs = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hrs > 0) return `${hrs}h ${mins}m left`;
  return `${mins}m left`;
}

export default function ConsumerDashboardPage() {
  const router = useRouter();
  const { user, notify } = useApp();

  const [activeTab, setActiveTab] = useState<"discover" | "pickups" | "impact">(
    "discover"
  );
  const [viewMode, setViewMode] = useState<"grid" | "map">("grid");
  const [hubIdx, setHubIdx] = useState(0);

  // Filters
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [minDiscount, setMinDiscount] = useState("0");
  const [dietary, setDietary] = useState("All");
  const [pickupWindow, setPickupWindow] = useState("all");

  // Data
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [personalImpact, setPersonalImpact] = useState<PersonalImpact | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Checkout modal
  const [selectedListing, setSelectedListing] = useState<ListingItem | null>(
    null
  );
  const [reserveQty, setReserveQty] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "CARD" | "WALLET">(
    "UPI"
  );
  const [checkoutStep, setCheckoutStep] = useState<"details" | "upi_qr">(
    "details"
  );
  const [utrInput, setUtrInput] = useState("");
  const [reserving, setReserving] = useState(false);
  const [newlyBookedQr, setNewlyBookedQr] = useState<ReservationItem | null>(
    null
  );
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const currentHub = BENGALURU_HUBS[hubIdx];

  const fetchListings = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        lat: String(currentHub.lat),
        lng: String(currentHub.lng),
        category,
        minDiscount,
        dietary,
        pickupWindow,
        search,
      });
      const res = await fetch(`/api/listings?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      setListings(Array.isArray(data.listings) ? data.listings : []);
    } catch {
      notify("Could not load nearby surplus listings", "error");
    } finally {
      setLoading(false);
    }
  }, [currentHub, category, minDiscount, dietary, pickupWindow, search, notify]);

  const fetchReservationsAndImpact = useCallback(async () => {
    try {
      const [resReq, impReq] = await Promise.all([
        fetch("/api/reservations", { cache: "no-store" }),
        fetch("/api/impact", { cache: "no-store" }),
      ]);
      if (resReq.ok) {
        const resData = await resReq.json();
        setReservations(resData.reservations ?? []);
      }
      if (impReq.ok) {
        const impData = await impReq.json();
        setPersonalImpact(impData.personal ?? null);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  useEffect(() => {
    fetchReservationsAndImpact();
  }, [fetchReservationsAndImpact, user]);

  const openModalById = useCallback(
    (id: string) => {
      const found = listings.find((l) => l.id === id);
      if (found) {
        setSelectedListing(found);
        setReserveQty(1);
        setCheckoutStep("details");
        setUtrInput(`UPI${Math.floor(100000000 + Math.random() * 899999999)}`);
        setNewlyBookedQr(null);
      }
    },
    [listings]
  );

  const handleConfirmReserve = async () => {
    if (!selectedListing) return;
    if (!user || user.role !== "CONSUMER") {
      notify("Please sign in with a Consumer account to place this order.", "info");
      setSelectedListing(null);
      router.push("/consumer/login");
      return;
    }
    if (paymentMethod === "UPI" && checkoutStep === "details") {
      setCheckoutStep("upi_qr");
      return;
    }

    setReserving(true);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listing_id: selectedListing.id,
          quantity: reserveQty,
          payment_method: paymentMethod,
          payment_ref: utrInput.trim() || undefined,
        }),
      });
      const rawText = await res.text();
      let data: { error?: string; reservation?: ReservationItem } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        notify(`Server error (HTTP ${res.status}) during checkout.`, "error");
        return;
      }
      if (!res.ok || !data.reservation) {
        notify(data.error || "Could not complete reservation", "error");
        return;
      }

      setNewlyBookedQr(data.reservation);
      notify(
        `Reserved! Show QR token ${data.reservation.qr_token} at pickup.`,
        "success"
      );
      fetchListings();
      fetchReservationsAndImpact();
    } catch {
      notify("Network error during checkout", "error");
    } finally {
      setReserving(false);
    }
  };

  const copyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedToken(token);
    notify(`Copied QR token: ${token}`, "info");
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const activePickups = useMemo(
    () => reservations.filter((r) => r.status === "RESERVED"),
    [reservations]
  );

  const completedPickups = useMemo(
    () => reservations.filter((r) => r.status === "PICKED_UP"),
    [reservations]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header + Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-[#1B4332] text-xs font-extrabold mb-2">
            <Navigation className="w-3.5 h-3.5 text-[#E76F51]" />
            Direct Seller → Buyer • 0 Middlemen • ₹0 Delivery Fee (Self-Pickup Only)
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1B4332]">
            Nearby Stores & Surplus Food Deals
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Order directly from nearby Bengaluru bakeries, cafés, kitchens &
            grocery stores, pay via UPI QR, and collect straight from the store.
          </p>
        </div>

        <div className="flex items-center bg-white border border-gray-200 rounded-2xl p-1 shadow-sm self-start">
          <button
            onClick={() => setActiveTab("discover")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
              activeTab === "discover"
                ? "bg-[#1B4332] text-white"
                : "text-gray-600 hover:text-[#1B4332]"
            }`}
          >
            Discover Deals
          </button>
          <button
            onClick={() => setActiveTab("pickups")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 ${
              activeTab === "pickups"
                ? "bg-[#1B4332] text-white"
                : "text-gray-600 hover:text-[#1B4332]"
            }`}
          >
            <QrCode className="w-4 h-4" />
            My Pickups
            {activePickups.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#E76F51] text-white text-[10px]">
                {activePickups.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("impact")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 ${
              activeTab === "impact"
                ? "bg-[#1B4332] text-white"
                : "text-gray-600 hover:text-[#1B4332]"
            }`}
          >
            <Award className="w-4 h-4" />
            My Impact
          </button>
        </div>
      </div>

      {/* Consumer Auth Prompt */}
      {(!user || user.role !== "CONSUMER") && (
        <div className="mb-6 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-[#E76F51] shrink-0" />
            <p className="text-xs sm:text-sm text-[#1B4332] font-medium">
              {user
                ? `Signed in as ${user.role}. Sign in with a Consumer account to place orders & track your pickups.`
                : "Sign in or create a free Consumer account to order directly from stores & collect via QR."}
            </p>
          </div>
          <Link
            href="/consumer/login"
            className="px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-bold hover:bg-[#2D6A4F] shrink-0 text-center"
          >
            Consumer Sign In / Sign Up
          </Link>
        </div>
      )}

      {/* TAB 1: DISCOVER DEALS */}
      {activeTab === "discover" && (
        <div className="space-y-6">
          {/* Controls & Filters */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search croissants, biryani, Indiranagar, organic produce..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                />
              </div>

              {/* Bengaluru Location Hub */}
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#E76F51] shrink-0" />
                <select
                  value={hubIdx}
                  onChange={(e) => setHubIdx(Number(e.target.value))}
                  className="px-3 py-2.5 rounded-xl border border-gray-300 text-sm bg-white font-medium focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                >
                  {BENGALURU_HUBS.map((h, i) => (
                    <option key={h.label} value={i}>
                      Near {h.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* View Mode Toggle */}
              <div className="flex items-center bg-gray-100 rounded-xl p-1 self-start">
                <button
                  onClick={() => setViewMode("grid")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                    viewMode === "grid"
                      ? "bg-white text-[#1B4332] shadow-sm"
                      : "text-gray-600"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Grid View
                </button>
                <button
                  onClick={() => setViewMode("map")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                    viewMode === "map"
                      ? "bg-white text-[#1B4332] shadow-sm"
                      : "text-gray-600"
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  Map View
                </button>
              </div>
            </div>

            {/* Filter Row */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {["All", "Bakery", "Prepared Meal", "Produce", "Dairy/Café"].map(
                (cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      category === cat
                        ? "bg-[#1B4332] text-white border-[#1B4332]"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:border-[#2D6A4F]"
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}

              <div className="h-5 w-px bg-gray-200 mx-1 hidden sm:block" />

              <select
                value={minDiscount}
                onChange={(e) => setMinDiscount(e.target.value)}
                className="px-3 py-1.5 rounded-full border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-700"
              >
                <option value="0">Any Discount</option>
                <option value="50">50%+ Off</option>
                <option value="60">60%+ Off (Urgent)</option>
              </select>

              <select
                value={dietary}
                onChange={(e) => setDietary(e.target.value)}
                className="px-3 py-1.5 rounded-full border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-700"
              >
                <option value="All">All Dietary</option>
                <option value="Veg">Veg</option>
                <option value="Vegan">Vegan</option>
                <option value="Gluten-Free">Gluten-Free</option>
                <option value="High-Protein">High-Protein</option>
              </select>

              <select
                value={pickupWindow}
                onChange={(e) => setPickupWindow(e.target.value)}
                className="px-3 py-1.5 rounded-full border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-700"
              >
                <option value="all">Any Pickup Window</option>
                <option value="1h">Urgent (Next 90 mins)</option>
                <option value="3h">Within 3 hours</option>
              </select>
            </div>
          </div>

          {/* Map or Grid */}
          {viewMode === "map" ? (
            <BengaluruMap
              listings={listings}
              userLocation={currentHub}
              onSelectListing={openModalById}
            />
          ) : loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-gray-200 h-80 animate-pulse"
                />
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
              <p className="font-bold text-gray-800">
                No surplus boxes match these filters right now.
              </p>
              <button
                onClick={() => {
                  setCategory("All");
                  setMinDiscount("0");
                  setDietary("All");
                  setPickupWindow("all");
                  setSearch("");
                }}
                className="mt-3 px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-bold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {listings.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col"
                >
                  <div className="relative h-44 bg-emerald-50">
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-[#E76F51] text-white text-xs font-extrabold shadow">
                        -{item.discount_percent}%
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-white/95 text-[#1B4332] text-[11px] font-bold shadow">
                        {item.quantity_available} left
                      </span>
                    </div>

                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-[#1B4332]/90 text-emerald-100 text-[11px] font-bold flex items-center gap-1">
                      <Leaf className="w-3 h-3 text-emerald-300" />
                      Est. ~{item.co2ePerUnitKg} kg CO₂e saved
                    </span>
                  </div>

                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#2D6A4F] flex items-center gap-1 truncate">
                            {item.vendor.business_name}
                            {item.vendor.verified_badge && (
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            )}
                          </span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-extrabold shrink-0">
                            <Star className="w-2.5 h-2.5 fill-current" />
                            {item.vendor.rating.toFixed(1)}
                          </span>
                        </div>

                        <h3 className="font-bold text-gray-900 text-base mt-1.5 leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                          {item.description}
                        </p>

                        <div className="flex flex-wrap gap-1.5 mt-3">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#1B4332] text-[10px] font-bold">
                            {item.distanceKm} km • Walk ~
                            {Math.max(3, Math.round(item.distanceKm * 12))} min
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[10px] font-bold flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatCountdown(item.pickup_window_end, nowMs)}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-orange-50 text-[#E76F51] text-[10px] font-bold">
                            ₹0 Delivery • Self-Pickup
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                        <div>
                          <span className="text-xl font-extrabold text-[#1B4332]">
                            ₹{item.discounted_price_inr}
                          </span>
                          <span className="text-xs text-gray-400 line-through ml-1.5">
                            ₹{item.original_price_inr}
                          </span>
                        </div>
                        <button
                          onClick={() => openModalById(item.id)}
                          className="px-4 py-2 rounded-xl bg-[#E76F51] hover:bg-[#d55d3f] text-white text-xs font-bold transition-colors shadow-sm"
                        >
                          Order for Pickup
                        </button>
                      </div>
                    </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY PICKUPS & DIGITAL QR PASS */}
      {activeTab === "pickups" && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
            <h2 className="text-lg font-extrabold text-[#1B4332] mb-1">
              Active Digital QR Pickup Passes
            </h2>
            <p className="text-xs text-gray-500 mb-5">
              Show this QR code at the vendor counter during your pickup window.
              Zero delivery emissions & zero extra packaging!
            </p>

            {activePickups.length === 0 ? (
              <div className="py-10 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <QrCode className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-gray-700">
                  No active pickups right now.
                </p>
                <button
                  onClick={() => setActiveTab("discover")}
                  className="mt-3 px-4 py-2 rounded-xl bg-[#E76F51] text-white text-xs font-bold"
                >
                  Browse Surplus Deals
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activePickups.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-2xl border-2 border-[#2D6A4F]/30 bg-gradient-to-br from-white to-emerald-50/40 p-5 flex flex-col sm:flex-row gap-5 items-center"
                  >
                    <div className="bg-white p-3 rounded-2xl border border-emerald-200 shadow-sm shrink-0 text-center">
                      <QRCodeSVG
                        value={res.qr_token}
                        size={128}
                        fgColor="#1B4332"
                      />
                      <button
                        onClick={() => copyToken(res.qr_token)}
                        className="mt-2 w-full inline-flex items-center justify-center gap-1 text-[11px] font-mono font-bold text-[#1B4332] bg-emerald-50 hover:bg-emerald-100 rounded-lg py-1 px-2"
                      >
                        {copiedToken === res.qr_token ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {res.qr_token}
                      </button>
                    </div>

                    <div className="flex-1 space-y-2 text-center sm:text-left">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                          <Clock className="w-3 h-3" />
                          {formatCountdown(res.listing.pickup_window_end, nowMs)}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#1B4332] text-[11px] font-bold">
                          <Check className="w-3 h-3" />
                          PREORDER PAID ({res.payment_method})
                        </span>
                      </div>
                      <h3 className="font-extrabold text-gray-900 text-base">
                        {res.listing.title}
                      </h3>
                      <p className="text-xs font-semibold text-[#2D6A4F]">
                        {res.vendor.business_name} • Qty: {res.quantity} • Paid ₹
                        {res.total_paid_inr}
                        {res.payment_ref ? ` (Ref: ${res.payment_ref})` : ""}
                      </p>
                      <p className="text-xs text-gray-500">
                        Store Address: {res.vendor.user.address}
                      </p>

                      {/* Direct Self-Pickup Status Tracker */}
                      <div className="bg-white/90 rounded-xl border border-emerald-200 p-2.5 text-[11px]">
                        <div className="flex items-center justify-between font-bold text-[#1B4332]">
                          <span>✓ Preorder Paid</span>
                          <span>✓ Ready at Store</span>
                          <span className="text-[#E76F51]">
                            → Collect with QR
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-emerald-100 rounded-full mt-1.5 overflow-hidden">
                          <div className="h-full w-2/3 bg-[#2D6A4F] rounded-full" />
                        </div>
                      </div>

                      <div className="pt-1 flex flex-wrap justify-center sm:justify-start gap-2">
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${res.vendor.user.location_lat},${res.vendor.user.location_lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1B4332] text-white text-xs font-bold hover:bg-[#2D6A4F]"
                        >
                          <Navigation className="w-3 h-3" />
                          Navigate to Store <ExternalLink className="w-3 h-3" />
                        </a>
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-100 text-[#1B4332] text-xs font-bold">
                          <Leaf className="w-3.5 h-3.5" />+{res.co2e_saved_kg} kg
                          CO₂e on pickup
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {completedPickups.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
              <h3 className="text-base font-extrabold text-[#1B4332] mb-3">
                Completed Rescues ({completedPickups.length})
              </h3>
              <div className="divide-y divide-gray-100">
                {completedPickups.map((r) => (
                  <div
                    key={r.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <p className="font-bold text-gray-900">{r.listing.title}</p>
                      <p className="text-xs text-gray-500">
                        {r.vendor.business_name} • Token {r.qr_token} •{" "}
                        {r.picked_up_at
                          ? new Date(r.picked_up_at).toLocaleString()
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-bold">
                      <span className="text-[#1B4332]">₹{r.total_paid_inr}</span>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-[#1B4332]">
                        {r.co2e_saved_kg} kg CO₂e saved
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PERSONAL SUSTAINABILITY IMPACT TRACKER & BADGES */}
      {activeTab === "impact" && (
        <div className="space-y-6">
          {/* Hero Carbon Reduction % & Credit Points Banner */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-[#1B4332] to-[#2D6A4F] text-white rounded-2xl p-6 shadow-md flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                  <Percent className="w-4 h-4 text-emerald-300" />
                  Carbon Emissions Reduced
                </p>
                <p className="text-4xl font-extrabold mt-1.5">
                  {personalImpact?.carbonReductionPercent ?? 0}%
                </p>
                <p className="text-xs text-emerald-100/85 mt-1">
                  {personalImpact?.trashFootprintPreventedKg ?? 0} kg trash
                  landfill CO₂e prevented from entering atmosphere
                </p>
              </div>
              <div className="w-20 h-20 rounded-full border-4 border-emerald-300/40 bg-white/10 flex flex-col items-center justify-center shrink-0">
                <span className="text-lg font-extrabold">
                  {personalImpact?.carbonReductionPercent ?? 0}%
                </span>
                <span className="text-[9px] uppercase text-emerald-200">
                  Reduced
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-amber-200 p-6 shadow-sm flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#E76F51] flex items-center gap-1.5">
                  <Coins className="w-4 h-4" />
                  Consumer EcoBite Credit Points
                </p>
                <p className="text-4xl font-extrabold text-[#1B4332] mt-1.5">
                  {(personalImpact?.creditPoints ?? 0).toLocaleString("en-IN")}{" "}
                  <span className="text-lg font-bold text-gray-500">pts</span>
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  +50 pts per rescued meal & +25 pts per kg CO₂e avoided
                </p>
              </div>
              <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-[#E76F51] flex items-center justify-center shrink-0">
                <Award className="w-8 h-8" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: "Meals Rescued",
                value: personalImpact?.mealsRescued ?? 0,
                icon: Utensils,
                color: "bg-emerald-50 text-[#1B4332]",
              },
              {
                label: "Money Saved",
                value: `₹${personalImpact?.moneySavedInr ?? 0}`,
                icon: IndianRupee,
                color: "bg-amber-50 text-amber-800",
              },
              {
                label: "Food Diverted",
                value: `${personalImpact?.foodDivertedKg ?? 0} kg`,
                icon: Scale,
                color: "bg-teal-50 text-[#2D6A4F]",
              },
              {
                label: "Personal CO₂e Avoided",
                value: `${personalImpact?.co2eAvoidedKg ?? 0} kg`,
                icon: CloudOff,
                color: "bg-orange-50 text-[#E76F51]",
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase text-gray-500">
                      {stat.label}
                    </p>
                    <p className="text-2xl font-extrabold text-[#1B4332] mt-1">
                      {stat.value}
                    </p>
                  </div>
                  <div className={`p-3 rounded-xl ${stat.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Milestone Progress */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h3 className="text-lg font-extrabold text-[#1B4332]">
                Climate Guardian Progress
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Every verified QR pickup contributes toward your Bengaluru Zero
                Waste milestone (Next goal: 25 kg CO₂e avoided).
              </p>

              {(() => {
                const co2 = personalImpact?.co2eAvoidedKg ?? 0;
                const pct = Math.min(100, Math.round((co2 / 25) * 100));
                const treesEquivalent = (co2 / 21).toFixed(2);
                const kmNotDriven = Math.round(co2 / 0.12);
                return (
                  <div className="mt-5 space-y-4">
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1.5">
                        <span className="text-[#1B4332]">{co2} kg CO₂e avoided</span>
                        <span className="text-gray-500">{pct}% of 25 kg goal</span>
                      </div>
                      <div className="w-full h-3.5 bg-emerald-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#2D6A4F] to-[#E76F51] rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100">
                        <p className="text-xs text-gray-600">Equivalent to</p>
                        <p className="text-lg font-extrabold text-[#1B4332]">
                          {kmNotDriven} km
                        </p>
                        <p className="text-[11px] text-gray-500">
                          petrol car driving avoided
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-100">
                        <p className="text-xs text-gray-600">Annual absorption of</p>
                        <p className="text-lg font-extrabold text-[#E76F51]">
                          {treesEquivalent} trees
                        </p>
                        <p className="text-[11px] text-gray-500">
                          urban Bengaluru canopy
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Category Carbon Breakdown */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h3 className="text-lg font-extrabold text-[#1B4332]">
                CO₂e Avoided by Food Category
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Weighted by IPCC / WRAP emission factors upon verified pickup.
              </p>

              <div className="mt-5 space-y-3.5">
                {Object.entries(
                  personalImpact?.byCategory ?? {
                    Bakery: 0,
                    "Prepared Meal": 0,
                    Produce: 0,
                    "Dairy/Café": 0,
                  }
                ).map(([cat, val]) => {
                  const maxVal = Math.max(
                    1,
                    ...Object.values(personalImpact?.byCategory ?? { a: 1 })
                  );
                  const barPct = Math.round((val / maxVal) * 100);
                  return (
                    <div key={cat}>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-gray-700">{cat}</span>
                        <span className="text-[#1B4332]">{val} kg CO₂e</span>
                      </div>
                      <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2D6A4F] rounded-full transition-all"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {personalImpact?.badges && (
            <BadgeShowcase
              title="Consumer Sustainability Badges"
              subtitle="Earn badges by accumulating EcoBite Credit Points or increasing your % Carbon Footprint Reduction."
              badges={personalImpact.badges}
            />
          )}
        </div>
      )}

      {/* LISTING DETAIL & INSTANT CHECKOUT MODAL */}
      {selectedListing && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-gray-200 max-h-[92vh] overflow-y-auto">
            <div className="relative h-44 bg-emerald-50">
              <img
                src={selectedListing.image_url}
                alt={selectedListing.title}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setSelectedListing(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 text-gray-800 flex items-center justify-center shadow hover:bg-white"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-[#E76F51] text-white text-xs font-extrabold">
                -{selectedListing.discount_percent}% Green Drop
              </span>
            </div>

            <div className="p-6">
              {newlyBookedQr ? (
                <div className="text-center space-y-4">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-[#1B4332] text-xs font-bold">
                    <Check className="w-4 h-4" />
                    Preorder Paid (₹{newlyBookedQr.total_paid_inr}) • Ref:{" "}
                    {newlyBookedQr.payment_ref || newlyBookedQr.payment_method}
                  </div>
                  <h3 className="text-xl font-extrabold text-[#1B4332]">
                    Your Digital QR Pickup Pass
                  </h3>
                  <div className="inline-block p-4 rounded-2xl bg-white border-2 border-emerald-200 shadow-sm">
                    <QRCodeSVG
                      value={newlyBookedQr.qr_token}
                      size={160}
                      fgColor="#1B4332"
                    />
                  </div>
                  <p className="font-mono text-base font-extrabold text-[#1B4332]">
                    {newlyBookedQr.qr_token}
                  </p>
                  <p className="text-xs text-gray-600">
                    Show this Pickup QR Pass at{" "}
                    <strong>{selectedListing.vendor.business_name}</strong>{" "}
                    before{" "}
                    {new Date(
                      selectedListing.pickup_window_end
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    .
                  </p>
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => {
                        setSelectedListing(null);
                        setActiveTab("pickups");
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-[#1B4332] text-white text-xs font-bold"
                    >
                      View in My Pickups
                    </button>
                    <button
                      onClick={() => setSelectedListing(null)}
                      className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : checkoutStep === "upi_qr" ? (
                (() => {
                  const totalAmount =
                    selectedListing.discounted_price_inr * reserveQty;
                  const vendorUpi =
                    selectedListing.vendor.upi_id || "ecobite.vendor@okicici";
                  const upiUri = `upi://pay?pa=${encodeURIComponent(
                    vendorUpi
                  )}&pn=${encodeURIComponent(
                    selectedListing.vendor.business_name
                  )}&am=${totalAmount}&cu=INR&tn=${encodeURIComponent(
                    `EcoBite Preorder - ${selectedListing.title.slice(0, 28)}`
                  )}`;
                  return (
                    <div className="space-y-4 text-center">
                      <div className="flex items-center justify-between text-left">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#E76F51]">
                            Step 1 of 2 • Vendor Preorder Payment
                          </span>
                          <h3 className="text-lg font-extrabold text-[#1B4332]">
                            Scan QR to Pay ₹{totalAmount}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCheckoutStep("details")}
                          className="text-xs font-bold text-gray-500 hover:text-gray-800 underline"
                        >
                          Back
                        </button>
                      </div>

                      <div className="bg-emerald-50/70 border-2 border-emerald-200 rounded-2xl p-4 flex flex-col items-center">
                        <div className="bg-white p-3 rounded-2xl shadow-sm border border-emerald-100">
                          <QRCodeSVG
                            value={upiUri}
                            size={168}
                            fgColor="#1B4332"
                          />
                        </div>
                        <p className="text-xs font-bold text-[#1B4332] mt-3">
                          Paying to: {selectedListing.vendor.business_name}
                        </p>
                        <button
                          type="button"
                          onClick={() => copyToken(vendorUpi)}
                          className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-emerald-200 font-mono text-xs font-bold text-[#2D6A4F]"
                        >
                          {copiedToken === vendorUpi ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {vendorUpi}
                        </button>
                        <div className="flex items-center gap-2 mt-3 text-[11px] font-bold text-gray-600">
                          <a
                            href={upiUri}
                            className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 hover:border-[#2D6A4F]"
                          >
                            Open GPay / PhonePe / Paytm
                          </a>
                        </div>
                      </div>

                      <div className="text-left">
                        <label className="block text-xs font-bold text-gray-700 mb-1">
                          UPI Transaction Ref / UTR (after paying)
                        </label>
                        <input
                          type="text"
                          value={utrInput}
                          onChange={(e) => setUtrInput(e.target.value)}
                          placeholder="Enter 12-digit UTR or keep demo ref"
                          className="w-full px-3.5 py-2 rounded-xl border border-gray-300 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                        />
                      </div>

                      <button
                        disabled={reserving}
                        onClick={handleConfirmReserve}
                        className="w-full py-3.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-extrabold text-sm shadow-md transition-colors disabled:opacity-60"
                      >
                        {reserving
                          ? "Confirming Payment & Generating Pickup QR..."
                          : `I've Paid ₹${totalAmount} — Get Pickup QR Pass`}
                      </button>
                    </div>
                  );
                })()
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-[#2D6A4F]">
                      <span>{selectedListing.vendor.business_name}</span>
                      <span>{selectedListing.distanceKm} km away</span>
                    </div>
                    <h3 className="text-xl font-extrabold text-gray-900 mt-1">
                      {selectedListing.title}
                    </h3>
                    <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                      {selectedListing.description}
                    </p>
                  </div>

                  {/* Direct Self-Pickup Info (No Middlemen) */}
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-[#1B4332] flex items-center gap-1">
                        <Navigation className="w-3.5 h-3.5 text-[#E76F51]" />
                        Direct Store Self-Pickup (No Delivery Middleman)
                      </p>
                      <p className="text-gray-600 mt-0.5">
                        Collect from: {selectedListing.vendor.user.address}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-[#1B4332] font-extrabold shrink-0">
                      ₹0 Delivery
                    </span>
                  </div>

                  {/* Food safety & CO2e preview */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <p className="font-bold text-amber-900">
                        Pickup & Food Safety
                      </p>
                      <p className="text-amber-800 mt-0.5">
                        Best consumed by{" "}
                        {new Date(selectedListing.expiry_time).toLocaleTimeString(
                          [],
                          { hour: "2-digit", minute: "2-digit" }
                        )}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <p className="font-bold text-[#1B4332]">
                        Est. Carbon Footprint Saved
                      </p>
                      <p className="text-[#2D6A4F] font-extrabold text-sm mt-0.5">
                        ~{(selectedListing.co2ePerUnitKg * reserveQty).toFixed(1)}{" "}
                        kg CO₂e
                      </p>
                      <p className="text-[10px] text-gray-600 mt-0.5">
                        {selectedListing.co2eRangeLabel
                          ? `Range ${selectedListing.co2eRangeLabel}`
                          : "Climatiq LCA estimate"}{" "}
                        • ≈{" "}
                        {(selectedListing.carKmEquivalent ??
                          Math.round(selectedListing.co2ePerUnitKg / 0.12)) *
                          reserveQty}{" "}
                        km car drive avoided
                      </p>
                    </div>
                  </div>

                  {/* Quantity & Payment */}
                  <div className="flex items-center justify-between bg-gray-50 rounded-xl p-3">
                    <span className="text-xs font-bold text-gray-700">
                      Quantity ({selectedListing.quantity_available} available)
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setReserveQty((q) => Math.max(1, q - 1))}
                        className="w-7 h-7 rounded-lg bg-white border border-gray-300 font-bold text-sm"
                      >
                        -
                      </button>
                      <span className="font-extrabold text-sm">{reserveQty}</span>
                      <button
                        onClick={() =>
                          setReserveQty((q) =>
                            Math.min(selectedListing.quantity_available, q + 1)
                          )
                        }
                        className="w-7 h-7 rounded-lg bg-white border border-gray-300 font-bold text-sm"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-gray-700 mb-2">
                      Instant Mock Checkout Method
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: "UPI", label: "UPI / GPay", icon: Smartphone },
                        { id: "CARD", label: "Card", icon: CreditCard },
                        { id: "WALLET", label: "EcoWallet", icon: Wallet },
                      ].map((pm) => {
                        const Icon = pm.icon;
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() =>
                              setPaymentMethod(pm.id as "UPI" | "CARD" | "WALLET")
                            }
                            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold ${
                              paymentMethod === pm.id
                                ? "bg-[#1B4332] text-white border-[#1B4332]"
                                : "bg-white text-gray-700 border-gray-200"
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            {pm.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    disabled={reserving}
                    onClick={handleConfirmReserve}
                    className="w-full py-3.5 rounded-xl bg-[#E76F51] hover:bg-[#d55d3f] text-white font-extrabold text-sm shadow-md transition-colors disabled:opacity-60"
                  >
                    {reserving
                      ? "Generating QR Pickup Pass..."
                      : paymentMethod === "UPI"
                      ? `Proceed to UPI QR Payment (₹${
                          selectedListing.discounted_price_inr * reserveQty
                        })`
                      : `Pay ₹${
                          selectedListing.discounted_price_inr * reserveQty
                        } & Generate QR Pass`}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
