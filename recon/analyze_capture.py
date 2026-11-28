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

print(f"total events: {len(events)}")

tag_counts = {}
for e in events:
    tag_counts[e["tag"]] = tag_counts.get(e["tag"], 0) + 1
print("tag counts:", tag_counts)

writes = [e for e in events if e["tag"] in ("HidD_SetFeature", "WriteFile")]
print(f"\nwrite events: {len(writes)}")

seen = OrderedDict()
for e in writes:
    b = e["data"].get("bytes")
    if not b:
        continue
    trimmed = b.rstrip("0 ").strip()
    key = trimmed[:80]
    if key not in seen:
        seen[key] = {"tag": e["tag"], "path": e["data"].get("path"), "full": b, "t": e["_t"], "count": 0}
    seen[key]["count"] += 1

print(f"\nunique write patterns (by first ~27 bytes after trimming trailing zeros): {len(seen)}")
for i, (k, v) in enumerate(seen.items()):
    print(f"\n--- #{i} count={v['count']} path={v['path']}")
    print(f"    {v['full']}")
