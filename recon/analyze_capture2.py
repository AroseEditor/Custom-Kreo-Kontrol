import json
import sys
from collections import OrderedDict

path = sys.argv[1] if len(sys.argv) > 1 else "profiles/capture.jsonl"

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

writes = [e for e in events if e["tag"] in ("HidD_SetFeature", "WriteFile") and e["data"].get("bytes")]

t0 = events[0]["_t"]

groups = OrderedDict()
for e in writes:
    b = e["data"]["bytes"]
    byte_list = b.split(" ")
    header = " ".join(byte_list[:10])
    path_tail = e["data"]["path"].split("&")[-1] if e["data"].get("path") else "?"
    key = (header, path_tail)
    if key not in groups:
        groups[key] = {"count": 0, "first_t": e["_t"], "samples": [], "path": e["data"].get("path")}
    g = groups[key]
    g["count"] += 1
    if len(g["samples"]) < 2:
        g["samples"].append(b)

print(f"total writes: {len(writes)}  unique header-groups: {len(groups)}\n")

items = sorted(groups.items(), key=lambda kv: kv[1]["first_t"])
for (header, path_tail), g in items:
    dt = g["first_t"] - t0
    print(f"[t+{dt:7.3f}s] count={g['count']:5d}  header=[{header}]  col={path_tail}  path={g['path']}")
