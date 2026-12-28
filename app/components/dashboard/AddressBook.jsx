"use client";

import { useState, useEffect, useCallback } from "react";
import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Star,
  Home,
  Briefcase,
  MoreHorizontal,
  Check,
  X,
  Loader,
  AlertCircle,
  Navigation,
} from "lucide-react";

const PETROL = "#032026";
const TURQUOISE = "#05D4B5";
const LINEN = "#FAF9F6";

const inputStyle = {
  width: "100%",
  padding: "0.75rem 1rem",
  border: "1.5px solid rgba(3,32,38,0.15)",
  background: "#fff",
  color: PETROL,
  fontSize: "0.8125rem",
  outline: "none",
  boxSizing: "border-box",
};

const inputFocusStyle = {
  ...inputStyle,
  borderColor: TURQUOISE,
};

const labelStyle = {
  display: "block",
  fontSize: "0.6rem",
  fontWeight: 800,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: PETROL,
  opacity: 0.6,
  marginBottom: "0.375rem",
};

const errorStyle = {
  fontSize: "0.7rem",
  color: "#E53E3E",
  marginTop: "0.25rem",
};

const EMPTY_FORM = {
  recipientName: "",
  mobile: "",
  flatNo: "",
  building: "",
  area: "",
  landmark: "",
  pincode: "",
  city: "",
  state: "",
  country: "India",
  addressType: "Home",
};

function AddressTypeIcon({ type }) {
  if (type === "Work") return <Briefcase size={13} />;
  if (type === "Other") return <MoreHorizontal size={13} />;
  return <Home size={13} />;
}

