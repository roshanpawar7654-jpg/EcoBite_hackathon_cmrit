import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";

export async function GET() {
  try {
    await ensureSeeded();
    const examples = await prisma.aiTrainingExample.findMany();
    return NextResponse.json({ examples });
  } catch (err) {
    console.error("AI train GET error:", err);
    return NextResponse.json(
      { error: "Failed to load AI training examples." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const {
      food_name,
      category,
      keywords,
      estimated_weight_kg = 0.8,
      typical_price_inr = 300,
      dietary_tags = "Veg",
      sample_image_url = null,
    } = body as {
      food_name?: string;
      category?: string;
      keywords?: string;
      estimated_weight_kg?: number;
      typical_price_inr?: number;
      dietary_tags?: string;
      sample_image_url?: string | null;
    };

    if (!food_name?.trim() || !category?.trim()) {
      return NextResponse.json(
        { error: "Food name and category are required to train the AI." },
        { status: 400 }
      );
    }

    const example = await prisma.aiTrainingExample.create({
      data: {
        food_name: food_name.trim(),
        category: category.trim(),
        keywords: (keywords || food_name).trim().toLowerCase(),
        estimated_weight_kg: Number(estimated_weight_kg) || 0.8,
        typical_price_inr: Number(typical_price_inr) || 300,
        dietary_tags: dietary_tags.trim() || "Veg",
        sample_image_url,
      },
    });

    return NextResponse.json({ example }, { status: 201 });
  } catch (err) {
    console.error("AI train POST error:", err);
    return NextResponse.json(
      { error: "Failed to save training example." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 });
    }
    await prisma.aiTrainingExample.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("AI train DELETE error:", err);
    return NextResponse.json(
      { error: "Failed to delete training example." },
      { status: 500 }
    );
  }
}
