import crypto from "crypto";
import path from "path";
import fs from "fs";
import { DatabaseSync } from "node:sqlite";

const dbPath = path.resolve(process.cwd(), "prisma", "dev.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const globalForDb = globalThis as unknown as {
  ecobiteSqlite?: DatabaseSync;
};

function getDb(): DatabaseSync {
  if (!globalForDb.ecobiteSqlite) {
    const db = new DatabaseSync(dbPath);
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS "Users" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "name" TEXT NOT NULL,
        "email" TEXT NOT NULL UNIQUE,
        "password_hash" TEXT NOT NULL,
        "role" TEXT NOT NULL,
        "location_lat" REAL NOT NULL DEFAULT 12.9716,
        "location_lng" REAL NOT NULL DEFAULT 77.5946,
        "address" TEXT NOT NULL DEFAULT 'Bengaluru, Karnataka',
        "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS "VendorProfiles" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "user_id" TEXT NOT NULL UNIQUE,
        "business_name" TEXT NOT NULL,
        "business_type" TEXT NOT NULL,
        "verified_badge" INTEGER NOT NULL DEFAULT 1,
        "total_revenue_recovered" REAL NOT NULL DEFAULT 0,
        "total_co2e_saved_kg" REAL NOT NULL DEFAULT 0,
        "rating" REAL NOT NULL DEFAULT 4.8,
        "ngo_partner_name" TEXT DEFAULT 'Robin Hood Army Bengaluru',
        "upi_id" TEXT NOT NULL DEFAULT 'ecobite.vendor@okicici',
        FOREIGN KEY ("user_id") REFERENCES "Users" ("id") ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS "FoodListings" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "vendor_id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "image_url" TEXT NOT NULL,
        "quantity_total" INTEGER NOT NULL,
        "quantity_available" INTEGER NOT NULL,
        "estimated_weight_kg_per_unit" REAL NOT NULL,
        "original_price_inr" REAL NOT NULL,
        "discounted_price_inr" REAL NOT NULL,
        "discount_percent" INTEGER NOT NULL,
        "pickup_window_start" DATETIME NOT NULL,
        "pickup_window_end" DATETIME NOT NULL,
        "expiry_time" DATETIME NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'ACTIVE',
        "dietary_tags" TEXT NOT NULL DEFAULT 'Veg',
        "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY ("vendor_id") REFERENCES "VendorProfiles" ("id") ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS "Reservations" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "listing_id" TEXT NOT NULL,
        "consumer_id" TEXT NOT NULL,
        "vendor_id" TEXT NOT NULL,
        "quantity" INTEGER NOT NULL,
        "total_paid_inr" REAL NOT NULL,
        "qr_token" TEXT NOT NULL UNIQUE,
        "status" TEXT NOT NULL DEFAULT 'RESERVED',
        "co2e_saved_kg" REAL NOT NULL,
        "payment_method" TEXT NOT NULL DEFAULT 'UPI',
        "payment_status" TEXT NOT NULL DEFAULT 'PAID',
        "payment_ref" TEXT,
        "picked_up_at" DATETIME,
        "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY ("listing_id") REFERENCES "FoodListings" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("consumer_id") REFERENCES "Users" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("vendor_id") REFERENCES "VendorProfiles" ("id") ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS "ImpactLogs" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "reservation_id" TEXT NOT NULL UNIQUE,
        "consumer_id" TEXT NOT NULL,
        "vendor_id" TEXT NOT NULL,
        "meals_rescued" INTEGER NOT NULL,
        "food_weight_kg" REAL NOT NULL,
        "co2e_avoided_kg" REAL NOT NULL,
        "recorded_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY ("reservation_id") REFERENCES "Reservations" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("consumer_id") REFERENCES "Users" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("vendor_id") REFERENCES "VendorProfiles" ("id") ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS "AiTrainingExamples" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "food_name" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "keywords" TEXT NOT NULL,
        "estimated_weight_kg" REAL NOT NULL DEFAULT 0.8,
        "typical_price_inr" REAL NOT NULL DEFAULT 300,
        "dietary_tags" TEXT NOT NULL DEFAULT 'Veg',
        "sample_image_url" TEXT,
        "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    try {
      db.exec('ALTER TABLE "VendorProfiles" ADD COLUMN "upi_id" TEXT NOT NULL DEFAULT \'ecobite.vendor@okicici\';');
    } catch {}
    try {
      db.exec('ALTER TABLE "Reservations" ADD COLUMN "payment_status" TEXT NOT NULL DEFAULT \'PAID\';');
    } catch {}
    try {
      db.exec('ALTER TABLE "Reservations" ADD COLUMN "payment_ref" TEXT;');
    } catch {}
    globalForDb.ecobiteSqlite = db;
  }
  return globalForDb.ecobiteSqlite;
}

