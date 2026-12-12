import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import {
  calculateCO2eAvoided,
  calculateTrashCarbonFootprint,
} from "@/lib/carbon";
import { estimateFoodAndTrashCO2eWithClimatiq } from "@/lib/climatiq";

interface AIAnalysisResult {
  title: string;
  description: string;
  category: "Bakery" | "Prepared Meal" | "Produce" | "Dairy/Café";
  detectedItems: string[];
  suggestedQuantity: number;
  estimatedWeightKgPerUnit: number;
  suggestedOriginalPriceInr: number;
  dietaryTags: string;
  estimatedCo2ePerUnitKg: number;
  trashFootprintPerUnitKg: number;
  landfillMethaneCo2eKg: number;
  trashFootprintTotalKg: number;
  carbonReductionIfRescuedPercent: number;
  carbonBreakdownReason: string;
  co2eRangeLabel: string;
  carKmEquivalent: number;
  carbonAttribution: string;
  climatiqUsed: boolean;
  source: "gemini" | "trained-matcher";
  warning?: string;
}

const VALID_CATEGORIES = [
  "Bakery",
  "Prepared Meal",
  "Produce",
  "Dairy/Café",
] as const;

function normalizeCategory(
  raw: string
): "Bakery" | "Prepared Meal" | "Produce" | "Dairy/Café" {
  const lower = (raw || "").toLowerCase();
  if (
    lower.includes("dairy") ||
    lower.includes("caf") ||
    lower.includes("beverage")
  ) {
    return "Dairy/Café";
  }
  if (
    lower.includes("produce") ||
    lower.includes("fruit") ||
    lower.includes("veg")
  ) {
    return "Produce";
  }
  if (
    lower.includes("bakery") ||
    lower.includes("bread") ||
    lower.includes("grain")
  ) {
    return "Bakery";
  }
  return "Prepared Meal";
}

