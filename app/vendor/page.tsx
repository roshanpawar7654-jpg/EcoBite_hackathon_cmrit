"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Sparkles,
  Store,
  IndianRupee,
  CloudOff,
  Package,
  QrCode,
  HeartHandshake,
  CheckCircle2,
  Zap,
  Upload,
  Clock,
  RefreshCw,
  ShieldCheck,
  Brain,
  Trash2,
  Wallet,
  Percent,
  Award,
  Flame,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import QrScanner from "@/components/QrScanner";
import { BadgeShowcase } from "@/components/BadgeShowcase";
import {
  calculateCO2eAvoided,
  calculateSmartGreenDrop,
  type SustainabilityBadge,
} from "@/lib/carbon";

interface VendorListing {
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
  pickup_window_end: string;
  status: string;
  nearingExpiry: boolean;
  smartGreenDrop: {
    recommendedDiscountPercent: number;
    suggestedPriceInr: number;
    urgencyLevel: string;
    reason: string;
  };
}

interface VendorReservation {
  id: string;
  quantity: number;
  total_paid_inr: number;
  qr_token: string;
  status: string;
  co2e_saved_kg: number;
  payment_method?: string;
  payment_status?: string;
  payment_ref?: string | null;
  created_at: string;
  picked_up_at: string | null;
  listing: { title: string; category: string };
  consumer: { name: string; email: string };
}

interface TrainingExample {
  id: string;
  food_name: string;
  category: string;
  keywords: string;
  estimated_weight_kg: number;
  typical_price_inr: number;
  dietary_tags: string;
}

function compressImageToJpeg(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error("Image load failed"));
      };
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const SAMPLE_PHOTOS = [
  {
    key: "bakery",
    label: "Artisan Bakery Tray",
    url: "/images/food/bakery-croissant.svg",
  },
  {
    key: "cafe",
    label: "Café & Muffin Box",
    url: "/images/food/cafe-coffee-pastry.svg",
  },
  {
    key: "produce",
    label: "Fresh Produce Crate",
    url: "/images/food/fresh-produce-basket.svg",
  },
  {
    key: "meal",
    label: "Veg Dum Biryani Pack",
    url: "/images/food/prepared-meal-biryani.svg",
  },
];

