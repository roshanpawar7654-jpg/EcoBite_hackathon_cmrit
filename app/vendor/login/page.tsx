"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Store,
  Mail,
  Lock,
  User,
  MapPin,
  ArrowLeft,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function VendorLoginPage() {
  const router = useRouter();
  const { refreshUser, notify } = useApp();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("Bakery");
  const [upiId, setUpiId] = useState("");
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
          : {
              name,
              email,
              password,
              role: "VENDOR",
              address,
              businessName,
              businessType,
              upiId,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const rawText = await res.text();
      let data: {
        error?: string;
        user?: {
          role: string;
          name: string;
          vendorProfile?: { business_name?: string } | null;
        };
      } = {};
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
              ? "Invalid email/password, or register your store in the 'Register New Store' tab."
              : "Sign in failed"),
          "error"
        );
        return;
      }
      if (data.user.role !== "VENDOR") {
        notify(
          "This is a Consumer account. Please sign in on the Consumer Login page.",
          "error"
        );
        return;
      }
      await refreshUser();
      notify(
        `Welcome to EcoBite Partner, ${
          data.user.vendorProfile?.business_name || data.user.name
        }!`,
        "success"
      );
      router.push("/vendor");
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

      <div className="bg-white rounded-3xl border border-orange-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-[#1B4332] to-[#3B2F2F] text-white p-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E76F51]/25 border border-[#E76F51]/40 text-orange-100 text-xs font-bold mb-3">
            <Store className="w-3.5 h-3.5 text-[#E76F51]" />
            EcoBite Supplier Partner Account
          </div>
          <h1 className="text-2xl font-extrabold">
            Manage Your Store & Receive Orders
          </h1>
          <p className="text-xs text-emerald-100/85 mt-1 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            Orders for your items route directly to your store & UPI ID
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
              Partner Sign In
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
              Register New Store
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Store / Restaurant Name
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g., Fresh Bakes Hub"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Store Type
                    </label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                    >
                      <option value="Bakery">Bakery</option>
                      <option value="Café">Café</option>
                      <option value="Restaurant">Restaurant</option>
                      <option value="Grocery">Grocery</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Owner / Manager Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Rohan Menon"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Store UPI ID (Receives Buyer Preorder Payments)
                  </label>
                  <div className="relative">
                    <Wallet className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourstore@okicici"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Store Pickup Address
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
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
                Partner Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@yourstore.com"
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
              className="w-full py-3 rounded-xl bg-[#E76F51] hover:bg-[#d55d3f] text-white font-bold text-sm transition-colors disabled:opacity-60"
            >
              {submitting
                ? "Please wait..."
                : mode === "login"
                ? "Sign In to Your Store Studio"
                : "Register Store & Start Listing"}
            </button>
          </form>

          <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-[11px] text-gray-700">
            <p className="font-bold text-[#1B4332]">
              Seeded Store Test Accounts (password: ecobite123):
            </p>
            <p className="mt-0.5 font-mono">
              vendor@ecobite.in • koramangala@ecobite.in
            </p>
          </div>

          <p className="text-center text-xs text-gray-500 pt-1">
            Looking to buy surplus food?{" "}
            <Link
              href="/consumer/login"
              className="font-bold text-[#1B4332] hover:underline"
            >
              Go to Consumer Login →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
