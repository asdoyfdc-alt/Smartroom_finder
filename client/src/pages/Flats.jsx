import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { getFlats, createFlat, updateFlat, deleteFlat, getMe } from "../api";

const FURNISHINGS = ["Furnished", "Semi-furnished", "Unfurnished"];
const AVAILABILITY = ["Available", "Occupied", "Reserved"];

// Inline SVG icons
const Icons = {
  Location: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  Rupee: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M12 3v12M19 21H5M19 9H5" />
    </svg>
  ),
  Bed: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M2 4v16" />
      <path d="M2 8h18a2 2 0 0 1 2 2v10" />
      <path d="M2 17h20" />
      <path d="M6 8v9" />
    </svg>
  ),
  Home: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  ),
  Calendar: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  Plus: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  Edit: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  Trash: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  ),
  X: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Message: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  ),
  User: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
    </svg>
  ),
  Search: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Filter: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  ),
  Building: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
    </svg>
  ),
};

function Avatar({ name }) {
  const initials = (name || "?").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  return <span className="chat-avatar" aria-hidden="true">{initials}</span>;
}

export default function Flats() {
  const navigate = useNavigate();
  const [flats, setFlats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [me, setMe] = useState(null);

  useEffect(() => { getMe().then(setMe).catch(() => {}); }, []);

  // Filter state
  const [filters, setFilters] = useState({
    location: "", min_rent: "", max_rent: "", bedrooms: "", availability: "",
  });

  // Add/edit form state
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [formError, setFormError] = useState("");

  function emptyForm() {
    return { location: "", rent: "", bedrooms: "1", furnishing: "Unfurnished", description: "", availability: "Available" };
  }

  useEffect(() => { loadFlats(); }, []);

  async function loadFlats() {
    try {
      setLoading(true);
      const { flats: f } = await getFlats(filters);
      setFlats(f);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const applyFilters = () => loadFlats();

  const onChangeFilter = (e) => setFilters({ ...filters, [e.target.name]: e.target.value });

  const clearFilters = () => {
    setFilters({ location: "", min_rent: "", max_rent: "", bedrooms: "", availability: "" });
    loadFlats();
  };

  const startAdd = () => {
    setEditingId("__new__");
    setForm(emptyForm());
    setFormError("");
  };

  const startEdit = (flat) => {
    setEditingId(flat.id);
    setForm({
      location: flat.location,
      rent: String(flat.rent),
      bedrooms: String(flat.bedrooms),
      furnishing: flat.furnishing,
      description: flat.description ?? "",
      availability: flat.availability,
    });
    setFormError("");
  };

  const cancelForm = () => { setEditingId(null); setFormError(""); };

  const onSubmitForm = async (e) => {
    e.preventDefault();
    setFormError("");
    const payload = {
      location: form.location.trim(),
      rent: Number(form.rent),
      bedrooms: Number(form.bedrooms),
      furnishing: form.furnishing,
      description: form.description.trim(),
      availability: form.availability,
    };
    if (!payload.location) { setFormError("Location is required."); return; }
    if (!payload.rent || payload.rent <= 0) { setFormError("Valid rent is required."); return; }
    try {
      if (editingId === "__new__") {
        await createFlat(payload);
      } else {
        await updateFlat(Number(editingId), payload);
      }
      cancelForm();
      setMsg(editingId === "__new__" ? "Flat added." : "Flat updated.");
      loadFlats();
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Remove this flat listing?")) return;
    try {
      await deleteFlat(id);
      setMsg("Flat removed.");
      loadFlats();
    } catch (err) {
      setError(err.message);
    }
  };

  const hasActiveFilters = Object.values(filters).some(v => v !== "");

  return (
    <div className="container">
      <a href="/" className="back-link"><Icons.X /> Back</a>
      <h1>Your Listings</h1>
      <p className="subtitle">Manage rental flats — add, edit, and track availability.</p>

      {msg && <div className="success">{msg}</div>}
      {error && <div className="error">{error}</div>}

      {/* Filter bar */}
      <div className="card filter-bar">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ fontSize: 17, fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}>
            <Icons.Filter /> Filters
          </h2>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="btn-secondary" style={{ width: "auto", fontSize: 14, padding: "6px 12px" }}>
              Clear all
            </button>
          )}
        </div>
        <div className="filter-row">
          <div>
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Location /> Location
            </label>
            <input name="location" placeholder="City or area…" value={filters.location} onChange={onChangeFilter} />
          </div>
          <div>
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Rupee /> Min rent
            </label>
            <input name="min_rent" type="number" placeholder="₹" value={filters.min_rent} onChange={onChangeFilter} />
          </div>
          <div>
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Rupee /> Max rent
            </label>
            <input name="max_rent" type="number" placeholder="₹" value={filters.max_rent} onChange={onChangeFilter} />
          </div>
          <div>
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Bed /> Beds
            </label>
            <select name="bedrooms" value={filters.bedrooms} onChange={onChangeFilter}>
              <option value="">Any</option>
              {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Calendar /> Status
            </label>
            <select name="availability" value={filters.availability} onChange={onChangeFilter}>
              <option value="">Any</option>
              {AVAILABILITY.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <button onClick={applyFilters} className="btn-primary" style={{ width: "auto", whiteSpace: "nowrap" }}>
            <Icons.Search style={{ marginRight: 6 }} /> Apply
          </button>
        </div>
      </div>

      {/* Add / Edit form */}
      {editingId !== null && (
        <div className="card form-card">
          <h2 style={{ fontSize: 22, fontWeight: 600, marginBottom: 20 }}>
            {editingId === "__new__" ? "New Listing" : "Edit Listing"}
          </h2>
          {formError && <div className="error">{formError}</div>}
          <form onSubmit={onSubmitForm}>
            <div className="field">
              <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Icons.Location /> Location <span style={{ color: "var(--sys-red)" }}>*</span>
              </label>
              <input name="location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required placeholder="e.g., Koramangala, Bangalore" />
            </div>
            <div className="field">
              <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Icons.Rupee /> Monthly Rent <span style={{ color: "var(--sys-red)" }}>*</span>
              </label>
              <input name="rent" type="number" min="1" value={form.rent} onChange={(e) => setForm({ ...form, rent: e.target.value })} required placeholder="₹" />
            </div>
            <div className="field">
              <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Icons.Bed /> Bedrooms
              </label>
              <select name="bedrooms" value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}>
                {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Icons.Home /> Furnishing
              </label>
              <select name="furnishing" value={form.furnishing} onChange={(e) => setForm({ ...form, furnishing: e.target.value })}>
                {FURNISHINGS.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Icons.Calendar /> Availability
              </label>
              <select name="availability" value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })}>
                {AVAILABILITY.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                Description
              </label>
              <textarea name="description" rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional — nearby metro, parking, amenities…" />
            </div>
            <div className="btn-group">
              <button type="submit" className="btn-primary">{editingId === "__new__" ? "Add Listing" : "Save Changes"}</button>
              <button type="button" onClick={cancelForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Listings header + add button */}
      <div className="actions-row">
        <h2 className="section-title">{loading ? "Loading…" : `${flats.length} listing${flats.length !== 1 ? "s" : ""}`}</h2>
        <button onClick={startAdd} className="btn-primary" style={{ width: "auto" }}>
          <Icons.Plus style={{ marginRight: 6 }} /> Add Listing
        </button>
      </div>

      {/* Empty state with hero moment */}
      {loading && flats.length === 0 ? (
        <p className="empty-hint">Loading listings…</p>
      ) : !flats.length ? (
        <div className="hero-empty">
          <Icons.Building className="hero-empty-icon" />
          <h3 className="hero-empty-title">No listings yet</h3>
          <p className="hero-empty-desc">Create your first rental listing to start managing flats. Add location, rent, photos, and availability — all in one place.</p>
          <button onClick={startAdd} className="btn-primary" style={{ width: "auto", minWidth: 200 }}>
            <Icons.Plus style={{ marginRight: 6 }} /> Create Listing
          </button>
        </div>
      ) : (
        <div className="flat-grid">
          {flats.map((flat) => (
            <div key={flat.id} className="flat-card">
              <div className="flat-header">
                <span className="flat-location">
                  <Icons.Location style={{ marginRight: 6, fontSize: 14, opacity: 0.6 }} />
                  {flat.location}
                </span>
                <span className={`avail-pill ${flat.availability.toLowerCase()}`}>{flat.availability}</span>
              </div>
              <div className="flat-rent">
                <Icons.Rupee style={{ marginRight: 4, fontSize: 16 }} />
                {Number(flat.rent).toLocaleString("en-IN")} <span style={{ fontWeight: 400, fontSize: 15, opacity: 0.7 }}>/month</span>
              </div>
              <div className="flat-meta">
                <span>
                  <Icons.Bed style={{ marginRight: 4, fontSize: 13, verticalAlign: "-2px" }} />
                  {flat.bedrooms} bed{flat.bedrooms > 1 ? "s" : ""}
                </span>
                <span className="dot">·</span>
                <span>
                  <Icons.Home style={{ marginRight: 4, fontSize: 13, verticalAlign: "-2px" }} />
                  {flat.furnishing}
                </span>
              </div>
              {flat.description && <div className="flat-desc">{flat.description}</div>}
              {flat.owner_id && (
                <div className="flat-owner">
                  <Avatar name={flat.owner_name} />
                  <div className="flat-owner-text">
                    <span className="flat-owner-name">{flat.owner_name}</span>
                    {flat.owner_occupation && <span className="flat-owner-occ">{flat.owner_occupation}</span>}
                  </div>
                  <Link className="icon-btn" to={`/profile/${flat.owner_id}`} title="View owner"><Icons.User /></Link>
                </div>
              )}
              <div className="flat-actions">
                {(flat.owner_id === me?.id || !flat.owner_id) && (
                  <>
                    <button onClick={() => startEdit(flat)} className="btn-inline btn-inline-blue" title="Edit">
                      <Icons.Edit style={{ marginRight: 4 }} /> Edit
                    </button>
                    <button onClick={() => handleDelete(flat.id)} className="btn-inline btn-inline-red" title="Delete">
                      <Icons.Trash style={{ marginRight: 4 }} /> Delete
                    </button>
                  </>
                )}
                {flat.owner_id && flat.owner_id !== me?.id && (
                  <button className="btn-secondary" onClick={() => navigate(`/messages/${me?.id}?with=${flat.owner_id}`)} disabled={!me}>
                    <Icons.Message /> Connect
                  </button>
                )}
                {flat.owner_id === me?.id && <span className="flat-mine">Your listing</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}