function AddressForm({ initial, onSave, onCancel, saving }) {
  const [form, setForm] = useState(initial || EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [pinLoading, setPinLoading] = useState(false);
  const [pinStatus, setPinStatus] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoMessage, setGeoMessage] = useState("");
  const [focusedField, setFocusedField] = useState(null);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const lookupPin = useCallback(async (pin) => {
    if (!/^[1-9]\d{5}$/.test(pin)) return;
    setPinLoading(true);
    setPinStatus("Detecting…");
    try {
      const res = await fetch(`/api/user/addresses/lookup?pin=${pin}`);
      const data = await res.json();
      if (res.ok && data.city) {
        setForm((f) => ({
          ...f,
          city: f.city || data.city,
          state: f.state || data.state,
        }));
        setPinStatus("City & state detected");
        setTimeout(() => setPinStatus(""), 2500);
      } else {
        setPinStatus("PIN not found — please enter city & state manually");
        setTimeout(() => setPinStatus(""), 3000);
      }
    } catch {
      setPinStatus("");
    } finally {
      setPinLoading(false);
    }
  }, []);

  const handlePinChange = (e) => {
    const val = e.target.value.replace(/\D/g, "").slice(0, 6);
    setForm((f) => ({ ...f, pincode: val }));
    if (val.length === 6) lookupPin(val);
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage("Geolocation is not supported by your browser. Please enter your address manually.");
      return;
    }
    setGeoLoading(true);
    setGeoMessage("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setForm((f) => ({ ...f, lat: latitude, lng: longitude }));
        try {
          const res = await fetch(`/api/user/addresses/geocode?lat=${latitude}&lng=${longitude}`);
          const data = await res.json();
          if (res.status === 503 && data.notConfigured) {
            setGeoMessage("Location detected but city/state lookup is not configured. Please enter city and state manually.");
          } else if (res.ok) {
            setForm((f) => ({
              ...f,
              city: f.city || data.city || "",
              state: f.state || data.state || "",
              pincode: f.pincode || data.pincode || "",
            }));
            setGeoMessage("Location detected. Please verify the fields below.");
          } else {
            setGeoMessage("Location detected. Please enter your city and state manually.");
          }
        } catch {
          setGeoMessage("Location detected. Please enter city and state manually.");
        } finally {
          setGeoLoading(false);
        }
      },
      () => {
        setGeoLoading(false);
        setGeoMessage("Location access denied. Please enter your address manually.");
      }
    );
  };

  const validate = () => {
    const e = {};
    if (!form.recipientName.trim()) e.recipientName = "Name is required";
    if (!/^\d{10}$/.test(form.mobile.trim())) e.mobile = "Enter a valid 10-digit mobile number";
    if (!form.flatNo.trim()) e.flatNo = "Flat / house number is required";
    if (!form.building.trim()) e.building = "Building and street are required";
    if (!form.area.trim()) e.area = "Area / locality is required";
    if (!/^[1-9]\d{5}$/.test(form.pincode.trim())) e.pincode = "Enter a valid 6-digit PIN code";
    if (!form.city.trim()) e.city = "City is required";
    if (!form.state.trim()) e.state = "State is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSave(form);
  };

  const field = (name, label, placeholder, opts = {}) => (
    <div style={{ marginBottom: "0.875rem" }}>
      <label style={labelStyle}>{label}{opts.optional && <span style={{ fontWeight: 500, textTransform: "none", letterSpacing: 0, fontSize: "0.75rem", marginLeft: "0.35rem" }}>(optional)</span>}</label>
      <input
        type={opts.type || "text"}
        inputMode={opts.inputMode}
        maxLength={opts.maxLength}
        value={form[name]}
        onChange={opts.onChange || set(name)}
        placeholder={placeholder}
        style={focusedField === name ? inputFocusStyle : inputStyle}
        onFocus={() => setFocusedField(name)}
        onBlur={() => setFocusedField(null)}
        autoComplete={opts.autoComplete}
      />
      {errors[name] && <p style={errorStyle}>{errors[name]}</p>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column" }}>
      {/* Use My Location */}
      <button
        type="button"
        onClick={handleUseLocation}
        disabled={geoLoading}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          marginBottom: "1rem",
          padding: "0.6rem 1rem",
          border: `1.5px solid ${TURQUOISE}`,
          background: "rgba(5,212,181,0.06)",
          color: PETROL,
          fontSize: "0.72rem",
          fontWeight: 700,
          cursor: geoLoading ? "wait" : "pointer",
          letterSpacing: "0.04em",
        }}
      >
        {geoLoading ? <Loader size={14} style={{ animation: "spin 1s linear infinite" }} /> : <Navigation size={14} />}
        Use My Location
      </button>
      {geoMessage && (
        <p style={{ fontSize: "0.72rem", color: PETROL, opacity: 0.7, marginBottom: "0.75rem", padding: "0.5rem 0.75rem", background: "rgba(3,32,38,0.04)", borderLeft: `2px solid ${TURQUOISE}` }}>
          {geoMessage}
        </p>
      )}

      {field("recipientName", "Recipient Name", "Full name", { autoComplete: "name" })}
      {field("mobile", "Mobile Number", "10-digit mobile", { inputMode: "numeric", maxLength: 10, onChange: (e) => setForm((f) => ({ ...f, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) })) })}
      {field("flatNo", "Flat / House Number", "Flat 4B, Block C", { autoComplete: "address-line1" })}
      {field("building", "Building & Street", "Building name, street", { autoComplete: "address-line2" })}
      {field("area", "Area / Locality", "Sector 15, Dwarka", {})}
      {field("landmark", "Landmark", "Near metro station", { optional: true })}

      <div style={{ marginBottom: "0.875rem" }}>
        <label style={labelStyle}>PIN Code</label>
        <div style={{ position: "relative" }}>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={form.pincode}
            onChange={handlePinChange}
            placeholder="110001"
            style={focusedField === "pincode" ? inputFocusStyle : inputStyle}
            onFocus={() => setFocusedField("pincode")}
            onBlur={() => setFocusedField(null)}
          />
          {pinLoading && (
            <Loader size={14} style={{ position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)", animation: "spin 1s linear infinite", color: TURQUOISE }} />
          )}
        </div>
        {pinStatus && <p style={{ fontSize: "0.68rem", color: pinStatus.includes("not found") ? "#E53E3E" : TURQUOISE, marginTop: "0.25rem" }}>{pinStatus}</p>}
        {errors.pincode && <p style={errorStyle}>{errors.pincode}</p>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "0.875rem" }}>
        <div>
          <label style={labelStyle}>City</label>
          <input
            type="text"
            value={form.city}
            onChange={set("city")}
            placeholder="New Delhi"
            style={focusedField === "city" ? inputFocusStyle : inputStyle}
            onFocus={() => setFocusedField("city")}
            onBlur={() => setFocusedField(null)}
          />
          {errors.city && <p style={errorStyle}>{errors.city}</p>}
        </div>
        <div>
          <label style={labelStyle}>State</label>
          <input
            type="text"
            value={form.state}
            onChange={set("state")}
            placeholder="Delhi"
            style={focusedField === "state" ? inputFocusStyle : inputStyle}
            onFocus={() => setFocusedField("state")}
            onBlur={() => setFocusedField(null)}
          />
          {errors.state && <p style={errorStyle}>{errors.state}</p>}
        </div>
      </div>

      <div style={{ marginBottom: "1rem" }}>
        <label style={labelStyle}>Address Type</label>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          {["Home", "Work", "Other"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setForm((f) => ({ ...f, addressType: t }))}
              style={{
                padding: "0.4rem 0.875rem",
                border: `1.5px solid ${form.addressType === t ? TURQUOISE : "rgba(3,32,38,0.15)"}`,
                background: form.addressType === t ? "rgba(5,212,181,0.08)" : "#fff",
                color: PETROL,
                fontSize: "0.7rem",
                fontWeight: 700,
                cursor: "pointer",
                letterSpacing: "0.04em",
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
        <button
          type="submit"
          disabled={saving}
          style={{
            flex: 1,
            padding: "0.75rem",
            background: PETROL,
            color: LINEN,
            border: "none",
            fontSize: "0.72rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            cursor: saving ? "wait" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.5rem",
          }}
        >
          {saving ? <Loader size={14} style={{ animation: "spin 1s linear infinite" }} /> : <Check size={14} />}
          {saving ? "Saving…" : "Save Address"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: "0.75rem 1rem",
            background: "none",
            border: `1.5px solid rgba(3,32,38,0.15)`,
            color: PETROL,
            fontSize: "0.72rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Cancel
        </button>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </form>
  );
}

function AddressCard({ addr, isDefault, onSetDefault, onEdit, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <article
      style={{
        border: `1.5px solid ${isDefault ? TURQUOISE : "rgba(3,32,38,0.12)"}`,
        padding: "1rem",
        background: isDefault ? "rgba(5,212,181,0.04)" : LINEN,
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
      }}
    >
      {/* Type badge + default star */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
        <span style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.25rem",
          fontSize: "0.6rem",
          fontWeight: 800,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: TURQUOISE,
          border: `1px solid ${TURQUOISE}`,
          padding: "0.15rem 0.4rem",
        }}>
          <AddressTypeIcon type={addr.addressType} />
          {addr.addressType}
        </span>
        {isDefault && (
          <span style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.25rem",
            fontSize: "0.6rem",
            fontWeight: 800,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: PETROL,
            background: "rgba(3,32,38,0.08)",
            padding: "0.15rem 0.5rem",
          }}>
            <Star size={10} /> Default
          </span>
        )}
      </div>

      <p style={{ fontSize: "0.8125rem", fontWeight: 700, color: PETROL, margin: 0 }}>{addr.recipientName}</p>
      <p style={{ fontSize: "0.75rem", color: "rgba(3,32,38,0.65)", margin: 0 }}>{addr.mobile}</p>
      <p style={{ fontSize: "0.75rem", color: "rgba(3,32,38,0.65)", margin: 0 }}>
        {addr.flatNo}, {addr.building}, {addr.area}
        {addr.landmark ? `, near ${addr.landmark}` : ""}
      </p>
      <p style={{ fontSize: "0.75rem", color: "rgba(3,32,38,0.65)", margin: 0 }}>
        {addr.city}, {addr.state} — {addr.pincode}
      </p>

      {/* Actions */}
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.5rem", paddingTop: "0.5rem", borderTop: "1px solid rgba(3,32,38,0.08)" }}>
        <button
          type="button"
          onClick={onEdit}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.3rem",
            fontSize: "0.68rem",
            fontWeight: 700,
            color: PETROL,
            background: "none",
            border: `1px solid rgba(3,32,38,0.15)`,
            padding: "0.3rem 0.6rem",
            cursor: "pointer",
          }}
        >
          <Pencil size={11} /> Edit
        </button>
        {!isDefault && (
          <button
            type="button"
            onClick={onSetDefault}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.3rem",
              fontSize: "0.68rem",
              fontWeight: 700,
              color: PETROL,
              background: "none",
              border: `1px solid ${TURQUOISE}`,
              padding: "0.3rem 0.6rem",
              cursor: "pointer",
            }}
          >
            <Star size={11} /> Set Default
          </button>
        )}
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.3rem",
              fontSize: "0.68rem",
              fontWeight: 700,
              color: "#E53E3E",
              background: "none",
              border: `1px solid rgba(229,62,62,0.3)`,
              padding: "0.3rem 0.6rem",
              cursor: "pointer",
            }}
          >
            <Trash2 size={11} /> Delete
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onDelete}
              style={{
                fontSize: "0.68rem",
                fontWeight: 800,
                color: "#fff",
                background: "#E53E3E",
                border: "none",
                padding: "0.3rem 0.7rem",
                cursor: "pointer",
              }}
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              style={{
                fontSize: "0.68rem",
                fontWeight: 700,
                color: PETROL,
                background: "none",
                border: `1px solid rgba(3,32,38,0.15)`,
                padding: "0.3rem 0.6rem",
                cursor: "pointer",
              }}
            >
              <X size={11} />
            </button>
          </>
        )}
      </div>
    </article>
  );
}

