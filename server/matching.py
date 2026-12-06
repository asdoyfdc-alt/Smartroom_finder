# Partial-matching scores for roommate compatibility.
# Pure functions, no DB access. Every score is an int 0..100, or None when
# the value is missing/invalid (the criterion is dropped and weights renormalize).

import re

WEIGHTS = {
    "budget": 0.30,
    "preferred_location": 0.25,
    "sleeping_habits": 0.20,
    "food_preference": 0.15,
    "occupation": 0.10,
}

# Pair scores for "different but compatible" values (symmetric; equal values are always 100)
FOOD_SCORES = {
    frozenset({"vegetarian", "eggetarian"}): 80,
    frozenset({"non-vegetarian", "eggetarian"}): 70,
    frozenset({"vegetarian", "non-vegetarian"}): 40,
}
SLEEP_SCORES = {
    frozenset({"early sleeper", "late sleeper"}): 40,
    frozenset({"early sleeper", "flexible"}): 80,
    frozenset({"late sleeper", "flexible"}): 80,
}
OCCUPATION_PARTIAL = 60  # student vs working professional


def budget_score(a, b):
    a, b = float(a), float(b)
    hi = max(a, b)
    if hi <= 0:
        return 100
    # Normalized difference: 10000 vs 9000 -> 90, 10000 vs 5000 -> 50
    return round(max(0.0, 100.0 * (1.0 - abs(a - b) / hi)))


def location_score(a, b):
    a, b = a.strip().lower(), b.strip().lower()
    if a == b:
        return 100
    # "Madhapur, Hyderabad" contains "Hyderabad" -> high, not a miss
    if a in b or b in a:
        return 80
    ta, tb = set(re.findall(r"[a-z0-9]+", a)), set(re.findall(r"[a-z0-9]+", b))
    if not ta or not tb:
        return 0
    return round(100 * len(ta & tb) / len(ta | tb))


def _pair_score(table, a, b):
    a, b = a.strip().lower(), b.strip().lower()
    if a == b:
        return 100
    # unrecognized value pair -> neutral, not a miss
    return table.get(frozenset((a, b)), 50)


def food_score(a, b):
    return _pair_score(FOOD_SCORES, a, b)


def sleep_score(a, b):
    return _pair_score(SLEEP_SCORES, a, b)


def occupation_score(a, b):
    return 100 if a.strip().lower() == b.strip().lower() else OCCUPATION_PARTIAL


CRITERIA = (
    ("budget", budget_score, "Budget"),
    ("preferred_location", location_score, "Location"),
    ("food_preference", food_score, "Food"),
    ("sleeping_habits", sleep_score, "Sleep"),
    ("occupation", occupation_score, "Profession"),
)


def compatibility(own, other):
    """Weighted 0..100 score plus per-criterion details [(label, score|None)]."""
    total, used_w = 0.0, 0.0
    details = []
    for key, fn, label in CRITERIA:
        a, b = own.get(key), other.get(key)
        score = None
        if a not in (None, "") and b not in (None, ""):
            try:
                score = fn(str(a), str(b))
            except (TypeError, ValueError):
                score = None
        w = WEIGHTS[key]
        if score is not None:
            total += w * score
            used_w += w
            details.append((label, int(score)))
        else:
            details.append((label, None))
    if not used_w:
        return 50, details  # nothing to compare — neutral
    return int(round(total / used_w)), details
