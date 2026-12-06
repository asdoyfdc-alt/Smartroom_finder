import React, { useState, useEffect } from "react";
import {
  adminLogin, getUsers, deleteUser, approveUser,
  register, updateProfile,
  getFlats, createFlat, updateFlat, deleteFlat,
} from "../api";

const OCCUPATIONS = ["Student", "Working Professional"];
const FOODS = ["Vegetarian", "Non-Vegetarian", "Eggetarian"];
const SLEEP = ["Early Sleeper", "Late Sleeper", "Flexible"];
const FURNISHING = ["Furnished", "Semi-furnished", "Unfurnished"];
const AVAILABILITY = ["Available", "Occupied", "Reserved"];

const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

const EMPTY_CANDIDATE = {
  full_name: "", age: "", occupation: "", budget: "",
  preferred_location: "", food_preference: "", sleeping_habits: "",
  email: "", password: "",
};
const EMPTY_FLAT = {
  location: "", rent: "", bedrooms: "",
  furnishing: "", description: "", availability: "Available",
};

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem("admin_token") || "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [users, setUsers] = useState([]);
  const [flats, setFlats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // null = form hidden; no id = add mode; id present = edit mode
  const [candidate, setCandidate] = useState(null);
  const [flat, setFlat] = useState(null);

  const signOut = () => {
    localStorage.removeItem("admin_token");
    setToken("");
    setUsers([]);
    setFlats([]);
    setError("");
  };

  async function loadAll(t) {
    setLoading(true);
    setError("");
    try {
      const [u, f] = await Promise.all([getUsers(t), getFlats()]);
      setUsers(u.users);
      setFlats(f.flats);
    } catch (e) {
      setError(e.message);
      if (e.message === "Session expired") signOut();
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) loadAll(token);
  }, [token]);

  const onLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const { token: t } = await adminLogin(username, password);
      localStorage.setItem("admin_token", t);
      setToken(t);
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const onCandidateField = (key) => (e) => setCandidate({ ...candidate, [key]: e.target.value });
  const onFlatField = (key) => (e) => setFlat({ ...flat, [key]: e.target.value });

  const saveCandidate = async (e) => {
    e.preventDefault();
    const payload = {
      full_name: candidate.full_name,
      age: Number(candidate.age),
      occupation: candidate.occupation,
      budget: Number(candidate.budget),
      preferred_location: candidate.preferred_location,
      food_preference: candidate.food_preference,
      sleeping_habits: candidate.sleeping_habits,
    };
    if (!candidate.id) {
      // new accounts register as pending; admin approves them below
      payload.email = candidate.email;
      payload.password = candidate.password;
    }
    try {
      if (candidate.id) await updateProfile(candidate.id, payload);
      else await register(payload);
      setCandidate(null);
      loadAll(token);
    } catch (err) {
      setError(err.message);
    }
  };

  const approveCandidate = async (u) => {
    try {
      await approveUser(u.id, token);
      loadAll(token);
    } catch (err) {
      setError(err.message);
    }
  };

  const removeCandidate = async (u) => {
    if (!window.confirm(`Delete ${u.full_name} (ID ${u.id})? This cannot be undone.`)) return;
    try {
      await deleteUser(u.id, token);
      loadAll(token);
    } catch (err) {
      setError(err.message);
    }
  };

  const saveFlat = async (e) => {
    e.preventDefault();
    const payload = {
      location: flat.location,
      rent: Number(flat.rent),
      bedrooms: Number(flat.bedrooms),
      furnishing: flat.furnishing,
      description: flat.description,
      availability: flat.availability,
    };
    try {
      if (flat.id) await updateFlat(flat.id, payload);
      else await createFlat(payload);
      setFlat(null);
      loadAll(token);
    } catch (err) {
      setError(err.message);
    }
  };

  const removeFlat = async (f) => {
    if (!window.confirm(`Delete flat #${f.id} in ${f.location}? This cannot be undone.`)) return;
    try {
      await deleteFlat(f.id);
      loadAll(token);
    } catch (err) {
      setError(err.message);
    }
  };

  if (!token) {
    return (
      <div className="container">
        <h1>Admin Panel</h1>
        <p className="subtitle">Sign in to manage candidates and flats.</p>
        <form onSubmit={onLogin} className="card">
          <h2 style={{ fontSize: 22, fontWeight: 600, marginBottom: 20 }}>Sign In</h2>
          {loginError && <div className="error">{loginError}</div>}
          <div className="field">
            <label className="label">Username</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)} required placeholder="Username" />
          </div>
          <div className="field">
            <label className="label">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Password" />
          </div>
          <button type="submit" className="btn-primary" disabled={loginLoading}>
            {loginLoading ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: 960 }}>
      <h1>Admin Panel</h1>
      <p className="subtitle">Manage all candidates and flats.</p>

      {error && <div className="error" style={{ marginBottom: "var(--space-4)" }}>{error}</div>}

      {loading && users.length === 0 && flats.length === 0 ? (
        <p style={{ color: "var(--sys-secondary-label)" }}>Loading…</p>
      ) : (
        <>
          {/* Candidates */}
          <div className="card" style={{ marginBottom: "var(--space-5)" }}>
            <div className="actions-row" style={{ marginTop: 0 }}>
              <h2 className="section-title">{users.length} candidate{users.length !== 1 ? "s" : ""}</h2>
              <button className="btn-secondary" onClick={() => setCandidate({ ...EMPTY_CANDIDATE })}>
                Add Candidate
              </button>
            </div>

            {candidate && (
              <form onSubmit={saveCandidate} className="card" style={{ margin: "0 0 var(--space-4)" }}>
                <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>
                  {candidate.id ? `Edit Candidate ${candidate.id}` : "Add Candidate"}
                </h2>
                <div className="form-grid">
                  <div className="field">
                    <label className="label">Full Name</label>
                    <input required value={candidate.full_name} onChange={onCandidateField("full_name")} placeholder="Full name" />
                  </div>
                  <div className="field">
                    <label className="label">Age</label>
                    <input type="number" min="18" max="100" required value={candidate.age} onChange={onCandidateField("age")} placeholder="25" />
                  </div>
                  <div className="field">
                    <label className="label">Occupation</label>
                    <select required value={candidate.occupation} onChange={onCandidateField("occupation")}>
                      <option value="">Select occupation</option>
                      {OCCUPATIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label className="label">Budget (₹)</label>
                    <input type="number" min="1" required value={candidate.budget} onChange={onCandidateField("budget")} placeholder="15000" />
                  </div>
                  <div className="field">
                    <label className="label">Preferred Location</label>
                    <input required value={candidate.preferred_location} onChange={onCandidateField("preferred_location")} placeholder="e.g., Koramangala" />
                  </div>
                  <div className="field">
                    <label className="label">Food Preference</label>
                    <select required value={candidate.food_preference} onChange={onCandidateField("food_preference")}>
                      <option value="">Select preference</option>
                      {FOODS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label className="label">Sleeping Habits</label>
                    <select required value={candidate.sleeping_habits} onChange={onCandidateField("sleeping_habits")}>
                      <option value="">Select habit</option>
                      {SLEEP.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  {!candidate.id && (
                    <>
                      <div className="field">
                        <label className="label">Email</label>
                        <input type="email" required value={candidate.email} onChange={onCandidateField("email")} placeholder="name@example.com" />
                      </div>
                      <div className="field">
                        <label className="label">Password</label>
                        <input type="password" required minLength={8} value={candidate.password} onChange={onCandidateField("password")} placeholder="Min 8 characters" />
                      </div>
                    </>
                  )}
                </div>
                <div className="btn-group">
                  <button type="submit" className="btn-primary">{candidate.id ? "Save Changes" : "Add Candidate"}</button>
                  <button type="button" className="btn-secondary" onClick={() => setCandidate(null)}>Cancel</button>
                </div>
              </form>
            )}

            {users.length ? (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Age</th>
                    <th>Occupation</th>
                    <th className="num">Budget</th>
                    <th>Location</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.id}</td>
                      <td style={{ fontWeight: 500 }}>{u.full_name}</td>
                      <td>{u.age}</td>
                      <td>{u.occupation}</td>
                      <td className="num">{inr(u.budget)}</td>
                      <td>{u.preferred_location}</td>
                      <td style={{ fontSize: 13 }}>{u.email || "—"}</td>
                      <td>
                        {u.is_approved
                          ? <span className="pill pill-ok">Approved</span>
                          : <span className="pill pill-mid">Pending</span>}
                      </td>
                      <td className="row-actions">
                        <a className="btn-inline btn-inline-blue" href={`/profile/${u.id}`}>View</a>
                        <button className="btn-inline btn-inline-blue" onClick={() => setCandidate({ ...u })}>Edit</button>
                        {!u.is_approved && (
                          <button className="btn-inline btn-inline-blue" onClick={() => approveCandidate(u)}>Approve</button>
                        )}
                        <button className="btn-inline btn-inline-red" onClick={() => removeCandidate(u)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p style={{ color: "var(--sys-secondary-label)" }}>No candidates yet.</p>
            )}
          </div>

          {/* Flats */}
          <div className="card">
            <div className="actions-row" style={{ marginTop: 0 }}>
              <h2 className="section-title">{flats.length} flat{flats.length !== 1 ? "s" : ""}</h2>
              <button className="btn-secondary" onClick={() => setFlat({ ...EMPTY_FLAT })}>
                Add Flat
              </button>
            </div>

            {flat && (
              <form onSubmit={saveFlat} className="card" style={{ margin: "0 0 var(--space-4)" }}>
                <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>
                  {flat.id ? `Edit Flat ${flat.id}` : "Add Flat"}
                </h2>
                <div className="form-grid">
                  <div className="field">
                    <label className="label">Location</label>
                    <input required value={flat.location} onChange={onFlatField("location")} placeholder="e.g., Koramangala, Bangalore" />
                  </div>
                  <div className="field">
                    <label className="label">Rent (₹/month)</label>
                    <input type="number" min="1" required value={flat.rent} onChange={onFlatField("rent")} placeholder="15000" />
                  </div>
                  <div className="field">
                    <label className="label">Bedrooms</label>
                    <input type="number" min="1" max="10" required value={flat.bedrooms} onChange={onFlatField("bedrooms")} placeholder="2" />
                  </div>
                  <div className="field">
                    <label className="label">Furnishing</label>
                    <select required value={flat.furnishing} onChange={onFlatField("furnishing")}>
                      <option value="">Select furnishing</option>
                      {FURNISHING.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label className="label">Availability</label>
                    <select required value={flat.availability} onChange={onFlatField("availability")}>
                      {AVAILABILITY.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </div>
                  <div className="field" style={{ gridColumn: "1 / -1" }}>
                    <label className="label">Description</label>
                    <input value={flat.description} onChange={onFlatField("description")} placeholder="Optional notes" />
                  </div>
                </div>
                <div className="btn-group">
                  <button type="submit" className="btn-primary">{flat.id ? "Save Changes" : "Add Flat"}</button>
                  <button type="button" className="btn-secondary" onClick={() => setFlat(null)}>Cancel</button>
                </div>
              </form>
            )}

            {flats.length ? (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Location</th>
                    <th className="num">Rent</th>
                    <th>Beds</th>
                    <th>Furnishing</th>
                    <th>Availability</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {flats.map((f) => (
                    <tr key={f.id}>
                      <td>{f.id}</td>
                      <td style={{ fontWeight: 500 }}>{f.location}</td>
                      <td className="num">{inr(f.rent)}</td>
                      <td>{f.bedrooms}</td>
                      <td>{f.furnishing}</td>
                      <td>{f.availability}</td>
                      <td className="row-actions">
                        <button className="btn-inline btn-inline-blue" onClick={() => setFlat({ ...f })}>Edit</button>
                        <button className="btn-inline btn-inline-red" onClick={() => removeFlat(f)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p style={{ color: "var(--sys-secondary-label)" }}>No flats yet.</p>
            )}
          </div>

          <div className="actions-row">
            <span />
            <button className="btn-secondary" onClick={signOut}>Sign Out</button>
          </div>
        </>
      )}
    </div>
  );
}