export default function VendorDashboardPage() {
  const { user, refreshUser, notify } = useApp();

  const [activeTab, setActiveTab] = useState<
    "snap" | "listings" | "scanner" | "badges" | "train"
  >("snap");
  const [listings, setListings] = useState<VendorListing[]>([]);
  const [reservations, setReservations] = useState<VendorReservation[]>([]);
  const [trainingExamples, setTrainingExamples] = useState<TrainingExample[]>([]);
  const [supplierImpact, setSupplierImpact] = useState<{
    totalCo2eSavedKg: number;
    remainingTrashCo2eKg: number;
    totalPotentialCo2eKg: number;
    carbonReductionPercent: number;
    revenueRecoveredInr: number;
    badges: SustainabilityBadge[];
  } | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Snap & List state
  const [photoPreview, setPhotoPreview] = useState(
    "/images/food/bakery-croissant.svg"
  );
  const [selectedPreset, setSelectedPreset] = useState("bakery");
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [foodNameInput, setFoodNameInput] = useState("");
  const [hintText, setHintText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [aiSource, setAiSource] = useState<string | null>(null);
  const [aiWarning, setAiWarning] = useState<string | null>(null);
  const [detectedItems, setDetectedItems] = useState<string[]>([]);
  const [trashAnalysis, setTrashAnalysis] = useState<{
    trashPerUnit: number;
    methanePerUnit: number;
    trashTotal: number;
    rangeLabel: string;
    carKmEquivalent: number;
    reason: string;
    attribution: string;
  } | null>(null);

  // AI Trainer & UPI state
  const [vendorUpi, setVendorUpi] = useState("");
  const [savingUpi, setSavingUpi] = useState(false);
  const [trainFoodName, setTrainFoodName] = useState("");
  const [trainCategory, setTrainCategory] = useState("Dairy/Café");
  const [trainKeywords, setTrainKeywords] = useState("");
  const [trainWeight, setTrainWeight] = useState(0.75);
  const [trainPrice, setTrainPrice] = useState(300);
  const [savingTrain, setSavingTrain] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Bakery");
  const [quantityTotal, setQuantityTotal] = useState(6);
  const [unitWeightKg, setUnitWeightKg] = useState(0.85);
  const [originalPriceInr, setOriginalPriceInr] = useState(420);
  const [discountPercent, setDiscountPercent] = useState(50);
  const [pickupHours, setPickupHours] = useState(2);
  const [dietaryTags, setDietaryTags] = useState("Veg");
  const [publishing, setPublishing] = useState(false);

  // QR Scanner state
  const [qrInput, setQrInput] = useState("");
  const [verifyingQr, setVerifyingQr] = useState(false);
  const [lastVerified, setLastVerified] = useState<{
    token: string;
    consumerName: string;
    title: string;
    revenue: number;
    co2e: number;
  } | null>(null);

  const loadVendorData = useCallback(async () => {
    if (!user || user.role !== "VENDOR") return;
    setVendorUpi(user.vendorProfile?.upi_id || "ecobite.vendor@okicici");
    setLoadingData(true);
    try {
      const [listRes, resRes, trainRes, impRes] = await Promise.all([
        fetch("/api/listings?vendorOnly=true&status=ALL", { cache: "no-store" }),
        fetch("/api/reservations", { cache: "no-store" }),
        fetch("/api/ai/train", { cache: "no-store" }),
        fetch("/api/impact", { cache: "no-store" }),
      ]);
      if (listRes.ok) {
        const lData = await listRes.json();
        setListings(lData.listings ?? []);
      }
      if (resRes.ok) {
        const rData = await resRes.json();
        setReservations(rData.reservations ?? []);
      }
      if (trainRes.ok) {
        const tData = await trainRes.json();
        setTrainingExamples(tData.examples ?? []);
      }
      if (impRes.ok) {
        const iData = await impRes.json();
        setSupplierImpact(iData.supplierImpact ?? null);
      }
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    loadVendorData();
    if (!user || user.role !== "VENDOR") return;
    // Live poll every 5s so orders placed for this specific store appear automatically
    const timer = setInterval(() => {
      loadVendorData();
    }, 5000);
    return () => clearInterval(timer);
  }, [loadVendorData, user]);

  // Live Smart Green Drop recommendation for the Snap & List composer
  const liveSmartDrop = useMemo(() => {
    const end = new Date(Date.now() + pickupHours * 60 * 60 * 1000);
    return calculateSmartGreenDrop({
      pickupWindowEnd: end,
      quantityAvailable: quantityTotal,
      quantityTotal,
      originalPriceInr,
    });
  }, [pickupHours, quantityTotal, originalPriceInr]);

  const previewDiscountedPrice = Math.max(
    10,
    Math.round(originalPriceInr * (1 - discountPercent / 100))
  );
  const previewCo2ePerUnit = calculateCO2eAvoided(category, unitWeightKg);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToJpeg(file);
      setPhotoPreview(compressed);
      setUploadedFileName(file.name);
      setSelectedPreset("");
      setAiSource(null);
      setAiWarning(null);
      notify(`Loaded photo "${file.name}" — click Analyze Food Photo with AI`, "info");
    } catch {
      notify("Could not read image file", "error");
    }
  };

  const handleAnalyzeFood = async () => {
    setAnalyzing(true);
    setAiWarning(null);
    try {
      const res = await fetch("/api/ai/analyze-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: photoPreview.startsWith("data:") ? photoPreview : undefined,
          foodName: foodNameInput,
          hintText,
          fileName: uploadedFileName,
          presetKey: selectedPreset,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "AI analysis failed", "error");
        return;
      }

      setTitle(data.title);
      setDescription(data.description);
      setCategory(data.category);
      setQuantityTotal(data.suggestedQuantity);
      setUnitWeightKg(data.estimatedWeightKgPerUnit);
      setOriginalPriceInr(data.suggestedOriginalPriceInr);
      setDietaryTags(data.dietaryTags);
      setDetectedItems(data.detectedItems ?? []);
      setTrashAnalysis({
        trashPerUnit: data.trashFootprintPerUnitKg ?? 0,
        methanePerUnit: data.landfillMethaneCo2eKg ?? 0,
        trashTotal: data.trashFootprintTotalKg ?? 0,
        rangeLabel: data.co2eRangeLabel ?? "",
        carKmEquivalent: data.carKmEquivalent ?? 0,
        reason: data.carbonBreakdownReason ?? "",
        attribution: data.carbonAttribution ?? "",
      });
      setAiWarning(data.warning ?? null);
      setAiSource(
        data.source === "gemini"
          ? "Gemini Trash-Carbon & Vision AI"
          : "Trained Food & Carbon Model"
      );
      notify("AI analyzed the food & trash carbon footprint!", "success");
    } catch {
      notify("Failed to analyze food photo", "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleTeachAiFromCurrent = async () => {
    if (!title.trim()) {
      notify("Enter the correct food name in Listing Title first.", "error");
      return;
    }
    const res = await fetch("/api/ai/train", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        food_name: title.trim(),
        category,
        keywords: `${title}, ${hintText}, ${uploadedFileName}`.toLowerCase(),
        estimated_weight_kg: unitWeightKg,
        typical_price_inr: originalPriceInr,
        dietary_tags: dietaryTags,
      }),
    });
    if (res.ok) {
      notify(`Trained AI to recognize "${title.trim()}"!`, "success");
      loadVendorData();
    }
  };

  const handleAddTrainingExample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trainFoodName.trim()) return;
    setSavingTrain(true);
    try {
      const res = await fetch("/api/ai/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          food_name: trainFoodName.trim(),
          category: trainCategory,
          keywords: (trainKeywords || trainFoodName).toLowerCase(),
          estimated_weight_kg: trainWeight,
          typical_price_inr: trainPrice,
        }),
      });
      if (res.ok) {
        notify(`Added "${trainFoodName.trim()}" to EcoBite AI training catalog!`, "success");
        setTrainFoodName("");
        setTrainKeywords("");
        loadVendorData();
      }
    } finally {
      setSavingTrain(false);
    }
  };

  const handleSaveVendorUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUpi(true);
    try {
      const res = await fetch("/api/vendor/upi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ upi_id: vendorUpi }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not update UPI ID", "error");
        return;
      }
      notify(`Saved Preorder Payment UPI ID: ${data.vendorProfile.upi_id}`, "success");
      refreshUser();
    } finally {
      setSavingUpi(false);
    }
  };

  const handlePublishListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      notify("Please run AI Analyze or fill in title & description.", "error");
      return;
    }
    setPublishing(true);
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category,
          image_url: photoPreview,
          quantity_total: quantityTotal,
          estimated_weight_kg_per_unit: unitWeightKg,
          original_price_inr: originalPriceInr,
          discount_percent: discountPercent,
          pickup_hours: pickupHours,
          dietary_tags: dietaryTags,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Failed to publish listing", "error");
        return;
      }

      notify("Surplus box published live to Bengaluru consumers!", "success");
      setTitle("");
      setDescription("");
      setDetectedItems([]);
      setAiSource(null);
      await loadVendorData();
      setActiveTab("listings");
    } finally {
      setPublishing(false);
    }
  };

  const handleListingAction = async (
    id: string,
    action: "APPLY_SMART_DROP" | "ROUTE_TO_NGO" | "RESTORE_ACTIVE"
  ) => {
    const res = await fetch(`/api/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Update failed", "error");
      return;
    }
    if (action === "APPLY_SMART_DROP") {
      notify(
        `Applied Smart Green Drop (-${data.listing.discount_percent}% • ₹${data.listing.discounted_price_inr})`,
        "success"
      );
    } else if (action === "ROUTE_TO_NGO") {
      notify("Routed unsold batch to verified Bengaluru NGO partners!", "success");
    } else {
      notify("Restored listing to active consumer marketplace.", "info");
    }
    loadVendorData();
  };

  const handleVerifyQr = async (tokenOverride?: string) => {
    const token = (tokenOverride ?? qrInput).trim();
    if (!token) {
      notify("Enter or scan a QR token first.", "error");
      return;
    }
    setVerifyingQr(true);
    try {
      const res = await fetch("/api/reservations/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qr_token: token }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Verification failed", "error");
        return;
      }

      setLastVerified({
        token,
        consumerName: data.reservation.consumer?.name ?? "Customer",
        title: data.reservation.listing?.title ?? "Surplus Box",
        revenue: data.reservation.total_paid_inr,
        co2e: data.impactLog.co2e_avoided_kg,
      });
      setQrInput("");
      notify(
        `Pickup verified! +₹${data.reservation.total_paid_inr} & +${data.impactLog.co2e_avoided_kg} kg CO₂e logged.`,
        "success"
      );
      await refreshUser();
      await loadVendorData();
    } finally {
      setVerifyingQr(false);
    }
  };

  if (!user || user.role !== "VENDOR") {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-gray-200 p-8 sm:p-10 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#1B4332] flex items-center justify-center mx-auto mb-4">
            <Store className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1B4332]">
            Supplier Partner Studio
          </h1>
          <p className="text-sm text-gray-600 mt-2 max-w-md mx-auto">
            Sign in with your own store account (or register a new store) to
            list surplus food, receive buyer orders directly to your store, and
            verify customer QR pickups.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              href="/vendor/login"
              className="px-6 py-3 rounded-xl bg-[#E76F51] hover:bg-[#d55d3f] text-white font-bold text-sm shadow"
            >
              Supplier Partner Sign In / Register Store
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingReservations = reservations.filter((r) => r.status === "RESERVED");
  const activeCount = listings.filter((l) => l.status === "ACTIVE").length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Vendor Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#1B4332] text-xs font-bold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified {user.vendorProfile?.business_type}
            </span>
            <span className="text-xs text-gray-500">{user.address}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1B4332] mt-1">
            {user.vendorProfile?.business_name}
          </h1>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center bg-white border border-gray-200 rounded-2xl p-1 shadow-sm self-start">
          <button
            onClick={() => setActiveTab("snap")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors ${
              activeTab === "snap"
                ? "bg-[#1B4332] text-white"
                : "text-gray-600 hover:text-[#1B4332]"
            }`}
          >
            <Camera className="w-4 h-4" />
            Snap & List (AI)
          </button>
          <button
            onClick={() => setActiveTab("listings")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors ${
              activeTab === "listings"
                ? "bg-[#1B4332] text-white"
                : "text-gray-600 hover:text-[#1B4332]"
            }`}
          >
            <Package className="w-4 h-4" />
            Listings ({listings.length})
          </button>
          <button
            onClick={() => setActiveTab("scanner")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors ${
              activeTab === "scanner"
                ? "bg-[#1B4332] text-white"
                : "text-gray-600 hover:text-[#1B4332]"
            }`}
          >
            <QrCode className="w-4 h-4" />
            QR Verification
            {pendingReservations.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#E76F51] text-white text-[10px]">
                {pendingReservations.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("badges")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors ${
              activeTab === "badges"
                ? "bg-[#1B4332] text-white"
                : "text-gray-600 hover:text-[#1B4332]"
            }`}
          >
            <Award className="w-4 h-4" />
            Reduction & Badges
          </button>
          <button
            onClick={() => setActiveTab("train")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors ${
              activeTab === "train"
                ? "bg-[#1B4332] text-white"
                : "text-gray-600 hover:text-[#1B4332]"
            }`}
          >
            <Brain className="w-4 h-4" />
            AI Trainer & UPI
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-gradient-to-br from-[#1B4332] to-[#2D6A4F] text-white rounded-2xl p-4 shadow-sm">
          <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
            <Percent className="w-3.5 h-3.5 text-emerald-300" />
            Carbon Reduced
          </p>
          <p className="text-2xl font-extrabold mt-1">
            {supplierImpact?.carbonReductionPercent ?? 0}%
          </p>
          <p className="text-[10px] text-emerald-100/80 mt-0.5">
            of surplus trash CO₂e avoided
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 flex items-center gap-1.5">
            <IndianRupee className="w-3.5 h-3.5 text-[#E76F51]" />
            Revenue Recovered
          </p>
          <p className="text-2xl font-extrabold text-[#1B4332] mt-1">
            ₹
            {Math.round(
              user.vendorProfile?.total_revenue_recovered ?? 0
            ).toLocaleString("en-IN")}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 flex items-center gap-1.5">
            <CloudOff className="w-3.5 h-3.5 text-[#2D6A4F]" />
            CO₂e Avoided
          </p>
          <p className="text-2xl font-extrabold text-[#1B4332] mt-1">
            {(user.vendorProfile?.total_co2e_saved_kg ?? 0).toFixed(1)} kg
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-emerald-700" />
            Active Listings
          </p>
          <p className="text-2xl font-extrabold text-[#1B4332] mt-1">
            {activeCount}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5 text-[#E76F51]" />
            Pending QR Pickups
          </p>
          <p className="text-2xl font-extrabold text-[#E76F51] mt-1">
            {pendingReservations.length}
          </p>
        </div>
      </div>

      {/* TAB 1: SNAP & LIST (AI + SMART GREEN DROP) */}
      {activeTab === "snap" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Photo Capture & AI Analysis */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#E76F51]">
                Step 1 • Zero-Effort AI Recognition
              </span>
              <h2 className="text-lg font-extrabold text-[#1B4332] mt-0.5">
                Snap or Choose Surplus Photo
              </h2>
            </div>

            <div className="relative h-52 rounded-2xl overflow-hidden border border-gray-200 bg-emerald-50">
              <img
                src={photoPreview}
                alt="Surplus food preview"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold transition-colors">
                <Upload className="w-4 h-4" />
                Upload / Camera Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <p className="text-[11px] font-bold text-gray-500 uppercase mb-1.5">
                Or test instantly with sample food trays:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {SAMPLE_PHOTOS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => {
                      setPhotoPreview(s.url);
                      setSelectedPreset(s.key);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border text-left transition-colors ${
                      selectedPreset === s.key
                        ? "bg-emerald-50 border-[#2D6A4F] text-[#1B4332]"
                        : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1B4332] mb-1">
                Food Name (Type item name when adding photo)
              </label>
              <input
                type="text"
                value={foodNameInput}
                onChange={(e) => setFoodNameInput(e.target.value)}
                placeholder="e.g., Cold Brew & Paneer Sandwich, Fresh Veggie Crate"
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-emerald-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Optional Note / Quantity Hint for AI
              </label>
              <input
                type="text"
                value={hintText}
                onChange={(e) => setHintText(e.target.value)}
                placeholder="e.g., 6 portions, baked this morning..."
                className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>

            <button
              type="button"
              disabled={analyzing}
              onClick={handleAnalyzeFood}
              className="w-full py-3 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow transition-colors disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-emerald-300" />
              {analyzing
                ? "Analyzing Trash Carbon Footprint..."
                : "Analyze Food & Trash Carbon Footprint"}
            </button>

            {aiSource && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1B4332]">
                    Analyzed via {aiSource}:
                  </p>
                  <button
                    type="button"
                    onClick={handleTeachAiFromCurrent}
                    className="text-[11px] font-bold text-[#E76F51] hover:underline"
                  >
                    + Save/Teach AI
                  </button>
                </div>
                {aiWarning && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                    {aiWarning}
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {detectedItems.map((item) => (
                    <span
                      key={item}
                      className="px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-[11px] font-semibold text-[#1B4332]"
                    >
                      {item}
                    </span>
                  ))}
                </div>

                {trashAnalysis && (
                  <div className="bg-white rounded-xl border border-orange-200 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-extrabold text-red-700">
                      <span className="flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-[#E76F51]" />
                        Est. Trash Footprint (If Landfilled):
                      </span>
                      <span>~{trashAnalysis.trashTotal} kg CO₂e total</span>
                    </div>
                    <p className="text-[11px] text-gray-600">
                      <strong>~{trashAnalysis.trashPerUnit} kg CO₂e/box</strong>{" "}
                      {trashAnalysis.rangeLabel ? (
                        <span className="text-gray-500">
                          (likely range {trashAnalysis.rangeLabel})
                        </span>
                      ) : null}{" "}
                      • includes{" "}
                      <strong>~{trashAnalysis.methanePerUnit} kg CO₂e</strong>{" "}
                      landfill disposal. ≈{" "}
                      <strong>{trashAnalysis.carKmEquivalent} km</strong> car
                      driving avoided per box!
                    </p>
                    {trashAnalysis.reason && (
                      <p className="text-[11px] italic text-gray-500">
                        {trashAnalysis.reason}
                      </p>
                    )}
                    {trashAnalysis.attribution && (
                      <p className="text-[10px] font-bold text-[#2D6A4F] bg-emerald-50 rounded-md px-2 py-1">
                        Calibrated via: {trashAnalysis.attribution}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Structured Listing + Smart Green Drop */}
          <form
            onSubmit={handlePublishListing}
            className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 shadow-sm space-y-4"
          >
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F]">
                Step 2 • Smart Green Drop & Publish
              </span>
              <h2 className="text-lg font-extrabold text-[#1B4332] mt-0.5">
                Surplus Box Details & Dynamic Pricing
              </h2>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Listing Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Assorted Bakery Box: Croissant × 4, Sourdough × 2"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Description & Freshness Note
              </label>
              <textarea
                rows={2}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Auto-generated by AI or enter fresh batch details..."
                className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white"
                >
                  <option value="Bakery">Bakery</option>
                  <option value="Prepared Meal">Prepared Meal</option>
                  <option value="Produce">Produce</option>
                  <option value="Dairy/Café">Dairy/Café</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Boxes Qty
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={quantityTotal}
                  onChange={(e) => setQuantityTotal(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Unit Wt (kg)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0.1}
                  max={10}
                  value={unitWeightKg}
                  onChange={(e) => setUnitWeightKg(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Pickup Window
                </label>
                <select
                  value={pickupHours}
                  onChange={(e) => setPickupHours(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white"
                >
                  <option value={1}>1 Hour (Urgent)</option>
                  <option value={2}>2 Hours</option>
                  <option value={3}>3 Hours</option>
                  <option value={5}>5 Hours</option>
                </select>
              </div>
            </div>

            {/* Smart Green Drop Dynamic Discount Box */}
            <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-orange-50/60 border border-emerald-200 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#1B4332] flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-[#E76F51]" />
                    Smart Green Drop Recommendation:{" "}
                    {liveSmartDrop.recommendedDiscountPercent}% OFF (₹
                    {liveSmartDrop.suggestedPriceInr})
                  </p>
                  <p className="text-[11px] text-gray-600 mt-0.5">
                    {liveSmartDrop.reason}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDiscountPercent(liveSmartDrop.recommendedDiscountPercent)
                  }
                  className="px-3.5 py-2 rounded-xl bg-[#E76F51] hover:bg-[#d55d3f] text-white text-xs font-bold shrink-0 shadow-sm"
                >
                  Apply Suggested -{liveSmartDrop.recommendedDiscountPercent}%
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Original Price (₹)
                  </label>
                  <input
                    type="number"
                    min={20}
                    value={originalPriceInr}
                    onChange={(e) => setOriginalPriceInr(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Discount ({discountPercent}%)
                  </label>
                  <input
                    type="range"
                    min={30}
                    max={70}
                    step={5}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                    className="w-full accent-[#E76F51] mt-2"
                  />
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-emerald-200 flex flex-col justify-center">
                  <span className="text-[10px] font-bold text-gray-500 uppercase">
                    Consumer Pays • CO₂e/box
                  </span>
                  <span className="text-base font-extrabold text-[#1B4332]">
                    ₹{previewDiscountedPrice} • {previewCo2ePerUnit} kg
                  </span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={publishing}
              className="w-full py-3.5 rounded-xl bg-[#E76F51] hover:bg-[#d55d3f] text-white font-extrabold text-sm shadow transition-colors disabled:opacity-60"
            >
              {publishing
                ? "Publishing Surplus Box..."
                : "Publish Surplus Box Live"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: ACTIVE LISTINGS & SMART NGO FALLBACK */}
      {activeTab === "listings" && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#1B4332]">
                Manage Active Surplus & NGO Fallback
              </h2>
              <p className="text-xs text-gray-500">
                Boost unsold boxes with Smart Green Drop or route expiring items
                to verified Bengaluru NGO partners.
              </p>
            </div>
            <button
              onClick={loadVendorData}
              className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50"
              title="Refresh"
            >
              <RefreshCw
                className={`w-4 h-4 ${loadingData ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          <div className="space-y-3">
            {listings.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-gray-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="w-20 h-20 rounded-xl object-cover shrink-0 border border-gray-100"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          item.status === "ACTIVE"
                            ? "bg-emerald-100 text-[#1B4332]"
                            : item.status === "ROUTED_TO_NGO"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.nearingExpiry && (
                        <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Nearing Expiry — NGO Fallback Recommended
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-gray-900 text-sm sm:text-base mt-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Stock: <strong>{item.quantity_available}</strong> /{" "}
                      {item.quantity_total} • Price:{" "}
                      <strong>₹{item.discounted_price_inr}</strong> (-
                      {item.discount_percent}%) • Pickup by{" "}
                      {new Date(item.pickup_window_end).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {item.status === "ACTIVE" && (
                    <>
                      <button
                        onClick={() =>
                          handleListingAction(item.id, "APPLY_SMART_DROP")
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1B4332] text-xs font-bold border border-emerald-200"
                      >
                        <Zap className="w-3.5 h-3.5 text-[#E76F51]" />
                        Smart Drop (-
                        {item.smartGreenDrop.recommendedDiscountPercent}%)
                      </button>

                      <button
                        onClick={() =>
                          handleListingAction(item.id, "ROUTE_TO_NGO")
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold border border-amber-200"
                      >
                        <HeartHandshake className="w-3.5 h-3.5" />
                        Route to NGO
                      </button>
                    </>
                  )}

                  {item.status === "ROUTED_TO_NGO" && (
                    <button
                      onClick={() =>
                        handleListingAction(item.id, "RESTORE_ACTIVE")
                      }
                      className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold"
                    >
                      Restore to Storefront
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: QR PICKUP VERIFICATION SCANNER */}
      {activeTab === "scanner" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#1B4332]">
                Verify Customer QR Pickup
              </h2>
              <p className="text-xs text-gray-500">
                Scan the QR code or enter the token to complete pickup, credit
                vendor revenue, and record CO₂e avoided.
              </p>
            </div>

            <QrScanner
              onScan={(decoded) => {
                setQrInput(decoded);
                handleVerifyQr(decoded);
              }}
            />

            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">
                Manual QR Token Entry
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="e.g., ECO-BLR-DEMO-2026"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-300 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                />
                <button
                  disabled={verifyingQr}
                  onClick={() => handleVerifyQr()}
                  className="px-5 py-2.5 rounded-xl bg-[#E76F51] hover:bg-[#d55d3f] text-white font-bold text-sm disabled:opacity-60"
                >
                  {verifyingQr ? "Verifying..." : "Verify"}
                </button>
              </div>
            </div>

            {lastVerified && (
              <div className="p-4 rounded-2xl bg-[#1B4332] text-white space-y-1">
                <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  Verified & Carbon Impact Logged!
                </div>
                <p className="font-bold text-sm">{lastVerified.title}</p>
                <p className="text-xs text-emerald-100">
                  Customer: {lastVerified.consumerName} • Token:{" "}
                  {lastVerified.token}
                </p>
                <p className="text-xs font-extrabold text-emerald-300 pt-1">
                  +₹{lastVerified.revenue} Revenue Recovered • +
                  {lastVerified.co2e} kg CO₂e Avoided
                </p>
              </div>
            )}
          </div>

          {/* Right: Live Reservations List with 1-Click Demo Autofill */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-[#1B4332]">
              Incoming & Completed Pickups
            </h3>

            {reservations.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">
                No reservations yet for this vendor.
              </p>
            ) : (
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {reservations.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            r.status === "RESERVED"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-[#1B4332]"
                          }`}
                        >
                          {r.status}
                        </span>
                        <span className="font-mono text-xs font-bold text-gray-700">
                          {r.qr_token}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#2D6A4F] text-[10px] font-bold">
                          {r.payment_status || "PAID"} • {r.payment_method || "UPI"}
                        </span>
                      </div>
                      <p className="font-bold text-sm text-gray-900 mt-1">
                        {r.listing.title}
                      </p>
                      <p className="text-xs text-gray-500">
                        {r.consumer.name} • Qty {r.quantity} • ₹
                        {r.total_paid_inr} • {r.co2e_saved_kg} kg CO₂e
                        {r.payment_ref ? ` • Ref ${r.payment_ref}` : ""}
                      </p>
                    </div>

                    {r.status === "RESERVED" && (
                      <button
                        onClick={() => handleVerifyQr(r.qr_token)}
                        className="px-3.5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold shrink-0"
                      >
                        Verify Pickup
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SUPPLIER CARBON REDUCTION % & BADGES */}
      {activeTab === "badges" && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-[#1B4332] to-[#2D6A4F] text-white rounded-2xl p-6 shadow-md grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                Supplier Carbon Footprint Reduction
              </p>
              <p className="text-4xl font-extrabold mt-1">
                {supplierImpact?.carbonReductionPercent ?? 0}%
              </p>
              <p className="text-xs text-emerald-100/85 mt-1">
                of surplus trash emissions eliminated across your store
              </p>
            </div>
            <div className="bg-white/10 rounded-xl p-4 border border-white/15">
              <p className="text-xs text-emerald-200">CO₂e Rescued & Logged</p>
              <p className="text-2xl font-extrabold mt-0.5">
                {supplierImpact?.totalCo2eSavedKg ?? 0} kg
              </p>
            </div>
            <div className="bg-white/10 rounded-xl p-4 border border-white/15">
              <p className="text-xs text-emerald-200">
                At-Risk Active Trash Footprint
              </p>
              <p className="text-2xl font-extrabold text-amber-300 mt-0.5">
                {supplierImpact?.remainingTrashCo2eKg ?? 0} kg
              </p>
            </div>
          </div>

          {supplierImpact?.badges && (
            <BadgeShowcase
              title="Supplier Sustainability Badges"
              subtitle="Unlock recognition tiers by increasing the percentage of surplus food carbon footprint rescued from trash."
              badges={supplierImpact.badges}
            />
          )}
        </div>
      )}

      {/* TAB 5: AI FOOD TRAINER & VENDOR UPI PAYMENT SETTINGS */}
      {activeTab === "train" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-6">
            {/* Vendor Preorder UPI ID Card */}
            <form
              onSubmit={handleSaveVendorUpi}
              className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center gap-2 text-[#1B4332]">
                <Wallet className="w-5 h-5 text-[#E76F51]" />
                <h2 className="text-base font-extrabold">
                  Vendor Preorder UPI QR Settings
                </h2>
              </div>
              <p className="text-xs text-gray-500">
                Consumers scan your UPI QR code at checkout to pay preorder
                amounts directly before receiving their Pickup QR Pass.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={vendorUpi}
                  onChange={(e) => setVendorUpi(e.target.value)}
                  placeholder="indiranagarbakery@okicici"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-gray-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                />
                <button
                  type="submit"
                  disabled={savingUpi}
                  className="px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold"
                >
                  {savingUpi ? "Saving..." : "Save UPI"}
                </button>
              </div>
            </form>

            {/* Train AI Form */}
            <form
              onSubmit={handleAddTrainingExample}
              className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3.5"
            >
              <div className="flex items-center gap-2 text-[#1B4332]">
                <Brain className="w-5 h-5 text-[#2D6A4F]" />
                <h2 className="text-base font-extrabold">
                  Train EcoBite AI in Advance
                </h2>
              </div>
              <p className="text-xs text-gray-500">
                Add café items, grocery packs, or custom dishes here. Gemini
                Vision automatically uses this catalog to identify your photos
                with accurate names, categories, weights, and prices.
              </p>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Exact Food / Grocery / Café Item Name
                </label>
                <input
                  type="text"
                  required
                  value={trainFoodName}
                  onChange={(e) => setTrainFoodName(e.target.value)}
                  placeholder="e.g., Cold Brew Bottle & Paneer Sandwich"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Category
                  </label>
                  <select
                    value={trainCategory}
                    onChange={(e) => setTrainCategory(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-gray-300 text-xs bg-white"
                  >
                    <option value="Dairy/Café">Dairy/Café</option>
                    <option value="Produce">Produce (Grocery)</option>
                    <option value="Bakery">Bakery</option>
                    <option value="Prepared Meal">Prepared Meal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={trainWeight}
                    onChange={(e) => setTrainWeight(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-gray-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    value={trainPrice}
                    onChange={(e) => setTrainPrice(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-gray-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Recognition Keywords (comma-separated)
                </label>
                <input
                  type="text"
                  value={trainKeywords}
                  onChange={(e) => setTrainKeywords(e.target.value)}
                  placeholder="e.g., cold brew, coffee, sandwich, cafe"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingTrain}
                className="w-full py-2.5 rounded-xl bg-[#E76F51] hover:bg-[#d55d3f] text-white text-xs font-extrabold"
              >
                {savingTrain ? "Training..." : "+ Add Food to AI Training Catalog"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
            <h3 className="text-base font-extrabold text-[#1B4332] mb-1">
              Pre-Trained Food Recognition Catalog ({trainingExamples.length})
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Active café, grocery, bakery, and meal references injected into
              Gemini Vision prompts.
            </p>

            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {trainingExamples.map((ex) => (
                <div
                  key={ex.id}
                  className="p-3 rounded-xl border border-gray-200 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#1B4332] text-[10px] font-bold">
                        {ex.category}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        ~{ex.estimated_weight_kg} kg • ₹{ex.typical_price_inr}
                      </span>
                    </div>
                    <p className="font-bold text-sm text-gray-900 mt-1">
                      {ex.food_name}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Keywords: {ex.keywords}
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      await fetch(`/api/ai/train?id=${ex.id}`, {
                        method: "DELETE",
                      });
                      loadVendorData();
                    }}
                    className="p-1.5 text-gray-400 hover:text-red-600"
                    title="Remove training example"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
