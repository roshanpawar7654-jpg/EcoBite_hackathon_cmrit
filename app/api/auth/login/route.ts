import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const { email, password } = body as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: { vendorProfile: true },
    });

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const token = signSessionToken({
      userId: user.id,
      role: user.role as "VENDOR" | "CONSUMER" | "NGO_PARTNER",
      email: user.email,
      userSnapshot: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as "VENDOR" | "CONSUMER" | "NGO_PARTNER",
        address: user.address,
        location_lat: user.location_lat,
        location_lng: user.location_lng,
        vendorProfile: user.vendorProfile
          ? {
              id: user.vendorProfile.id,
              business_name: user.vendorProfile.business_name,
              business_type: user.vendorProfile.business_type,
              upi_id: user.vendorProfile.upi_id,
            }
          : null,
      },
    });

    const { password_hash: _omit, ...safeUser } = user;
    const res = NextResponse.json({ user: safeUser });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Failed to log in." }, { status: 500 });
  }
}
