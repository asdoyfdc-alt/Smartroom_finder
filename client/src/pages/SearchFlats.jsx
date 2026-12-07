import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { getFlats, getMe } from "../api";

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
  Search: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Building: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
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
};

function Avatar({ name }) {
  const initials = (name || "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  return <span className="chat-avatar" aria-hidden="true">{initials}</span>;
}

export default function SearchFlats() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [flats, setFlats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [me, setMe] = useState(null);

  useEffect(() => { getMe().then(setMe).catch(() => {}); }, []);

  const initialLocation = searchParams.get("location") || "";
  const initialMaxRent = searchParams.get("max_rent") || "";

  const [location, setLocation] = useState(initialLocation);
  const [maxRent, setMaxRent] = useState(initialMaxRent);

  useEffect(() => {
    if (initialLocation || initialMaxRent) {
      doSearch();
    }
  }, []);

  async function doSearch() {
    setLoading(true);
    setError("");
    try {
      const params = { availability: "Available" };
      if (location.trim()) params.location = location.trim();
      if (maxRent) params.max_rent = maxRent;
      const { flats: f } = await getFlats(params);
      setFlats(f);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const onSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (location.trim()) params.set("location", location.trim());
    if (maxRent) params.set("max_rent", maxRent);
    setSearchParams(params);
    doSearch();
  };

  const clearSearch = () => {
    setLocation("");
    setMaxRent("");
    setSearchParams({});
    setFlats([]);
  };

  const hasSearched = location || maxRent || flats.length > 0 || loading;

  return (
    <div className="container">
      <a href="/" className="back-link"><Icons.X /> Back</a>
      <h1>Find Your Flat</h1>
      <p className="subtitle">Search by location and budget — see available listings instantly.</p>

      {error && <div className="error">{error}</div>}

      {/* Search form */}
      <form onSubmit={onSubmit} className="card" style={{ marginBottom: "var(--space-5)" }}>
        <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap", alignItems: "flex-end" }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Location /> Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City or area…"
              style={{ width: "100%" }}
            />
          </div>
          <div style={{ flex: 1, minWidth: 160 }}>
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Rupee /> Max Rent
            </label>
            <input
              type="number"
              min="1"
              value={maxRent}
              onChange={(e) => setMaxRent(e.target.value)}
              placeholder="₹"
              style={{ width: "100%" }}
            />
          </div>
          <button type="submit" className="btn-primary" style={{ width: "auto", whiteSpace: "nowrap" }}>
            <Icons.Search style={{ marginRight: 6 }} /> Search
          </button>
          {(location || maxRent) && (
            <button type="button" onClick={clearSearch} className="btn-secondary" style={{ width: "auto", whiteSpace: "nowrap" }}>
              Clear
            </button>
          )}
        </div>
      </form>

      {/* Results */}
      {!hasSearched ? (
        <div className="hero-empty">
          <Icons.Building className="hero-empty-icon" />
          <h3 className="hero-empty-title">Find your flat</h3>
          <p className="hero-empty-desc">Enter a location and maximum rent to search available listings.</p>
        </div>
      ) : loading ? (
        <div className="flat-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flat-card skeleton">
              <div className="skel-line" style={{ width: "60%", height: 20, borderRadius: 8, marginBottom: 8 }} />
              <div className="skel-line" style={{ width: "40%", height: 24, borderRadius: 8, marginBottom: 8 }} />
              <div className="skel-line" style={{ width: "80%", height: 16, borderRadius: 6, marginBottom: 6 }} />
              <div className="skel-line" style={{ width: "50%", height: 16, borderRadius: 6 }} />
            </div>
          ))}
        </div>
      ) : !flats.length ? (
        <div className="hero-empty">
          <Icons.Building className="hero-empty-icon" />
          <h3 className="hero-empty-title">No matching flats</h3>
          <p className="hero-empty-desc">
            {location && maxRent
              ? `No available flats in ${location} under ₹${Number(maxRent).toLocaleString("en-IN")}. Try a nearby area or increase your budget.`
              : location
              ? `No available flats in ${location}. Try a different area or check back later.`
              : `No available flats under ₹${Number(maxRent).toLocaleString("en-IN")}. Increase your budget or add a location.`}
          </p>
        </div>
      ) : (
        <>
          <div className="actions-row" style={{ marginBottom: "var(--space-3)" }}>
            <h2 className="section-title">{flats.length} flat{flats.length !== 1 ? "s" : ""} found</h2>
          </div>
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
        </>
      )}
    </div>
  );
}