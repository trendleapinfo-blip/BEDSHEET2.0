import mongoose from "mongoose";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd(), true);

const WRITE = process.argv.includes("--write");

const products = [
  {
    productId: "prod-anime-001",
    name: "Luffy Anime Bedsheet Set",
    shortName: "Luffy Original",
    primaryImage: "/products/luffy.png",
    isActive: true,
    isComingSoon: false,
    isFeatured: true,
    includes: ["1 Bedsheet", "1 Pillow Cover"],
    description: "Luffy printed single bedsheet with one pillow cover.",
    sortOrder: 1
  },
  {
    productId: "prod-anime-gojo",
    name: "Gojo Anime Bedsheet Set",
    shortName: "Gojo",
    primaryImage: "/products/gojo.png",
    isActive: false,
    isComingSoon: true,
    isFeatured: false,
    includes: [],
    description: "",
    sortOrder: 2
  },
  {
    productId: "prod-anime-luffy-2",
    name: "Luffy Anime Bedsheet Set - Design 2",
    shortName: "Luffy Design 2",
    primaryImage: "/products/luffy-2.png",
    isActive: false,
    isComingSoon: true,
    isFeatured: false,
    includes: [],
    description: "",
    sortOrder: 3
  },
  {
    productId: "prod-anime-luffy-3",
    name: "Luffy Anime Bedsheet Set - Design 3",
    shortName: "Luffy Design 3",
    primaryImage: "/products/luiffy3.png",
    isActive: false,
    isComingSoon: true,
    isFeatured: false,
    includes: [],
    description: "",
    sortOrder: 4
  }
];

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI missing");
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    autoCreate: false,
    autoIndex: false
  });

  const db = mongoose.connection.db;

  console.log("DATABASE:", db.databaseName);
  console.log("MODE:", WRITE ? "WRITE" : "DRY RUN");

  if (db.databaseName !== "close") {
    throw new Error("Unexpected database. Aborting.");
  }

  const catalogue = db.collection("d2cproducts");
  const inventory = db.collection("d2cinventories");

  const now = new Date();

  for (const product of products) {
    const existing = await catalogue.findOne({
      productId: product.productId
    });

    if (existing) {
      console.log("PRESERVED:", product.productId);
      continue;
    }

    const data = {
      ...product,
      collection: "anime",
      collectionLabel: "The Anime Edit",
      price: 1,
      mrp: 1,
      isTestPrice: true,
      priceHistory: [],
      shortDescription: "",
      fabricDetails: "",
      careInstructions: "",
      specifications: {},
      galleryImages: [],
      availableSizes: ["single"],
      isArchived: false,
      tags: ["anime", "bedsheet"],
      createdAt: now,
      updatedAt: now
    };

    console.log(
      product.productId,
      product.isComingSoon ? "COMING SOON" : "ACTIVE",
      product.primaryImage
    );

    if (WRITE) {
      await catalogue.updateOne(
        { productId: product.productId },
        { $setOnInsert: data },
        { upsert: true }
      );
    }
  }

  const stockId = "prod-anime-001:single";

  const existingStock = await inventory.findOne({
    $or: [
      { _id: stockId },
      {
        productId: "prod-anime-001",
        sizeId: "single"
      }
    ]
  });

  if (existingStock) {
    console.log(
      "EXISTING STOCK PRESERVED:",
      existingStock.availableQty
    );
  } else {
    console.log("LUFFY OPENING STOCK: 50");

    if (WRITE) {
      await inventory.updateOne(
        { _id: stockId },
        {
          $setOnInsert: {
            productId: "prod-anime-001",
            sizeId: "single",
            availableQty: 50,
            reservedQty: 0,
            allocatedQty: 0,
            lowStockThreshold: 5,
            revision: 1,
            recentAdjustments: [
              {
                previousQty: null,
                newQty: 50,
                reason: "Initial opening stock",
                adminId: null,
                adjustedAt: now
              }
            ],
            createdAt: now,
            updatedAt: now
          }
        },
        { upsert: true }
      );
    }
  }

  console.log(
    WRITE
      ? "SEED COMPLETED"
      : "DRY RUN COMPLETED - NO DATA CHANGED"
  );
}

main()
  .catch(error => {
    console.error("ERROR:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
