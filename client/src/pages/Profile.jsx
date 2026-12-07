import React from "react";
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getProfile, updateProfile, getMatches } from "../api";

const OCCUPATIONS = ["Student", "Working Professional"];
const FOODS = ["Vegetarian", "Non-Vegetarian", "Eggetarian"];
const SLEEP = ["Early Sleeper", "Late Sleeper", "Flexible"];
const GENDERS = ["Male", "Female", "Prefer not to say"];

const FIELDS = [
  { key: "full_name", label: "Full Name", icon: "User" },
  { key: "age", label: "Age", type: "number", icon: "Calendar" },
  { key: "gender", label: "Gender", select: true, options: GENDERS, icon: "Gender" },
  { key: "occupation", label: "Occupation", select: true, options: OCCUPATIONS, icon: "Briefcase" },
  { key: "budget", label: "Monthly Budget (₹)", type: "number", icon: "Wallet" },
  { key: "preferred_location", label: "Preferred Location", icon: "MapPin" },
  { key: "food_preference", label: "Food Preference", select: true, options: FOODS, icon: "Utensils" },
  { key: "sleeping_habits", label: "Sleeping Habits", select: true, options: SLEEP, icon: "Moon" },
];

// Inline SVG icons (same as Register)
const Icons = {
  User: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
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
  Briefcase: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  ),
  Wallet: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
      <path d="M3 5v14a2 2 0 0 0 2 2h16v-4" />
      <line x1="15" y1="12" x2="15.01" y2="12" />
    </svg>
  ),
  MapPin: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  Utensils: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
      <path d="M7 2v20" />
      <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2v-4a5 5 0 0 0-5-5" />
    </svg>
  ),
  Moon: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  ),
  Edit: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  Save: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  ),
  X: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Search: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Message: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  ),
  Gender: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M12 15v-6m0 0l-3 3m3-3l3 3" />
      <circle cx="12" cy="19" r="2" />
      <path d="M8 21h8a4 4 0 0 0 4-4v-5" />
    </svg>
  ),
  CheckCircle: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="16 8 12 12 8 8" />
    </svg>
  ),
};

function getIcon(name) {
  const Icon = Icons[name];
  return Icon ? <Icon /> : null;
}

function ProfileCard({ user, onEdit }) {
  const initials = user.full_name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="profile-card">
      {/* Header */}
      <div className="profile-header">
        <div className="profile-avatar" aria-hidden="true">{initials}</div>
        <div className="profile-header-content">
          <h2 className="profile-name">{user.full_name}</h2>
          <div className="profile-badges">
            <span className="badge">{user.age}</span>
            <span className="badge-separator" aria-hidden="true">●</span>
            <span className="badge">{user.gender}</span>
            <span className="badge-separator" aria-hidden="true">●</span>
            <span className="badge">{user.occupation}</span>
          </div>
          <div className="profile-status">
            <Icons.CheckCircle />
            <span>Profile Complete</span>
          </div>
        </div>
      </div>

      {/* Sections Grid */}
      <div className="profile-grid">
        {/* Personal Details */}
        <section className="profile-section">
          <h3 className="section-label">Personal Details</h3>
          <dl className="profile-rows">
            <div className="profile-row">
              <dt><Icons.Calendar /></dt>
              <dd><span className="row-label">Age</span><span className="row-value">{user.age}</span></dd>
            </div>
            <div className="profile-row">
              <dt><Icons.Gender /></dt>
              <dd><span className="row-label">Gender</span><span className="row-value">{user.gender}</span></dd>
            </div>
            <div className="profile-row">
              <dt><Icons.Briefcase /></dt>
              <dd><span className="row-label">Occupation</span><span className="row-value">{user.occupation}</span></dd>
            </div>
          </dl>
        </section>

        {/* Accommodation Preferences */}
        <section className="profile-section profile-section--highlight">
          <h3 className="section-label">Accommodation</h3>
          <dl className="profile-rows">
            <div className="profile-row profile-row--highlight">
              <dt><Icons.Wallet /></dt>
              <dd>
                <span className="row-label">Monthly Budget</span>
                <span className="row-value profile-budget">₹{user.budget.toLocaleString('en-IN')}</span>
              </dd>
            </div>
            <div className="profile-row">
              <dt><Icons.MapPin /></dt>
              <dd>
                <span className="row-label">Preferred Location</span>
                <span className="row-value">{user.preferred_location}</span>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Lifestyle Preferences */}
      <div className="profile-lifestyle">
        <h3 className="section-label">Lifestyle</h3>
        <div className="lifestyle-grid">
          <div className="lifestyle-item">
            <Icons.Utensils />
            <div>
              <span className="row-label">Food</span>
              <span className="row-value">{user.food_preference}</span>
            </div>
          </div>
          <div className="lifestyle-item">
            <Icons.Moon />
            <div>
              <span className="row-label">Sleep</span>
              <span className="row-value">{user.sleeping_habits}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="profile-footer">
        <button className="btn-secondary" onClick={onEdit} style={{ width: 'auto' }}>
          <Icons.Edit /> Edit Profile
        </button>
        <div className="footer-status">
          <Icons.CheckCircle />
          <span>Verified</span>
        </div>
      </div>
    </div>
  );
}

