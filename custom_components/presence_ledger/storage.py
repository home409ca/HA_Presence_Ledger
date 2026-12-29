"""One connection per executor transaction. No coordinate or state log."""
import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4


@contextmanager
def transaction(path):
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    try:
        with db:
            db.execute("BEGIN IMMEDIATE")
            yield db
    finally:
        db.close()


def clean_config(config, history=()):
    """Remove obsolete zone bindings without reclassifying a single visit."""
    people={}
    for key,p in config["people"].items():
        zones={z:role for z,role in p["zones"].items() if role!="other"}
        if not zones and p["zones"]:
            if key not in history:
                continue
            p=dict(p,active=False)
        people[key]=dict(p,zones=zones)
    return dict(config,people=people)


def setup(path, config):
    from .models import validate
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with transaction(path) as db:
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if version > 2:
            raise RuntimeError("Nowsza wersja bazy")
        if version == 0:
            db.execute("CREATE TABLE settings (id TEXT PRIMARY KEY, data TEXT NOT NULL)")
            db.execute("CREATE TABLE visits (id TEXT PRIMARY KEY, person TEXT, zone TEXT, kind TEXT, start INTEGER, end INTEGER, source TEXT, quality TEXT, note TEXT)")
            db.execute("CREATE INDEX intervals ON visits(person,start)")
            db.execute("CREATE UNIQUE INDEX ongoing ON visits(person,zone) WHERE end IS NULL AND quality!='interrupted'")
            db.execute("CREATE TABLE days (person TEXT, day TEXT, data TEXT, PRIMARY KEY(person,day))")
            save(db,"config",clean_config(config))
        elif version == 1:
            db.execute("PRAGMA secure_delete=ON")
            db.execute("DELETE FROM visits WHERE kind='other'")
            history={r[0] for r in db.execute("SELECT person FROM visits UNION SELECT person FROM days")}
            save(db,"config",clean_config(load(db,"config"),history))
        # Validate before committing so a broken legacy configuration rolls back.
        result=validate(load(db,"config"),allow_empty=True)
        if version<2:
            db.execute("PRAGMA user_version=2")
        return result


def load(db, key):
    row = db.execute("SELECT data FROM settings WHERE id=?", (key,)).fetchone()
    return json.loads(row[0]) if row else {}


def save(db,key,value):
    db.execute("INSERT OR REPLACE INTO settings VALUES(?,?)",(key,json.dumps(value)))


def add(db, person, zone, kind, start, end, source, quality="complete", note="", uid=None):
    if kind not in ("work","care"):
        raise ValueError("Nieznany typ strefy")
    uid = uid or uuid4().hex
    db.execute("INSERT INTO visits VALUES(?,?,?,?,?,?,?,?,?)",
               (uid,person,zone,kind,start,end,source,quality,note))
    return uid


def observe(db, person, zone, kind, source, inside, now, delay, gap, pending, restart=False):
    key = person,zone
    row = db.execute("SELECT * FROM visits WHERE person=? AND zone=? AND end IS NULL AND quality!='interrupted'",key).fetchone()
    if restart and row:
        db.execute("UPDATE visits SET quality='review' WHERE id=?", (row["id"],))
    last, since = pending.get(key, ("new",now))
    if last is not inside:
        if last is None and row and inside is False:
            db.execute("UPDATE visits SET quality='interrupted' WHERE id=?", (row["id"],))
            row = None
        since = now
        pending[key] = inside,now
    if inside is None:
        if row and now-since >= gap*60:
            db.execute("UPDATE visits SET quality='interrupted' WHERE id=?", (row["id"],))
        return
    if inside == bool(row) or now-since < delay:
        return
    if inside:
        add(db, person, zone, kind, since, None, source, "open")
    elif row["quality"] == "review" or since <= row["start"]:
        db.execute("UPDATE visits SET quality='interrupted' WHERE id=?", (row["id"],))
    else:
        db.execute("UPDATE visits SET end=?,quality=CASE WHEN quality='open' THEN 'complete' ELSE quality END WHERE id=?", (since,row["id"]))


def prune(db, today, months):
    if not months:
        return
    from calendar import monthrange
    from .models import instant
    y,m = divmod(today.year*12+today.month-1-months,12)
    cutoff = today.replace(year=y,month=m+1,day=min(today.day,monthrange(y,m+1)[1]))
    db.execute("DELETE FROM visits WHERE coalesce(end,start) < ? AND (end IS NOT NULL OR quality='interrupted')",(instant(cutoff),))
    db.execute("DELETE FROM days WHERE day < ?", (cutoff.isoformat(),))
