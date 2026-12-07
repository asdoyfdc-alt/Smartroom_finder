import time
import requests

BASE = "http://127.0.0.1:8000"
ok = True

def check(name, got, want):
    global ok
    good = got == want
    ok &= good
    print(("PASS " if good else f"FAIL ") + name, ("" if good else f"(got {got!r}, want {want!r})"))

tag = int(time.time())
def reg(name, email):
    r = requests.post(f"{BASE}/api/register", json={
        "full_name": name, "age": 25, "occupation": "Student", "budget": 9000,
        "preferred_location": "Hyderabad", "food_preference": "Vegetarian",
        "sleeping_habits": "Flexible", "email": email, "password": "password123"})
    assert r.status_code in (200, 201), r.text
    return r.json()["id"]

admin = requests.post(f"{BASE}/api/admin/login", json={"username": "sai", "password": "1234"}).json()["token"]
H = {"Authorization": f"Bearer {admin}"}
a = reg(f"Msg Test A{tag}", f"msga{tag}@smartrm.test")
b = reg(f"Msg Test B{tag}", f"msgb{tag}@smartrm.test")

m1 = requests.post(f"{BASE}/api/messages", json={"sender_id": a, "recipient_id": b, "content": "hi"}).json()["id"]
requests.post(f"{BASE}/api/messages", json={"sender_id": a, "recipient_id": b, "content": "yo"})

box = requests.get(f"{BASE}/api/messages/inbox/{b}").json()["conversations"]
check("inbox one convo", len(box), 1)
check("unread 2", box[0]["unread"], 2)
check("partner_read_up_to 0", box[0]["partner_read_up_to"], 0)

check("mark read 200",
      requests.put(f"{BASE}/api/messages/read/{b}", json={"partner_id": a, "last_id": m1}).status_code, 200)
box = requests.get(f"{BASE}/api/messages/inbox/{b}").json()["conversations"]
check("unread 1 after partial read", box[0]["unread"], 1)

# partner b read up to m1 → a's inbox sees partner_read_up_to = m1
box_a = requests.get(f"{BASE}/api/messages/inbox/{a}").json()["conversations"]
check("a sees partner read up to m1", box_a[0]["partner_read_up_to"], m1)
check("a unread 0", box_a[0]["unread"], 0)

check("read bad user 404",
      requests.put(f"{BASE}/api/messages/read/999999", json={"partner_id": a, "last_id": 1}).status_code, 404)
check("read bad partner 404",
      requests.put(f"{BASE}/api/messages/read/{a}", json={"partner_id": 999999, "last_id": 1}).status_code, 404)

for u in (a, b):
    check(f"cleanup {u}", requests.delete(f"{BASE}/api/admin/users/{u}", headers=H).status_code, 200)

print("ALL PASS" if ok else "FAILURES")
raise SystemExit(0 if ok else 1)
