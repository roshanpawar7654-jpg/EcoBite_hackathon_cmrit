import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import {
  calculateDistanceKm,
  calculateSmartGreenDrop,
} from "@/lib/carbon";
import { estimateFoodAndTrashCO2eWithClimatiq } from "@/lib/climatiq";

const CATEGORY_DEFAULT_IMAGES: Record<string, string> = {
  Bakery: "/images/food/bakery-croissant.jpg",
  "Prepared Meal": "/images/food/prepared-meal-biryani.jpg",
  Produce: "/images/food/fresh-produce-basket.jpg",
  "Dairy/Café": "/images/food/cafe-coffee-pastry.jpg",
};

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);

    const category = searchParams.get("category") || "";
    const minDiscount = Number(searchParams.get("minDiscount") || "0");
    const dietary = searchParams.get("dietary") || "";
    const pickupWindow = searchParams.get("pickupWindow") || "all";
    const statusFilter = searchParams.get("status") || "ACTIVE";
    const vendorOnly = searchParams.get("vendorOnly") === "true";
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const userLat = Number(
      searchParams.get("lat") || user?.location_lat || 12.9718
    );
    const userLng = Number(
      searchParams.get("lng") || user?.location_lng || 77.6412
    );

    const where: Record<string, unknown> = {};

    if (vendorOnly) {
      if (!user || user.role !== "VENDOR" || !user.vendorProfile) {
        return NextResponse.json(
          { error: "Supplier authentication required." },
          { status: 403 }
        );
      }
      where.vendor_id = user.vendorProfile.id;
    } else if (statusFilter !== "ALL") {
      where.status = statusFilter;
      if (statusFilter === "ACTIVE") {
        where.quantity_available = { gt: 0 };
      }
    }

    if (category && category !== "All") {
      where.category = category;
    }
    if (minDiscount > 0) {
      where.discount_percent = { gte: minDiscount };
    }
    if (dietary && dietary !== "All") {
      where.dietary_tags = { contains: dietary };
    }

    const listings = await prisma.foodListing.findMany({
      where,
      include: {
        vendor: {
          include: {
            user: {
              select: {
                name: true,
                address: true,
                location_lat: true,
                location_lng: true,
              },
            },
          },
        },
      },
      orderBy: { pickup_window_end: "asc" },
    });

    const now = Date.now();
    const filtered = listings.filter((item) => {
      if (search) {
        const hay = `${item.title} ${item.description} ${item.vendor.business_name} ${item.vendor.user.address}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (pickupWindow === "1h") {
        const minsLeft =
          (new Date(item.pickup_window_end).getTime() - now) / 60000;
        if (minsLeft > 90) return false;
      } else if (pickupWindow === "3h") {
        const minsLeft =
          (new Date(item.pickup_window_end).getTime() - now) / 60000;
        if (minsLeft > 180) return false;
      }
      return true;
    });

    const enriched = (
      await Promise.all(
        filtered.map(async (item) => {
          const distanceKm = calculateDistanceKm(
            userLat,
            userLng,
            item.vendor.user.location_lat,
            item.vendor.user.location_lng
          );
          const climatiq = await estimateFoodAndTrashCO2eWithClimatiq({
            category: item.category,
            weightKg: item.estimated_weight_kg_per_unit,
            foodName: item.title,
          });
          const smartGreenDrop = calculateSmartGreenDrop({
            pickupWindowEnd: item.pickup_window_end,
            quantityAvailable: item.quantity_available,
            quantityTotal: item.quantity_total,
            originalPriceInr: item.original_price_inr,
          });
          const hoursLeft = Math.max(
            0,
            (new Date(item.pickup_window_end).getTime() - now) / (1000 * 60 * 60)
          );
          return {
            ...item,
            distanceKm,
            co2ePerUnitKg: climatiq.rescuedCo2eAvoidedKg,
            co2eRangeLabel: climatiq.rangeLabel,
            carKmEquivalent: climatiq.carKmEquivalent,
            smartGreenDrop,
            nearingExpiry: hoursLeft <= 1.5 && item.status === "ACTIVE",
          };
        })
      )
    ).sort((a, b) => a.distanceKm - b.distanceKm);

    return NextResponse.json({ listings: enriched });
  } catch (err) {
    console.error("Listings GET error:", err);
    return NextResponse.json(
      { error: "Failed to load food listings." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    if (!user || user.role !== "VENDOR" || !user.vendorProfile) {
      return NextResponse.json(
        { error: "Vendor authentication required to create listings." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      title,
      description,
      category,
      image_url,
      quantity_total,
      estimated_weight_kg_per_unit,
      original_price_inr,
      discount_percent,
      pickup_hours = 2,
      dietary_tags = "Veg",
    } = body as {
      title?: string;
      description?: string;
      category?: string;
      image_url?: string;
      quantity_total?: number;
      estimated_weight_kg_per_unit?: number;
      original_price_inr?: number;
      discount_percent?: number;
      pickup_hours?: number;
      dietary_tags?: string;
    };

    if (!title || !description || !category) {
      return NextResponse.json(
        { error: "Title, description, and category are required." },
        { status: 400 }
      );
    }

    const qty = Math.max(1, Math.round(Number(quantity_total) || 4));
    const unitWeight = Math.max(
      0.1,
      Number(estimated_weight_kg_per_unit) || 0.8
    );
    const origPrice = Math.max(20, Math.round(Number(original_price_inr) || 350));
    const discPct = Math.min(
      85,
      Math.max(10, Math.round(Number(discount_percent) || 50))
    );
    const discountedPrice = Math.max(
      10,
      Math.round(origPrice * (1 - discPct / 100))
    );

    const now = new Date();
    const hours = Math.max(0.5, Math.min(12, Number(pickup_hours) || 2));
    const pickupEnd = new Date(now.getTime() + hours * 60 * 60 * 1000);
    const expiryTime = new Date(now.getTime() + (hours + 2) * 60 * 60 * 1000);

    const safeImage =
      image_url && image_url.trim()
        ? image_url.trim()
        : CATEGORY_DEFAULT_IMAGES[category] ||
          "/images/food/bakery-croissant.jpg";

    const listing = await prisma.foodListing.create({
      data: {
        vendor_id: user.vendorProfile.id,
        title: title.trim(),
        description: description.trim(),
        category,
        image_url: safeImage,
        quantity_total: qty,
        quantity_available: qty,
        estimated_weight_kg_per_unit: Number(unitWeight.toFixed(2)),
        original_price_inr: origPrice,
        discounted_price_inr: discountedPrice,
        discount_percent: discPct,
        pickup_window_start: now,
        pickup_window_end: pickupEnd,
        expiry_time: expiryTime,
        status: "ACTIVE",
        dietary_tags,
      },
      include: {
        vendor: {
          include: {
            user: {
              select: {
                name: true,
                address: true,
                location_lat: true,
                location_lng: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ listing }, { status: 201 });
  } catch (err) {
    console.error("Listings POST error:", err);
    return NextResponse.json(
      { error: "Failed to create listing." },
      { status: 500 }
    );
  }
}
