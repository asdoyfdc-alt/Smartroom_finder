import React from "react";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { register, login, getMe, getApproval } from "../api";

const OCCUPATIONS = ["Student", "Working Professional"];
const FOODS = ["Vegetarian", "Non-Vegetarian", "Eggetarian"];
const SLEEP = ["Early Sleeper", "Late Sleeper", "Flexible"];

// Inline SVG icons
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
  Mail: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 5L2 7" />
    </svg>
  ),
  Lock: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  ),
  Check: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
};

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: "", age: "", occupation: "", budget: "",
    preferred_location: "", food_preference: "", sleeping_habits: "",
    email: "", password: "",
  });
  const [error, setError] = useState("");
  const [showLogin, setShowLogin] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [justApproved, setJustApproved] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Restore an existing session; the landing page is only for signed-out users
  useEffect(() => {
    getMe().then((me) => {
      if (me) navigate(`/profile/${me.id}`, { replace: true });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll approval while waiting; when the admin approves, flip to sign-in
  useEffect(() => {
    if (!pendingEmail) return;
    let stop = false;
    const check = async () => {
      try {
        const { approved } = await getApproval(pendingEmail);
        if (approved && !stop) {
          stop = true;
          setJustApproved(true);
          setPendingEmail("");
          setLoginEmail(pendingEmail);
          setShowLogin(true);
        }
      } catch { /* backend unreachable — retry on next tick */ }
    };
    check();
    const t = setInterval(check, 3000);
    return () => { stop = true; clearInterval(t); };
  }, [pendingEmail]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const session = await login(loginEmail, loginPassword);
      localStorage.setItem("user_session", JSON.stringify(session));
      navigate(`/profile/${session.id}`);
    } catch (err) {
      if (err.message === "pending") {
        setJustApproved(false);
        setPendingEmail(loginEmail.trim().toLowerCase());
      } else {
        setLoginError(err.message);
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const email = form.email.trim().toLowerCase();
      await register({
        ...form,
        age: Number(form.age),
        budget: Number(form.budget),
        email,
      });
      setPendingEmail(email);
    } catch (err) {
      setError(err.message);
    }
  };

  if (pendingEmail) {
    return (
      <div className="container">
        <h1>Smart Roommate &amp; Flat Finder</h1>
        <p className="subtitle">Create your profile — find your perfect match.</p>
        <div className="hero-empty" style={{ textAlign: "center" }}>
          <h3 className="hero-empty-title">Awaiting admin approval</h3>
          <p className="hero-empty-desc">
            Your profile has been created. Access opens as soon as an admin approves{" "}
            <b>{pendingEmail}</b> — this page checks every few seconds, so keep it open.
          </p>
          <button
            type="button"
            className="btn-secondary"
            style={{ width: "auto", minWidth: 200, display: "inline-flex", alignItems: "center", justifyContent: "center" }}
            onClick={() => { setPendingEmail(""); setLoginEmail(pendingEmail); setShowLogin(true); }}
          >
            I'm already approved — Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1>Smart Roommate &amp; Flat Finder</h1>
      <p className="subtitle">Create your profile — find your perfect match.</p>

      {justApproved && (
        <div className="hero-empty" style={{ textAlign: "center", marginBottom: "var(--space-4)" }}>
          <Icons.Check style={{ color: "var(--sys-green)", opacity: 1, width: 32, height: 32, margin: "0 auto" }} />
          <h3 className="hero-empty-title">You're approved!</h3>
          <p className="hero-empty-desc">Sign in below to continue.</p>
        </div>
      )}

      {showLogin ? (
        <form onSubmit={handleLogin} className="card">
          <h2 style={{ fontSize: 22, fontWeight: 600, marginBottom: 20 }}>Sign In</h2>
          {loginError && <div className="error">{loginError}</div>}

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Mail /> Email <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <input
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              required
              placeholder="you@example.com"
              disabled={loginLoading}
            />
          </div>

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Lock /> Password <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <input
              type="password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              required
              placeholder="Your password"
              disabled={loginLoading}
            />
          </div>

          <div className="btn-group">
            <button type="submit" className="btn-primary" disabled={loginLoading}>
              {loginLoading ? "Signing in…" : "Sign In"}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => { setShowLogin(false); setJustApproved(false); setLoginError(""); }}
            >
              Register Instead
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleRegister} className="card">
          <h2 style={{ fontSize: 22, fontWeight: 600, marginBottom: 20 }}>Registration</h2>
          {error && <div className="error">{error}</div>}

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.User /> Full Name <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <input name="full_name" required value={form.full_name} onChange={onChange} placeholder="Your full name" />
          </div>

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Mail /> Email <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <input
              name="email" type="email" required
              value={form.email} onChange={onChange} placeholder="you@example.com"
            />
          </div>

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Lock /> Password <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <input
              name="password" type="password" required minLength={8}
              value={form.password} onChange={onChange} placeholder="At least 8 characters"
            />
          </div>

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Calendar /> Age <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <input name="age" type="number" min="18" max="100" required value={form.age} onChange={onChange} placeholder="25" />
          </div>

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Briefcase /> Occupation <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <select name="occupation" required value={form.occupation} onChange={onChange}>
              <option value="">Select occupation</option>
              {OCCUPATIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Wallet /> Monthly Budget (₹) <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <input name="budget" type="number" min="1" required value={form.budget} onChange={onChange} placeholder="₹" />
          </div>

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.MapPin /> Preferred Location <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <input name="preferred_location" required value={form.preferred_location} onChange={onChange} placeholder="e.g., Koramangala, Bangalore" />
          </div>

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Utensils /> Food Preference <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <select name="food_preference" required value={form.food_preference} onChange={onChange}>
              <option value="">Select preference</option>
              {FOODS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>

          <div className="field">
            <label className="label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Icons.Moon /> Sleeping Habits <span style={{ color: "var(--sys-red)" }}>*</span>
            </label>
            <select name="sleeping_habits" required value={form.sleeping_habits} onChange={onChange}>
              <option value="">Select habit</option>
              {SLEEP.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <button type="submit" className="btn-primary" style={{ marginTop: 8 }}>Register</button>

          <div style={{ marginTop: "var(--space-5)", textAlign: "center" }}>
            <p style={{ fontSize: 15, color: "var(--sys-secondary-label)" }}>Already registered?</p>
            <button
              type="button"
              onClick={() => setShowLogin(true)}
              className="btn-secondary"
              style={{ width: "auto", marginTop: "var(--space-2)" }}
            >
              <Icons.Mail /> Sign In
            </button>
          </div>
        </form>
      )}
    </div>
  );
}