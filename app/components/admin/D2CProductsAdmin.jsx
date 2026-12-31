"use client";

/**
 * D2CProductsAdmin — Admin Products Management Tab
 *
 * Features:
 * - List all products with filtering and search
 * - Edit product name, price, MRP, description, images, sizes, visibility
 * - View price history
 * - Activate/deactivate products independently
 * - Testing price warning
 *
 * Uses: GET/POST/PATCH /api/admin/products
 */

import { productImagePath } from "@/lib/d2cDisplay";
import D2CCollections, { useAdminGroups, GroupField, GroupOptions } from "./D2CCollections";
import React, { useState, useEffect, useCallback } from "react";
import {
  Package, Edit, Eye, EyeOff, AlertTriangle, RefreshCcw,
  Check, X, ChevronDown, ChevronUp, Image as ImageIcon,
  Tag, DollarSign, Layers, Clock,
} from "lucide-react";

const FILTER_OPTIONS = ["All", "Active", "Inactive", "Coming Soon", "Test Price"];
const SIZE_OPTIONS = ["single", "double", "queen", "king"];
const SIZE_LABELS = { single: "Single", double: "Double", queen: "Queen", king: "King" };

const inputCls = "w-full border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-slate-500 bg-white";
const labelCls = "block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wide";

function StatusBadge({ product }) {
  if (product.isArchived) return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-500">Archived</span>;
  if (product.isComingSoon) return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700">Coming Soon</span>;
  if (product.isActive) return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">Active</span>;
  return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600">Inactive</span>;
}

function TestPriceWarning() {
  return (
    <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800">
      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
      <div>
        <span className="font-bold">Testing price (₹1) active.</span>{" "}
        Set a production selling price and MRP before accepting real orders.
        The checkout blocks any order with a ₹1 total — this is intentional.
      </div>
    </div>
  );
}

