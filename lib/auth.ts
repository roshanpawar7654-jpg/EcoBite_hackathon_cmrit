import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "ecobite_session";
export const ACCOUNTS_COOKIE_NAME = "ecobite_accounts";

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || "ecobite-bengaluru-sustainability-secret-2026";
}

export interface SavedAccountEntry {
  email: string;
  passwordHash: string;
  snapshot: SessionUserSnapshot;
}

export function signTokenValue(value: unknown): string {
  const data = Buffer.from(JSON.stringify(value)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifyTokenValue<T>(token: string): T | null {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expectedSig = crypto
      .createHmac("sha256", getAuthSecret())
      .update(data)
      .digest("base64url");
    if (
      sig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      return null;
    }
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export async function readSavedAccountsCookie(): Promise<SavedAccountEntry[]> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(ACCOUNTS_COOKIE_NAME)?.value;
    if (!raw) return [];
    const parsed = verifyTokenValue<SavedAccountEntry[]>(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function buildUpdatedAccountsCookieValue(
  existing: SavedAccountEntry[],
  entry: SavedAccountEntry
): string {
  const normalizedEmail = entry.email.trim().toLowerCase();
  const filtered = existing.filter(
    (a) => a.email.trim().toLowerCase() !== normalizedEmail
  );
  const next = [{ ...entry, email: normalizedEmail }, ...filtered].slice(0, 5);
  return signTokenValue(next);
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
  return signTokenValue(fullPayload);
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parsed = verifyTokenValue<SessionPayload>(token);
  if (!parsed || parsed.exp < Date.now()) return null;
  return parsed;
}

export function buildUserSnapshot(user: {
  id: string;
  name: string;
  email: string;
  role: string;
  address: string;
  location_lat: number;
  location_lng: number;
  vendorProfile?: {
    id: string;
    business_name: string;
    business_type: string;
    upi_id: string;
  } | null;
}): SessionUserSnapshot {
  return {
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
  };
}

export async function restoreUserFromSnapshot(
  snap: SessionUserSnapshot,
  passwordHash = "$2b$10$restored.session.placeholder.hash"
) {
  return prisma.user.create({
    data: {
      id: snap.id,
      name: snap.name,
      email: snap.email.trim().toLowerCase(),
      password_hash: passwordHash,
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
      user = await restoreUserFromSnapshot(payload.userSnapshot);
    }

    if (!user) return null;

    const { password_hash: _omit, ...safeUser } = user;
    return safeUser;
  } catch {
    return null;
  }
}
