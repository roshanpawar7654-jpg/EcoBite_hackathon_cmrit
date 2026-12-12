"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Mail,
  Lock,
  User,
  MapPin,
  ArrowLeft,
  Navigation,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function ConsumerLoginPage() {
  const router = useRouter();
  const { refreshUser, notify } = useApp();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [address, setAddress] = useState("Indiranagar, Bengaluru");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, role: "CONSUMER", address };

      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const rawText = await res.text();
      let data: { error?: string; user?: { role: string; name: string } } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        notify(`Server error (HTTP ${res.status}). Please redeploy or try again.`, "error");
        return;
      }
      if (!res.ok || !data.user) {
        notify(
          data.error ||
            (res.status === 401
              ? "Invalid email/password, or create your account in the 'Create Consumer Account' tab."
              : "Sign in failed"),
          "error"
        );
        return;
      }
      if (data.user.role !== "CONSUMER") {
        notify(
          "This is a Supplier Partner account. Please sign in on the Supplier Partner Login page.",
          "error"
        );
        return;
      }
      await refreshUser();
      notify(`Welcome, ${data.user.name}!`, "success");
      router.push("/consumer");
    } catch {
      notify("Connection failed. Please check your internet and try again.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10 sm:py-14">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-[#1B4332] mb-5"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to EcoBite Home
      </Link>

      <div className="bg-white rounded-3xl border border-emerald-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-[#1B4332] to-[#2D6A4F] text-white p-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-emerald-200 text-xs font-bold mb-3">
            <ShoppingBag className="w-3.5 h-3.5 text-[#E76F51]" />
            EcoBite Consumer Account
          </div>
          <h1 className="text-2xl font-extrabold">
            Order Fresh Surplus Nearby
          </h1>
          <p className="text-xs text-emerald-100/85 mt-1 flex items-center gap-1">
            <Navigation className="w-3.5 h-3.5 text-emerald-300" />
            Direct Store Self-Pickup • ₹0 Delivery Fee • Real Seller Orders
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex gap-2 p-1 bg-gray-100 rounded-xl">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                mode === "login"
                  ? "bg-white text-[#1B4332] shadow-sm"
                  : "text-gray-600"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                mode === "register"
                  ? "bg-white text-[#1B4332] shadow-sm"
                  : "text-gray-600"
              }`}
            >
              Create Consumer Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Priya Nair"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Your Area / Neighborhood
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-bold text-sm transition-colors disabled:opacity-60"
            >
              {submitting
                ? "Please wait..."
                : mode === "login"
                ? "Sign In to Order Food"
                : "Create Consumer Account & Continue"}
            </button>
          </form>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-[11px] text-[#1B4332]">
            <p className="font-bold">Seeded Consumer Test Account:</p>
            <p className="mt-0.5 font-mono">
              consumer@ecobite.in / ecobite123
            </p>
          </div>

          <p className="text-center text-xs text-gray-500 pt-1">
            Are you a restaurant, bakery, café, or grocery seller?{" "}
            <Link
              href="/vendor/login"
              className="font-bold text-[#E76F51] hover:underline"
            >
              Go to Supplier Partner Login →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
