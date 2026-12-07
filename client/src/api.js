const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function register(payload) {
  const res = await fetch(`${API}/api/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Registration failed");
  }
  return res.json();
}

export async function login(email, password) {
  const res = await fetch(`${API}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    if (res.status === 403) throw new Error("pending");
    throw new Error("Invalid email or password");
  }
  return res.json();
}

export async function getMe() {
  const session = JSON.parse(localStorage.getItem("user_session") || "null");
  if (!session?.token) return null;
  const res = await fetch(`${API}/api/me`, {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  if (!res.ok) {
    localStorage.removeItem("user_session");
    return null;
  }
  return res.json();
}

export function authHeaders() {
  const session = JSON.parse(localStorage.getItem("user_session") || "null");
  return session?.token ? { Authorization: `Bearer ${session.token}` } : {};
}

export async function getApproval(email) {
  const res = await fetch(`${API}/api/approval/${encodeURIComponent(email)}`);
  if (!res.ok) throw new Error("Failed to check approval status");
  return res.json();
}

export async function getProfile(id) {
  const res = await fetch(`${API}/api/users/${id}`);
  if (!res.ok) throw new Error("User not found");
  return res.json();
}

export async function updateProfile(id, updates) {
  const res = await fetch(`${API}/api/users/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Update failed");
  }
  return res.json();
}

export async function getMatches(id) {
  const res = await fetch(`${API}/api/users/${id}/matches`);
  if (!res.ok) throw new Error("Failed to load matches");
  return res.json();
}

export async function getInbox(userId) {
  const res = await fetch(`${API}/api/messages/inbox/${userId}`);
  if (!res.ok) throw new Error(res.status === 404 ? "Profile not found" : "Failed to load chats");
  return res.json();
}

export async function getThread(a, b) {
  const res = await fetch(`${API}/api/messages/thread/${a}/${b}`);
  if (!res.ok) throw new Error("Failed to load messages");
  return res.json();
}

export async function sendMessage(payload) {
  const res = await fetch(`${API}/api/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Failed to send message");
  }
  return res.json();
}

export async function markRead(userId, partnerId, lastId) {
  const res = await fetch(`${API}/api/messages/read/${userId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ partner_id: partnerId, last_id: lastId }),
  });
  if (!res.ok) throw new Error("Failed to mark read");
  return res.json();
}

// ─── Flat Management ────────────────────────────────────────────────────────

export async function getFlats(filters = {}) {
  const params = new URLSearchParams();
  if (filters.location?.trim()) params.set("location", filters.location.trim());
  if (filters.min_rent != null && filters.min_rent !== "") params.set("min_rent", filters.min_rent);
  if (filters.max_rent != null && filters.max_rent !== "") params.set("max_rent", filters.max_rent);
  if (filters.bedrooms != null && filters.bedrooms !== "") params.set("bedrooms", filters.bedrooms);
  if (filters.availability) params.set("availability", filters.availability);
  const url = `${API}/api/flats${params.toString() ? "?" + params : ""}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load flats");
  return res.json();
}

export async function createFlat(payload) {
  const res = await fetch(`${API}/api/flats`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Failed to create flat");
  }
  return res.json();
}

export async function updateFlat(id, payload) {
  const res = await fetch(`${API}/api/flats/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Failed to update flat");
  }
  return res.json();
}

export async function deleteFlat(id) {
  const res = await fetch(`${API}/api/flats/${id}`, { method: "DELETE", headers: authHeaders() });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Failed to delete flat");
  }
  return res.json();
}

// ─── Admin ──────────────────────────────────────────────────────────────────

export async function adminLogin(username, password) {
  const res = await fetch(`${API}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) throw new Error("Invalid credentials");
  return res.json();
}

export async function getUsers(token) {
  const res = await fetch(`${API}/api/admin/users`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(res.status === 401 ? "Session expired" : "Failed to load candidates");
  return res.json();
}

export async function deleteUser(id, token) {
  const res = await fetch(`${API}/api/admin/users/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(res.status === 404 ? "Candidate not found" : "Failed to delete candidate");
  return res.json();
}

export async function approveUser(id, token) {
  const res = await fetch(`${API}/api/admin/users/${id}/approve`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(res.status === 404 ? "Candidate not found" : "Failed to approve candidate");
  return res.json();
}
