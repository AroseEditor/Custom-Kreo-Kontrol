import json
import sys

path = sys.argv[1] if len(sys.argv) > 1 else "profiles/capture.jsonl"
t_from = float(sys.argv[2]) if len(sys.argv) > 2 else 0
t_to = float(sys.argv[3]) if len(sys.argv) > 3 else 1e18

events = []
with open(path, encoding="utf-8") as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        try:
            events.append(json.loads(line))
        except json.JSONDecodeError:
            continue

t0 = events[0]["_t"]

for e in events:
    dt = e["_t"] - t0
    if not (t_from <= dt <= t_to):
        continue
    if e["tag"] in ("HidD_SetFeature", "HidD_GetFeature") and e["data"].get("bytes"):
        b = e["data"]["bytes"]
        trimmed = b.rstrip("0").rstrip()
        print(f"t+{dt:8.3f} {e['tag']:18s} {trimmed}")