export default function D2CProductsAdmin() {
  const groups = useAdminGroups();
  const [collectionFilter, setCollectionFilter] = useState("all");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [expandedHistory, setExpandedHistory] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState({
    productId: "", name: "", collection: "anime", collectionLabel: "The Anime Edit",
    price: "", mrp: "", description: "", shortDescription: "",
    fabricDetails: "", includes: "", careInstructions: "Machine wash cold. Tumble dry low. Do not bleach.",
    primaryImage: "", availableSizes: ["single"],
    isActive: false, isComingSoon: false, isFeatured: false, isNew: false,
    tags: "",
  });
  const [addSaving, setAddSaving] = useState(false);
  const [addMsg, setAddMsg] = useState("");

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/products", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load products.");
      setProducts(data.products || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const hasTestPrices = products.some((p) => p.isActive && p.isTestPrice);

  const filtered = products.filter((p) => {
    if (collectionFilter !== "all" && (p.collection ?? "anime") !== collectionFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!p.name.toLowerCase().includes(q) && !p.productId.toLowerCase().includes(q)) return false;
    }
    switch (filter) {
      case "Active":      return p.isActive && !p.isComingSoon && !p.isArchived;
      case "Inactive":    return !p.isActive && !p.isArchived;
      case "Coming Soon": return p.isComingSoon && !p.isArchived;
      case "Test Price":  return p.isTestPrice && !p.isArchived;
      default:            return !p.isArchived;
    }
  });

  function startEdit(product) {
    setEditingId(product.productId);
    setEditForm({
      name:            product.name            || "",
      collection:      product.collection ?? "anime",
      collectionLabel: product.collectionLabel || "",
      price:           product.price           ?? "",
      mrp:             product.mrp             ?? "",
      description:     product.description     || "",
      shortDescription:product.shortDescription|| "",
      fabricDetails:   product.fabricDetails   || "",
      includes:        (product.includes || []).join(", "),
      careInstructions:product.careInstructions|| "",
      primaryImage:    productImagePath(product.primaryImage),
      availableSizes:  product.availableSizes  || ["single"],
      isActive:        Boolean(product.isActive),
      isComingSoon:    Boolean(product.isComingSoon),
      isFeatured:      Boolean(product.isFeatured),
      isNew:           Boolean(product.isNew),
      tags:            (product.tags || []).join(", "),
      priceChangeNote: "",
    });
    setSaveMsg("");
  }

  async function handleSave(productId) {
    setSaving(true);
    setSaveMsg("");
    try {
      const payload = {
        ...editForm,
        primaryImage: productImagePath(editForm.primaryImage),
        price: Number(editForm.price),
        mrp:   Number(editForm.mrp),
        includes: editForm.includes.split(",").map((s) => s.trim()).filter(Boolean),
        tags:     editForm.tags.split(",").map((s) => s.trim()).filter(Boolean),
      };

      const res = await fetch(`/api/admin/products/${productId}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed.");

      setSaveMsg("Saved successfully.");
      setEditingId(null);
      await fetchProducts();
    } catch (err) {
      setSaveMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function quickToggle(product, field) {
    try {
      const res = await fetch(`/api/admin/products/${product.productId}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ [field]: !product[field] }),
      });
      if (res.ok) await fetchProducts();
    } catch {}
  }

  async function handleAddProduct(e) {
    e.preventDefault();
    setAddSaving(true);
    setAddMsg("");
    try {
      const payload = {
        ...addForm,
        primaryImage: productImagePath(addForm.primaryImage),
        price:    Number(addForm.price),
        mrp:      Number(addForm.mrp),
        includes: addForm.includes.split(",").map((s) => s.trim()).filter(Boolean),
        tags:     addForm.tags.split(",").map((s) => s.trim()).filter(Boolean),
      };

      const res = await fetch("/api/admin/products", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create product.");

      setAddMsg("Product created successfully.");
      setShowAddForm(false);
      setAddForm({
        productId: "", name: "", collection: "anime", collectionLabel: "The Anime Edit",
        price: "", mrp: "", description: "", shortDescription: "",
        fabricDetails: "", includes: "", careInstructions: "Machine wash cold. Tumble dry low. Do not bleach.",
        primaryImage: "", availableSizes: ["single"],
        isActive: false, isComingSoon: false, isFeatured: false, isNew: false,
        tags: "",
      });
      await fetchProducts();
    } catch (err) {
      setAddMsg(`Error: ${err.message}`);
    } finally {
      setAddSaving(false);
    }
  }

  function toggleSize(form, setForm, sizeId) {
    const current = form.availableSizes || [];
    if (current.includes(sizeId)) {
      setForm({ ...form, availableSizes: current.filter((s) => s !== sizeId) });
    } else {
      setForm({ ...form, availableSizes: [...current, sizeId] });
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400 text-sm">
        <RefreshCcw size={16} className="animate-spin mr-2" />
        Loading products…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-start gap-2">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        {error}
        <button onClick={fetchProducts} className="ml-auto underline text-xs">Retry</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-black text-slate-900 leading-none mb-1">Products</h1>
          <p className="text-xs text-slate-500">Manage the D2C product catalogue, pricing and visibility.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { groups.retry(); fetchProducts(); }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50">
            <RefreshCcw size={13} />Refresh
          </button>
          <button
            onClick={() => { setShowAddForm((v) => !v); setAddMsg(""); }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700"
          >
            + Add Product
          </button>
        </div>
      </div>

      <D2CCollections groups={groups} products={products} />

      {/* Test price warning */}
      {hasTestPrices && <TestPriceWarning />}

      {/* Add product form */}
      {showAddForm && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 p-6">
          <h2 className="text-sm font-black text-slate-900 mb-4">New Product</h2>
          <form onSubmit={handleAddProduct} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Product ID *</label>
              <input className={inputCls} value={addForm.productId} onChange={(e) => setAddForm({ ...addForm, productId: e.target.value })} placeholder="e.g. prod-anime-001" required />
              <p className="text-xs text-slate-400 mt-1">Stable identifier. Cannot be changed later.</p>
            </div>
            <div>
              <label className={labelCls}>Product Name *</label>
              <input className={inputCls} value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} placeholder="Luffy Anime Bedsheet Set" required />
            </div>
            <div>
              <label className={labelCls}>Selling Price (₹) *</label>
              <input className={inputCls} type="number" min="1" value={addForm.price} onChange={(e) => setAddForm({ ...addForm, price: e.target.value })} placeholder="1299" required />
            </div>
            <div>
              <label className={labelCls}>MRP (₹) *</label>
              <input className={inputCls} type="number" min="1" value={addForm.mrp} onChange={(e) => setAddForm({ ...addForm, mrp: e.target.value })} placeholder="1599" required />
            </div>
            <div>
              <label className={labelCls}>Primary Image Path</label>
              <input className={inputCls} value={addForm.primaryImage} onChange={(e) => setAddForm({ ...addForm, primaryImage: e.target.value })} placeholder="/products/luffy.png" />
              <p className="text-xs text-slate-400 mt-1">Use /products/filename.png. Keep the exact spelling and spaces.</p>
            </div>
            <GroupField rows={groups.rows} form={addForm} setForm={setAddForm} />
            <div className="md:col-span-2">
              <label className={labelCls}>Description</label>
              <textarea className={inputCls} rows={2} value={addForm.description} onChange={(e) => setAddForm({ ...addForm, description: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Includes (comma-separated)</label>
              <input className={inputCls} value={addForm.includes} onChange={(e) => setAddForm({ ...addForm, includes: e.target.value })} placeholder="1 Bedsheet, 2 Pillow Covers" />
            </div>
            <div>
              <label className={labelCls}>Available Sizes</label>
              <div className="flex gap-2 flex-wrap mt-1">
                {SIZE_OPTIONS.map((s) => (
                  <button
                    key={s} type="button"
                    onClick={() => toggleSize(addForm, setAddForm, s)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border ${addForm.availableSizes?.includes(s) ? "bg-teal-600 text-white border-teal-600" : "bg-white text-slate-600 border-slate-200"}`}
                  >
                    {SIZE_LABELS[s]}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-4 flex-wrap">
              {["isActive", "isComingSoon", "isFeatured", "isNew"].map((field) => (
                <label key={field} className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={Boolean(addForm[field])} onChange={(e) => setAddForm({ ...addForm, [field]: e.target.checked })} />
                  {field.replace("is", "")}
                </label>
              ))}
            </div>
            {addMsg && (
              <div className={`md:col-span-2 text-xs font-semibold ${addMsg.startsWith("Error") ? "text-red-600" : "text-emerald-700"}`}>{addMsg}</div>
            )}
            <div className="md:col-span-2 flex gap-3">
              <button type="submit" disabled={addSaving || !groups.rows.length} className="px-5 py-2 bg-teal-600 text-white text-xs font-bold rounded-xl hover:bg-teal-700 disabled:opacity-60">
                {addSaving ? "Creating…" : "Create Product"}
              </button>
              <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 border border-slate-200 text-slate-600 text-xs font-bold rounded-xl">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {saveMsg && !editingId && (
        <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">{saveMsg}</div>
      )}

      {/* Filter + Search */}
      <div className="flex gap-3 flex-wrap items-center">
        <div className="flex gap-1 p-1 bg-slate-100 rounded-xl flex-wrap">
          {FILTER_OPTIONS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${filter === f ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
            >
              {f}
            </button>
          ))}
        </div>
        <select
          className="max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
          aria-label="Filter products by collection"
          value={collectionFilter}
          onChange={e => setCollectionFilter(e.target.value)}
        >
          <option value="all">All Collections</option>
          <GroupOptions rows={groups.rows} />
        </select>
        <input
          className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-slate-400 bg-white min-w-[200px]"
          placeholder="Search by name or ID…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="text-xs text-slate-400 ml-auto">{filtered.length} product{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Product list */}
      <div className="space-y-4">
        {filtered.length === 0 && (
          <div className="text-center py-12 text-slate-400 text-sm">No products match this filter.</div>
        )}

        {filtered.map((product) => {
          const isEditing = editingId === product.productId;
          const group = groups.rows.find(g => g.id === (product.collection ?? "anime"));
          const discountPct = product.mrp > product.price
            ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
            : 0;

          return (
            <div key={product.productId} className={`rounded-2xl border bg-white overflow-hidden ${isEditing ? "border-teal-400 shadow-sm" : "border-slate-200"}`}>
              {/* Product header row */}
              <div className="flex items-start gap-4 p-5">
                {/* Image */}
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center">
                  {product.primaryImage ? (
                    <img
                      key={productImagePath(product.primaryImage)}
                      src={productImagePath(product.primaryImage)}
                      alt={product.name}
                      className="w-full h-full object-cover"
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                  ) : (
                    <ImageIcon size={20} className="text-slate-300" />
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2 flex-wrap mb-1">
                    <span className="font-black text-sm text-slate-900">{product.name}</span>
                    <StatusBadge product={product} />
                    {product.isTestPrice && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-700 flex items-center gap-1">
                        <AlertTriangle size={10} />Test Price
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 font-mono">{product.productId}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {group?.label || product.collectionLabel || product.collection}
                    {group?.visible === false && " (collection hidden)"}
                  </p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-sm font-black text-slate-900">₹{product.price?.toLocaleString("en-IN")}</span>
                    {product.mrp > product.price && (
                      <>
                        <span className="text-xs text-slate-400 line-through">₹{product.mrp?.toLocaleString("en-IN")}</span>
                        <span className="text-xs font-bold text-emerald-600">{discountPct}% off</span>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {(product.availableSizes || []).map((s) => (
                      <span key={s} className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-xs font-semibold">{SIZE_LABELS[s]}</span>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2 items-center shrink-0">
                  <button
                    onClick={() => quickToggle(product, "isActive")}
                    title={product.isActive ? "Deactivate" : "Activate"}
                    className={`p-2 rounded-lg border text-xs font-bold flex items-center gap-1 ${product.isActive ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-slate-50 border-slate-200 text-slate-500"}`}
                  >
                    {product.isActive ? <Eye size={13} /> : <EyeOff size={13} />}
                    {product.isActive ? "Active" : "Inactive"}
                  </button>
                  <button
                    onClick={() => isEditing ? setEditingId(null) : startEdit(product)}
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                    title="Edit product"
                  >
                    <Edit size={13} />
                  </button>
                </div>
              </div>

              {/* Edit form */}
              {isEditing && (
                <div className="border-t border-slate-100 p-5 bg-slate-50">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>Product Name</label>
                      <input className={inputCls} value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
                    </div>
                    <GroupField rows={groups.rows} form={editForm} setForm={setEditForm} />

                    {/* Pricing — highlighted section */}
                    <div className="md:col-span-2 bg-white rounded-xl border border-orange-200 p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <DollarSign size={14} className="text-orange-500" />
                        <span className="text-xs font-black text-slate-800 uppercase tracking-wide">Pricing</span>
                        {product.isTestPrice && <TestPriceWarning />}
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className={labelCls}>Selling Price (₹)</label>
                          <input className={inputCls} type="number" min="1" value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: e.target.value })} />
                          <p className="text-xs text-slate-400 mt-1">What customers pay. Must be integer rupees.</p>
                        </div>
                        <div>
                          <label className={labelCls}>MRP (₹)</label>
                          <input className={inputCls} type="number" min="1" value={editForm.mrp} onChange={(e) => setEditForm({ ...editForm, mrp: e.target.value })} />
                          <p className="text-xs text-slate-400 mt-1">Original price shown crossed out.</p>
                        </div>
                        <div className="col-span-2">
                          <label className={labelCls}>Price Change Note (optional)</label>
                          <input className={inputCls} value={editForm.priceChangeNote || ""} onChange={(e) => setEditForm({ ...editForm, priceChangeNote: e.target.value })} placeholder="e.g. Launch pricing adjustment" />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Primary Image Path</label>
                      <input className={inputCls} value={editForm.primaryImage} onChange={(e) => setEditForm({ ...editForm, primaryImage: e.target.value })} placeholder="/products/luffy.png" />
                      {editForm.primaryImage && (
                        <div className="mt-2 w-16 h-16 rounded-lg overflow-hidden bg-slate-100">
                          <img key={productImagePath(editForm.primaryImage)} src={productImagePath(editForm.primaryImage)} alt="preview" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                        </div>
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>Available Sizes</label>
                      <div className="flex gap-2 flex-wrap mt-1">
                        {SIZE_OPTIONS.map((s) => (
                          <button
                            key={s} type="button"
                            onClick={() => toggleSize(editForm, setEditForm, s)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold border ${editForm.availableSizes?.includes(s) ? "bg-teal-600 text-white border-teal-600" : "bg-white text-slate-600 border-slate-200"}`}
                          >
                            {SIZE_LABELS[s]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="md:col-span-2">
                      <label className={labelCls}>Description</label>
                      <textarea className={inputCls} rows={2} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
                    </div>

                    <div>
                      <label className={labelCls}>Includes (comma-separated)</label>
                      <input className={inputCls} value={editForm.includes} onChange={(e) => setEditForm({ ...editForm, includes: e.target.value })} placeholder="1 Bedsheet, 2 Pillow Covers" />
                    </div>

                    <div>
                      <label className={labelCls}>Fabric Details</label>
                      <input className={inputCls} value={editForm.fabricDetails} onChange={(e) => setEditForm({ ...editForm, fabricDetails: e.target.value })} />
                    </div>

                    <div>
                      <label className={labelCls}>Care Instructions</label>
                      <input className={inputCls} value={editForm.careInstructions} onChange={(e) => setEditForm({ ...editForm, careInstructions: e.target.value })} />
                    </div>

                    <div>
                      <label className={labelCls}>Tags (comma-separated)</label>
                      <input className={inputCls} value={editForm.tags} onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })} placeholder="anime, luffy, single" />
                    </div>

                    {/* Flags */}
                    <div className="md:col-span-2 flex flex-wrap gap-5">
                      {[
                        ["isActive",     "Active"],
                        ["isComingSoon", "Coming Soon"],
                        ["isFeatured",   "Featured"],
                        ["isNew",        "New Badge"],
                      ].map(([field, label]) => (
                        <label key={field} className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            checked={Boolean(editForm[field])}
                            onChange={(e) => setEditForm({ ...editForm, [field]: e.target.checked })}
                            className="w-4 h-4"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Price history */}
                  {product.priceHistory?.length > 0 && (
                    <div className="mt-4">
                      <button
                        onClick={() => setExpandedHistory(expandedHistory === product.productId ? null : product.productId)}
                        className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
                      >
                        <Clock size={12} />
                        Price history ({product.priceHistory.length} changes)
                        {expandedHistory === product.productId ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                      </button>
                      {expandedHistory === product.productId && (
                        <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                          {[...product.priceHistory].reverse().map((h, i) => (
                            <div key={i} className="text-xs text-slate-500 bg-white rounded-lg px-3 py-2 border border-slate-100 flex justify-between gap-4">
                              <span>₹{h.previousPrice} → ₹{h.newPrice} (MRP ₹{h.previousMrp} → ₹{h.newMrp})</span>
                              <span className="shrink-0">{new Date(h.changedAt).toLocaleDateString("en-IN")}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {saveMsg && (
                    <div className={`mt-3 text-xs font-semibold ${saveMsg.startsWith("Error") ? "text-red-600" : "text-emerald-700"}`}>{saveMsg}</div>
                  )}

                  <div className="flex gap-3 mt-4">
                    <button
                      onClick={() => handleSave(product.productId)}
                      disabled={saving || !groups.rows.length}
                      className="flex items-center gap-2 px-5 py-2 bg-teal-600 text-white text-xs font-black rounded-xl hover:bg-teal-700 disabled:opacity-60"
                    >
                      {saving ? <RefreshCcw size={12} className="animate-spin" /> : <Check size={12} />}
                      {saving ? "Saving…" : "Save Changes"}
                    </button>
                    <button
                      onClick={() => { setEditingId(null); setSaveMsg(""); }}
                      className="px-4 py-2 border border-slate-200 text-slate-600 text-xs font-bold rounded-xl hover:bg-slate-50 flex items-center gap-1"
                    >
                      <X size={12} />Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="text-xs text-slate-400 border-t border-slate-100 pt-4">
        <strong>Image management:</strong> Place product images in <code className="bg-slate-100 px-1 rounded">/public/products/</code> and enter the path above.
        Upload support via Cloudinary is available when CLOUDINARY_* environment variables are configured.
      </div>
    </div>
  );
}
