"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "VENDOR" | "CONSUMER" | "NGO_PARTNER";
  location_lat: number;
  location_lng: number;
  address: string;
  vendorProfile?: {
    id: string;
    business_name: string;
    business_type: string;
    verified_badge: boolean;
    total_revenue_recovered: number;
    total_co2e_saved_kg: number;
    rating: number;
    ngo_partner_name?: string | null;
    upi_id?: string;
  } | null;
}

interface ToastItem {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

interface AppContextValue {
  user: AuthUser | null;
  loadingUser: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  notify: (message: string, type?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (message: string, type: "success" | "error" | "info" = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } catch {
      // ignore
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    notify("Signed out successfully", "info");
  }, [notify]);

  return (
    <AppContext.Provider
      value={{ user, loadingUser, refreshUser, logout, notify }}
    >
      {children}

      {/* Global Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl px-4 py-3 shadow-lg border text-sm font-medium transition-all ${
              t.type === "success"
                ? "bg-[#1B4332] text-white border-[#2D6A4F]"
                : t.type === "error"
                ? "bg-red-700 text-white border-red-800"
                : "bg-white text-gray-800 border-gray-200"
            }`}
          >
            {t.type === "success" && (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-300 mt-0.5" />
            )}
            {t.type === "error" && (
              <AlertCircle className="w-5 h-5 shrink-0 text-red-200 mt-0.5" />
            )}
            {t.type === "info" && (
              <Info className="w-5 h-5 shrink-0 text-[#2D6A4F] mt-0.5" />
            )}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              onClick={() =>
                setToasts((prev) => prev.filter((item) => item.id !== t.id))
              }
              className="opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
