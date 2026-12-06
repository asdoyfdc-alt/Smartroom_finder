import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import matching as m

ok = True
def check(name, got, want):
    global ok
    good = got == want
    ok &= good
    print(("PASS " if good else f"FAIL ") + name, ("" if good else f"(got {got!r}, want {want!r})"))

# budget curve
check("budget 10k/9k", m.budget_score(10000, 9000), 90)
check("budget 10k/5k", m.budget_score(10000, 5000), 50)
check("budget 10k/1k", m.budget_score(10000, 1000), 10)
check("budget equal", m.budget_score(7000, 7000), 100)

# location tiers
check("loc exact", m.location_score("Hyderabad", "hyderabad"), 100)
check("loc contains", m.location_score("Madhapur, Hyderabad", "Hyderabad"), 80)
check("loc jaccard 1/3", m.location_score("Pune City", "Hyderabad"), 0)
check("loc shared token", m.location_score("Gachibowli, Hyderabad", "Hyderabad City"), round(100 * 1 / 3))

# food matrix
check("food V+V", m.food_score("Vegetarian", "vegetarian"), 100)
check("food V+E", m.food_score("Vegetarian", "Eggetarian"), 80)
check("food NV+E", m.food_score("Non-Vegetarian", "Eggetarian"), 70)
check("food V+NV", m.food_score("Vegetarian", "Non-Vegetarian"), 40)
check("food unknown pair", m.food_score("Vegan", "Pescatarian"), 50)

# sleep matrix
check("sleep same", m.sleep_score("Early Sleeper", "Early Sleeper"), 100)
check("sleep E+F", m.sleep_score("Early Sleeper", "Flexible"), 80)
check("sleep L+F", m.sleep_score("Late Sleeper", "Flexible"), 80)
check("sleep E+L", m.sleep_score("Early Sleeper", "Late Sleeper"), 40)

# occupation
check("occ same", m.occupation_score("Student", "student"), 100)
check("occ diff", m.occupation_score("Student", "Working Professional"), 60)

# weighted final (hand-computed)
a = {"budget": 10000, "preferred_location": "Hyderabad", "food_preference": "Vegetarian",
     "sleeping_habits": "Early Sleeper", "occupation": "Student"}
b = {"budget": 9000,  "preferred_location": "Madhapur, Hyderabad", "food_preference": "Vegetarian",
     "sleeping_habits": "Flexible", "occupation": "Working Professional"}
# 90*.30 + 80*.25 + 100*.15 + 80*.20 + 60*.10 = 27+20+15+16+6 = 84
check("final weighted", m.compatibility(a, b)[0], 84)

# missing value -> criterion dropped, weights renormalized
c = dict(b, food_preference="")
pct, details = m.compatibility(a, c)
# (90*.30 + 80*.25 + 80*.20 + 60*.10) / .85 = (27+20+16+6)/0.85 = 81.18 -> 81
check("renormalize on missing", pct, 81)
check("missing marked None", [d for d in details if d[0] == "Food"], [("Food", None)])

# all missing -> neutral 50
pct2, _ = m.compatibility({"budget": 5000}, {"budget": "", "preferred_location": "", "food_preference": "",
                                              "sleeping_habits": "", "occupation": ""})
check("all missing -> 50", pct2, 50)

# live endpoint: register a user, fetch matches, verify new shape, clean up
import time
import requests
BASE = "http://127.0.0.1:8000"
uid = requests.post(f"{BASE}/api/register", json={
    "full_name": "Match Test", "age": 24, "occupation": "Student", "budget": 8000,
    "preferred_location": "Gachibowli, Hyderabad", "food_preference": "Vegetarian",
    "sleeping_habits": "Early Sleeper",
    "email": f"matchtest{int(time.time())}@smartrm.test", "password": "password123",
}).json()["id"]
r = requests.get(f"{BASE}/api/users/{uid}/matches")
check("endpoint 200", r.status_code, 200)
for m_ in r.json()["matches"]:
    assert 0 <= m_["percent"] <= 100, m_
    for label, score in m_["details"]:
        assert score is None or 0 <= score <= 100, m_
print("PASS endpoint percent/details within 0-100")
token = requests.post(f"{BASE}/api/admin/login", json={"username": "sai", "password": "1234"}).json()["token"]
requests.delete(f"{BASE}/api/admin/users/{uid}", headers={"Authorization": f"Bearer {token}"})

print("\nALL PASS" if ok else "\nSOME TESTS FAILED")
raise SystemExit(0 if ok else 1)