export default function AddressBook({ user, onUpdate }) {
  const [addresses, setAddresses] = useState([]);
  const [defaultAddressId, setDefaultAddressId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadAddresses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/user/addresses");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load addresses.");
      setAddresses(data.addresses || []);
      setDefaultAddressId(data.defaultAddressId || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  const notify = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 3000);
  };

  const handleAdd = async (form) => {
    setSaving(true);
    setActionError("");
    try {
      const res = await fetch("/api/user/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save address.");
      const newAddresses = [...addresses, data.address];
      setAddresses(newAddresses);
      setDefaultAddressId(data.defaultAddressId);
      setShowAddForm(false);
      notify("Address saved.");
      if (onUpdate) onUpdate({ ...user, savedAddresses: newAddresses, defaultAddressId: data.defaultAddressId });
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (addressId, form) => {
    setSaving(true);
    setActionError("");
    try {
      const res = await fetch(`/api/user/addresses/${addressId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update address.");
      const newAddresses = addresses.map((a) => (a.addressId === addressId ? data.address : a));
      setAddresses(newAddresses);
      setDefaultAddressId(data.defaultAddressId);
      setEditingId(null);
      notify("Address updated.");
      if (onUpdate) onUpdate({ ...user, savedAddresses: newAddresses, defaultAddressId: data.defaultAddressId });
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addressId) => {
    setActionError("");
    try {
      const res = await fetch(`/api/user/addresses/${addressId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete address.");
      const newAddresses = addresses.filter((a) => a.addressId !== addressId);
      setAddresses(newAddresses);
      setDefaultAddressId(data.defaultAddressId);
      notify("Address removed.");
      if (onUpdate) onUpdate({ ...user, savedAddresses: newAddresses, defaultAddressId: data.defaultAddressId });
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleSetDefault = async (addressId) => {
    setActionError("");
    try {
      const res = await fetch(`/api/user/addresses/${addressId}/default`, { method: "PATCH" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not set default.");
      setDefaultAddressId(data.defaultAddressId);
      notify("Default address updated.");
      if (onUpdate) onUpdate({ ...user, savedAddresses: addresses, defaultAddressId: data.defaultAddressId });
    } catch (err) {
      setActionError(err.message);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "2rem 0", color: PETROL, opacity: 0.6 }}>
        <Loader size={18} style={{ animation: "spin 1s linear infinite" }} />
        <span style={{ fontSize: "0.8rem" }}>Loading addresses…</span>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "1rem", background: "rgba(229,62,62,0.06)", borderLeft: "2px solid #E53E3E", color: "#E53E3E", fontSize: "0.8rem" }}>
        <AlertCircle size={16} /> {error}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {successMsg && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem 1rem", background: "rgba(5,212,181,0.08)", borderLeft: `2px solid ${TURQUOISE}`, fontSize: "0.78rem", fontWeight: 700, color: PETROL }}>
          <Check size={15} /> {successMsg}
        </div>
      )}
      {actionError && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem 1rem", background: "rgba(229,62,62,0.06)", borderLeft: "2px solid #E53E3E", fontSize: "0.78rem", color: "#E53E3E" }}>
          <AlertCircle size={15} /> {actionError}
        </div>
      )}

      {/* Address grid */}
      {addresses.length > 0 ? (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: "1rem",
        }}>
          {addresses.map((addr) =>
            editingId === addr.addressId ? (
              <div key={addr.addressId} style={{ gridColumn: "1 / -1", border: `1.5px solid ${TURQUOISE}`, padding: "1.25rem", background: LINEN }}>
                <p style={{ fontSize: "0.65rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: PETROL, opacity: 0.6, marginBottom: "1rem" }}>
                  Edit Address
                </p>
                <AddressForm
                  initial={{
                    recipientName: addr.recipientName,
                    mobile: addr.mobile,
                    flatNo: addr.flatNo,
                    building: addr.building,
                    area: addr.area,
                    landmark: addr.landmark || "",
                    pincode: addr.pincode,
                    city: addr.city,
                    state: addr.state,
                    country: addr.country || "India",
                    addressType: addr.addressType || "Home",
                  }}
                  onSave={(form) => handleEdit(addr.addressId, form)}
                  onCancel={() => setEditingId(null)}
                  saving={saving}
                />
              </div>
            ) : (
              <AddressCard
                key={addr.addressId}
                addr={addr}
                isDefault={defaultAddressId === addr.addressId}
                onSetDefault={() => handleSetDefault(addr.addressId)}
                onEdit={() => { setEditingId(addr.addressId); setShowAddForm(false); }}
                onDelete={() => handleDelete(addr.addressId)}
              />
            )
          )}
        </div>
      ) : (
        <div style={{ textAlign: "center", padding: "2.5rem 1rem", border: `1.5px dashed rgba(3,32,38,0.15)` }}>
          <MapPin size={28} style={{ color: PETROL, opacity: 0.3, marginBottom: "0.75rem" }} />
          <p style={{ fontSize: "0.8rem", color: PETROL, opacity: 0.55 }}>No saved addresses yet. Add one to speed up checkout.</p>
        </div>
      )}

      {/* Add new address */}
      {addresses.length >= 10 && !showAddForm ? (
        <p style={{ fontSize: "0.75rem", color: PETROL, opacity: 0.6, padding: "0.75rem", background: "rgba(3,32,38,0.04)" }}>
          You&apos;ve reached the 10-address limit. Delete an address to add a new one.
        </p>
      ) : showAddForm ? (
        <div style={{ border: `1.5px solid ${TURQUOISE}`, padding: "1.25rem", background: LINEN }}>
          <p style={{ fontSize: "0.65rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: PETROL, opacity: 0.6, marginBottom: "1rem" }}>
            New Address
          </p>
          <AddressForm
            initial={EMPTY_FORM}
            onSave={handleAdd}
            onCancel={() => setShowAddForm(false)}
            saving={saving}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => { setShowAddForm(true); setEditingId(null); setActionError(""); }}
          style={{
            alignSelf: "flex-start",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            padding: "0.75rem 1.25rem",
            border: `1.5px solid ${PETROL}`,
            background: "none",
            color: PETROL,
            fontSize: "0.72rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            cursor: "pointer",
          }}
        >
          <Plus size={14} /> Add New Address
        </button>
      )}
    </div>
  );
}
