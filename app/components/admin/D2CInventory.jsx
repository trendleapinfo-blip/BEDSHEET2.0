"use client";

import { useAdminGroups, GroupOptions } from "./D2CCollections";
import React, {
  useState,
  useEffect,
  useCallback,
} from "react";

import {
  Package,
  ShoppingBag,
  Truck,
  AlertTriangle,
  RefreshCcw,
  Pencil,
  Check,
  X,
} from "lucide-react";

const number = (value) =>
  Number(value || 0).toLocaleString("en-IN");

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-500";

function StatCard({ label, value, Icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>

        <Icon size={19} className="text-slate-400" />
      </div>

      <p className="text-3xl font-bold text-slate-900">
        {value}
      </p>
    </div>
  );
}

function StockBadge({ row }) {
  let label = "In stock";
  let color = "bg-emerald-100 text-emerald-700";

  if (!row.configured) {
    label = "Not configured";
    color = "bg-slate-100 text-slate-600";
  } else if (row.availableQty === 0) {
    label = "Out of stock";
    color = "bg-red-100 text-red-700";
  } else if (
    row.availableQty <= row.lowStockThreshold
  ) {
    label = "Low stock";
    color = "bg-amber-100 text-amber-700";
  }

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${color}`}
    >
      {label}
    </span>
  );
}

export default function D2CInventory({
  onOpenRental,
}) {
  const [rows, setRows] = useState([]);

  const [metrics, setMetrics] = useState({
    totalOrders: 0,
    awaitingDispatch: 0,
    unitsSold: 0,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const groups = useAdminGroups();
  const [collection, setCollection] = useState("all");

  const [editing, setEditing] = useState(null);

  const [draft, setDraft] = useState({
    availableQty: "",
    lowStockThreshold: "5",
    reason: "",
  });

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/admin/inventory",
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to load inventory."
        );
      }

      setRows(data.variants || []);

      setMetrics({
        totalOrders: data.totalOrders || 0,
        awaitingDispatch: data.awaitingDispatch || 0,
        unitsSold: data.unitsSold || 0,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const totalStock = rows.reduce(
    (sum, row) =>
      sum + (row.configured ? row.availableQty : 0),
    0
  );

  const lowStock = rows.filter(
    (row) =>
      row.configured &&
      row.purchasable &&
      row.availableQty <= row.lowStockThreshold
  ).length;

  const unconfigured = rows.filter(
    (row) => !row.configured
  ).length;

  const filteredRows = rows.filter((row) => {
    const text =
      `${row.productName} ${row.productId} ${row.sizeId}`.toLowerCase();

    return (
      text.includes(search.toLowerCase().trim()) &&
      (collection === "all" ||
        row.collection === collection)
    );
  });

  function startEditing(row) {
    setEditing(row);

    setDraft({
      availableQty:
        row.availableQty === null
          ? ""
          : String(row.availableQty),

      lowStockThreshold: String(
        row.lowStockThreshold ?? 5
      ),

      reason: "",
    });

    setError("");
    setNotice("");
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!editing || saving) return;

    if (
      !draft.availableQty.trim() ||
      !draft.lowStockThreshold.trim() ||
      !draft.reason.trim()
    ) {
      setError("Complete all stock adjustment fields.");
      return;
    }

    const availableQty = Number(draft.availableQty);
    const lowStockThreshold = Number(
      draft.lowStockThreshold
    );

    if (
      !Number.isSafeInteger(availableQty) ||
      availableQty < 0 ||
      !Number.isSafeInteger(lowStockThreshold) ||
      lowStockThreshold < 0
    ) {
      setError("Enter valid non-negative whole numbers.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        "/api/admin/inventory",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            productId: editing.productId,
            sizeId: editing.sizeId,
            revision: editing.revision,
            availableQty,
            lowStockThreshold,
            reason: draft.reason,
          }),
        }
      );

      const data = await response.json();

      if (response.status === 409) {
        setEditing(null);
        await loadInventory();

        throw new Error(
          "Stock changed. Select the product again."
        );
      }

      if (!response.ok) {
        throw new Error(
          data.error || "Stock update failed."
        );
      }

      setRows((previous) =>
        previous.map((row) =>
          row.id === data.variant.id
            ? data.variant
            : row
        )
      );

      setEditing(null);
      setNotice("Inventory updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6 p-2 sm:p-4">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Product Inventory
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage D2C products and size-wise stock.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">

          {onOpenRental && (
            <button
              type="button"
              onClick={onOpenRental}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm"
            >
              Rental Inventory
            </button>
          )}

          <button
            type="button"
            onClick={() => { groups.retry(); loadInventory(); }}
            disabled={loading || saving}
            className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            <RefreshCcw
              size={15}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">

        <StatCard
          label="Purchase Orders"
          value={loading ? "—" : number(metrics.totalOrders)}
          Icon={ShoppingBag}
        />

        <StatCard
          label="Available Units"
          value={loading ? "—" : number(totalStock)}
          Icon={Package}
        />

        <StatCard
          label="Units Sold"
          value={loading ? "—" : number(metrics.unitsSold)}
          Icon={ShoppingBag}
        />

        <StatCard
          label="Awaiting Dispatch"
          value={loading ? "—" : number(metrics.awaitingDispatch)}
          Icon={Truck}
        />

      </div>

      <p className="text-xs text-slate-500">
        Units sold includes captured, non-cancelled orders
        before return adjustments. Available stock is
        manually maintained until checkout integration.
      </p>

      {lowStock > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle size={19} />
          {lowStock} variants need restocking.
        </div>
      )}

      {unconfigured > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          {unconfigured} product variants require initial stock setup.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          <Check size={18} />
          {notice}
        </div>
      )}

      {/* Edit Stock Form */}
      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200 bg-white p-5"
        >
          <div className="mb-5 flex items-center justify-between">

            <div>
              <h2 className="font-semibold text-slate-900">
                Adjust Stock
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {editing.productName} —{" "}
                {editing.sizeId.toUpperCase()}
              </p>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(null)}
              className="rounded-lg p-2 hover:bg-slate-100"
              aria-label="Close stock editor"
            >
              <X size={20} />
            </button>

          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

            <div>
              <label
                htmlFor="stockQty"
                className="mb-2 block text-xs font-semibold uppercase text-slate-500"
              >
                Available Quantity
              </label>

              <input
                id="stockQty"
                type="number"
                min="0"
                max="1000000"
                step="1"
                required
                value={draft.availableQty}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    availableQty: e.target.value,
                  }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="lowThreshold"
                className="mb-2 block text-xs font-semibold uppercase text-slate-500"
              >
                Low Stock Alert At
              </label>

              <input
                id="lowThreshold"
                type="number"
                min="0"
                max="1000000"
                step="1"
                required
                value={draft.lowStockThreshold}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    lowStockThreshold: e.target.value,
                  }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="stockReason"
                className="mb-2 block text-xs font-semibold uppercase text-slate-500"
              >
                Adjustment Reason
              </label>

              <input
                id="stockReason"
                type="text"
                required
                maxLength={200}
                placeholder="Initial stock, restock..."
                value={draft.reason}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    reason: e.target.value,
                  }))
                }
                className={inputClass}
              />
            </div>

          </div>

          <p className="mt-3 text-xs text-slate-500">
            Enter the new total available quantity.
          </p>

          <button
            type="submit"
            disabled={saving}
            className="mt-5 rounded-lg bg-slate-900 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Stock"}
          </button>

        </form>
      )}

      {/* Products */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5">

          <h2 className="font-semibold text-slate-900">
            Warehouse Stock
          </h2>

          <div className="flex flex-wrap gap-2">

            <input
              type="search"
              aria-label="Search products"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />

            <select
              aria-label="Filter collections"
              value={collection}
              onChange={(e) =>
                setCollection(e.target.value)
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="all">
                All Collections
              </option>

              <GroupOptions rows={groups.rows} problem={groups.problem} />
            </select>

          </div>
        </div>

        <div className="overflow-x-auto">

          <table className="w-full min-w-[800px] text-left text-sm">

            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-4">Product</th>
                <th className="px-4 py-4">Size</th>
                <th className="px-4 py-4">Price</th>
                <th className="px-4 py-4">Available</th>
                <th className="px-4 py-4">Stock Status</th>
                <th className="px-4 py-4">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-10 text-center text-slate-500"
                  >
                    Loading inventory...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-10 text-center text-slate-500"
                  >
                    No products found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-5 py-4">

                      <p className="font-semibold text-slate-900">
                        {row.productName}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {row.productId}
                      </p>

                      {!row.purchasable && (
                        <span className="mt-2 inline-block text-xs font-medium text-amber-600">
                          Not for sale
                        </span>
                      )}

                    </td>

                    <td className="px-4 py-4 capitalize">
                      {row.sizeId}
                    </td>

                    <td className="px-4 py-4">
                      ₹{number(row.price)}
                    </td>

                    <td className="px-4 py-4 font-semibold">
                      {row.configured
                        ? number(row.availableQty)
                        : "—"}
                    </td>

                    <td className="px-4 py-4">
                      <StockBadge row={row} />
                    </td>

                    <td className="px-4 py-4">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => startEditing(row)}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50"
                      >
                        <Pencil size={13} />

                        {row.configured
                          ? "Adjust"
                          : "Set Stock"}
                      </button>
                    </td>

                  </tr>
                ))
              )}

            </tbody>

          </table>

        </div>
      </div>
    </section>
  );
}