"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Store,
  HeartHandshake,
  ArrowRight,
  Navigation,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function LoginChooserPage() {
  const router = useRouter();
  const { refreshUser, notify } = useApp();
  const [showNgoLogin, setShowNgoLogin] = useState(false);
  const [ngoEmail, setNgoEmail] = useState("");
  const [ngoPassword, setNgoPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleNgoLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: ngoEmail, password: ngoPassword }),
      });
      const rawText = await res.text();
      let data: { error?: string; user?: { name: string } } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        notify(`Server error (HTTP ${res.status}). Please redeploy or try again.`, "error");
        return;
      }
      if (!res.ok || !data.user) {
        notify(data.error || "Sign in failed", "error");
        return;
      }
      await refreshUser();
      notify(`Welcome, ${data.user.name}!`, "success");
      router.push("/ngo");
    } catch {
      notify("Connection failed. Please check your internet and try again.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="text-center mb-10">
        <span className="px-3.5 py-1 rounded-full bg-emerald-100 text-[#1B4332] text-xs font-extrabold uppercase tracking-wider">
          EcoBite Separate Accounts
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1B4332] mt-3">
          Choose How You Want to Sign In
        </h1>
        <p className="text-sm text-gray-600 mt-2 max-w-xl mx-auto">
          Separate login portals for Buyers (Consumers) and Sellers (Stores &
          Restaurants). Orders route directly to the specific store you buy
          from.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link
          href="/consumer/login"
          className="group bg-white rounded-3xl border-2 border-emerald-200 hover:border-[#1B4332] p-7 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between"
        >
          <div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-[#1B4332] flex items-center justify-center mb-4">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#2D6A4F]">
              For Buyers
            </span>
            <h2 className="text-2xl font-extrabold text-[#1B4332] mt-1">
              Consumer Login / Sign Up
            </h2>
            <p className="text-sm text-gray-600 mt-2 leading-relaxed">
              Browse nearby stores, pay the seller directly via UPI QR, collect
              in-store, and earn Carbon Badges & Credit Points.
            </p>
            <p className="text-xs font-semibold text-[#2D6A4F] mt-3 flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-[#E76F51]" />
              ₹0 Delivery Fee • Direct Store Self-Pickup
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between font-extrabold text-sm text-[#1B4332]">
            <span>Continue as Consumer</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link
          href="/vendor/login"
          className="group bg-white rounded-3xl border-2 border-orange-200 hover:border-[#E76F51] p-7 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between"
        >
          <div>
            <div className="w-12 h-12 rounded-2xl bg-orange-100 text-[#E76F51] flex items-center justify-center mb-4">
              <Store className="w-6 h-6" />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#E76F51]">
              For Sellers & Stores
            </span>
            <h2 className="text-2xl font-extrabold text-[#1B4332] mt-1">
              Supplier Partner Login
            </h2>
            <p className="text-sm text-gray-600 mt-2 leading-relaxed">
              Register your store & UPI ID, list surplus food with AI
              trash-carbon analysis, receive customer orders directly, and scan
              pickup QRs.
            </p>
            <p className="text-xs font-semibold text-[#E76F51] mt-3 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1B4332]" />
              Direct Seller Orders • Zero Middleman Fees
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between font-extrabold text-sm text-[#E76F51]">
            <span>Continue as Supplier Partner</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>

      {/* NGO Rescue Link */}
      <div className="mt-6 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <HeartHandshake className="w-5 h-5 text-[#2D6A4F] shrink-0" />
            <p className="text-xs sm:text-sm text-[#1B4332] font-medium">
              Representing a verified food rescue NGO? Sign in to claim
              expring surplus batches.
            </p>
          </div>
          <button
            onClick={() => setShowNgoLogin((v) => !v)}
            className="px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-bold hover:bg-[#2D6A4F] shrink-0"
          >
            {showNgoLogin ? "Hide NGO Sign In" : "NGO Partner Sign In"}
          </button>
        </div>

        {showNgoLogin && (
          <form
            onSubmit={handleNgoLogin}
            className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-emerald-200"
          >
            <input
              type="email"
              required
              value={ngoEmail}
              onChange={(e) => setNgoEmail(e.target.value)}
              placeholder="NGO email"
              className="flex-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs"
            />
            <input
              type="password"
              required
              value={ngoPassword}
              onChange={(e) => setNgoPassword(e.target.value)}
              placeholder="Password"
              className="flex-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#E76F51] text-white text-xs font-bold"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
