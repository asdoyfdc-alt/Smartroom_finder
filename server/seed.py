"""Seed the DB with demo data for Modules 1–3."""
import sqlite3
import os

DB = os.path.join(os.path.dirname(__file__), "roommate.db")

USERS = [
    ("Ananya",   22, "Student",       8000, "Bangalore",  "Vegetarian",     "Early Sleeper"),
    ("Rahul",    26, "Working Professional", 15000, "Mumbai",   "Non-Vegetarian", "Late Sleeper"),
    ("Priya",    24, "Student",       7500, "Delhi",      "Vegetarian",     "Flexible"),
    ("Aarav",    28, "Working Professional", 12000, "Bangalore",  "Eggetarian",     "Early Sleeper"),
    ("Sneha",    23, "Student",       9000, "Hyderabad",  "Vegetarian",     "Early Sleeper"),
]

FLATS = [
    ("Whitefield, Bangalore", 12000, 2, "Furnished",        "Near tech park, 2BHK with attached bath"),
    ("Koramangala, Bangalore", 18000, 3, "Semi-furnished",   "Spacious 3BHK, close to metro"),
    ("Andheri West, Mumbai",   22000, 1, "Unfurnished",      "Compact studio, walkable to station"),
    ("Connaught Place, Delhi", 15000, 2, "Furnished",        "Central location, fully furnished 2BHK"),
    ("Banjara Hills, Hyderabad", 14000, 2, "Semi-furnished", "Quiet society, gated community"),
]

conn = sqlite3.connect(DB)
c = conn.cursor()
c.execute("DELETE FROM users")
c.executemany(
    "INSERT INTO users (full_name, age, occupation, budget, preferred_location, food_preference, sleeping_habits, is_approved) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
    USERS,
)
c.execute("DELETE FROM flats")
c.executemany(
    "INSERT INTO flats (location, rent, bedrooms, furnishing, description, availability) VALUES (?, ?, ?, ?, ?, 'Available')",
    FLATS,
)
conn.commit()
conn.close()

print(f"Seeded {len(USERS)} demo users and {len(FLATS)} demo flats into {DB}")
