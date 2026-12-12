import { prisma } from "./prisma";
import { hashPassword } from "./auth";
import { calculateOrderCO2eAvoided } from "./carbon";

let seedPromise: Promise<void> | null = null;

/**
 * Ensures the database is populated with Bengaluru demo users, 6 vendors,
 * 10 active surplus listings, initial historical ImpactLogs, and 1 live
 * RESERVED order so both Vendor QR scanning and Consumer QR passes work immediately.
 */
export async function seedAiTrainingExamplesIfEmpty(): Promise<void> {
  const existingExamples = await prisma.aiTrainingExample.count();
  if (existingExamples > 0) return;

  const examples = [
    {
      food_name: "Cappuccino, Iced Latte & Focaccia Panini Café Combo",
      category: "Dairy/Café",
      keywords: "coffee,latte,cappuccino,espresso,cold brew,cafe,focaccia,panini,sandwich",
      estimated_weight_kg: 0.75,
      typical_price_inr: 460,
      dietary_tags: "Veg",
    },
    {
      food_name: "Belgian Chocolate Muffin, Brownie & Cheesecake Café Box",
      category: "Dairy/Café",
      keywords: "muffin,brownie,cheesecake,tiramisu,pastry,cupcake,cake,cafe dessert",
      estimated_weight_kg: 0.65,
      typical_price_inr: 490,
      dietary_tags: "Veg,Eggless",
    },
    {
      food_name: "Dairy & Fresh Paneer Saver Pack (Milk, Curd & Cheese)",
      category: "Dairy/Café",
      keywords: "milk,paneer,cheese,butter,curd,yogurt,lassi,dairy,milkshake",
      estimated_weight_kg: 1.0,
      typical_price_inr: 320,
      dietary_tags: "Veg,Gluten-Free",
    },
    {
      food_name: "Masala Chai & Bun Maska Evening Café Set",
      category: "Dairy/Café",
      keywords: "chai,tea,bun maska,khari,biscuit,toast,cafe snack",
      estimated_weight_kg: 0.55,
      typical_price_inr: 220,
      dietary_tags: "Veg",
    },
    {
      food_name: "Fresh Grocery Vegetable Basket (Tomatoes, Spinach, Onions & Carrots)",
      category: "Produce",
      keywords: "vegetable,tomato,onion,potato,spinach,palak,carrot,bell pepper,capsicum,okra,bhindi,grocery",
      estimated_weight_kg: 2.2,
      typical_price_inr: 290,
      dietary_tags: "Veg,Vegan,Gluten-Free",
    },
    {
      food_name: "Seasonal Grocery Fruit Crate (Bananas, Apples, Oranges & Papaya)",
      category: "Produce",
      keywords: "fruit,banana,apple,orange,mango,papaya,grape,pomegranate,watermelon,citrus,grocery",
      estimated_weight_kg: 2.0,
      typical_price_inr: 310,
      dietary_tags: "Veg,Vegan,Gluten-Free",
    },
    {
      food_name: "Exotic Salad Greens, Avocado & Broccoli Grocery Pack",
      category: "Produce",
      keywords: "lettuce,avocado,broccoli,zucchini,cucumber,kale,mushroom,herbs,coriander,grocery",
      estimated_weight_kg: 1.4,
      typical_price_inr: 360,
      dietary_tags: "Veg,Vegan,Gluten-Free",
    },
    {
      food_name: "Dry Grocery & Whole Grain Pantry Saver Bundle",
      category: "Bakery",
      keywords: "bread,atta,oats,muesli,granola,rice,pasta,noodles,flour,pantry,grocery",
      estimated_weight_kg: 1.5,
      typical_price_inr: 340,
      dietary_tags: "Veg,Vegan",
    },
    {
      food_name: "Assorted Butter Croissants, Pain au Chocolat & Brioche Box",
      category: "Bakery",
      keywords: "croissant,brioche,danish,puff,pastry,bakery",
      estimated_weight_kg: 0.85,
      typical_price_inr: 420,
      dietary_tags: "Veg,Artisan",
    },
    {
      food_name: "Artisan Country Sourdough Loaf & Multigrain Baguette",
      category: "Bakery",
      keywords: "sourdough,baguette,loaf,bread,focaccia,ciabatta,multigrain",
      estimated_weight_kg: 1.1,
      typical_price_inr: 360,
      dietary_tags: "Veg,Vegan-Friendly",
    },
    {
      food_name: "Indian Bakery Snacks: Veg Puffs, Samosas & Pav Buns",
      category: "Bakery",
      keywords: "puff,veg puff,egg puff,samosa,kachori,pav,bun,rusk,khari,bakery",
      estimated_weight_kg: 0.9,
      typical_price_inr: 260,
      dietary_tags: "Veg",
    },
    {
      food_name: "Cinnamon Rolls, Donuts & Artisan Cookies Assortment",
      category: "Bakery",
      keywords: "donut,doughnut,cinnamon roll,cookie,macaron,tart,bakery",
      estimated_weight_kg: 0.7,
      typical_price_inr: 380,
      dietary_tags: "Veg",
    },
    {
      food_name: "Hyderabadi Veg Dum Biryani & Mirchi Salan Meal Box",
      category: "Prepared Meal",
      keywords: "biryani,pulao,fried rice,raita,salan,rice bowl,curry,meal",
      estimated_weight_kg: 0.95,
      typical_price_inr: 440,
      dietary_tags: "Veg,High-Protein",
    },
    {
      food_name: "South Indian Tiffin Pack: Idli, Medu Vada, Dosa & Sambar",
      category: "Prepared Meal",
      keywords: "idli,dosa,vada,uttapam,pongal,upma,sambar,chutney,tiffin",
      estimated_weight_kg: 0.8,
      typical_price_inr: 240,
      dietary_tags: "Veg,Vegan-Friendly",
    },
    {
      food_name: "North Indian Thali: Dal Tadka, Paneer Curry, Roti & Rice",
      category: "Prepared Meal",
      keywords: "thali,roti,naan,chapati,dal,paneer butter masala,chole,rajma,sabzi,curry",
      estimated_weight_kg: 1.0,
      typical_price_inr: 380,
      dietary_tags: "Veg,High-Protein",
    },
    {
      food_name: "Grilled Paneer Quinoa Salad Bowl, Wraps & Pasta",
      category: "Prepared Meal",
      keywords: "salad,quinoa,bowl,wrap,roll,shawarma,burrito,pizza,pasta,burger",
      estimated_weight_kg: 0.75,
      typical_price_inr: 390,
      dietary_tags: "Veg,High-Protein",
    },
  ];

  for (const ex of examples) {
    await prisma.aiTrainingExample.create({ data: ex });
  }
}

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const existingUsers = await prisma.user.count();
    if (existingUsers === 0) {
      await runSeed();
    } else {
      await seedAiTrainingExamplesIfEmpty();
    }
  })().finally(() => {
    seedPromise = null;
  });

  return seedPromise;
}

