import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "VENDOR" || !user.vendorProfile) {
      return NextResponse.json({ error: "Vendor login required." }, { status: 403 });
    }

    const body = await req.json();
    const upiId = String(body.upi_id || "").trim();
    if (!upiId || !upiId.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid UPI ID (e.g., mybakery@okicici)." },
        { status: 400 }
      );
    }

    const updated = await prisma.vendorProfile.update({
      where: { id: user.vendorProfile.id },
      data: { upi_id: upiId },
    });

    return NextResponse.json({ vendorProfile: updated });
  } catch (err) {
    console.error("Vendor UPI update error:", err);
    return NextResponse.json(
      { error: "Failed to update UPI ID." },
      { status: 500 }
    );
  }
}
