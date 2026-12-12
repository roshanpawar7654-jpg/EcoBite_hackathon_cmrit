"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  HeartHandshake,
  MapPin,
  Leaf,
  PackageCheck,
  Clock,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

interface NgoListing {
  id: string;
  title: string;
  description: string;
  category: string;
  image_url: string;
  quantity_available: number;
  estimated_weight_kg_per_unit: number;
  pickup_window_end: string;
  co2ePerUnitKg: number;
  distanceKm: number;
  vendor: {
    business_name: string;
    user: { address: string };
  };
}

export default function NgoPartnerPage() {
  const router = useRouter();
  const { user, notify } = useApp();
  const [listings, setListings] = useState<NgoListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const fetchNgoListings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/listings?status=ROUTED_TO_NGO", {
        cache: "no-store",
      });
      const data = await res.json();
      setListings(data.listings ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNgoListings();
  }, [fetchNgoListings]);

  const handleClaim = async (id: string) => {
    if (!user || user.role !== "NGO_PARTNER") {
      notify("Please sign in with an NGO Partner account to claim batches.", "info");
      router.push("/login");
      return;
    }
    setClaimingId(id);
    try {
      const res = await fetch(`/api/listings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "NGO_CLAIM" }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not claim NGO batch", "error");
        return;
      }

      notify(
        `Surplus batch claimed! Logged +${data.co2} kg CO₂e avoided.`,
        "success"
      );
      fetchNgoListings();
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-gradient-to-r from-[#1B4332] to-[#2D6A4F] text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-emerald-200 text-xs font-bold mb-2">
            <HeartHandshake className="w-4 h-4 text-[#E76F51]" />
            Smart NGO Fallback Network
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold">
            Bengaluru NGO Community Rescue Hub
          </h1>
          <p className="text-sm text-emerald-100/85 mt-1 max-w-2xl">
            Unsold vendor surplus nearing pickup deadline is automatically routed
            here at ₹0 for verified community distribution.
          </p>
        </div>

        {user?.role !== "NGO_PARTNER" && (
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E76F51] hover:bg-[#d55d3f] text-white font-bold text-xs sm:text-sm shrink-0 shadow"
          >
            NGO Partner Sign In
          </Link>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="h-48 rounded-2xl bg-white border border-gray-200 animate-pulse" />
          <div className="h-48 rounded-2xl bg-white border border-gray-200 animate-pulse" />
        </div>
      ) : listings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
          <PackageCheck className="w-10 h-10 text-[#2D6A4F] mx-auto mb-2" />
          <p className="font-bold text-gray-800">
            All NGO-routed surplus batches have been claimed!
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Vendors can route any active listing here using the Smart NGO
            Fallback toggle in the Vendor Studio.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {listings.map((item) => {
            const totalCo2 = (
              item.co2ePerUnitKg * item.quantity_available
            ).toFixed(2);
            const totalWeight = (
              item.estimated_weight_kg_per_unit * item.quantity_available
            ).toFixed(1);
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm flex flex-col sm:flex-row"
              >
                <img
                  src={item.image_url}
                  alt={item.title}
                  className="w-full sm:w-44 h-44 sm:h-auto object-cover bg-emerald-50 shrink-0"
                />
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-[#2D6A4F]">
                      <span>{item.vendor.business_name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                        FREE • NGO
                      </span>
                    </div>
                    <h2 className="font-extrabold text-gray-900 text-base mt-1">
                      {item.title}
                    </h2>
                    <p className="text-xs text-gray-600 mt-1">
                      {item.description}
                    </p>

                    <div className="flex flex-wrap gap-2 mt-3 text-[11px] font-semibold">
                      <span className="px-2 py-1 rounded-lg bg-emerald-50 text-[#1B4332]">
                        {item.quantity_available} meals ({totalWeight} kg)
                      </span>
                      <span className="px-2 py-1 rounded-lg bg-orange-50 text-[#E76F51] flex items-center gap-1">
                        <Leaf className="w-3 h-3" />
                        {totalCo2} kg CO₂e
                      </span>
                      <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        By{" "}
                        {new Date(item.pickup_window_end).toLocaleTimeString(
                          [],
                          { hour: "2-digit", minute: "2-digit" }
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#E76F51]" />
                      {item.vendor.user.address}
                    </p>
                  </div>

                  <button
                    disabled={claimingId === item.id}
                    onClick={() => handleClaim(item.id)}
                    className="mt-4 w-full py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold transition-colors disabled:opacity-60"
                  >
                    {claimingId === item.id
                      ? "Claiming Batch..."
                      : "Claim Surplus Batch & Log Rescue"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
