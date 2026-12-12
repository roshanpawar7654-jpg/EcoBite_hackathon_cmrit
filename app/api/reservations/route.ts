import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { estimateFoodAndTrashCO2eWithClimatiq } from "@/lib/climatiq";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ reservations: [] });
    }

    const where =
      user.role === "VENDOR" && user.vendorProfile
        ? { vendor_id: user.vendorProfile.id }
        : { consumer_id: user.id };

    const reservations = await prisma.reservation.findMany({
      where,
      include: {
        listing: true,
        consumer: {
          select: { id: true, name: true, email: true, address: true },
        },
        vendor: {
          include: {
            user: {
              select: {
                address: true,
                location_lat: true,
                location_lng: true,
              },
            },
          },
        },
      },
      orderBy: { created_at: "desc" },
    });

    return NextResponse.json({ reservations });
  } catch (err) {
    console.error("Reservations GET error:", err);
    return NextResponse.json(
      { error: "Failed to load reservations." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Please sign in with a Consumer account to place an order." },
        { status: 401 }
      );
    }
    if (user.role !== "CONSUMER") {
      return NextResponse.json(
        {
          error:
            "Supplier/NGO accounts cannot place consumer orders. Please sign in on Consumer Login.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      listing_id,
      quantity = 1,
      payment_method = "UPI",
      payment_ref,
    } = body as {
      listing_id?: string;
      quantity?: number;
      payment_method?: string;
      payment_ref?: string;
    };

    if (!listing_id) {
      return NextResponse.json(
        { error: "listing_id is required." },
        { status: 400 }
      );
    }

    const qty = Math.max(1, Math.round(Number(quantity) || 1));

    const preCheckListing = await prisma.foodListing.findUnique({
      where: { id: listing_id },
    });
    if (!preCheckListing) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    const climatiqPreview = await estimateFoodAndTrashCO2eWithClimatiq({
      category: preCheckListing.category,
      weightKg: qty * preCheckListing.estimated_weight_kg_per_unit,
      foodName: preCheckListing.title,
    });

    const reservation = await prisma.$transaction(async (tx) => {
      const listing = await tx.foodListing.findUnique({
        where: { id: listing_id },
      });

      if (!listing) {
        throw new Error("LISTING_NOT_FOUND");
      }
      if (listing.status !== "ACTIVE") {
        throw new Error("LISTING_NOT_ACTIVE");
      }
      if (listing.quantity_available < qty) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      const newQty = listing.quantity_available - qty;
      await tx.foodListing.update({
        where: { id: listing.id },
        data: {
          quantity_available: newQty,
          status: newQty === 0 ? "SOLD_OUT" : "ACTIVE",
        },
      });

      const qrToken = `ECO-${crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase()}-${Date.now().toString().slice(-4)}`;

      const co2ePreview = climatiqPreview.rescuedCo2eAvoidedKg;

      const totalPaid = Number((listing.discounted_price_inr * qty).toFixed(2));

      const autoRef =
        payment_ref?.trim() ||
        `${payment_method}-${Math.floor(100000000 + Math.random() * 899999999)}`;

      return tx.reservation.create({
        data: {
          listing_id: listing.id,
          consumer_id: user.id,
          vendor_id: listing.vendor_id,
          quantity: qty,
          total_paid_inr: totalPaid,
          qr_token: qrToken,
          status: "RESERVED",
          co2e_saved_kg: co2ePreview,
          payment_method,
          payment_status: "PAID",
          payment_ref: autoRef,
        },
        include: {
          listing: true,
          vendor: {
            include: {
              user: {
                select: {
                  address: true,
                  location_lat: true,
                  location_lng: true,
                },
              },
            },
          },
        },
      });
    });

    return NextResponse.json({ reservation }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "LISTING_NOT_FOUND") {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    if (msg === "LISTING_NOT_ACTIVE") {
      return NextResponse.json(
        { error: "This listing is no longer active." },
        { status: 400 }
      );
    }
    if (msg === "INSUFFICIENT_STOCK") {
      return NextResponse.json(
        { error: "Not enough surplus units remaining." },
        { status: 409 }
      );
    }
    console.error("Reservation POST error:", err);
    return NextResponse.json(
      { error: "Reservation failed." },
      { status: 500 }
    );
  }
}
