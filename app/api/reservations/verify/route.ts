import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { estimateFoodAndTrashCO2eWithClimatiq } from "@/lib/climatiq";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    if (!user || user.role !== "VENDOR" || !user.vendorProfile) {
      return NextResponse.json(
        { error: "Vendor login required to verify QR pickups." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const rawToken = String(body.qr_token || "").trim();
    if (!rawToken) {
      return NextResponse.json(
        { error: "QR token is required." },
        { status: 400 }
      );
    }

    // Support both raw token string and JSON QR payload if scanned
    let qrToken = rawToken;
    if (rawToken.startsWith("{")) {
      try {
        const parsed = JSON.parse(rawToken);
        if (parsed.qr_token) qrToken = String(parsed.qr_token).trim();
      } catch {
        // use rawToken
      }
    }

    const reservation = await prisma.reservation.findUnique({
      where: { qr_token: qrToken },
      include: {
        listing: true,
        consumer: { select: { id: true, name: true, email: true } },
        vendor: true,
      },
    });

    if (!reservation) {
      return NextResponse.json(
        { error: `Invalid QR token "${qrToken}". No matching reservation found.` },
        { status: 404 }
      );
    }

    if (reservation.vendor_id !== user.vendorProfile.id) {
      return NextResponse.json(
        {
          error: `This QR pass belongs to ${reservation.vendor.business_name}. Please switch to that vendor account to verify.`,
        },
        { status: 403 }
      );
    }

    if (reservation.status === "PICKED_UP") {
      return NextResponse.json(
        {
          error: "This QR pass has already been scanned and marked PICKED_UP.",
          reservation,
        },
        { status: 409 }
      );
    }

    if (reservation.status === "CANCELLED") {
      return NextResponse.json(
        { error: "This reservation was cancelled and cannot be picked up." },
        { status: 400 }
      );
    }

    const weightKg = Number(
      (
        reservation.quantity * reservation.listing.estimated_weight_kg_per_unit
      ).toFixed(2)
    );
    const climatiq = await estimateFoodAndTrashCO2eWithClimatiq({
      category: reservation.listing.category,
      weightKg,
      foodName: reservation.listing.title,
    });
    const co2eAvoided = climatiq.rescuedCo2eAvoidedKg;

    const verified = await prisma.$transaction(async (tx) => {
      const updatedReservation = await tx.reservation.update({
        where: { id: reservation.id },
        data: {
          status: "PICKED_UP",
          picked_up_at: new Date(),
          co2e_saved_kg: co2eAvoided,
        },
        include: {
          listing: true,
          consumer: { select: { id: true, name: true, email: true } },
        },
      });

      const impactLog = await tx.impactLog.create({
        data: {
          reservation_id: reservation.id,
          consumer_id: reservation.consumer_id,
          vendor_id: reservation.vendor_id,
          meals_rescued: reservation.quantity,
          food_weight_kg: weightKg,
          co2e_avoided_kg: co2eAvoided,
        },
      });

      const updatedVendor = await tx.vendorProfile.update({
        where: { id: reservation.vendor_id },
        data: {
          total_revenue_recovered: { increment: reservation.total_paid_inr },
          total_co2e_saved_kg: { increment: co2eAvoided },
        },
      });

      return { updatedReservation, impactLog, updatedVendor };
    });

    return NextResponse.json({
      message: "Pickup verified! Carbon impact recorded.",
      reservation: verified.updatedReservation,
      impactLog: verified.impactLog,
      vendorStats: verified.updatedVendor,
      carbonAttribution: climatiq.attribution,
    });
  } catch (err) {
    console.error("QR verify error:", err);
    return NextResponse.json(
      { error: "Failed to verify QR token." },
      { status: 500 }
    );
  }
}
