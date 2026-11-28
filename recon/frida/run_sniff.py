import frida
import sys
import json
import time
import os

EXE_PATH = r"C:\Program Files (x86)\Kreo KB Hub\OemDrv.exe"
SCRIPT_PATH = os.path.join(os.path.dirname(__file__), "hid_sniff.js")
LOG_PATH = os.path.join(os.path.dirname(__file__), "..", "profiles", "capture.jsonl")


def on_message(message, data):
    if message["type"] == "send":
        payload = message["payload"]
        payload["_t"] = time.time()
        line = json.dumps(payload)
        print(line, flush=True)
        with open(LOG_PATH, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    elif message["type"] == "error":
        print("FRIDA ERROR:", message, file=sys.stderr)


def main():
    device = frida.get_local_device()
    pid = device.spawn([EXE_PATH])
    session = device.attach(pid)
    with open(SCRIPT_PATH, "r", encoding="utf-8") as f:
        script = session.create_script(f.read())
    script.on("message", on_message)
    script.load()
    device.resume(pid)
    print(f"Spawned OemDrv.exe pid={pid}, logging to {LOG_PATH}")
    print("Interact with the app now. Press Ctrl+C here to stop.")
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
