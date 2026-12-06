import time
import requests

BASE = "http://127.0.0.1:8000"
ok = True

def check(name, got, want):
    global ok
    good = got == want
    ok &= good
    print(("PASS " if good else f"FAIL ") + name, ("" if good else f"(got {got!r}, want {want!r})"))

def reg_payload(tag):
    return {
        "full_name": f"Auth Test {tag}", "age": 25, "occupation": "Student", "budget": 9000,
        "preferred_location": "Hyderabad", "food_preference": "Vegetarian",
        "sleeping_habits": "Flexible",
        "email": f"authtest{tag}{int(time.time())}@smartrm.test", "password": "password123",
    }

tag = int(time.time())
p1 = reg_payload(tag)
uid = requests.post(f"{BASE}/api/register", json=p1).json()["id"]

check("dup email 409", requests.post(f"{BASE}/api/register", json=p1).status_code, 409)
check("wrong pw 401",
      requests.post(f"{BASE}/api/login", json={"email": p1["email"], "password": "wrongpass99"}).status_code, 401)
check("unapproved login 403",
      requests.post(f"{BASE}/api/login", json={"email": p1["email"], "password": p1["password"]}).status_code, 403)
check("approval false",
      requests.get(f"{BASE}/api/approval/{p1['email']}").json()["approved"], False)

admin = requests.post(f"{BASE}/api/admin/login", json={"username": "sai", "password": "1234"}).json()["token"]
H = {"Authorization": f"Bearer {admin}"}
check("approve 200", requests.post(f"{BASE}/api/admin/users/{uid}/approve", headers=H).status_code, 200)
check("approval true",
      requests.get(f"{BASE}/api/approval/{p1['email']}").json()["approved"], True)

r = requests.post(f"{BASE}/api/login", json={"email": p1["email"], "password": p1["password"]})
check("approved login 200", r.status_code, 200)
token = r.json()["token"]
check("me 200 with token",
      requests.get(f"{BASE}/api/me", headers={"Authorization": f"Bearer {token}"}).status_code, 200)
check("me 401 no token", requests.get(f"{BASE}/api/me").status_code, 401)

# pending user is hidden from other users' match lists until approved
p2 = reg_payload(tag + 1000000)
uid2 = requests.post(f"{BASE}/api/register", json=p2).json()["id"]
ids = [m["id"] for m in requests.get(f"{BASE}/api/users/{uid}/matches").json()["matches"]]
check("pending hidden from matches", uid2 in ids, False)
requests.post(f"{BASE}/api/admin/users/{uid2}/approve", headers=H)
ids = [m["id"] for m in requests.get(f"{BASE}/api/users/{uid}/matches").json()["matches"]]
check("visible after approve", uid2 in ids, True)

check("cleanup del 1", requests.delete(f"{BASE}/api/admin/users/{uid}", headers=H).status_code, 200)
check("cleanup del 2", requests.delete(f"{BASE}/api/admin/users/{uid2}", headers=H).status_code, 200)

print("\nALL PASS" if ok else "\nSOME TESTS FAILED")
raise SystemExit(0 if ok else 1)
