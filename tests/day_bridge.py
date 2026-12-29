"""Send real browser requests through the engine, reopening SQLite each time."""
import json
from pathlib import Path
import sys
from test_ledger import Ledger, CFG, T, D, A, Z, add, transaction

path = sys.argv[1]
fresh = not Path(path).exists()
ledger = Ledger(path, CFG)
now = T + 80000
if fresh:
    with transaction(path) as db:
        for offset in (100,300,500):
            add(db, A, "zone.home", "care", T-86400+offset, T-86300+offset, A)
        add(db, A, Z, "work", T+25200, T+54000, A)
    ledger.request("day", dict(person=A, day=str(D), plan="07:00-15:00",
                               status="standard", note="Plan"), now)
msg = json.load(sys.stdin.buffer)
assert msg["op"] in ("read", "work_edit", "day", "purge_zone", "visit")
print(json.dumps(ledger.request(msg["op"], msg["args"], now)))