export async function runSeed(reset = false): Promise<void> {
  if (reset) {
    await prisma.impactLog.deleteMany();
    await prisma.reservation.deleteMany();
    await prisma.foodListing.deleteMany();
    await prisma.vendorProfile.deleteMany();
    await prisma.user.deleteMany();
    await prisma.aiTrainingExample.deleteMany();
  }

  await seedAiTrainingExamplesIfEmpty();

  const demoPasswordHash = await hashPassword("ecobite123");

  // 1. Create Consumer & NGO Partner demo users
  const consumer = await prisma.user.create({
    data: {
      name: "Aarav Sharma",
      email: "consumer@ecobite.in",
      password_hash: demoPasswordHash,
      role: "CONSUMER",
      location_lat: 12.9718,
      location_lng: 77.6412,
      address: "12th Main Rd, Indiranagar, Bengaluru 560038",
    },
  });

  await prisma.user.create({
    data: {
      name: "Bengaluru Food Rescue Network",
      email: "ngo@ecobite.in",
      password_hash: demoPasswordHash,
      role: "NGO_PARTNER",
      location_lat: 12.9611,
      location_lng: 77.6387,
      address: "Domlur Layout, Bengaluru 560071",
    },
  });

  // 2. Create 6 realistic Bengaluru Vendors
  const vendorsData = [
    {
      name: "Ananya Rao",
      email: "vendor@ecobite.in", // Primary Demo Vendor
      lat: 12.9784,
      lng: 77.6408,
      address: "100 Feet Rd, Indiranagar, Bengaluru",
      business_name: "Indiranagar Artisan Bakery",
      business_type: "Bakery",
      revenue: 14850,
      co2: 64.4,
      rating: 4.9,
    },
    {
      name: "Rohan Menon",
      email: "koramangala@ecobite.in",
      lat: 12.9352,
      lng: 77.6245,
      address: "80 Feet Rd, 4th Block, Koramangala, Bengaluru",
      business_name: "Koramangala Corner Café",
      business_type: "Café",
      revenue: 11200,
      co2: 88.2,
      rating: 4.8,
    },
    {
      name: "Meera Nair",
      email: "malleshwaram@ecobite.in",
      lat: 13.0031,
      lng: 77.5643,
      address: "Sampige Rd, Malleshwaram, Bengaluru",
      business_name: "Malleshwaram Fresh Mart",
      business_type: "Grocery",
      revenue: 9400,
      co2: 52.8,
      rating: 4.7,
    },
    {
      name: "Vikram Shetty",
      email: "jayanagar@ecobite.in",
      lat: 12.9299,
      lng: 77.5824,
      address: "11th Main, 4th Block, Jayanagar, Bengaluru",
      business_name: "Jayanagar Heritage Kitchen",
      business_type: "Restaurant",
      revenue: 18600,
      co2: 112.5,
      rating: 4.9,
    },
    {
      name: "Sneha Kulkarni",
      email: "hsr@ecobite.in",
      lat: 12.9121,
      lng: 77.6446,
      address: "27th Main Rd, Sector 1, HSR Layout, Bengaluru",
      business_name: "HSR Green Bowl Co.",
      business_type: "Restaurant",
      revenue: 8900,
      co2: 47.5,
      rating: 4.7,
    },
    {
      name: "Kabir Malhotra",
      email: "mgroad@ecobite.in",
      lat: 12.9756,
      lng: 77.6066,
      address: "Church Street, Off MG Road, Bengaluru",
      business_name: "MG Road Roasters & Bakes",
      business_type: "Café",
      revenue: 12350,
      co2: 71.4,
      rating: 4.8,
    },
  ];

  const createdVendors: { userId: string; vendorId: string; businessName: string }[] = [];

  const vendorUpiMap: Record<string, string> = {
    "vendor@ecobite.in": "indiranagarbakery@okicici",
    "koramangala@ecobite.in": "koramangalacafe@okaxis",
    "malleshwaram@ecobite.in": "malleshwarammart@ybl",
    "jayanagar@ecobite.in": "jayanagarkitchen@okhdfcbank",
    "hsr@ecobite.in": "hsrgreenbowl@okicici",
    "mgroad@ecobite.in": "mgroadroasters@okaxis",
  };

  for (const v of vendorsData) {
    const user = await prisma.user.create({
      data: {
        name: v.name,
        email: v.email,
        password_hash: demoPasswordHash,
        role: "VENDOR",
        location_lat: v.lat,
        location_lng: v.lng,
        address: v.address,
      },
    });

    const profile = await prisma.vendorProfile.create({
      data: {
        user_id: user.id,
        business_name: v.business_name,
        business_type: v.business_type,
        verified_badge: true,
        total_revenue_recovered: v.revenue,
        total_co2e_saved_kg: v.co2,
        rating: v.rating,
        upi_id: vendorUpiMap[v.email] || "ecobite.vendor@okicici",
      },
    });

    createdVendors.push({
      userId: user.id,
      vendorId: profile.id,
      businessName: v.business_name,
    });
  }

  const now = new Date();
  const hoursFromNow = (h: number) => new Date(now.getTime() + h * 60 * 60 * 1000);
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000);

  // 3. Create 10 Active Surplus Listings + 1 NGO-routed example
  const listingsSpec = [
    {
      vendorIdx: 0,
      title: "Assorted Artisan Bakery Box: Croissant × 3, Brioche × 2",
      description:
        "Freshly baked morning batch of butter croissants, French brioche rolls, and cardamom knots. Zero preservatives, crisp crust.",
      category: "Bakery",
      image_url: "/images/food/bakery-croissant.svg",
      quantity_total: 8,
      quantity_available: 5,
      weight: 0.85,
      orig: 420,
      disc: 169,
      pct: 60,
      start: hoursFromNow(0),
      end: hoursFromNow(1.8),
      expiry: hoursFromNow(4),
      tags: "Veg,Artisan",
    },
    {
      vendorIdx: 0,
      title: "Country Sourdough Loaf & Cinnamon Swirls Duo",
      description:
        "36-hour fermented country sourdough half-loaf paired with two warm glazed cinnamon swirls.",
      category: "Bakery",
      image_url: "/images/food/artisan-sourdough.svg",
      quantity_total: 6,
      quantity_available: 4,
      weight: 1.1,
      orig: 360,
      disc: 162,
      pct: 55,
      start: hoursFromNow(0.5),
      end: hoursFromNow(3.0),
      expiry: hoursFromNow(6),
      tags: "Veg,Vegan-Friendly",
    },
    {
      vendorIdx: 1,
      title: "Barista Surplus Combo: Iced Latte + Focaccia Panini",
      description:
        "Chilled single-origin cold brew milk bottle paired with pesto mozzarella focaccia panini ready for evening pickup.",
      category: "Dairy/Café",
      image_url: "/images/food/cafe-coffee-pastry.svg",
      quantity_total: 7,
      quantity_available: 5,
      weight: 0.75,
      orig: 480,
      disc: 216,
      pct: 55,
      start: hoursFromNow(0),
      end: hoursFromNow(1.4),
      expiry: hoursFromNow(3),
      tags: "Veg",
    },
    {
      vendorIdx: 1,
      title: "Belgian Chocolate Muffin & Cheesecake Rescue Pack",
      description:
        "Cafe display surplus: 2 dark chocolate muffins and 1 slice of baked berry cheesecake kept chilled.",
      category: "Dairy/Café",
      image_url: "/images/food/cafe-coffee-pastry.svg",
      quantity_total: 5,
      quantity_available: 3,
      weight: 0.65,
      orig: 520,
      disc: 182,
      pct: 65,
      start: hoursFromNow(0),
      end: hoursFromNow(1.1),
      expiry: hoursFromNow(2.5),
      tags: "Veg,Eggless",
    },
    {
      vendorIdx: 2,
      title: "Farm-Fresh Organic Veggie & Greens Rescue Crate",
      description:
        "2.2 kg assortment of heirloom tomatoes, baby spinach, organic carrots, avocados, and bell peppers — cosmetically imperfect, 100% fresh.",
      category: "Produce",
      image_url: "/images/food/fresh-produce-basket.svg",
      quantity_total: 10,
      quantity_available: 7,
      weight: 2.2,
      orig: 320,
      disc: 128,
      pct: 60,
      start: hoursFromNow(0),
      end: hoursFromNow(4.5),
      expiry: hoursFromNow(12),
      tags: "Veg,Vegan,Gluten-Free",
    },
    {
      vendorIdx: 2,
      title: "Seasonal Tropical Fruit & Citrus Saver Bag",
      description:
        "Ripe Nagpur oranges, Cavendish bananas, and sweet papayas packed for immediate consumption or smoothies.",
      category: "Produce",
      image_url: "/images/food/fresh-produce-basket.svg",
      quantity_total: 8,
      quantity_available: 6,
      weight: 1.8,
      orig: 280,
      disc: 140,
      pct: 50,
      start: hoursFromNow(0.2),
      end: hoursFromNow(3.5),
      expiry: hoursFromNow(10),
      tags: "Veg,Vegan,Gluten-Free",
    },
    {
      vendorIdx: 3,
      title: "Royal Veg Dum Biryani & Mirchi Ka Salan Family Pack",
      description:
        "Aromatic basmati dum biryani slow-cooked with saffron and paneer, packed hot with salan & cucumber raita.",
      category: "Prepared Meal",
      image_url: "/images/food/prepared-meal-biryani.svg",
      quantity_total: 9,
      quantity_available: 4,
      weight: 0.95,
      orig: 450,
      disc: 180,
      pct: 60,
      start: hoursFromNow(0),
      end: hoursFromNow(1.5),
      expiry: hoursFromNow(3),
      tags: "Veg,High-Protein",
    },
    {
      vendorIdx: 3,
      title: "South Indian Mini Tiffin & Filter Coffee Surplus Box",
      description:
        "3 soft rava idlis, 2 medu vadas, coconut chutney, sambar, and sweet kesari bath prepared fresh this afternoon.",
      category: "Prepared Meal",
      image_url: "/images/food/prepared-meal-biryani.svg",
      quantity_total: 12,
      quantity_available: 8,
      weight: 0.8,
      orig: 240,
      disc: 108,
      pct: 55,
      start: hoursFromNow(0),
      end: hoursFromNow(2.2),
      expiry: hoursFromNow(4),
      tags: "Veg,Vegan-Friendly",
    },
    {
      vendorIdx: 4,
      title: "Peri-Peri Paneer Quinoa & Roasted Veggie Bowl",
      description:
        "Nutrient-dense protein bowl with herbed quinoa, grilled paneer cubes, sweet potato, chickpeas, and tahini dressing.",
      category: "Prepared Meal",
      image_url: "/images/food/healthy-salad-bowl.svg",
      quantity_total: 8,
      quantity_available: 5,
      weight: 0.7,
      orig: 390,
      disc: 156,
      pct: 60,
      start: hoursFromNow(0),
      end: hoursFromNow(2.0),
      expiry: hoursFromNow(3.5),
      tags: "Veg,Gluten-Free,High-Protein",
    },
    {
      vendorIdx: 5,
      title: "Church Street Roastery Pastry & Cold Brew Surplus Bag",
      description:
        "Mystery café box containing 2 almond croissants, 1 sourdough toastie, and 1 bottle of house cold brew.",
      category: "Bakery",
      image_url: "/images/food/bakery-croissant.svg",
      quantity_total: 6,
      quantity_available: 4,
      weight: 0.9,
      orig: 500,
      disc: 175,
      pct: 65,
      start: hoursFromNow(0),
      end: hoursFromNow(1.6),
      expiry: hoursFromNow(3.2),
      tags: "Veg",
    },
  ];

  const createdListings = [];
  for (const spec of listingsSpec) {
    const listing = await prisma.foodListing.create({
      data: {
        vendor_id: createdVendors[spec.vendorIdx].vendorId,
        title: spec.title,
        description: spec.description,
        category: spec.category,
        image_url: spec.image_url,
        quantity_total: spec.quantity_total,
        quantity_available: spec.quantity_available,
        estimated_weight_kg_per_unit: spec.weight,
        original_price_inr: spec.orig,
        discounted_price_inr: spec.disc,
        discount_percent: spec.pct,
        pickup_window_start: spec.start,
        pickup_window_end: spec.end,
        expiry_time: spec.expiry,
        status: "ACTIVE",
        dietary_tags: spec.tags,
      },
    });
    createdListings.push(listing);
  }

  // Also add 1 ROUTED_TO_NGO listing so the NGO Partner dashboard is immediately populated
  await prisma.foodListing.create({
    data: {
      vendor_id: createdVendors[3].vendorId,
      title: "Bulk Veg Pulao & Dal Tadka Trays (NGO Surplus)",
      description:
        "12 sealed meal portions routed via Smart NGO Fallback for same-evening community distribution.",
      category: "Prepared Meal",
      image_url: "/images/food/prepared-meal-biryani.svg",
      quantity_total: 12,
      quantity_available: 12,
      estimated_weight_kg_per_unit: 0.85,
      original_price_inr: 220,
      discounted_price_inr: 0,
      discount_percent: 100,
      pickup_window_start: hoursFromNow(0),
      pickup_window_end: hoursFromNow(2.5),
      expiry_time: hoursFromNow(4),
      status: "ROUTED_TO_NGO",
      dietary_tags: "Veg,Community-Pack",
    },
  });

  // 4. Seed 4 historical completed Reservations + ImpactLogs so Landing Page & Impact charts show live data
  const historicalSpec = [
    { listingIdx: 0, qty: 2, hoursAgoPicked: 26 },
    { listingIdx: 2, qty: 2, hoursAgoPicked: 18 },
    { listingIdx: 4, qty: 3, hoursAgoPicked: 12 },
    { listingIdx: 6, qty: 2, hoursAgoPicked: 5 },
  ];

  for (let i = 0; i < historicalSpec.length; i++) {
    const h = historicalSpec[i];
    const listing = createdListings[h.listingIdx];
    const co2 = calculateOrderCO2eAvoided(
      listing.category,
      h.qty,
      listing.estimated_weight_kg_per_unit
    );
    const weight = Number((h.qty * listing.estimated_weight_kg_per_unit).toFixed(2));
    const pickedAt = hoursAgo(h.hoursAgoPicked);

    const res = await prisma.reservation.create({
      data: {
        listing_id: listing.id,
        consumer_id: consumer.id,
        vendor_id: listing.vendor_id,
        quantity: h.qty,
        total_paid_inr: listing.discounted_price_inr * h.qty,
        qr_token: `ECO-HIST-${1001 + i}`,
        status: "PICKED_UP",
        co2e_saved_kg: co2,
        payment_method: "UPI",
        picked_up_at: pickedAt,
        created_at: hoursAgo(h.hoursAgoPicked + 1),
      },
    });

    await prisma.impactLog.create({
      data: {
        reservation_id: res.id,
        consumer_id: consumer.id,
        vendor_id: listing.vendor_id,
        meals_rescued: h.qty,
        food_weight_kg: weight,
        co2e_avoided_kg: co2,
        recorded_at: pickedAt,
      },
    });
  }

  // 5. Seed 1 active RESERVED pickup for Demo Consumer & Primary Demo Vendor (Indiranagar Artisan Bakery)
  // Judges can immediately view this QR pass in Consumer Dashboard OR verify/scan it in Vendor Dashboard!
  const firstListing = createdListings[0];
  await prisma.reservation.create({
    data: {
      listing_id: firstListing.id,
      consumer_id: consumer.id,
      vendor_id: firstListing.vendor_id,
      quantity: 1,
      total_paid_inr: firstListing.discounted_price_inr,
      qr_token: "ECO-BLR-DEMO-2026",
      status: "RESERVED",
      co2e_saved_kg: calculateOrderCO2eAvoided(
        firstListing.category,
        1,
        firstListing.estimated_weight_kg_per_unit
      ),
      payment_method: "UPI",
      payment_status: "PAID",
      payment_ref: "UPI-481920441",
    },
  });
}
