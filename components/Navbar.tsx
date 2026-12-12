"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Leaf,
  ShoppingBag,
  Store,
  HeartHandshake,
  LogIn,
  LogOut,
  Menu,
  X,
  Home,
} from "lucide-react";
import { useApp } from "./AppProvider";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isConsumerPortal = pathname.startsWith("/consumer");
  const isSupplierPortal = pathname.startsWith("/vendor");
  const isNgoPortal = pathname.startsWith("/ngo");
  const isGateway = !isConsumerPortal && !isSupplierPortal && !isNgoPortal;

  const portalBadge = isConsumerPortal
    ? { label: "Consumer App", color: "bg-emerald-100 text-[#1B4332]" }
    : isSupplierPortal
    ? { label: "Supplier Partner", color: "bg-orange-100 text-[#E76F51]" }
    : isNgoPortal
    ? { label: "NGO Rescue", color: "bg-teal-100 text-[#2D6A4F]" }
    : null;

  const handleSignOut = async () => {
    await logout();
    setMobileOpen(false);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-emerald-900/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand + Active Portal Pill */}
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#1B4332] flex items-center justify-center text-white shadow-sm group-hover:bg-[#2D6A4F] transition-colors">
              <Leaf className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="leading-tight">
              <span className="text-lg font-extrabold tracking-tight text-[#1B4332]">
                Eco<span className="text-[#E76F51]">Bite</span>
              </span>
              <span className="hidden sm:block text-[10px] font-medium text-gray-500 uppercase tracking-wider">
                Direct Store Self-Pickup
              </span>
            </div>
          </Link>

          {portalBadge && (
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold ${portalBadge.color}`}
            >
              {portalBadge.label}
            </span>
          )}
        </div>

        {/* Gateway Nav on Home / Login */}
        {isGateway ? (
          <nav className="hidden md:flex items-center gap-2">
            <Link
              href={user?.role === "CONSUMER" ? "/consumer" : "/consumer/login"}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-gray-700 hover:bg-emerald-50 hover:text-[#1B4332] transition-colors"
            >
              <ShoppingBag className="w-4 h-4 text-[#2D6A4F]" />
              {user?.role === "CONSUMER" ? "Browse Stores" : "Consumer Login"}
            </Link>
            <Link
              href={user?.role === "VENDOR" ? "/vendor" : "/vendor/login"}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-gray-700 hover:bg-orange-50 hover:text-[#E76F51] transition-colors"
            >
              <Store className="w-4 h-4 text-[#E76F51]" />
              {user?.role === "VENDOR" ? "My Store Dashboard" : "Partner Login"}
            </Link>
            <Link
              href="/ngo"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-gray-700 hover:bg-emerald-50 hover:text-[#1B4332] transition-colors"
            >
              <HeartHandshake className="w-4 h-4 text-[#2D6A4F]" />
              NGO Hub
            </Link>
          </nav>
        ) : (
          <div className="hidden md:flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-700 transition-colors"
            >
              <Home className="w-3.5 h-3.5 text-[#1B4332]" />
              EcoBite Home
            </Link>
          </div>
        )}

        {/* Right User Identity & Sign In/Out */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-2.5 pl-3 border-l border-gray-200">
              <div className="text-right leading-tight">
                <p className="text-xs font-bold text-gray-900 max-w-[170px] truncate">
                  {user.vendorProfile?.business_name || user.name}
                </p>
                <p className="text-[10px] font-semibold text-[#2D6A4F]">
                  {user.role === "VENDOR" ? "VERIFIED SUPPLIER" : user.role}
                </p>
              </div>
              <button
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-gray-600 hover:bg-red-50 hover:text-red-700 transition-colors"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E76F51] text-white text-sm font-semibold hover:bg-[#d55d3f] transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden p-2 rounded-lg text-gray-700 hover:bg-gray-100"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Link
              href={user?.role === "CONSUMER" ? "/consumer" : "/consumer/login"}
              onClick={() => setMobileOpen(false)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl text-xs font-semibold border bg-emerald-50 text-[#1B4332] border-emerald-200"
            >
              <ShoppingBag className="w-4 h-4" />
              Consumer
            </Link>
            <Link
              href={user?.role === "VENDOR" ? "/vendor" : "/vendor/login"}
              onClick={() => setMobileOpen(false)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl text-xs font-semibold border bg-orange-50 text-[#E76F51] border-orange-200"
            >
              <Store className="w-4 h-4" />
              Partner
            </Link>
            <Link
              href="/ngo"
              onClick={() => setMobileOpen(false)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl text-xs font-semibold border bg-gray-50 text-gray-700 border-gray-200"
            >
              <HeartHandshake className="w-4 h-4" />
              NGO
            </Link>
          </div>

          <div className="flex items-center justify-between pt-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="text-xs font-bold text-[#1B4332] underline"
            >
              Home
            </Link>
            {user ? (
              <button
                onClick={handleSignOut}
                className="text-xs font-semibold text-red-600"
              >
                Sign Out ({user.name})
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="text-xs font-bold text-[#E76F51]"
              >
                Sign In / Register
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