function cuid(): string {
  return "c" + crypto.randomBytes(12).toString("hex");
}

function toIso(val: Date | string | number | null | undefined): string | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "number") return new Date(val).toISOString();
  return String(val);
}

function toDateObj(val: unknown): Date {
  if (val instanceof Date) return val;
  if (typeof val === "number") return new Date(val);
  return new Date(String(val));
}

function mapVendor(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    business_name: String(row.business_name),
    business_type: String(row.business_type),
    verified_badge: Boolean(row.verified_badge),
    total_revenue_recovered: Number(row.total_revenue_recovered ?? 0),
    total_co2e_saved_kg: Number(row.total_co2e_saved_kg ?? 0),
    rating: Number(row.rating ?? 4.8),
    ngo_partner_name: row.ngo_partner_name ? String(row.ngo_partner_name) : null,
    upi_id: String(row.upi_id ?? "ecobite.vendor@okicici"),
  };
}

function mapUser(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    password_hash: String(row.password_hash),
    role: String(row.role),
    location_lat: Number(row.location_lat),
    location_lng: Number(row.location_lng),
    address: String(row.address),
    created_at: toDateObj(row.created_at),
  };
}

function mapListing(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    vendor_id: String(row.vendor_id),
    title: String(row.title),
    description: String(row.description),
    category: String(row.category),
    image_url: String(row.image_url),
    quantity_total: Number(row.quantity_total),
    quantity_available: Number(row.quantity_available),
    estimated_weight_kg_per_unit: Number(row.estimated_weight_kg_per_unit),
    original_price_inr: Number(row.original_price_inr),
    discounted_price_inr: Number(row.discounted_price_inr),
    discount_percent: Number(row.discount_percent),
    pickup_window_start: toDateObj(row.pickup_window_start),
    pickup_window_end: toDateObj(row.pickup_window_end),
    expiry_time: toDateObj(row.expiry_time),
    status: String(row.status),
    dietary_tags: String(row.dietary_tags ?? "Veg"),
    created_at: toDateObj(row.created_at),
  };
}

function mapReservation(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    listing_id: String(row.listing_id),
    consumer_id: String(row.consumer_id),
    vendor_id: String(row.vendor_id),
    quantity: Number(row.quantity),
    total_paid_inr: Number(row.total_paid_inr),
    qr_token: String(row.qr_token),
    status: String(row.status),
    co2e_saved_kg: Number(row.co2e_saved_kg),
    payment_method: String(row.payment_method ?? "UPI"),
    payment_status: String(row.payment_status ?? "PAID"),
    payment_ref: row.payment_ref ? String(row.payment_ref) : null,
    picked_up_at: row.picked_up_at ? toDateObj(row.picked_up_at) : null,
    created_at: toDateObj(row.created_at),
  };
}

function mapTrainingExample(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    food_name: String(row.food_name),
    category: String(row.category),
    keywords: String(row.keywords),
    estimated_weight_kg: Number(row.estimated_weight_kg ?? 0.8),
    typical_price_inr: Number(row.typical_price_inr ?? 300),
    dietary_tags: String(row.dietary_tags ?? "Veg"),
    sample_image_url: row.sample_image_url ? String(row.sample_image_url) : null,
    created_at: toDateObj(row.created_at),
  };
}

