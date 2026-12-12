import {
  calculateCO2eAvoided,
  calculateTrashCarbonFootprint,
} from "./carbon";

const LANDFILL_ACTIVITY_ID =
  "waste_management-type_waste_treatment_food-disposal_method_landfill";

const CATEGORY_ACTIVITY_IDS: Record<string, { id: string; label: string }> = {
  Bakery: {
    id: "food-type_croissant",
    label: "Bakery & Pastries (CONCITO)",
  },
  Produce: {
    id: "consumer_goods-type_vegetables",
    label: "Fresh Produce & Greens (GEMIS)",
  },
  "Dairy/Café": {
    id: "food-type_plain_cake_chocolate_cake",
    label: "Café & Dairy Treats (CONCITO)",
  },
  "Prepared Meal": {
    id: "food-type_pizza_vegetables_or_pizza_4_seasons",
    label: "Prepared Veg Meals (Agribalyse)",
  },
};

const KEYWORD_ACTIVITY_RULES: Array<{
  keywords: string[];
  id: string;
  label: string;
}> = [
  {
    keywords: ["paneer", "cheese", "butter", "cheesecake"],
    id: "food-type_hard_cheese_emmental_type_cheese_reduced_fat",
    label: "Dairy / Cheese & Paneer (Agribalyse)",
  },
  {
    keywords: ["croissant", "brioche", "puff", "danish"],
    id: "food-type_croissant",
    label: "Croissant & Butter Pastry (CONCITO)",
  },
  {
    keywords: ["sourdough", "bread", "baguette", "loaf", "bun", "pav"],
    id: "food-type_bread_french_bread_baguette",
    label: "Artisan Bread & Loaves (Agribalyse)",
  },
  {
    keywords: ["muffin", "cake", "brownie", "donut", "cookie", "tiramisu"],
    id: "food-type_plain_cake_chocolate_cake",
    label: "Cakes & Café Bakery (CONCITO)",
  },
  {
    keywords: ["sandwich", "panini", "focaccia", "wrap", "roll", "burger", "tiffin"],
    id: "food-type_vegetarian_sandwiches",
    label: "Prepared Sandwiches & Wraps (WRAP)",
  },
  {
    keywords: ["pasta", "noodle", "spaghetti", "macaroni"],
    id: "food-type_pasta",
    label: "Pasta & Grain Meals (WRAP)",
  },
  {
    keywords: ["biryani", "pulao", "rice", "thali", "idli", "dosa", "salad", "quinoa", "pizza", "bowl"],
    id: "food-type_pizza_vegetables_or_pizza_4_seasons",
    label: "Cooked Veg Meals & Bowls (Agribalyse)",
  },
  {
    keywords: ["coffee", "latte", "cappuccino", "cold brew", "chai", "tea", "espresso"],
    id: "food-type_coffee_with_milk_or_white_coffee_or_cappuccino_instant_coffee_or_not_without_sugar_ready_to_drink",
    label: "Café Beverages (Agribalyse)",
  },
  {
    keywords: ["tomato", "spinach", "onion", "potato", "fruit", "apple", "banana", "orange", "mango", "produce", "veggie", "vegetable", "greens", "crate"],
    id: "consumer_goods-type_vegetables",
    label: "Fresh Fruits & Vegetables (GEMIS)",
  },
];

interface CachedFactor {
  co2ePerKg: number;
  source: string;
  activityName: string;
  expiresAt: number;
}

const factorCache = new Map<string, CachedFactor>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

function pickBestActivity(
  category: string,
  foodName?: string
): { id: string; label: string } {
  const text = (foodName || "").toLowerCase();
  if (text) {
    for (const rule of KEYWORD_ACTIVITY_RULES) {
      if (rule.keywords.some((kw) => text.includes(kw))) {
        return { id: rule.id, label: rule.label };
      }
    }
  }

  const lowerCat = category.trim().toLowerCase();
  if (lowerCat.includes("bakery") || lowerCat.includes("grain")) {
    return CATEGORY_ACTIVITY_IDS.Bakery;
  }
  if (
    lowerCat.includes("produce") ||
    lowerCat.includes("fruit") ||
    lowerCat.includes("veg")
  ) {
    return CATEGORY_ACTIVITY_IDS.Produce;
  }
  if (
    lowerCat.includes("dairy") ||
    lowerCat.includes("caf") ||
    lowerCat.includes("beverage")
  ) {
    return CATEGORY_ACTIVITY_IDS["Dairy/Café"];
  }
  return CATEGORY_ACTIVITY_IDS["Prepared Meal"];
}

function roundNearby(val: number): number {
  if (val <= 0) return 0;
  return Number(val.toFixed(1));
}

function buildRange(val: number): { min: number; max: number; label: string } {
  const min = Number(Math.max(0.1, val * 0.85).toFixed(1));
  const max = Number(Math.max(min + 0.1, val * 1.15).toFixed(1));
  return { min, max, label: `~${min}–${max} kg CO₂e` };
}

