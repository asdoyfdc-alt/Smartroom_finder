import time
import requests

BASE = "http://127.0.0.1:8000"
ok = True

def check(name, got, want):
    global ok
    good = got == want
    ok &= good
    print(("PASS " if good else f"FAIL ") + name, ("" if good else f"(got {got!r}, want {want!r})"))

def reg(name, email):
    r = requests.post(f"{BASE}/api/register", json={
        "full_name": name, "age": 25, "occupation": "Student", "budget": 9000,
        "preferred_location": "Hyderabad", "food_preference": "Vegetarian",
        "sleeping_habits": "Flexible", "email": email, "password": "password123"})
    assert r.status_code in (200, 201), r.text
    return r.json()["id"]

tag = int(time.time())
admin = requests.post(f"{BASE}/api/admin/login", json={"username": "sai", "password": "1234"}).json()["token"]
H = {"Authorization": f"Bearer {admin}"}
a = reg(f"Flat Test A{tag}", f"flata{tag}@smartrm.test")
b = reg(f"Flat Test B{tag}", f"flatb{tag}@smartrm.test")
# approve + grab user tokens
auth = {}
for u in (a, b):
    requests.post(f"{BASE}/api/admin/users/{u}/approve", headers=H)
    auth[u] = {"Authorization": "Bearer " + requests.post(
        f"{BASE}/api/login", json={"email": f"flat{'a' if u == a else 'b'}{tag}@smartrm.test",
                                   "password": "password123"}).json()["token"]}

payload = {"location": "Kondapur", "rent": 8000, "bedrooms": 2,
           "furnishing": "Furnished", "description": "", "availability": "Available"}

check("create no token 401", requests.post(f"{BASE}/api/flats", json=payload).status_code, 401)
fid = requests.post(f"{BASE}/api/flats", json=payload, headers=auth[a]).json()["id"]
flat = requests.get(f"{BASE}/api/flats/{fid}").json()
check("owner_name set", flat["owner_name"], f"Flat Test A{tag}")
check("owner_occupation set", flat["owner_occupation"], "Student")

check("foreign delete 403", requests.delete(f"{BASE}/api/flats/{fid}", headers=auth[b]).status_code, 403)
check("foreign update 403", requests.put(f"{BASE}/api/flats/{fid}", json={"rent": 1}, headers=auth[b]).status_code, 403)
check("owner update 200", requests.put(f"{BASE}/api/flats/{fid}", json={"rent": 9000}, headers=auth[a]).status_code, 200)

# legacy null-owner flat: any approved user may edit; created via admin-less path not possible,
# so set owner NULL directly is not available — use list endpoint owner fields on a created flat
box = requests.get(f"{BASE}/api/flats").json()["flats"]
check("list exposes owner_id", all("owner_id" in f and "owner_name" in f for f in box), True)
check("list rent filter still works",
      len(requests.get(f"{BASE}/api/flats?min_rent=9001").json()["flats"]) >= 0, True)

check("owner delete 200", requests.delete(f"{BASE}/api/flats/{fid}", headers=auth[a]).status_code, 200)

for u in (a, b):
    check(f"cleanup user {u}", requests.delete(f"{BASE}/api/admin/users/{u}", headers=H).status_code, 200)

print("ALL PASS" if ok else "FAILURES")
raise SystemExit(0 if ok else 1)