function mapImpactLog(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    reservation_id: String(row.reservation_id),
    consumer_id: String(row.consumer_id),
    vendor_id: String(row.vendor_id),
    meals_rescued: Number(row.meals_rescued),
    food_weight_kg: Number(row.food_weight_kg),
    co2e_avoided_kg: Number(row.co2e_avoided_kg),
    recorded_at: toDateObj(row.recorded_at),
  };
}

function getVendorWithUser(db: DatabaseSync, vendorId: string) {
  const vRow = db
    .prepare('SELECT * FROM "VendorProfiles" WHERE "id" = ?')
    .get(vendorId) as Record<string, unknown> | undefined;
  if (!vRow) return null;
  const uRow = db
    .prepare('SELECT * FROM "Users" WHERE "id" = ?')
    .get(String(vRow.user_id)) as Record<string, unknown>;
  return {
    ...mapVendor(vRow),
    user: mapUser(uRow),
  };
}

function getReservationFull(
  db: DatabaseSync,
  where: { id?: string; qr_token?: string }
) {
  const row = where.id
    ? (db
        .prepare('SELECT * FROM "Reservations" WHERE "id" = ?')
        .get(where.id) as Record<string, unknown> | undefined)
    : (db
        .prepare('SELECT * FROM "Reservations" WHERE "qr_token" = ?')
        .get(where.qr_token ?? "") as Record<string, unknown> | undefined);
  if (!row) return null;
  const res = mapReservation(row);
  const lRow = db
    .prepare('SELECT * FROM "FoodListings" WHERE "id" = ?')
    .get(res.listing_id) as Record<string, unknown>;
  const cRow = db
    .prepare('SELECT * FROM "Users" WHERE "id" = ?')
    .get(res.consumer_id) as Record<string, unknown>;
  const vendor = getVendorWithUser(db, res.vendor_id);
  return {
    ...res,
    listing: mapListing(lRow),
    consumer: mapUser(cRow),
    vendor: vendor!,
  };
}

