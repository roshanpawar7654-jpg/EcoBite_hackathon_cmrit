import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "ecobite_session";

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || "ecobite-bengaluru-sustainability-secret-2026";
}

export interface SessionUserSnapshot {
  id: string;
  name: string;
  email: string;
  role: "VENDOR" | "CONSUMER" | "NGO_PARTNER";
  address: string;
  location_lat: number;
  location_lng: number;
  vendorProfile?: {
    id: string;
    business_name: string;
    business_type: string;
    upi_id: string;
  } | null;
}

export interface SessionPayload {
  userId: string;
  role: "VENDOR" | "CONSUMER" | "NGO_PARTNER";
  email: string;
  userSnapshot?: SessionUserSnapshot;
  exp: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expectedSig = crypto
      .createHmac("sha256", getAuthSecret())
      .update(data)
      .digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = verifySessionToken(token);
    if (!payload) return null;

    let user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: { vendorProfile: true },
    });

    // Fallback: also look up by email in case serverless cold start re-seeded IDs
    if (!user && payload.email) {
      user = await prisma.user.findUnique({
        where: { email: payload.email },
        include: { vendorProfile: true },
      });
    }

    // Restore newly registered user across ephemeral serverless containers using HMAC-signed snapshot
    if (!user && payload.userSnapshot) {
      const snap = payload.userSnapshot;
      user = await prisma.user.create({
        data: {
          id: snap.id,
          name: snap.name,
          email: snap.email,
          password_hash: "$2b$10$restored.session.placeholder.hash",
          role: snap.role,
          address: snap.address,
          location_lat: snap.location_lat,
          location_lng: snap.location_lng,
          ...(snap.role === "VENDOR" && snap.vendorProfile
            ? {
                vendorProfile: {
                  create: {
                    id: snap.vendorProfile.id,
                    business_name: snap.vendorProfile.business_name,
                    business_type: snap.vendorProfile.business_type,
                    verified_badge: true,
                    upi_id: snap.vendorProfile.upi_id,
                  },
                },
              }
            : {}),
        },
        include: { vendorProfile: true },
      });
    }

    if (!user) return null;

    const { password_hash: _omit, ...safeUser } = user;
    return safeUser;
  } catch {
    return null;
  }
}
