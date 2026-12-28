import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import { verifyAdmin } from "@/lib/adminAuth";
import D2CProduct from "@/models/D2CProduct";

async function inventoryCatalogue() {
  const products=await D2CProduct.find({isArchived:{$ne:true}}).lean();
  return Object.fromEntries(products.map(p=>[p.productId,{
    id:p.productId,name:p.name,collection:p.collection,price:p.price,mrp:p.mrp,
    sizes:p.availableSizes || [],available:p.isActive && !p.isComingSoon,isComingSoon:p.isComingSoon
  }]));
}
import D2CInventory from "@/models/D2CInventory";
import Order from "@/models/Order";

const stockKey = (productId, sizeId) =>
  `${productId}:${sizeId}`;

const validQuantity = (value) =>
  Number.isSafeInteger(value) &&
  value >= 0 &&
  value <= 1000000;

function formatVariant(product, sizeId, record) {
  return {
    id: stockKey(product.id, sizeId),
    productId: product.id,
    productName: product.name,
    collection: product.collection,
    sizeId,
    price: product.price,
    purchasable:
      product.available && !product.isComingSoon,
    configured: Boolean(record),
    availableQty: record?.availableQty ?? null,
    lowStockThreshold: record?.lowStockThreshold ?? 5,
    revision: record?.revision ?? null,
    updatedAt: record?.updatedAt ?? null,
  };
}

export async function GET() {
  try {
    const admin = await verifyAdmin();

    if (!admin) {
      return NextResponse.json(
        { error: "Forbidden." },
        { status: 403 }
      );
    }

    await dbConnect();

    const products = Object.values(await inventoryCatalogue());

    const variantIds = products.flatMap((product) =>
      product.sizes.map((sizeId) =>
        stockKey(product.id, sizeId)
      )
    );

    const [
      inventory,
      totalOrders,
      awaitingDispatch,
      soldResult,
    ] = await Promise.all([
      D2CInventory.find({
        _id: { $in: variantIds },
      }).lean(),

      Order.countDocuments({
        orderType: "BUY",
      }),

      Order.countDocuments({
        orderType: "BUY",
        paymentStatus: "CAPTURED",
        status: { $ne: "CANCELLED" },
        dispatchedAt: null,
        deliveredAt: null,
        dispatchStatus: {
          $in: [
            "PENDING",
            "PROCESSING",
            "PACKED",
            "READY_TO_DISPATCH",
          ],
        },
      }),

      Order.aggregate([
        {
          $match: {
            orderType: "BUY",
            paymentStatus: "CAPTURED",
            status: { $ne: "CANCELLED" },
          },
        },
        {
          $unwind: "$lineItems",
        },
        {
          $group: {
            _id: null,
            units: {
              $sum: "$lineItems.qty",
            },
          },
        },
      ]),
    ]);

    const stockMap = new Map(
      inventory.map((record) => [
        String(record._id),
        record,
      ])
    );

    const variants = products.flatMap((product) =>
      product.sizes.map((sizeId) =>
        formatVariant(
          product,
          sizeId,
          stockMap.get(stockKey(product.id, sizeId))
        )
      )
    );

    return NextResponse.json(
      {
        success: true,
        variants,
        totalOrders,
        awaitingDispatch,
        unitsSold: soldResult[0]?.units ?? 0,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("[D2C INVENTORY GET]", error);

    return NextResponse.json(
      { error: "Unable to load inventory." },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const admin = await verifyAdmin();

    if (!admin) {
      return NextResponse.json(
        { error: "Forbidden." },
        { status: 403 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const {
      productId,
      sizeId,
      availableQty,
      lowStockThreshold,
      revision,
      reason,
    } = body ?? {};
    await dbConnect();
    const SERVER_CATALOGUE = await inventoryCatalogue();

    if (
      typeof productId !== "string" ||
      !Object.hasOwn(SERVER_CATALOGUE, productId)
    ) {
      return NextResponse.json(
        { error: "Invalid product." },
        { status: 400 }
      );
    }

    const product = SERVER_CATALOGUE[productId];

    if (!product.sizes.includes(sizeId)) {
      return NextResponse.json(
        { error: "Invalid product size." },
        { status: 400 }
      );
    }

    if (
      !validQuantity(availableQty) ||
      !validQuantity(lowStockThreshold)
    ) {
      return NextResponse.json(
        { error: "Enter a valid whole-number quantity." },
        { status: 400 }
      );
    }

    if (
      revision !== null &&
      (!Number.isSafeInteger(revision) || revision < 1)
    ) {
      return NextResponse.json(
        { error: "Invalid inventory revision." },
        { status: 400 }
      );
    }

    if (
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.trim().length > 200
    ) {
      return NextResponse.json(
        { error: "A stock adjustment reason is required." },
        { status: 400 }
      );
    }

    const id = stockKey(productId, sizeId);

    const existing =
      await D2CInventory.findById(id).lean();

    const adminId =
      admin?.userId ??
      admin?._id ??
      admin?.id ??
      null;

    const adjustment = {
      previousQty: existing?.availableQty ?? null,
      newQty: availableQty,
      reason: reason.trim(),
      adminId: adminId ? String(adminId) : null,
      adjustedAt: new Date(),
    };

    let updated;

    if (!existing) {
      if (revision !== null) {
        return NextResponse.json(
          { error: "Stock changed. Refresh and retry." },
          { status: 409 }
        );
      }

      updated = await D2CInventory.create({
        _id: id,
        productId,
        sizeId,
        availableQty,
        lowStockThreshold,
        revision: 1,
        recentAdjustments: [adjustment],
      });
    } else {
      if (existing.revision !== revision) {
        return NextResponse.json(
          { error: "Stock changed. Refresh and retry." },
          { status: 409 }
        );
      }

      updated = await D2CInventory.findOneAndUpdate(
        {
          _id: id,
          revision,
          availableQty: existing.availableQty,
        },
        {
          $set: {
            availableQty,
            lowStockThreshold,
          },
          $inc: {
            revision: 1,
          },
          $push: {
            recentAdjustments: {
              $each: [adjustment],
              $slice: -100,
            },
          },
        },
        {
          new: true,
          runValidators: true,
        }
      );

      if (!updated) {
        return NextResponse.json(
          { error: "Stock changed. Refresh and retry." },
          { status: 409 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      variant: formatVariant(
        product,
        sizeId,
        updated
      ),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { error: "Stock changed. Refresh and retry." },
        { status: 409 }
      );
    }

    console.error("[D2C INVENTORY PUT]", error);

    return NextResponse.json(
      { error: "Unable to update inventory." },
      { status: 500 }
    );
  }
}