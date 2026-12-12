import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import {
  ACCOUNTS_COOKIE_NAME,
  buildUpdatedAccountsCookieValue,
  buildUserSnapshot,
  readSavedAccountsCookie,
  restoreUserFromSnapshot,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";

export const runtime = "nodejs";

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

    const normalizedEmail = email.trim().toLowerCase();
    let user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { vendorProfile: true },
    });

    const savedAccounts = await readSavedAccountsCookie();

    // Restore newly registered user if a serverless cold start cleared ephemeral /tmp state
    if (!user) {
      const saved = savedAccounts.find(
        (a) => a.email.trim().toLowerCase() === normalizedEmail
      );
      if (saved && (await verifyPassword(password, saved.passwordHash))) {
        user = await restoreUserFromSnapshot(saved.snapshot, saved.passwordHash);
      }
    }

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const snapshot = buildUserSnapshot(user);
    const token = signSessionToken({
      userId: user.id,
      role: user.role as "VENDOR" | "CONSUMER" | "NGO_PARTNER",
      email: user.email,
      userSnapshot: snapshot,
    });
    const accountsCookieVal = buildUpdatedAccountsCookieValue(savedAccounts, {
      email: user.email,
      passwordHash: user.password_hash,
      snapshot,
    });

    const { password_hash: _omit, ...safeUser } = user;
    const res = NextResponse.json({ user: safeUser });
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
    console.error("Login error:", err);
    return NextResponse.json({ error: "Failed to log in." }, { status: 500 });
  }
}
