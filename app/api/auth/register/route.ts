import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import {
  ACCOUNTS_COOKIE_NAME,
  buildUpdatedAccountsCookieValue,
  buildUserSnapshot,
  hashPassword,
  readSavedAccountsCookie,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const {
      name,
      email,
      password,
      role = "CONSUMER",
      address = "Indiranagar, Bengaluru",
      businessName,
      businessType = "Bakery",
      upiId,
    } = body as {
      name?: string;
      email?: string;
      password?: string;
      role?: string;
      address?: string;
      businessName?: string;
      businessType?: string;
      upiId?: string;
    };

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Name, email, and password are required." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const normalizedRole =
      role === "VENDOR" || role === "NGO_PARTNER" ? role : "CONSUMER";
    const passwordHash = await hashPassword(password);

    // Slight Bengaluru coordinate jitter around Indiranagar/Koramangala
    const lat = 12.9716 + (Math.random() - 0.5) * 0.03;
    const lng = 77.5946 + (Math.random() - 0.5) * 0.04;

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        password_hash: passwordHash,
        role: normalizedRole,
        address,
        location_lat: Number(lat.toFixed(4)),
        location_lng: Number(lng.toFixed(4)),
        ...(normalizedRole === "VENDOR"
          ? {
              vendorProfile: {
                create: {
                  business_name: businessName?.trim() || `${name.trim()}'s Kitchen`,
                  business_type: businessType || "Restaurant",
                  verified_badge: true,
                  upi_id:
                    upiId?.trim() ||
                    `${normalizedEmail.split("@")[0].replace(/[^a-z0-9]/gi, "")}@okicici`,
                },
              },
            }
          : {}),
      },
      include: { vendorProfile: true },
    });

    const snapshot = buildUserSnapshot(user);
    const token = signSessionToken({
      userId: user.id,
      role: user.role as "VENDOR" | "CONSUMER" | "NGO_PARTNER",
      email: user.email,
      userSnapshot: snapshot,
    });
    const existingSaved = await readSavedAccountsCookie();
    const accountsCookieVal = buildUpdatedAccountsCookieValue(existingSaved, {
      email: user.email,
      passwordHash,
      snapshot,
    });

    const { password_hash: _omit, ...safeUser } = user;
    const res = NextResponse.json({ user: safeUser }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    res.cookies.set(ACCOUNTS_COOKIE_NAME, accountsCookieVal, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
