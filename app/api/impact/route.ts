import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import {
  calculateCreditPoints,
  calculateTrashCarbonFootprint,
  getConsumerBadges,
  getSupplierBadges,
} from "@/lib/carbon";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();

    const [impactAgg, vendorAgg, activeListingsCount, recentLogs] =
      await Promise.all([
        prisma.impactLog.aggregate({
          _sum: {
            meals_rescued: true,
            food_weight_kg: true,
            co2e_avoided_kg: true,
          },
          _count: { id: true },
        }),
        prisma.vendorProfile.aggregate({
          _sum: {
            total_revenue_recovered: true,
            total_co2e_saved_kg: true,
          },
          _count: { id: true },
        }),
        prisma.foodListing.count({
          where: { status: "ACTIVE", quantity_available: { gt: 0 } },
        }),
        prisma.impactLog.findMany({
          take: 6,
          orderBy: { recorded_at: "desc" },
          include: {
            vendor: { select: { business_name: true, business_type: true } },
            reservation: {
              select: {
                total_paid_inr: true,
                listing: { select: { title: true, category: true } },
              },
            },
          },
        }),
      ]);

    let personal = null;
    let supplierImpact = null;

    if (user) {
      const [personalAgg, completedRes, allConsumerRes] = await Promise.all([
        prisma.impactLog.aggregate({
          where: { consumer_id: user.id },
          _sum: {
            meals_rescued: true,
            food_weight_kg: true,
            co2e_avoided_kg: true,
          },
        }),
        prisma.reservation.findMany({
          where: { consumer_id: user.id, status: "PICKED_UP" },
          include: {
            listing: { select: { original_price_inr: true, category: true } },
          },
          orderBy: { picked_up_at: "desc" },
        }),
        prisma.reservation.findMany({
          where: { consumer_id: user.id },
          include: {
            listing: {
              select: { category: true, estimated_weight_kg_per_unit: true },
            },
          },
        }),
      ]);

      const mealsRescued = personalAgg._sum.meals_rescued ?? 0;
      const foodDivertedKg = Number(
        (personalAgg._sum.food_weight_kg ?? 0).toFixed(2)
      );
      const co2eAvoidedKg = Number(
        (personalAgg._sum.co2e_avoided_kg ?? 0).toFixed(2)
      );

      const moneySavedInr = completedRes.reduce(
        (
          acc: number,
          r: {
            quantity: number;
            total_paid_inr: number;
            listing: { original_price_inr: number; category: string };
          }
        ) => {
          const origTotal = r.listing.original_price_inr * r.quantity;
          return acc + Math.max(0, origTotal - r.total_paid_inr);
        },
        0
      );

      const byCategory: Record<string, number> = {
        Bakery: 0,
        "Prepared Meal": 0,
        Produce: 0,
        "Dairy/Café": 0,
      };
      for (const r of completedRes) {
        const cat = r.listing.category;
        byCategory[cat] = Number(
          ((byCategory[cat] ?? 0) + r.co2e_saved_kg).toFixed(2)
        );
      }

      // Calculate consumer's potential trash CO2e across orders & monthly baseline (25 kg)
      const consumerTrashPreventedKg = completedRes.reduce(
        (acc: number, r) => {
          const t = calculateTrashCarbonFootprint(
            r.listing.category,
            r.quantity * r.listing.estimated_weight_kg_per_unit
          );
          return acc + t.totalTrashCo2eKg;
        },
        0
      );
      const totalOrdersTrashCo2eKg = allConsumerRes.reduce(
        (acc: number, r) => {
          const t = calculateTrashCarbonFootprint(
            r.listing.category,
            r.quantity * r.listing.estimated_weight_kg_per_unit
          );
          return acc + t.totalTrashCo2eKg;
        },
        0
      );

      const baselineKg = Math.max(25, totalOrdersTrashCo2eKg);
      const carbonReductionPercent =
        mealsRescued === 0
          ? 0
          : Math.min(
              100,
              Number(((consumerTrashPreventedKg / baselineKg) * 100).toFixed(1))
            );
      const creditPoints = calculateCreditPoints(mealsRescued, co2eAvoidedKg);
      const badges = getConsumerBadges(creditPoints, carbonReductionPercent);

      personal = {
        mealsRescued,
        foodDivertedKg,
        co2eAvoidedKg,
        trashFootprintPreventedKg: Number(consumerTrashPreventedKg.toFixed(2)),
        carbonReductionPercent,
        creditPoints,
        badges,
        moneySavedInr: Math.round(moneySavedInr),
        pickupsCount: completedRes.length,
        byCategory,
      };

      if (user.role === "VENDOR" && user.vendorProfile) {
        const vendorListings = await prisma.foodListing.findMany({
          where: { vendor_id: user.vendorProfile.id },
        });
        const remainingTrashCo2eKg = vendorListings.reduce((acc, l) => {
          if (l.status === "ACTIVE" || l.status === "EXPIRED") {
            const t = calculateTrashCarbonFootprint(
              l.category,
              l.quantity_available * l.estimated_weight_kg_per_unit
            );
            return acc + t.totalTrashCo2eKg;
          }
          return acc;
        }, 0);

        const savedCo2 = Number(
          (user.vendorProfile.total_co2e_saved_kg ?? 0).toFixed(2)
        );
        const totalPotentialCo2eKg = Number(
          (savedCo2 + remainingTrashCo2eKg).toFixed(2)
        );
        const vendorReductionPercent =
          totalPotentialCo2eKg <= 0
            ? 0
            : Math.min(
                100,
                Number(((savedCo2 / totalPotentialCo2eKg) * 100).toFixed(1))
              );

        supplierImpact = {
          totalCo2eSavedKg: savedCo2,
          remainingTrashCo2eKg: Number(remainingTrashCo2eKg.toFixed(2)),
          totalPotentialCo2eKg,
          carbonReductionPercent: vendorReductionPercent,
          revenueRecoveredInr: Math.round(
            user.vendorProfile.total_revenue_recovered ?? 0
          ),
          badges: getSupplierBadges(vendorReductionPercent, savedCo2),
        };
      }
    }

    return NextResponse.json({
      platform: {
        mealsRescued: impactAgg._sum.meals_rescued ?? 0,
        foodDivertedKg: Number((impactAgg._sum.food_weight_kg ?? 0).toFixed(2)),
        co2eAvoidedKg: Number((impactAgg._sum.co2e_avoided_kg ?? 0).toFixed(2)),
        vendorRevenueRecoveredInr: Math.round(
          vendorAgg._sum.total_revenue_recovered ?? 0
        ),
        verifiedVendorsCount: vendorAgg._count.id,
        activeListingsCount,
        totalPickups: impactAgg._count.id,
      },
      recentLogs,
      personal,
      supplierImpact,
    });
  } catch (err) {
    console.error("Impact fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load impact metrics." },
      { status: 500 }
    );
  }
}
