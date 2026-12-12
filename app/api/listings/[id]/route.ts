import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { calculateOrderCO2eAvoided, calculateSmartGreenDrop } from "@/lib/carbon";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const listing = await prisma.foodListing.findUnique({
      where: { id },
      include: { vendor: true },
    });

    if (!listing) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    const body = await req.json();
    const { action, discount_percent, status } = body as {
      action?: "APPLY_SMART_DROP" | "ROUTE_TO_NGO" | "RESTORE_ACTIVE" | "NGO_CLAIM";
      discount_percent?: number;
      status?: string;
    };

    // NGO partner claiming a routed surplus batch
    if (action === "NGO_CLAIM") {
      if (user.role !== "NGO_PARTNER") {
        return NextResponse.json(
          { error: "Only NGO Partners can claim routed surplus." },
          { status: 403 }
        );
      }
      if (listing.status !== "ROUTED_TO_NGO" || listing.quantity_available <= 0) {
        return NextResponse.json(
          { error: "Listing is no longer available for NGO claim." },
          { status: 400 }
        );
      }

      const qty = listing.quantity_available;
      const co2 = calculateOrderCO2eAvoided(
        listing.category,
        qty,
        listing.estimated_weight_kg_per_unit
      );
      const weightKg = Number(
        (qty * listing.estimated_weight_kg_per_unit).toFixed(2)
      );

      const result = await prisma.$transaction(async (tx) => {
        const updated = await tx.foodListing.update({
          where: { id: listing.id },
          data: {
            quantity_available: 0,
            status: "SOLD_OUT",
          },
        });

        const reservation = await tx.reservation.create({
          data: {
            listing_id: listing.id,
            consumer_id: user.id,
            vendor_id: listing.vendor_id,
            quantity: qty,
            total_paid_inr: 0,
            qr_token: `ECO-NGO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
            status: "PICKED_UP",
            co2e_saved_kg: co2,
            payment_method: "NGO_DONATION",
            picked_up_at: new Date(),
          },
        });

        await tx.impactLog.create({
          data: {
            reservation_id: reservation.id,
            consumer_id: user.id,
            vendor_id: listing.vendor_id,
            meals_rescued: qty,
            food_weight_kg: weightKg,
            co2e_avoided_kg: co2,
          },
        });

        await tx.vendorProfile.update({
          where: { id: listing.vendor_id },
          data: { total_co2e_saved_kg: { increment: co2 } },
        });

        return { updated, reservation, co2 };
      });

      return NextResponse.json(result);
    }

    // Vendor modifications
    if (user.role !== "VENDOR" || user.vendorProfile?.id !== listing.vendor_id) {
      return NextResponse.json(
        { error: "You can only manage your own listings." },
        { status: 403 }
      );
    }

    if (action === "APPLY_SMART_DROP") {
      const drop = calculateSmartGreenDrop({
        pickupWindowEnd: listing.pickup_window_end,
        quantityAvailable: listing.quantity_available,
        quantityTotal: listing.quantity_total,
        originalPriceInr: listing.original_price_inr,
      });
      const pct = discount_percent ?? drop.recommendedDiscountPercent;
      const newPrice = Math.max(
        10,
        Math.round(listing.original_price_inr * (1 - pct / 100))
      );

      const updated = await prisma.foodListing.update({
        where: { id },
        data: {
          discount_percent: pct,
          discounted_price_inr: newPrice,
        },
      });
      return NextResponse.json({ listing: updated, smartGreenDrop: drop });
    }

    if (action === "ROUTE_TO_NGO" || status === "ROUTED_TO_NGO") {
      const updated = await prisma.foodListing.update({
        where: { id },
        data: {
          status: "ROUTED_TO_NGO",
          discounted_price_inr: 0,
          discount_percent: 100,
        },
      });
      return NextResponse.json({ listing: updated });
    }

    if (action === "RESTORE_ACTIVE" || status === "ACTIVE") {
      const restoredPrice = Math.round(listing.original_price_inr * 0.5);
      const updated = await prisma.foodListing.update({
        where: { id },
        data: {
          status: listing.quantity_available > 0 ? "ACTIVE" : "SOLD_OUT",
          discounted_price_inr:
            listing.discounted_price_inr === 0
              ? restoredPrice
              : listing.discounted_price_inr,
          discount_percent:
            listing.discount_percent === 100 ? 50 : listing.discount_percent,
        },
      });
      return NextResponse.json({ listing: updated });
    }

    return NextResponse.json({ error: "No valid action specified." }, { status: 400 });
  } catch (err) {
    console.error("Listing PATCH error:", err);
    return NextResponse.json(
      { error: "Failed to update listing." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "VENDOR" || !user.vendorProfile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    const { id } = await context.params;
    const listing = await prisma.foodListing.findUnique({ where: { id } });
    if (!listing || listing.vendor_id !== user.vendorProfile.id) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    await prisma.foodListing.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Listing DELETE error:", err);
    return NextResponse.json(
      { error: "Failed to delete listing." },
      { status: 500 }
    );
  }
}