function runTrainedMatcher(
  foodName: string,
  hintText: string,
  fileName: string,
  presetKey: string | undefined,
  examples: Array<{
    food_name: string;
    category: string;
    keywords: string;
    estimated_weight_kg: number;
    typical_price_inr: number;
    dietary_tags: string;
  }>,
  warning?: string
): AIAnalysisResult {
  const query = `${foodName || ""} ${presetKey || ""} ${fileName || ""} ${
    hintText || ""
  }`.toLowerCase();

  let best = examples[0];
  let bestScore = -1;

  for (const ex of examples) {
    const kws = ex.keywords
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    let score = 0;
    for (const kw of kws) {
      if (query.includes(kw)) score += 3;
    }
    if (query.includes(ex.category.toLowerCase())) score += 1;
    if (presetKey === "cafe" && ex.category === "Dairy/Café") score += 2;
    if (presetKey === "produce" && ex.category === "Produce") score += 2;
    if (presetKey === "meal" && ex.category === "Prepared Meal") score += 2;
    if (presetKey === "bakery" && ex.category === "Bakery") score += 2;

    if (score > bestScore) {
      bestScore = score;
      best = ex;
    }
  }

  if (bestScore <= 0 && presetKey) {
    const presetCatMap: Record<string, string> = {
      cafe: "Dairy/Café",
      produce: "Produce",
      meal: "Prepared Meal",
      bakery: "Bakery",
    };
    const targetCat = presetCatMap[presetKey];
    const match = examples.find((e) => e.category === targetCat);
    if (match) best = match;
  }

  const category = normalizeCategory(best?.category || "Prepared Meal");
  const title = foodName.trim()
    ? foodName.trim()
    : best?.food_name || "Fresh Surplus Rescue Box";
  const weight = best?.estimated_weight_kg || 0.8;
  const price = best?.typical_price_inr || 320;
  const tags = best?.dietary_tags || "Veg";
  const qty = 5;

  const trash = calculateTrashCarbonFootprint(category, weight);
  const rescuedCo2 = calculateCO2eAvoided(category, weight);
  const reductionPct = Math.round(
    (trash.totalTrashCo2eKg / Math.max(0.1, trash.totalTrashCo2eKg)) * 100
  );

  const detectedItems = title
    .replace(/.*:\s*/, "")
    .split(/,|&|\+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  return {
    title,
    description: `Fresh ${category.toLowerCase()} surplus (${title}) packed safely for same-day local pickup in Bengaluru.`,
    category,
    detectedItems: detectedItems.length ? detectedItems : [title],
    suggestedQuantity: qty,
    estimatedWeightKgPerUnit: weight,
    suggestedOriginalPriceInr: price,
    dietaryTags: tags,
    estimatedCo2ePerUnitKg: rescuedCo2,
    trashFootprintPerUnitKg: trash.totalTrashCo2eKg,
    landfillMethaneCo2eKg: trash.landfillMethaneCo2eKg,
    trashFootprintTotalKg: Number((trash.totalTrashCo2eKg * qty).toFixed(2)),
    carbonReductionIfRescuedPercent: reductionPct,
    carbonBreakdownReason: `If thrown in the trash, ~${weight} kg of ${category.toLowerCase()} emits ~${trash.embodiedCo2eKg} kg CO₂e wasted food production + ~${trash.landfillMethaneCo2eKg} kg CO₂e landfill methane.`,
    co2eRangeLabel: `~${Number((trash.totalTrashCo2eKg * 0.85).toFixed(1))}–${Number(
      (trash.totalTrashCo2eKg * 1.15).toFixed(1)
    )} kg CO₂e`,
    carKmEquivalent: Math.max(1, Math.round(trash.totalTrashCo2eKg / 0.12)),
    carbonAttribution: "Est. IPCC / WRAP Food-Waste Range",
    climatiqUsed: false,
    source: "trained-matcher",
    ...(warning ? { warning } : {}),
  };
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const examples = await prisma.aiTrainingExample.findMany();

    const body = await req.json();
    const {
      imageBase64,
      mimeType = "image/jpeg",
      foodName = "",
      hintText = "",
      fileName = "",
      presetKey,
    } = body as {
      imageBase64?: string;
      mimeType?: string;
      foodName?: string;
      hintText?: string;
      fileName?: string;
      presetKey?: string;
    };

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const hasRasterImage = Boolean(
      imageBase64 && !imageBase64.startsWith("data:image/svg")
    );
    const combinedHint = [foodName.trim(), hintText.trim()]
      .filter(Boolean)
      .join(" — ");

    let geminiWarning: string | undefined;

    if (apiKey && (hasRasterImage || combinedHint.length > 0)) {
      try {
        const mimeMatch = imageBase64?.match(
          /^data:(image\/[a-zA-Z0-9+.-]+);base64,/
        );
        const resolvedMime = mimeMatch?.[1] || mimeType;
        const cleanBase64 = imageBase64?.includes(",")
          ? imageBase64.split(",")[1]
          : imageBase64;

        const trainingLines = examples
          .slice(0, 20)
          .map(
            (ex) =>
              `- ${ex.food_name} -> category: "${ex.category}", ~${ex.estimated_weight_kg} kg, ~₹${ex.typical_price_inr}`
          )
          .join("\n");

        const systemInstructionText = `You are EcoBite's hyper-accurate surplus food vision & landfill carbon footprint AI analyst in Bengaluru, India.
CRITICAL RULES:
1. Carefully inspect the ACTUAL food items, café drinks, fruits, vegetables, groceries, or meals in the image${
          foodName.trim() ? ` (the supplier specified food name: "${foodName.trim()}")` : ""
        }.
2. NEVER hallucinate croissants or bakery boxes if the image shows coffee, café items, groceries, vegetables, fruits, dairy, biryani, dosa, or cooked meals.
3. Classify into ONE exact category from:
   - "Bakery" (breads, croissants, puffs, buns, rusks, cookies, cakes, donuts, dry grains/oats/pasta)
   - "Dairy/Café" (coffee, latte, cappuccino, iced tea, chai, milkshakes, muffins, cheesecake, brownies, café sandwiches/paninis, milk, curd, paneer, cheese, butter, yogurt)
   - "Produce" (fresh vegetables, tomatoes, onions, spinach, fruits, apples, bananas, oranges, mangoes, grocery produce baskets)
   - "Prepared Meal" (biryani, pulao, fried rice, dosa, idli, thali, curries, roti/naan, wraps, burgers, pizza, pasta, salad bowls)
4. Specifically analyze the **trash/landfill carbon footprint**: calculate how much kg CO₂e would be emitted if this food item were thrown into the trash (combining wasted production/supply-chain emissions + anaerobic landfill methane CH4).
5. Use these trained Bengaluru reference items for calibration:
${trainingLines}`;

        const userPrompt = `Analyze the exact food/grocery/café item ${
          hasRasterImage ? "in this uploaded image" : "from the description"
        }${foodName.trim() ? ` (Supplier Food Name: "${foodName.trim()}")` : ""}${
          hintText.trim() ? ` (Notes: "${hintText.trim()}")` : ""
        }.
Return ONLY a single valid JSON object (not an array, no markdown fences) with these exact keys:
{
  "title": "accurate specific food box title naming the actual item (max 75 chars)",
  "description": "2-sentence description naming the items and freshness guidance",
  "category": "exact match from: Bakery | Prepared Meal | Produce | Dairy/Café",
  "detectedItems": ["Exact Item 1", "Exact Item 2"],
  "suggestedQuantity": integer 1 to 15,
  "estimatedWeightKgPerUnit": number 0.25 to 3.5,
  "suggestedOriginalPriceInr": realistic Bengaluru retail price in INR (integer 80 to 900),
  "dietaryTags": "comma-separated tags like Veg,Vegan,Eggless,Gluten-Free,Dairy",
  "trashFootprintPerUnitKg": number representing total kg CO2e emitted if 1 unit is thrown into the trash (embodied + landfill methane),
  "landfillMethaneCo2eKg": number representing kg CO2e from landfill methane CH4 per unit if trashed,
  "carbonBreakdownReason": "1 concise sentence explaining the trash carbon footprint of this specific food item"
}`;

        const parts: Array<Record<string, unknown>> = [{ text: userPrompt }];
        if (hasRasterImage && cleanBase64) {
          parts.push({
            inline_data: {
              mime_type: resolvedMime,
              data: cleanBase64,
            },
          });
        }

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemInstructionText }],
              },
              contents: [{ parts }],
              generationConfig: {
                temperature: 0.1,
                responseMimeType: "application/json",
              },
            }),
          }
        );

        if (response.ok) {
          const data = await response.json();
          const rawText =
            data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          const cleaned = rawText
            .replace(/```json/gi, "")
            .replace(/```/g, "")
            .trim();
          const rawParsed = JSON.parse(cleaned);
          const parsed = Array.isArray(rawParsed) ? rawParsed[0] : rawParsed;

          if (parsed && typeof parsed === "object") {
            const category = VALID_CATEGORIES.includes(parsed.category)
              ? parsed.category
              : normalizeCategory(String(parsed.category || ""));
            const weight = Math.max(
              0.2,
              Math.min(5, Number(parsed.estimatedWeightKgPerUnit) || 0.8)
            );
            const qty = Math.max(
              1,
              Math.min(20, Math.round(Number(parsed.suggestedQuantity) || 4))
            );
            const resolvedTitle = foodName.trim()
              ? foodName.trim()
              : String(parsed.title || "Surplus Rescue Box");
            const climatiq = await estimateFoodAndTrashCO2eWithClimatiq({
              category,
              weightKg: weight,
              foodName: resolvedTitle,
            });
            const trashPerUnit = climatiq.climatiqUsed
              ? climatiq.totalTrashCo2eKg
              : Math.max(
                  climatiq.embodiedCo2eKg,
                  Number(parsed.trashFootprintPerUnitKg) ||
                    climatiq.totalTrashCo2eKg
                );
            const methanePerUnit = climatiq.climatiqUsed
              ? climatiq.landfillCo2eKg
              : Math.max(
                  0.1,
                  Number(parsed.landfillMethaneCo2eKg) ||
                    climatiq.landfillCo2eKg
                );

            const result: AIAnalysisResult = {
              title: resolvedTitle,
              description: String(
                parsed.description ||
                  "Fresh surplus food packed for same-day pickup."
              ),
              category,
              detectedItems: Array.isArray(parsed.detectedItems)
                ? parsed.detectedItems.map(String)
                : [String(parsed.title || "Assorted Surplus")],
              suggestedQuantity: qty,
              estimatedWeightKgPerUnit: Number(weight.toFixed(2)),
              suggestedOriginalPriceInr: Math.max(
                60,
                Math.round(Number(parsed.suggestedOriginalPriceInr) || 320)
              ),
              dietaryTags: String(parsed.dietaryTags || "Veg"),
              estimatedCo2ePerUnitKg: climatiq.rescuedCo2eAvoidedKg,
              trashFootprintPerUnitKg: Number(trashPerUnit.toFixed(1)),
              landfillMethaneCo2eKg: Number(methanePerUnit.toFixed(1)),
              trashFootprintTotalKg: Number((trashPerUnit * qty).toFixed(1)),
              carbonReductionIfRescuedPercent: 100,
              co2eRangeLabel: climatiq.rangeLabel,
              carKmEquivalent: climatiq.carKmEquivalent,
              carbonBreakdownReason: climatiq.climatiqUsed
                ? `Est. ~${trashPerUnit.toFixed(1)} kg CO₂e (${climatiq.rangeLabel}) if thrown in trash — ~${climatiq.embodiedCo2eKg} kg wasted production + ~${climatiq.landfillCo2eKg} kg landfill methane (≈ ${climatiq.carKmEquivalent} km car drive).`
                : String(
                    parsed.carbonBreakdownReason ||
                      `Trashing ~${weight} kg of ${category.toLowerCase()} releases ~${trashPerUnit.toFixed(
                        1
                      )} kg CO₂e via wasted production and landfill methane.`
                  ),
              carbonAttribution: climatiq.attribution,
              climatiqUsed: climatiq.climatiqUsed,
              source: "gemini",
            };
            return NextResponse.json(result);
          }
        } else {
          const errBody = await response.text();
          console.warn("Gemini Vision non-200:", response.status, errBody);
          geminiWarning = `Gemini returned HTTP ${response.status}; used trained food & Climatiq carbon model.`;
        }
      } catch (geminiErr) {
        console.warn("Gemini Vision exception:", geminiErr);
        geminiWarning =
          "Gemini Vision encountered a transient issue; used trained food & Climatiq carbon model.";
      }
    }

    const fallback = runTrainedMatcher(
      foodName,
      hintText,
      fileName,
      presetKey,
      examples,
      geminiWarning
    );
    const climatiqFallback = await estimateFoodAndTrashCO2eWithClimatiq({
      category: fallback.category,
      weightKg: fallback.estimatedWeightKgPerUnit,
      foodName: fallback.title,
    });
    if (climatiqFallback.climatiqUsed) {
      fallback.estimatedCo2ePerUnitKg = climatiqFallback.rescuedCo2eAvoidedKg;
      fallback.trashFootprintPerUnitKg = climatiqFallback.totalTrashCo2eKg;
      fallback.landfillMethaneCo2eKg = climatiqFallback.landfillCo2eKg;
      fallback.trashFootprintTotalKg = Number(
        (climatiqFallback.totalTrashCo2eKg * fallback.suggestedQuantity).toFixed(1)
      );
      fallback.co2eRangeLabel = climatiqFallback.rangeLabel;
      fallback.carKmEquivalent = climatiqFallback.carKmEquivalent;
      fallback.carbonBreakdownReason = `Est. ~${climatiqFallback.totalTrashCo2eKg} kg CO₂e (${climatiqFallback.rangeLabel}) if thrown in trash — ~${climatiqFallback.embodiedCo2eKg} kg wasted production + ~${climatiqFallback.landfillCo2eKg} kg landfill methane (≈ ${climatiqFallback.carKmEquivalent} km car drive).`;
      fallback.carbonAttribution = climatiqFallback.attribution;
      fallback.climatiqUsed = true;
    }
    return NextResponse.json(fallback);
  } catch (err) {
    console.error("AI analyze error:", err);
    return NextResponse.json(
      { error: "Failed to analyze food image." },
      { status: 500 }
    );
  }
}
