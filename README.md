# Smart Roommate & Flat Finder

A Python-based web application that helps students and working professionals find compatible roommates and affordable rental flats based on their budget, location, and lifestyle preferences.

## Run Locally (two terminals)

**Terminal 1 — Backend (FastAPI + SQLite)**
```bash
cd server
uvicorn app:app --reload
# → http://localhost:8000   (API)
# → http://localhost:8000/docs   (interactive docs)
```

**Terminal 2 — Frontend (Vite React)**
```bash
cd client
npm run dev
# → http://localhost:3000
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/register` | Create account + profile |
| GET | `/api/users/{id}` | View profile |
| PUT | `/api/users/{id}` | Update profile fields |
| GET | `/api/users/{id}/matches` | Get compatible roommates (sorted by % desc) |
| GET | `/api/flats?location=&min_rent=&max_rent=&bedrooms=&availability=` | Search/list flats |
| POST | `/api/flats` | Add a flat listing |
| GET | `/api/flats/{id}` | View flat detail |
| PUT | `/api/flats/{id}` | Update a flat |
| DELETE | `/api/flats/{id}` | Remove a flat |

## Routes

| Path | Page |
|------|------|
| `/` | User Registration |
| `/profile/:id` | Profile + Compatible Roommates |
| `/flats` | Flat Management (browse, add, edit, delete) |

## Structure

```
server/app.py            — FastAPI app, schema init, all routes
server/roommate.db       — SQLite DB (created on first run)
client/src/App.jsx       — router: /, /profile/:id, /flats
client/src/api.js        — fetch wrappers
client/src/pages/Register.jsx    — registration form
client/src/pages/Profile.jsx     — view/edit profile + matches
client/src/pages/Flats.jsx       — flat browsing, filtering, CRUD
client/src/styles.css            — Apple Design–inspired styles
```

## Modules

- **Module 1** — User Registration and Profile Management
- **Module 2** — Roommate Matching (budget band + exact-field scoring)
- **Module 3** — Flat Management (CRUD listings, search with filters)