async function fetchBatchPerKgFactors(
  activityIds: string[],
  apiKey: string
): Promise<Record<string, CachedFactor>> {
  const now = Date.now();
  const result: Record<string, CachedFactor> = {};
  const missing: string[] = [];

  for (const id of activityIds) {
    const cached = factorCache.get(id);
    if (cached && cached.expiresAt > now) {
      result[id] = cached;
    } else if (!missing.includes(id)) {
      missing.push(id);
    }
  }

  if (missing.length === 0) return result;

  const response = await fetch("https://api.climatiq.io/data/v1/estimate/batch", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(
      missing.map((id) => ({
        emission_factor: { activity_id: id, data_version: "^21" },
        parameters: { weight: 1, weight_unit: "kg" },
      }))
    ),
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Climatiq HTTP ${response.status}`);
  }

  const data = await response.json();
  const items = Array.isArray(data?.results) ? data.results : [];

  missing.forEach((id, idx) => {
    const item = items[idx];
    if (item && typeof item.co2e === "number") {
      const entry: CachedFactor = {
        co2ePerKg: Number(item.co2e),
        source: String(item.emission_factor?.source || "Climatiq"),
        activityName: String(item.emission_factor?.name || id),
        expiresAt: now + CACHE_TTL_MS,
      };
      factorCache.set(id, entry);
      result[id] = entry;
    }
  });

  return result;
}

export interface ClimatiqEstimateResult {
  embodiedCo2eKg: number;
  landfillCo2eKg: number;
  totalTrashCo2eKg: number;
  rescuedCo2eAvoidedKg: number;
  rangeMinKg: number;
  rangeMaxKg: number;
  rangeLabel: string;
  carKmEquivalent: number;
  climatiqUsed: boolean;
  attribution: string;
}

/**
 * Computes realistic nearby food production + landfill trash CO2e estimates
 * using Climatiq LCA datasets (with local IPCC/WRAP fallback), rounded cleanly
 * to approximate 0.1 kg values and accompanied by an uncertainty range.
 */
export async function estimateFoodAndTrashCO2eWithClimatiq(params: {
  category: string;
  weightKg: number;
  foodName?: string;
}): Promise<ClimatiqEstimateResult> {
  const safeWeight = Math.max(0.05, params.weightKg);
  const apiKey = process.env.CLIMATIQ_API_KEY?.trim();

  if (apiKey) {
    try {
      const picked = pickBestActivity(params.category, params.foodName);
      const factors = await fetchBatchPerKgFactors(
        [picked.id, LANDFILL_ACTIVITY_ID],
        apiKey
      );

      const foodFactor = factors[picked.id];
      const landfillFactor = factors[LANDFILL_ACTIVITY_ID];

      if (foodFactor && landfillFactor) {
        const rawEmbodied = foodFactor.co2ePerKg * safeWeight;
        const rawLandfill = landfillFactor.co2ePerKg * safeWeight;
        const rawTotal = rawEmbodied + rawLandfill;

        const totalTrashCo2eKg = roundNearby(rawTotal);
        const embodiedCo2eKg = roundNearby(rawEmbodied);
        const landfillCo2eKg = roundNearby(rawLandfill);
        const range = buildRange(rawTotal);

        return {
          embodiedCo2eKg,
          landfillCo2eKg,
          totalTrashCo2eKg,
          rescuedCo2eAvoidedKg: totalTrashCo2eKg,
          rangeMinKg: range.min,
          rangeMaxKg: range.max,
          rangeLabel: range.label,
          carKmEquivalent: Math.max(1, Math.round(totalTrashCo2eKg / 0.12)),
          climatiqUsed: true,
          attribution: `Climatiq LCA • ${picked.label} + Landfill (AusLCI)`,
        };
      }
    } catch (err) {
      console.warn("Climatiq fallback triggered:", err);
    }
  }

  const fallbackTrash = calculateTrashCarbonFootprint(
    params.category,
    safeWeight
  );
  const rescued = roundNearby(
    Math.max(
      fallbackTrash.totalTrashCo2eKg,
      calculateCO2eAvoided(params.category, safeWeight)
    )
  );
  const range = buildRange(rescued);
  return {
    embodiedCo2eKg: roundNearby(fallbackTrash.embodiedCo2eKg),
    landfillCo2eKg: roundNearby(fallbackTrash.landfillMethaneCo2eKg),
    totalTrashCo2eKg: rescued,
    rescuedCo2eAvoidedKg: rescued,
    rangeMinKg: range.min,
    rangeMaxKg: range.max,
    rangeLabel: range.label,
    carKmEquivalent: Math.max(1, Math.round(rescued / 0.12)),
    climatiqUsed: false,
    attribution: "Est. IPCC / WRAP Food-Waste Range",
  };
}