function buildClient() {
  const db = getDb();

  const models = {
    user: {
      async count() {
        const row = db
          .prepare('SELECT COUNT(*) as c FROM "Users"')
          .get() as { c: number };
        return Number(row.c);
      },
      async findUnique(args: {
        where: { id?: string; email?: string };
        include?: { vendorProfile?: boolean };
      }) {
        const row = args.where.id
          ? (db
              .prepare('SELECT * FROM "Users" WHERE "id" = ?')
              .get(args.where.id) as Record<string, unknown> | undefined)
          : (db
              .prepare('SELECT * FROM "Users" WHERE "email" = ?')
              .get(args.where.email ?? "") as Record<string, unknown> | undefined);
        if (!row) return null;
        const user = mapUser(row);
        if (args.include?.vendorProfile) {
          const vp = db
            .prepare('SELECT * FROM "VendorProfiles" WHERE "user_id" = ?')
            .get(user.id) as Record<string, unknown> | undefined;
          return { ...user, vendorProfile: vp ? mapVendor(vp) : null };
        }
        return { ...user, vendorProfile: null };
      },
      async create(args: {
        data: {
          name: string;
          email: string;
          password_hash: string;
          role: string;
          location_lat?: number;
          location_lng?: number;
          address?: string;
          vendorProfile?: {
            create: {
              business_name: string;
              business_type: string;
              verified_badge?: boolean;
              upi_id?: string;
            };
          };
        };
        include?: { vendorProfile?: boolean };
      }) {
        const id = cuid();
        const now = new Date().toISOString();
        db.prepare(
          'INSERT INTO "Users" ("id","name","email","password_hash","role","location_lat","location_lng","address","created_at") VALUES (?,?,?,?,?,?,?,?,?)'
        ).run(
          id,
          args.data.name,
          args.data.email,
          args.data.password_hash,
          args.data.role,
          args.data.location_lat ?? 12.9716,
          args.data.location_lng ?? 77.5946,
          args.data.address ?? "Bengaluru, Karnataka",
          now
        );

        let vpCreated = null;
        if (args.data.vendorProfile?.create) {
          const vpId = cuid();
          const vpData = args.data.vendorProfile.create;
          db.prepare(
            'INSERT INTO "VendorProfiles" ("id","user_id","business_name","business_type","verified_badge","upi_id") VALUES (?,?,?,?,?,?)'
          ).run(
            vpId,
            id,
            vpData.business_name,
            vpData.business_type,
            vpData.verified_badge === false ? 0 : 1,
            vpData.upi_id ?? "ecobite.vendor@okicici"
          );
          const vpRow = db
            .prepare('SELECT * FROM "VendorProfiles" WHERE "id" = ?')
            .get(vpId) as Record<string, unknown>;
          vpCreated = mapVendor(vpRow);
        }

        const uRow = db
          .prepare('SELECT * FROM "Users" WHERE "id" = ?')
          .get(id) as Record<string, unknown>;
        return { ...mapUser(uRow), vendorProfile: vpCreated };
      },
      async deleteMany() {
        db.prepare('DELETE FROM "Users"').run();
      },
    },

    vendorProfile: {
      async create(args: {
        data: {
          user_id: string;
          business_name: string;
          business_type: string;
          verified_badge?: boolean;
          total_revenue_recovered?: number;
          total_co2e_saved_kg?: number;
          rating?: number;
          upi_id?: string;
        };
      }) {
        const id = cuid();
        db.prepare(
          'INSERT INTO "VendorProfiles" ("id","user_id","business_name","business_type","verified_badge","total_revenue_recovered","total_co2e_saved_kg","rating","upi_id") VALUES (?,?,?,?,?,?,?,?,?)'
        ).run(
          id,
          args.data.user_id,
          args.data.business_name,
          args.data.business_type,
          args.data.verified_badge === false ? 0 : 1,
          args.data.total_revenue_recovered ?? 0,
          args.data.total_co2e_saved_kg ?? 0,
          args.data.rating ?? 4.8,
          args.data.upi_id ?? "ecobite.vendor@okicici"
        );
        const row = db
          .prepare('SELECT * FROM "VendorProfiles" WHERE "id" = ?')
          .get(id) as Record<string, unknown>;
        return mapVendor(row);
      },
      async update(args: {
        where: { id: string };
        data: {
          total_revenue_recovered?: { increment: number };
          total_co2e_saved_kg?: { increment: number };
          upi_id?: string;
        };
      }) {
        if (args.data.total_revenue_recovered?.increment) {
          db.prepare(
            'UPDATE "VendorProfiles" SET "total_revenue_recovered" = "total_revenue_recovered" + ? WHERE "id" = ?'
          ).run(args.data.total_revenue_recovered.increment, args.where.id);
        }
        if (args.data.total_co2e_saved_kg?.increment) {
          db.prepare(
            'UPDATE "VendorProfiles" SET "total_co2e_saved_kg" = "total_co2e_saved_kg" + ? WHERE "id" = ?'
          ).run(args.data.total_co2e_saved_kg.increment, args.where.id);
        }
        if (args.data.upi_id !== undefined) {
          db.prepare(
            'UPDATE "VendorProfiles" SET "upi_id" = ? WHERE "id" = ?'
          ).run(args.data.upi_id, args.where.id);
        }
        const row = db
          .prepare('SELECT * FROM "VendorProfiles" WHERE "id" = ?')
          .get(args.where.id) as Record<string, unknown>;
        return mapVendor(row);
      },
      async aggregate(_args?: unknown) {
        const row = db
          .prepare(
            'SELECT COALESCE(SUM("total_revenue_recovered"),0) as rev, COALESCE(SUM("total_co2e_saved_kg"),0) as co2, COUNT("id") as cnt FROM "VendorProfiles"'
          )
          .get() as { rev: number; co2: number; cnt: number };
        return {
          _sum: {
            total_revenue_recovered: Number(row.rev),
            total_co2e_saved_kg: Number(row.co2),
          },
          _count: { id: Number(row.cnt) },
        };
      },
      async deleteMany() {
        db.prepare('DELETE FROM "VendorProfiles"').run();
      },
    },

    foodListing: {
      async count(args?: {
        where?: { status?: string; quantity_available?: { gt: number } };
      }) {
        const clauses: string[] = [];
        const params: (string | number)[] = [];
        if (args?.where?.status) {
          clauses.push('"status" = ?');
          params.push(args.where.status);
        }
        if (args?.where?.quantity_available?.gt !== undefined) {
          clauses.push('"quantity_available" > ?');
          params.push(args.where.quantity_available.gt);
        }
        const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
        const row = db
          .prepare(`SELECT COUNT(*) as c FROM "FoodListings" ${whereSql}`)
          .get(...params) as { c: number };
        return Number(row.c);
      },
      async findMany(args?: {
        where?: {
          vendor_id?: string;
          status?: string;
          quantity_available?: { gt: number };
          category?: string;
          discount_percent?: { gte: number };
          dietary_tags?: { contains: string };
        };
        include?: { vendor?: unknown };
        orderBy?: { pickup_window_end?: "asc" | "desc" };
      }) {
        const clauses: string[] = [];
        const params: (string | number)[] = [];
        const w = args?.where ?? {};
        if (w.vendor_id) {
          clauses.push('"vendor_id" = ?');
          params.push(w.vendor_id);
        }
        if (w.status) {
          clauses.push('"status" = ?');
          params.push(w.status);
        }
        if (w.quantity_available?.gt !== undefined) {
          clauses.push('"quantity_available" > ?');
          params.push(w.quantity_available.gt);
        }
        if (w.category) {
          clauses.push('"category" = ?');
          params.push(w.category);
        }
        if (w.discount_percent?.gte !== undefined) {
          clauses.push('"discount_percent" >= ?');
          params.push(w.discount_percent.gte);
        }
        if (w.dietary_tags?.contains) {
          clauses.push('"dietary_tags" LIKE ?');
          params.push(`%${w.dietary_tags.contains}%`);
        }

        const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
        const dir = args?.orderBy?.pickup_window_end === "desc" ? "DESC" : "ASC";
        const rows = db
          .prepare(
            `SELECT * FROM "FoodListings" ${whereSql} ORDER BY "pickup_window_end" ${dir}`
          )
          .all(...params) as Record<string, unknown>[];

        return rows.map((r) => {
          const item = mapListing(r);
          const vendor = getVendorWithUser(db, item.vendor_id);
          return { ...item, vendor: vendor! };
        });
      },
      async findUnique(args: {
        where: { id: string };
        include?: { vendor?: boolean };
      }) {
        const row = db
          .prepare('SELECT * FROM "FoodListings" WHERE "id" = ?')
          .get(args.where.id) as Record<string, unknown> | undefined;
        if (!row) return null;
        const item = mapListing(row);
        if (args.include?.vendor) {
          const v = getVendorWithUser(db, item.vendor_id);
          return { ...item, vendor: v! };
        }
        return item;
      },
      async create(args: {
        data: {
          vendor_id: string;
          title: string;
          description: string;
          category: string;
          image_url: string;
          quantity_total: number;
          quantity_available: number;
          estimated_weight_kg_per_unit: number;
          original_price_inr: number;
          discounted_price_inr: number;
          discount_percent: number;
          pickup_window_start: Date;
          pickup_window_end: Date;
          expiry_time: Date;
          status?: string;
          dietary_tags?: string;
        };
        include?: { vendor?: unknown };
      }) {
        const id = cuid();
        const now = new Date().toISOString();
        const d = args.data;
        db.prepare(
          'INSERT INTO "FoodListings" ("id","vendor_id","title","description","category","image_url","quantity_total","quantity_available","estimated_weight_kg_per_unit","original_price_inr","discounted_price_inr","discount_percent","pickup_window_start","pickup_window_end","expiry_time","status","dietary_tags","created_at") VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
        ).run(
          id,
          d.vendor_id,
          d.title,
          d.description,
          d.category,
          d.image_url,
          d.quantity_total,
          d.quantity_available,
          d.estimated_weight_kg_per_unit,
          d.original_price_inr,
          d.discounted_price_inr,
          d.discount_percent,
          toIso(d.pickup_window_start)!,
          toIso(d.pickup_window_end)!,
          toIso(d.expiry_time)!,
          d.status ?? "ACTIVE",
          d.dietary_tags ?? "Veg",
          now
        );
        const row = db
          .prepare('SELECT * FROM "FoodListings" WHERE "id" = ?')
          .get(id) as Record<string, unknown>;
        const item = mapListing(row);
        if (args.include?.vendor) {
          return { ...item, vendor: getVendorWithUser(db, item.vendor_id)! };
        }
        return item;
      },
      async update(args: {
        where: { id: string };
        data: Partial<{
          quantity_available: number;
          status: string;
          discount_percent: number;
          discounted_price_inr: number;
        }>;
      }) {
        const sets: string[] = [];
        const params: (string | number)[] = [];
        for (const [k, v] of Object.entries(args.data)) {
          if (v !== undefined) {
            sets.push(`"${k}" = ?`);
            params.push(v);
          }
        }
        if (sets.length) {
          params.push(args.where.id);
          db.prepare(
            `UPDATE "FoodListings" SET ${sets.join(", ")} WHERE "id" = ?`
          ).run(...params);
        }
        const row = db
          .prepare('SELECT * FROM "FoodListings" WHERE "id" = ?')
          .get(args.where.id) as Record<string, unknown>;
        return mapListing(row);
      },
      async delete(args: { where: { id: string } }) {
        db.prepare('DELETE FROM "FoodListings" WHERE "id" = ?').run(
          args.where.id
        );
      },
      async deleteMany() {
        db.prepare('DELETE FROM "FoodListings"').run();
      },
    },

    reservation: {
      async findMany(args?: {
        where?: {
          vendor_id?: string;
          consumer_id?: string;
          status?: string;
        };
        include?: unknown;
        orderBy?: { created_at?: "asc" | "desc"; picked_up_at?: "asc" | "desc" };
      }) {
        const clauses: string[] = [];
        const params: string[] = [];
        const w = args?.where ?? {};
        if (w.vendor_id) {
          clauses.push('"vendor_id" = ?');
          params.push(w.vendor_id);
        }
        if (w.consumer_id) {
          clauses.push('"consumer_id" = ?');
          params.push(w.consumer_id);
        }
        if (w.status) {
          clauses.push('"status" = ?');
          params.push(w.status);
        }
        const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
        const orderCol = args?.orderBy?.picked_up_at
          ? "picked_up_at"
          : "created_at";
        const dir =
          (args?.orderBy?.picked_up_at ?? args?.orderBy?.created_at) === "asc"
            ? "ASC"
            : "DESC";

        const rows = db
          .prepare(
            `SELECT * FROM "Reservations" ${whereSql} ORDER BY "${orderCol}" ${dir}`
          )
          .all(...params) as Record<string, unknown>[];

        return rows.map((r) => {
          const res = mapReservation(r);
          const lRow = db
            .prepare('SELECT * FROM "FoodListings" WHERE "id" = ?')
            .get(res.listing_id) as Record<string, unknown>;
          const cRow = db
            .prepare('SELECT * FROM "Users" WHERE "id" = ?')
            .get(res.consumer_id) as Record<string, unknown>;
          const vendor = getVendorWithUser(db, res.vendor_id);
          return {
            ...res,
            listing: mapListing(lRow),
            consumer: mapUser(cRow),
            vendor: vendor!,
          };
        });
      },
      async findUnique(args: {
        where: { id?: string; qr_token?: string };
        include?: unknown;
      }) {
        return getReservationFull(db, args.where);
      },
      async create(args: {
        data: {
          listing_id: string;
          consumer_id: string;
          vendor_id: string;
          quantity: number;
          total_paid_inr: number;
          qr_token: string;
          status?: string;
          co2e_saved_kg: number;
          payment_method?: string;
          payment_status?: string;
          payment_ref?: string | null;
          picked_up_at?: Date | null;
          created_at?: Date;
        };
        include?: unknown;
      }) {
        const id = cuid();
        const d = args.data;
        const createdAt = toIso(d.created_at) ?? new Date().toISOString();
        db.prepare(
          'INSERT INTO "Reservations" ("id","listing_id","consumer_id","vendor_id","quantity","total_paid_inr","qr_token","status","co2e_saved_kg","payment_method","payment_status","payment_ref","picked_up_at","created_at") VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
        ).run(
          id,
          d.listing_id,
          d.consumer_id,
          d.vendor_id,
          d.quantity,
          d.total_paid_inr,
          d.qr_token,
          d.status ?? "RESERVED",
          d.co2e_saved_kg,
          d.payment_method ?? "UPI",
          d.payment_status ?? "PAID",
          d.payment_ref ?? null,
          toIso(d.picked_up_at),
          createdAt
        );
        return getReservationFull(db, { id })!;
      },
      async update(args: {
        where: { id: string };
        data: Partial<{
          status: string;
          picked_up_at: Date;
          co2e_saved_kg: number;
        }>;
        include?: unknown;
      }) {
        const sets: string[] = [];
        const params: (string | number | null)[] = [];
        if (args.data.status !== undefined) {
          sets.push('"status" = ?');
          params.push(args.data.status);
        }
        if (args.data.picked_up_at !== undefined) {
          sets.push('"picked_up_at" = ?');
          params.push(toIso(args.data.picked_up_at));
        }
        if (args.data.co2e_saved_kg !== undefined) {
          sets.push('"co2e_saved_kg" = ?');
          params.push(args.data.co2e_saved_kg);
        }
        if (sets.length) {
          params.push(args.where.id);
          db.prepare(
            `UPDATE "Reservations" SET ${sets.join(", ")} WHERE "id" = ?`
          ).run(...params);
        }
        return getReservationFull(db, { id: args.where.id })!;
      },
      async deleteMany() {
        db.prepare('DELETE FROM "Reservations"').run();
      },
    },

    impactLog: {
      async aggregate(args?: {
        where?: { consumer_id?: string };
        _sum?: unknown;
        _count?: unknown;
      }) {
        const hasConsumer = Boolean(args?.where?.consumer_id);
        const sql = hasConsumer
          ? 'SELECT COALESCE(SUM("meals_rescued"),0) as meals, COALESCE(SUM("food_weight_kg"),0) as wt, COALESCE(SUM("co2e_avoided_kg"),0) as co2, COUNT("id") as cnt FROM "ImpactLogs" WHERE "consumer_id" = ?'
          : 'SELECT COALESCE(SUM("meals_rescued"),0) as meals, COALESCE(SUM("food_weight_kg"),0) as wt, COALESCE(SUM("co2e_avoided_kg"),0) as co2, COUNT("id") as cnt FROM "ImpactLogs"';
        const row = (
          hasConsumer
            ? db.prepare(sql).get(args!.where!.consumer_id!)
            : db.prepare(sql).get()
        ) as { meals: number; wt: number; co2: number; cnt: number };
        return {
          _sum: {
            meals_rescued: Number(row.meals),
            food_weight_kg: Number(row.wt),
            co2e_avoided_kg: Number(row.co2),
          },
          _count: { id: Number(row.cnt) },
        };
      },
      async findMany(args?: {
        take?: number;
        orderBy?: unknown;
        include?: unknown;
      }) {
        const limit = args?.take ?? 20;
        const rows = db
          .prepare(
            'SELECT * FROM "ImpactLogs" ORDER BY "recorded_at" DESC LIMIT ?'
          )
          .all(limit) as Record<string, unknown>[];

        return rows.map((r) => {
          const log = mapImpactLog(r);
          const vendorRow = db
            .prepare('SELECT * FROM "VendorProfiles" WHERE "id" = ?')
            .get(log.vendor_id) as Record<string, unknown>;
          const resRow = db
            .prepare('SELECT * FROM "Reservations" WHERE "id" = ?')
            .get(log.reservation_id) as Record<string, unknown>;
          const listRow = db
            .prepare('SELECT * FROM "FoodListings" WHERE "id" = ?')
            .get(String(resRow.listing_id)) as Record<string, unknown>;
          return {
            ...log,
            vendor: {
              business_name: String(vendorRow.business_name),
              business_type: String(vendorRow.business_type),
            },
            reservation: {
              total_paid_inr: Number(resRow.total_paid_inr),
              listing: {
                title: String(listRow.title),
                category: String(listRow.category),
              },
            },
          };
        });
      },
      async create(args: {
        data: {
          reservation_id: string;
          consumer_id: string;
          vendor_id: string;
          meals_rescued: number;
          food_weight_kg: number;
          co2e_avoided_kg: number;
          recorded_at?: Date;
        };
      }) {
        const id = cuid();
        const d = args.data;
        db.prepare(
          'INSERT INTO "ImpactLogs" ("id","reservation_id","consumer_id","vendor_id","meals_rescued","food_weight_kg","co2e_avoided_kg","recorded_at") VALUES (?,?,?,?,?,?,?,?)'
        ).run(
          id,
          d.reservation_id,
          d.consumer_id,
          d.vendor_id,
          d.meals_rescued,
          d.food_weight_kg,
          d.co2e_avoided_kg,
          toIso(d.recorded_at) ?? new Date().toISOString()
        );
        const row = db
          .prepare('SELECT * FROM "ImpactLogs" WHERE "id" = ?')
          .get(id) as Record<string, unknown>;
        return mapImpactLog(row);
      },
      async deleteMany() {
        db.prepare('DELETE FROM "ImpactLogs"').run();
      },
    },

    aiTrainingExample: {
      async count() {
        const row = db
          .prepare('SELECT COUNT(*) as c FROM "AiTrainingExamples"')
          .get() as { c: number };
        return Number(row.c);
      },
      async findMany() {
        const rows = db
          .prepare('SELECT * FROM "AiTrainingExamples" ORDER BY "created_at" DESC')
          .all() as Record<string, unknown>[];
        return rows.map(mapTrainingExample);
      },
      async create(args: {
        data: {
          food_name: string;
          category: string;
          keywords: string;
          estimated_weight_kg?: number;
          typical_price_inr?: number;
          dietary_tags?: string;
          sample_image_url?: string | null;
        };
      }) {
        const id = cuid();
        const d = args.data;
        db.prepare(
          'INSERT INTO "AiTrainingExamples" ("id","food_name","category","keywords","estimated_weight_kg","typical_price_inr","dietary_tags","sample_image_url","created_at") VALUES (?,?,?,?,?,?,?,?,?)'
        ).run(
          id,
          d.food_name,
          d.category,
          d.keywords,
          d.estimated_weight_kg ?? 0.8,
          d.typical_price_inr ?? 300,
          d.dietary_tags ?? "Veg",
          d.sample_image_url ?? null,
          new Date().toISOString()
        );
        const row = db
          .prepare('SELECT * FROM "AiTrainingExamples" WHERE "id" = ?')
          .get(id) as Record<string, unknown>;
        return mapTrainingExample(row);
      },
      async delete(args: { where: { id: string } }) {
        db.prepare('DELETE FROM "AiTrainingExamples" WHERE "id" = ?').run(
          args.where.id
        );
      },
      async deleteMany() {
        db.prepare('DELETE FROM "AiTrainingExamples"').run();
      },
    },

  };

  return {
    ...models,
    async $transaction<T>(fn: (tx: typeof models) => Promise<T>): Promise<T> {
      db.exec("BEGIN IMMEDIATE;");
      try {
        const result = await fn(models);
        db.exec("COMMIT;");
        return result;
      } catch (err) {
        db.exec("ROLLBACK;");
        throw err;
      }
    },

    async $disconnect() {
      // Keep shared sqlite connection open across Next.js requests
    },
  };
}

export const prisma = buildClient();
