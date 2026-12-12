export type FoodCategory =
  | "Bakery"
  | "Prepared Meal"
  | "Produce"
  | "Dairy/Café";

export const EMISSION_FACTORS: Record<FoodCategory, number> = {
  Bakery: 1.4,
  Produce: 1.1,
  "Dairy/Café": 2.8,
  "Prepared Meal": 2.5,
};

/**
 * Normalizes arbitrary category labels to one of the 4 canonical categories
 * and returns the category-specific emission factor (kg CO2e per kg food).
 */
export function getEmissionFactor(category: string): number {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes("bakery") || normalized.includes("grain")) {
    return EMISSION_FACTORS.Bakery;
  }
  if (normalized.includes("produce") || normalized.includes("fruit") || normalized.includes("veg")) {
    return EMISSION_FACTORS.Produce;
  }
  if (normalized.includes("dairy") || normalized.includes("caf") || normalized.includes("beverage")) {
    return EMISSION_FACTORS["Dairy/Café"];
  }
  return EMISSION_FACTORS["Prepared Meal"];
}

/**
 * Core Carbon Impact Calculation Formula:
 * CO2e_avoided = weightKg * emission_factor
 * When calculating for a pickup, pass (quantity_picked_up * unit_weight_kg) as weightKg,
 * or use calculateOrderCO2eAvoided(category, quantity, unitWeightKg).
 */
export function calculateCO2eAvoided(category: string, weightKg: number): number {
  const factor = getEmissionFactor(category);
  const safeWeight = Math.max(0, weightKg);
  return Number((safeWeight * factor).toFixed(2));
}

export function calculateOrderCO2eAvoided(
  category: string,
  quantityPickedUp: number,
  unitWeightKg: number
): number {
  return calculateCO2eAvoided(category, quantityPickedUp * unitWeightKg);
}

/**
 * Estimates total CO2e emitted if food is thrown into the trash (landfill):
 * embodied food production emissions + anaerobic landfill methane (CH4) penalty.
 */
export function calculateTrashCarbonFootprint(
  category: string,
  weightKg: number
): {
  embodiedCo2eKg: number;
  landfillMethaneCo2eKg: number;
  totalTrashCo2eKg: number;
} {
  const embodied = calculateCO2eAvoided(category, weightKg);
  const methanePenaltyFactor =
    category.toLowerCase().includes("produce") ? 0.25 : 0.35;
  const landfillMethaneCo2eKg = Number((embodied * methanePenaltyFactor).toFixed(2));
  return {
    embodiedCo2eKg: embodied,
    landfillMethaneCo2eKg,
    totalTrashCo2eKg: Number((embodied + landfillMethaneCo2eKg).toFixed(2)),
  };
}

export function calculateCreditPoints(
  mealsRescued: number,
  co2eAvoidedKg: number
): number {
  return Math.max(0, Math.round(mealsRescued * 50 + co2eAvoidedKg * 25));
}

export interface SustainabilityBadge {
  id: string;
  title: string;
  tier: "BRONZE" | "SILVER" | "GOLD" | "PLATINUM" | "EMERALD";
  description: string;
  requirementLabel: string;
  unlocked: boolean;
  progressPercent: number;
}

export function getConsumerBadges(
  creditPoints: number,
  carbonReductionPercent: number
): SustainabilityBadge[] {
  const specs = [
    {
      id: "eco-starter",
      title: "Eco Starter",
      tier: "BRONZE" as const,
      description: "Completed your first surplus food rescue.",
      requirementLabel: "50+ Credits or 10%+ CO₂e reduced",
      ptsTarget: 50,
      pctTarget: 10,
    },
    {
      id: "green-saver",
      title: "Green Saver",
      tier: "SILVER" as const,
      description: "Actively diverting neighborhood food from landfill.",
      requirementLabel: "250+ Credits or 30%+ CO₂e reduced",
      ptsTarget: 250,
      pctTarget: 30,
    },
    {
      id: "carbon-guardian",
      title: "Carbon Guardian",
      tier: "GOLD" as const,
      description: "Eliminated over half of your potential food-waste footprint.",
      requirementLabel: "600+ Credits or 50%+ CO₂e reduced",
      ptsTarget: 600,
      pctTarget: 50,
    },
    {
      id: "climate-hero",
      title: "Climate Hero",
      tier: "PLATINUM" as const,
      description: "Top sustainability leader across Bengaluru.",
      requirementLabel: "1,000+ Credits or 75%+ CO₂e reduced",
      ptsTarget: 1000,
      pctTarget: 75,
    },
    {
      id: "zero-waste-legend",
      title: "Zero-Waste Legend",
      tier: "EMERALD" as const,
      description: "Achieved near-complete circular meal rescue.",
      requirementLabel: "1,800+ Credits or 90%+ CO₂e reduced",
      ptsTarget: 1800,
      pctTarget: 90,
    },
  ];

  return specs.map((s) => {
    const unlocked =
      creditPoints >= s.ptsTarget || carbonReductionPercent >= s.pctTarget;
    const ptsProg = Math.min(100, Math.round((creditPoints / s.ptsTarget) * 100));
    const pctProg = Math.min(
      100,
      Math.round((carbonReductionPercent / s.pctTarget) * 100)
    );
    return {
      id: s.id,
      title: s.title,
      tier: s.tier,
      description: s.description,
      requirementLabel: s.requirementLabel,
      unlocked,
      progressPercent: unlocked ? 100 : Math.max(ptsProg, pctProg),
    };
  });
}