export default function Profile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [matches, setMatches] = useState([]);

  useEffect(() => {
    Promise.all([
      getProfile(Number(id)).then(setUser),
      getMatches(Number(id)).then((r) => setMatches((r.matches || []).filter((m) => m.percent >= 65))),
    ]).catch(() => navigate("/", { replace: true }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) return <div className="container"><p>Loading…</p></div>;

  const startEdit = () => { setForm(user); setEditing(true); setMsg(""); setError(""); };
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const onSave = async () => {
    setError(""); setMsg("");
    try {
      await updateProfile(Number(id), form);
      setUser(form);
      setEditing(false);
      setMsg("Profile updated.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1>Your Profile</h1>
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <button className="btn-secondary" style={{ width: "auto" }} onClick={() => navigate(`/messages/${id}`)}>
            <Icons.Message /> Inbox
          </button>
          <button className="btn-secondary" style={{ width: "auto" }} onClick={() => { localStorage.removeItem("user_session"); navigate("/", { replace: true }); }}>
            <Icons.X /> Logout
          </button>
        </div>
      </div>

      {msg && <div className="success">{msg}</div>}
      {error && <div className="error">{error}</div>}

      {!editing && (
        <>
          <ProfileCard user={user} onEdit={startEdit} />

          <div className="card" style={{ marginTop: "var(--space-4)" }}>
            <button
              onClick={() => navigate(`/search?location=${encodeURIComponent(user.preferred_location)}&max_rent=${user.budget}`)}
              className="btn-primary"
              style={{ width: "100%" }}
            >
              <Icons.Search /> Search for Flats
            </button>
            <button
              onClick={() => navigate("/flats")}
              className="btn-secondary"
              style={{ width: "100%", marginTop: "var(--space-2)" }}
            >
              My Listings
            </button>
          </div>
        </>
      )}

      {editing && (
        <div className="card">
          <h2 style={{ fontSize: 22, fontWeight: 600, marginBottom: 20 }}>Edit Profile</h2>
          {FIELDS.map(({ key, label, select, options, type, icon }) => (
            <div key={key} className="field">
              <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {getIcon(icon)} {label}
              </label>
              {select ? (
                <select name={key} value={form[key]} onChange={onChange}>
                  <option value="">Select {label.toLowerCase()}</option>
                  {options.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              ) : (
                <input name={key} type={type || "text"} value={form[key]} onChange={onChange} />
              )}
            </div>
          ))}
          <div className="btn-group">
            <button onClick={onSave} className="btn-primary" disabled={JSON.stringify(form) === JSON.stringify(user)}>
              <Icons.Save /> Save Changes
            </button>
            <button onClick={() => setEditing(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {/* Compatible Roommates */}
      {user && (
        <section className="matches-section">
          <h2 className="section-title">Compatible Roommates</h2>
          {!matches.length ? (
            <div className="empty-state">
              <Icons.User className="empty-state-icon" />
              <p className="empty-state-title">No matches at 65% or above</p>
              <p className="empty-state-desc">Other users will appear here once they register and match your preferences.</p>
            </div>
          ) : (
            <div className="match-list">
              {matches.map((m) => (
                <div key={m.id} className="match-card">
                  <div className="match-header">
                    <span className="match-name">{m.full_name}</span>
                    <span className="match-pct">{m.percent}% match</span>
                  </div>
                  <div className="match-details">
                    {m.details.map(([label, score]) => (
                      <span
                        key={label}
                        className={`pill ${score == null ? "pill-no" : score >= 80 ? "pill-ok" : score >= 40 ? "pill-mid" : "pill-no"}`}
                      >
                        {score == null ? "–" : score >= 80 ? "✓" : score >= 40 ? "~" : "✗"} {label}{score != null ? ` ${score}` : ""}
                      </span>
                    ))}
                  </div>
                  <button
                    className="btn-secondary"
                    style={{ width: "100%", marginTop: "var(--space-3)" }}
                    onClick={() => navigate(`/messages/${id}?with=${m.id}`)}
                  >
                    <Icons.Message /> Connect
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}