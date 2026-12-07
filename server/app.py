from fastapi import FastAPI, HTTPException, Header, Query, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional
import sqlite3
import os
import hashlib
import hmac
import secrets

from matching import compatibility

app = FastAPI(title="Smart Roommate")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = os.path.join(os.path.dirname(__file__), "roommate.db")


def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            age INTEGER NOT NULL CHECK(age >= 18 AND age <= 100),
            occupation TEXT NOT NULL CHECK(occupation IN ('Student', 'Working Professional')),
            budget REAL NOT NULL CHECK(budget > 0),
            preferred_location TEXT NOT NULL,
            food_preference TEXT NOT NULL CHECK(food_preference IN ('Vegetarian', 'Non-Vegetarian', 'Eggetarian')),
            sleeping_habits TEXT NOT NULL CHECK(sleeping_habits IN ('Early Sleeper', 'Late Sleeper', 'Flexible')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS flats (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            location TEXT NOT NULL,
            rent REAL NOT NULL CHECK(rent > 0),
            bedrooms INTEGER NOT NULL CHECK(bedrooms >= 1 AND bedrooms <= 10),
            furnishing TEXT NOT NULL CHECK(furnishing IN ('Furnished', 'Semi-furnished', 'Unfurnished')),
            description TEXT NOT NULL DEFAULT '',
            availability TEXT NOT NULL DEFAULT 'Available' CHECK(availability IN ('Available', 'Occupied', 'Reserved')),
            owner_id INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_id INTEGER NOT NULL,
            recipient_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS read_markers (
            user_id INTEGER NOT NULL,
            partner_id INTEGER NOT NULL,
            last_read_id INTEGER,
            PRIMARY KEY (user_id, partner_id)
        )
    """)
    # Auth columns — idempotent migration; SQLite can't ALTER ADD UNIQUE, so
    # uniqueness is a partial index (NULLs allowed for pre-auth/legacy users)
    cols = {r[1] for r in c.execute("PRAGMA table_info(users)")}
    for col, decl in (("email", "TEXT"), ("password_hash", "TEXT"),
                      ("auth_token", "TEXT"), ("is_approved", "INTEGER NOT NULL DEFAULT 0"),
                      ("gender", "TEXT NOT NULL DEFAULT 'Prefer not to say'")):
        if col not in cols:
            c.execute(f"ALTER TABLE users ADD COLUMN {col} {decl}")
    c.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email) WHERE email IS NOT NULL")
    # grandfather pre-auth users (no email) as approved so demo data keeps showing in matches
    c.execute("UPDATE users SET is_approved = 1 WHERE email IS NULL AND is_approved = 0")
    flat_cols = {r[1] for r in c.execute("PRAGMA table_info(flats)")}
    if "owner_id" not in flat_cols:
        c.execute("ALTER TABLE flats ADD COLUMN owner_id INTEGER")
    conn.commit()
    conn.close()


init_db()

VALID_OCCUPATION = {"Student", "Working Professional"}
VALID_FOOD = {"Vegetarian", "Non-Vegetarian", "Eggetarian"}
VALID_SLEEP = {"Early Sleeper", "Late Sleeper", "Flexible"}
VALID_GENDER = {"Male", "Female", "Prefer not to say"}
VALID_FURNISHING = {"Furnished", "Semi-furnished", "Unfurnished"}
VALID_AVAILABILITY = {"Available", "Occupied", "Reserved"}

PBKDF2_ITERATIONS = 250_000  # shortcut: stdlib pbkdf2, upgrade to argon2 for production hardening


def _hash_password(pw: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), PBKDF2_ITERATIONS)
    return f"{salt}:{digest.hex()}"


def _check_password(pw: str, stored: str) -> bool:
    salt, _, digest = (stored or "").partition(":")
    if not salt or not digest:
        return False
    candidate = hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), PBKDF2_ITERATIONS).hex()
    return hmac.compare_digest(candidate, digest)


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=200)
    age: int = Field(..., ge=18, le=100)
    occupation: str
    budget: float = Field(..., gt=0)
    preferred_location: str = Field(..., min_length=1)
    food_preference: str
    sleeping_habits: str
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=8, max_length=100)


class LoginRequest(BaseModel):
    email: str
    password: str


class UpdateRequest(BaseModel):
    full_name: Optional[str] = None
    age: Optional[int] = Field(None, ge=18, le=100)
    occupation: Optional[str] = None
    budget: Optional[float] = Field(None, gt=0)
    preferred_location: Optional[str] = None
    food_preference: Optional[str] = None
    sleeping_habits: Optional[str] = None
    gender: Optional[str] = None


# ─── User routes ────────────────────────────────────────────────────────────

@app.post("/api/register", response_model=dict)
def register(user: RegisterRequest):
    if user.occupation not in VALID_OCCUPATION:
        raise HTTPException(400, "Invalid occupation")
    if user.food_preference not in VALID_FOOD:
        raise HTTPException(400, "Invalid food preference")
    if user.sleeping_habits not in VALID_SLEEP:
        raise HTTPException(400, "Invalid sleeping habits")

    email = user.email.strip().lower()
    if "@" not in email:
        raise HTTPException(400, "Invalid email address")

    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    if c.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
        conn.close()
        raise HTTPException(409, "Email already registered")
    try:
        c.execute("""
            INSERT INTO users
                (full_name, age, occupation, budget, preferred_location, food_preference,
                 sleeping_habits, email, password_hash, auth_token, is_approved)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        """, (user.full_name, user.age, user.occupation, user.budget,
              user.preferred_location, user.food_preference, user.sleeping_habits,
              email, _hash_password(user.password), secrets.token_hex(24)))
        user_id = c.lastrowid
        conn.commit()
    finally:
        conn.close()

    return {"id": user_id, "message": "Registration successful", "status": "pending_approval"}


@app.post("/api/login", response_model=dict)
def login(creds: LoginRequest):
    email = creds.email.strip().lower()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    conn.close()
    if not row or not _check_password(creds.password, row["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    if not row["is_approved"]:
        raise HTTPException(403, "Your account is awaiting admin approval")
    return {"token": row["auth_token"], "id": row["id"],
            "full_name": row["full_name"], "email": row["email"]}


def _user_from_token(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Not authorized")
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    row = conn.execute(
        "SELECT * FROM users WHERE auth_token = ? AND is_approved = 1",
        (authorization[7:],),
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(401, "Not authorized")
    return row


@app.get("/api/me", response_model=dict)
def me(row = Depends(_user_from_token)):
    return {"id": row["id"], "full_name": row["full_name"], "email": row["email"],
            "is_approved": row["is_approved"]}


@app.get("/api/approval/{email}")
def approval_status(email: str):
    conn = sqlite3.connect(DB_PATH)
    row = conn.execute(
        "SELECT is_approved FROM users WHERE email = ?", (email.strip().lower(),)
    ).fetchone()
    conn.close()
    return {"approved": bool(row and row[0])}


@app.get("/api/users/{user_id}", response_model=dict)
def get_profile(user_id: int):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    row = c.fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "User not found")
    return dict(row)


@app.put("/api/users/{user_id}", response_model=dict)
def update_profile(user_id: int, updates: UpdateRequest):
    allowed = ["full_name", "age", "occupation", "budget",
               "preferred_location", "food_preference", "sleeping_habits", "gender"]
    valid_sets = {
        "occupation": VALID_OCCUPATION,
        "food_preference": VALID_FOOD,
        "sleeping_habits": VALID_SLEEP,
        "gender": VALID_GENDER,
    }

    set_clause = []
    params = []
    for key in allowed:
        val = getattr(updates, key, None)
        if val is not None:
            if key in valid_sets and val not in valid_sets[key]:
                raise HTTPException(400, f"Invalid value for {key}")
            set_clause.append(f"{key} = ?")
            params.append(val)

    if not set_clause:
        raise HTTPException(400, "No fields to update")

    set_clause.append("updated_at = CURRENT_TIMESTAMP")
    params.append(user_id)

    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    try:
        c.execute(f"UPDATE users SET {', '.join(set_clause)} WHERE id = ?", params)
        if c.rowcount == 0:
            raise HTTPException(404, "User not found")
        conn.commit()
    finally:
        conn.close()

    return {"message": "Profile updated"}


# ─── Admin routes ───────────────────────────────────────────────────────────
# shortcut: static token kept in localStorage; upgrade to real sessions/JWT when auth lands

ADMIN_USER = "sai"
ADMIN_PASS = "1234"
ADMIN_TOKEN = "sai-admin"


class AdminLoginRequest(BaseModel):
    username: str
    password: str


def check_admin(authorization: Optional[str] = Header(default=None)):
    if authorization != f"Bearer {ADMIN_TOKEN}":
        raise HTTPException(401, "Not authorized")


@app.post("/api/admin/login", response_model=dict)
def admin_login(creds: AdminLoginRequest):
    if (creds.username, creds.password) != (ADMIN_USER, ADMIN_PASS):
        raise HTTPException(401, "Invalid credentials")
    return {"token": ADMIN_TOKEN}


@app.get("/api/admin/users")
def admin_list_users(_ = Depends(check_admin)):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    rows = conn.execute("SELECT * FROM users ORDER BY id").fetchall()
    conn.close()
    return {"users": [dict(r) for r in rows]}


@app.delete("/api/admin/users/{user_id}")
def admin_delete_user(user_id: int, _ = Depends(check_admin)):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("DELETE FROM users WHERE id = ?", (user_id,))
    if c.rowcount == 0:
        conn.close()
        raise HTTPException(404, "User not found")
    conn.commit()
    conn.close()
    return {"message": "Candidate deleted"}


@app.post("/api/admin/users/{user_id}/approve", response_model=dict)
def admin_approve_user(user_id: int, _ = Depends(check_admin)):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("UPDATE users SET is_approved = 1 WHERE id = ?", (user_id,))
    if c.rowcount == 0:
        conn.close()
        raise HTTPException(404, "User not found")
    conn.commit()
    conn.close()
    return {"message": "User approved"}


# ─── Messages ───────────────────────────────────────────────────────────────

class MessageCreate(BaseModel):
    sender_id: int
    recipient_id: int
    content: str = Field(..., min_length=1, max_length=500)


def _users_missing(ids):
    conn = sqlite3.connect(DB_PATH)
    n = conn.execute(
        "SELECT COUNT(*) FROM users WHERE id IN ({})".format(",".join("?" * len(ids))), ids
    ).fetchone()[0]
    conn.close()
    return n != len(ids)


@app.post("/api/messages", status_code=201)
def create_message(msg: MessageCreate):
    if msg.sender_id == msg.recipient_id:
        raise HTTPException(400, "Cannot send a message to yourself")
    if _users_missing([msg.sender_id, msg.recipient_id]):
        raise HTTPException(404, "User not found")
    conn = sqlite3.connect(DB_PATH)
    try:
        c = conn.cursor()
        c.execute("INSERT INTO messages (sender_id, recipient_id, content) VALUES (?, ?, ?)",
                  (msg.sender_id, msg.recipient_id, msg.content))
        new_id = c.lastrowid
        conn.commit()
    finally:
        conn.close()
    return {"id": new_id}


@app.get("/api/messages/inbox/{user_id}")
def message_inbox(user_id: int):
    if _users_missing([user_id]):
        raise HTTPException(404, "User not found")
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    rows = conn.execute(
        "SELECT * FROM messages WHERE sender_id = ? OR recipient_id = ? ORDER BY id",
        (user_id, user_id),
    ).fetchall()
    # unread threshold per partner, and how far each partner has read my messages
    my_markers = {
        r["partner_id"]: r["last_read_id"]
        for r in conn.execute(
            "SELECT partner_id, last_read_id FROM read_markers WHERE user_id = ?", (user_id,))
    }
    partner_markers = {
        r["user_id"]: r["last_read_id"]
        for r in conn.execute(
            "SELECT user_id, last_read_id FROM read_markers WHERE partner_id = ?", (user_id,))
    }
    conn.close()

    # One row per partner, last message wins (rows are in id order)
    convos = {}
    unread = {}
    for r in rows:
        partner = r["recipient_id"] if r["sender_id"] == user_id else r["sender_id"]
        convos[partner] = {
            "partner_id": partner,
            "last_content": r["content"],
            "last_at": r["created_at"],
            "last_id": r["id"],
            "last_from_me": r["sender_id"] == user_id,
        }
        if r["sender_id"] == partner and r["id"] > my_markers.get(partner, 0):
            unread[partner] = unread.get(partner, 0) + 1
    for p, c in convos.items():
        c["unread"] = unread.get(p, 0)
        c["partner_read_up_to"] = partner_markers.get(p, 0)
    if convos:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        names = {
            row["id"]: row["full_name"]
            for row in conn.execute(
                "SELECT id, full_name FROM users WHERE id IN ({})".format(",".join("?" * len(convos))),
                list(convos),
            )
        }
        conn.close()
        for c in convos.values():
            c["partner_name"] = names.get(c["partner_id"], "Unknown")

    return {"conversations": sorted(convos.values(), key=lambda x: x["last_id"], reverse=True)}


@app.get("/api/messages/thread/{a}/{b}")
def message_thread(a: int, b: int):
    if _users_missing([a, b]):
        raise HTTPException(404, "User not found")
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    rows = conn.execute(
        "SELECT * FROM messages WHERE (sender_id = ? AND recipient_id = ?)"
        " OR (sender_id = ? AND recipient_id = ?) ORDER BY id",
        (a, b, b, a),
    ).fetchall()
    conn.close()
    return {"messages": [dict(r) for r in rows]}


class ReadRequest(BaseModel):
    partner_id: int
    last_id: int = Field(..., ge=1)


@app.put("/api/messages/read/{user_id}")
def mark_read(user_id: int, r: ReadRequest):
    if _users_missing([user_id, r.partner_id]):
        raise HTTPException(404, "User not found")
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute(
            "INSERT INTO read_markers (user_id, partner_id, last_read_id) VALUES (?, ?, ?)"
            " ON CONFLICT(user_id, partner_id) DO UPDATE SET last_read_id = excluded.last_read_id",
            (user_id, r.partner_id, r.last_id),
        )
        conn.commit()
    finally:
        conn.close()
    return {"message": "Marked read"}


# Matching — weighted partial scores, logic lives in matching.py
@app.get("/api/users/{user_id}/matches", response_model=dict)
def get_matches(user_id: int):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    own = c.fetchone()
    if not own:
        conn.close()
        raise HTTPException(404, "User not found")

    c.execute("SELECT * FROM users WHERE id != ? AND is_approved = 1", (user_id,))
    candidates = [dict(r) for r in c.fetchall()]
    conn.close()

    own = dict(own)
    results = []
    for u in candidates:
        percent, details = compatibility(own, u)
        results.append({
            "id": u["id"],
            "full_name": u["full_name"],
            "age": u["age"],
            "percent": percent,
            # details: [[criterion, 0-100 | null], ...]
            "details": details,
        })

    results.sort(key=lambda r: (-r["percent"], r["full_name"]))
    return {"matches": results}


# ─── Flat Management routes ─────────────────────────────────────────────────

class FlatCreateRequest(BaseModel):
    location: str = Field(..., min_length=1, max_length=200)
    rent: float = Field(..., gt=0)
    bedrooms: int = Field(..., ge=1, le=10)
    furnishing: str
    description: str = Field(default="", max_length=1000)
    availability: str = "Available"


class FlatUpdateRequest(BaseModel):
    location: Optional[str] = None
    rent: Optional[float] = Field(None, gt=0)
    bedrooms: Optional[int] = Field(None, ge=1, le=10)
    furnishing: Optional[str] = None
    description: Optional[str] = None
    availability: Optional[str] = None


@app.get("/api/flats")
def list_flats(
    location: str = Query(default=""),
    min_rent: str | None = Query(default=None),
    max_rent: str | None = Query(default=None),
    bedrooms: str | None = Query(default=None),
    availability: str = Query(default=""),
):
    # Accept raw strings so empty-query-param edge cases reach the handler;
    # empty/invalid values are treated as "no filter".
    def _parse_float(v):
        if v is None or v == "": return None
        try: return float(v)
        except (ValueError, TypeError): return None
    def _parse_int(v):
        if v is None or v == "": return None
        try: return int(v)
        except (ValueError, TypeError): return None
    min_rent = _parse_float(min_rent)
    max_rent = _parse_float(max_rent)
    bedrooms = _parse_int(bedrooms)

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    clauses = []
    params = []
    if location.strip():
        clauses.append("location LIKE ?")
        params.append(f"%{location.strip()}%")
    if min_rent is not None:
        clauses.append("rent >= ?")
        params.append(min_rent)
    if max_rent is not None:
        clauses.append("rent <= ?")
        params.append(max_rent)
    if bedrooms is not None:
        clauses.append("bedrooms = ?")
        params.append(bedrooms)
    if availability.strip():
        clauses.append("availability = ?")
        params.append(availability.strip())
    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    c.execute(f"""SELECT f.*, o.full_name AS owner_name, o.occupation AS owner_occupation
        FROM flats f LEFT JOIN users o ON o.id = f.owner_id {where} ORDER BY f.rent ASC""", params)
    rows = [dict(r) for r in c.fetchall()]
    conn.close()
    return {"flats": rows}


@app.post("/api/flats", response_model=dict)
def create_flat(flat: FlatCreateRequest, row = Depends(_user_from_token)):
    if flat.furnishing not in VALID_FURNISHING:
        raise HTTPException(400, "Invalid furnishing status")
    if flat.availability not in VALID_AVAILABILITY:
        raise HTTPException(400, "Invalid availability status")
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    try:
        c.execute("""
            INSERT INTO flats (location, rent, bedrooms, furnishing, description, availability, owner_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (flat.location, flat.rent, flat.bedrooms, flat.furnishing,
              flat.description, flat.availability, row["id"]))
        flat_id = c.lastrowid
        conn.commit()
    finally:
        conn.close()
    return {"id": flat_id, "message": "Flat added"}


@app.get("/api/flats/{flat_id}", response_model=dict)
def get_flat(flat_id: int):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("""SELECT f.*, o.full_name AS owner_name, o.occupation AS owner_occupation
        FROM flats f LEFT JOIN users o ON o.id = f.owner_id WHERE f.id = ?""", (flat_id,))
    row = c.fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Flat not found")
    return dict(row)


def _check_flat_owner(flat_id: int, row):
    conn = sqlite3.connect(DB_PATH)
    owner = conn.execute("SELECT owner_id FROM flats WHERE id = ?", (flat_id,)).fetchone()
    conn.close()
    if not owner:
        raise HTTPException(404, "Flat not found")
    # owner_id NULL = pre-auth legacy listing; keep it editable by any approved user
    if owner[0] is not None and owner[0] != row["id"]:
        raise HTTPException(403, "Not your listing")


@app.put("/api/flats/{flat_id}", response_model=dict)
def update_flat(flat_id: int, updates: FlatUpdateRequest, row = Depends(_user_from_token)):
    _check_flat_owner(flat_id, row)
    flat_dict = updates.model_dump(exclude_unset=True)
    if flat_dict.get("furnishing") and flat_dict["furnishing"] not in VALID_FURNISHING:
        raise HTTPException(400, "Invalid furnishing status")
    if flat_dict.get("availability") and flat_dict["availability"] not in VALID_AVAILABILITY:
        raise HTTPException(400, "Invalid availability status")

    set_clause = []
    params = []
    for key in ("location", "rent", "bedrooms", "furnishing", "description", "availability"):
        val = flat_dict.get(key)
        if val is not None:
            set_clause.append(f"{key} = ?")
            params.append(val)

    if not set_clause:
        raise HTTPException(400, "No fields to update")
    set_clause.append("updated_at = CURRENT_TIMESTAMP")
    params.append(flat_id)

    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    try:
        c.execute(f"UPDATE flats SET {', '.join(set_clause)} WHERE id = ?", params)
        if c.rowcount == 0:
            raise HTTPException(404, "Flat not found")
        conn.commit()
    finally:
        conn.close()
    return {"message": "Flat updated"}


@app.delete("/api/flats/{flat_id}")
def delete_flat(flat_id: int, row = Depends(_user_from_token)):
    _check_flat_owner(flat_id, row)
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    try:
        c.execute("DELETE FROM flats WHERE id = ?", (flat_id,))
        if c.rowcount == 0:
            conn.close()
            raise HTTPException(404, "Flat not found")
        conn.commit()
    finally:
        conn.close()
    return {"message": "Flat deleted"}