export function getSupplierBadges(
  carbonReductionPercent: number,
  totalCo2eSavedKg: number
): SustainabilityBadge[] {
  const specs = [
    {
      id: "surplus-starter",
      title: "Surplus Starter",
      tier: "BRONZE" as const,
      description: "Began rescuing end-of-day surplus instead of trashing it.",
      requirementLabel: "15%+ CO₂e reduced",
      pctTarget: 15,
    },
    {
      id: "waste-warrior",
      title: "Waste Warrior",
      tier: "SILVER" as const,
      description: "Diverted 35%+ of potential landfill trash emissions.",
      requirementLabel: "35%+ CO₂e reduced",
      pctTarget: 35,
    },
    {
      id: "green-kitchen",
      title: "Green Kitchen Champion",
      tier: "GOLD" as const,
      description: "Cut surplus food carbon footprint by more than half.",
      requirementLabel: "55%+ CO₂e reduced",
      pctTarget: 55,
    },
    {
      id: "zero-landfill-leader",
      title: "Zero-Landfill Leader",
      tier: "PLATINUM" as const,
      description: "Industry-leading surplus recovery & NGO fallback.",
      requirementLabel: "75%+ CO₂e reduced",
      pctTarget: 75,
    },
    {
      id: "net-zero-pioneer",
      title: "Net-Zero Pioneer",
      tier: "EMERALD" as const,
      description: "Virtually zero edible food sent to the trash.",
      requirementLabel: "90%+ CO₂e reduced (50+ kg saved)",
      pctTarget: 90,
    },
  ];

  return specs.map((s) => {
    const extraMet = s.id === "net-zero-pioneer" ? totalCo2eSavedKg >= 50 : true;
    const unlocked = carbonReductionPercent >= s.pctTarget && extraMet;
    const prog = Math.min(
      100,
      Math.round((carbonReductionPercent / s.pctTarget) * 100)
    );
    return {
      id: s.id,
      title: s.title,
      tier: s.tier,
      description: s.description,
      requirementLabel: s.requirementLabel,
      unlocked,
      progressPercent: unlocked ? 100 : prog,
    };
  });
}

/**
 * Smart Green Drop (Dynamic Discount Engine):
 * Suggests a discount percentage between 30% and 70% based on time remaining
 * until pickup deadline and remaining stock quantity.
 */
export function calculateSmartGreenDrop(params: {
  pickupWindowEnd: Date | string;
  quantityAvailable: number;
  quantityTotal?: number;
  originalPriceInr: number;
}): {
  recommendedDiscountPercent: number;
  suggestedPriceInr: number;
  urgencyLevel: "HIGH" | "MEDIUM" | "STANDARD";
  reason: string;
} {
  const end = new Date(params.pickupWindowEnd).getTime();
  const now = Date.now();
  const hoursRemaining = Math.max(0, (end - now) / (1000 * 60 * 60));

  let discount = 35;
  let urgencyLevel: "HIGH" | "MEDIUM" | "STANDARD" = "STANDARD";
  const reasons: string[] = [];

  // Time urgency factor
  if (hoursRemaining <= 1.2) {
    discount += 25;
    urgencyLevel = "HIGH";
    reasons.push("Less than 75 mins left in pickup window");
  } else if (hoursRemaining <= 2.5) {
    discount += 15;
    urgencyLevel = "MEDIUM";
    reasons.push("Pickup deadline approaching within 2.5 hours");
  } else {
    discount += 5;
    reasons.push("Standard surplus rescue window");
  }

  // Stock pressure factor
  const total = Math.max(1, params.quantityTotal ?? params.quantityAvailable);
  const stockRatio = params.quantityAvailable / total;
  if (params.quantityAvailable >= 6 || stockRatio >= 0.75) {
    discount += 10;
    reasons.push(`High stock remaining (${params.quantityAvailable} units)`);
  } else if (params.quantityAvailable >= 3) {
    discount += 5;
    reasons.push(`Moderate stock (${params.quantityAvailable} units)`);
  }

  const clamped = Math.min(70, Math.max(30, Math.round(discount / 5) * 5));
  const suggestedPriceInr = Math.max(
    10,
    Math.round(params.originalPriceInr * (1 - clamped / 100))
  );

  return {
    recommendedDiscountPercent: clamped,
    suggestedPriceInr,
    urgencyLevel,
    reason: reasons.join(" • "),
  };
}

/**
 * Haversine distance in kilometers between two lat/lng coordinates.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}
