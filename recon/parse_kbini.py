import configparser
import json
import os
import re
import sys

CONSUMER_USAGE_NAMES = {
    0x30: "Power",
    0x40: "MenuPick",
    0xB5: "ScanNextTrack",
    0xB6: "ScanPreviousTrack",
    0xB7: "Stop",
    0xCD: "PlayPause",
    0xE2: "Mute",
    0xE9: "VolumeIncrement",
    0xEA: "VolumeDecrement",
    0x221: "WWWSearch",
    0x223: "WWWHome",
    0x18A: "Email",
    0x192: "Calculator",
    0x194: "MyComputer",
    0x183: "MediaSelection",
}

VK_NAMES = {
    0x08: "Backspace", 0x09: "Tab", 0x0D: "Enter", 0x14: "CapsLock",
    0x1B: "Escape", 0x20: "Space", 0x21: "PageUp", 0x22: "PageDown",
    0x23: "End", 0x24: "Home", 0x25: "Left", 0x26: "Up", 0x27: "Right",
    0x28: "Down", 0x2E: "Delete", 0x5B: "LWin", 0x5C: "RWin",
    0xA0: "LShift", 0xA1: "RShift", 0xA2: "LCtrl", 0xA3: "RCtrl",
    0xA4: "LAlt", 0xA5: "RAlt", 0xFA: "Fn",
    0xBA: ";", 0xBB: "=", 0xBC: ",", 0xBD: "-", 0xBE: ".", 0xBF: "/",
    0xC0: "`", 0xDB: "[", 0xDC: "\\", 0xDD: "]", 0xDE: "'",
}
for i in range(26):
    VK_NAMES[0x41 + i] = chr(ord("A") + i)
for i in range(10):
    VK_NAMES[0x30 + i] = chr(ord("0") + i)
for i in range(1, 13):
    VK_NAMES[0x6F + i] = f"F{i}"


def vk_name(code):
    return VK_NAMES.get(code, f"VK_0x{code:02X}")


def parse_key_line(value):
    parts = [p.strip() for p in value.split(",")]
    nums = [int(p, 16) if p.lower().startswith("0x") else int(p) for p in parts]
    return nums


def parse_kb_ini(path):
    raw_lines = open(path, encoding="utf-8", errors="ignore").read().splitlines()
    section = None
    opt = {}
    keys = {}
    fn1 = {}
    fn2 = {}
    for line in raw_lines:
        line = line.strip()
        if not line or line.startswith(";") or line.startswith("//"):
            continue
        if line.startswith("[") and line.endswith("]"):
            section = line[1:-1].upper()
            continue
        if "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.split(";")[0].strip()
        if section == "OPT":
            opt[key] = value
        elif section == "KEY" and key.startswith("K"):
            keys[key] = parse_key_line(value)
        elif section == "FN1" and key.startswith("K"):
            fn1[key] = parse_key_line(value)
        elif section == "FN2" and key.startswith("K"):
            fn2[key] = parse_key_line(value)

    def decode_default_key(nums):
        x1, y1, x2, y2, kind, code, extra, led = nums
        entry = {
            "x1": x1, "y1": y1, "x2": x2, "y2": y2,
            "ledIndex": led,
            "type": kind,
        }
        if kind == 0x02:
            entry["vk"] = code
            entry["name"] = vk_name(code)
        elif kind == 0x09:
            entry["consumerUsage"] = extra & 0xFFFF
            entry["name"] = CONSUMER_USAGE_NAMES.get(extra & 0xFFFF, f"Consumer_0x{extra & 0xFFFF:04X}")
        return entry

    def decode_fn_key(nums):
        kind, sub, payload = nums
        entry = {"type": kind, "sub": sub}
        if kind == 0x09 and sub == 0x01:
            usage = payload & 0xFFFF
            entry["consumerUsage"] = usage
            entry["name"] = CONSUMER_USAGE_NAMES.get(usage, f"Consumer_0x{usage:04X}")
        else:
            entry["raw"] = payload
        return entry

    out_keys = {k: decode_default_key(v) for k, v in keys.items()}
    out_fn1 = {k: decode_fn_key(v) for k, v in fn1.items()}
    out_fn2 = {k: decode_fn_key(v) for k, v in fn2.items()}

    return {
        "opt": opt,
        "keys": out_keys,
        "fn1": out_fn1,
        "fn2": out_fn2,
    }


def main():
    root = sys.argv[1]
    out_dir = sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)
    for name in os.listdir(root):
        kb_path = os.path.join(root, name, "KB.ini")
        if os.path.isfile(kb_path):
            profile = parse_kb_ini(kb_path)
            safe_name = re.sub(r"[^A-Za-z0-9_-]+", "_", name)
            out_path = os.path.join(out_dir, f"{safe_name}.json")
            with open(out_path, "w", encoding="utf-8") as f:
                json.dump(profile, f, indent=2)
            print(f"wrote {out_path}  (VID={profile['opt'].get('VID')} PID={profile['opt'].get('PID')})")


if __name__ == "__main__":
    main()
