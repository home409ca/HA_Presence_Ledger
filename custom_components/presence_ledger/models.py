"""Local civil dates, UTC instants and validated configuration."""
import re
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Warsaw")
DAY = timedelta(days=1)


def local(ts):
    return datetime.fromtimestamp(ts, TZ)


def instant(day, clock="00:00", fold=0):
    wall = datetime.combine(day, time.fromisoformat(clock))
    ts = int(wall.replace(tzinfo=TZ, fold=fold).timestamp())
    if local(ts).replace(tzinfo=None) != wall:
        raise ValueError("Godzina nie istnieje w Warszawie")
    return ts


def stamp(value):
    if not value:
        return None
    d = datetime.fromisoformat(value)
    if d.tzinfo:
        check(d.astimezone(TZ).replace(tzinfo=None)==d.replace(tzinfo=None),"Sprawdź przesunięcie UTC")
        return int(d.timestamp())
    ts=instant(d.date(), d.time().isoformat())
    check(ts==instant(d.date(),d.time().isoformat(),1),"Podaj przesunięcie UTC dla powtórzonej godziny")
    return ts


def check(ok, msg="Sprawdź dane formularza"):
    if not ok:
        raise ValueError(msg)


def number(n, low=0, high=1440):
    check(type(n) is int and low <= n <= high)
    return n


def span(s):
    check(isinstance(s, str) and re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d", s))
    check(s[:5] != s[6:])
    return s[:5], s[6:]


def profile(person, sources, zones):
    return dict(entity=person, sources=sources or [person], zones=zones,
                active=True, schedule=["07:00-15:00"] * 5 + ["", ""],
                tolerance=15, pause=0, period="month", length=28,
                anchor="2024-01-01", compensate=True, carry=False,
                count_absence=False, approve=False)


def validate(c, *, allow_empty=False):
    check(c["retention"] in (0, 3, 6, 12, 24, 36))
    number(c["delay"], 0, 3600)
    number(c["gap"], 1, 1440)
    check((allow_empty or c["people"]) and len(c["people"])<=50)
    check(len(c["children"])<=50)
    check(len({p["entity"] for p in c["people"].values()})==len(c["people"]), "Powtórzona osoba")
    for key, p in c["people"].items():
        check(re.fullmatch(r"person\.[a-z0-9_]+", key) and re.fullmatch(r"person\.[a-z0-9_]+", p["entity"]))
        check(isinstance(p["sources"], list) and p["sources"] and all(
            re.fullmatch(r"(person|device_tracker)\.[a-z0-9_]+", s) for s in p["sources"]))
        check(p["zones"] or not p["active"],"Wybierz strefę pracy lub opieki.")
        check(all(re.fullmatch(r"zone\.[a-z0-9_]+", z) and
              v in ("work","care") for z,v in p["zones"].items()))
        check(isinstance(p["schedule"],list) and len(p["schedule"]) == 7)
        for s in p["schedule"]:
            if s != "":
                span(s)
        for k in ("active","compensate","carry","count_absence","approve"):
            check(type(p[k]) is bool)
        number(p["tolerance"],0,90)
        number(p["pause"],0,720)
        number(p["length"],1,366)
        check(p["period"] in ("week","month","custom"))
        date.fromisoformat(p["anchor"])
    for key,r in c["children"].items():
        check(re.fullmatch(r"child\.[a-z0-9_]+",key) and 0 < len(r["name"].strip()) <= 80)
        check(isinstance(r["parents"],list) and r["parents"] and all(c["people"][k]["zones"].get(r["zone"]) == "care" for k in r["parents"]),"Każdy opiekun musi mieć przypisaną tę samą strefę typu Opieka.")
        weekdays=r.get("weekdays",[0,1,2,3,4])
        check(isinstance(weekdays,list) and weekdays and all(type(i) is int and 0<=i<=6 for i in weekdays),"Wybierz dni opieki")
        number(r["min"],1,120)
        number(r["max"],r["min"],720)
        number(r["return"],0,180)
        for k in ("drop","pick"):
            a,b = span(r[k])
            check(a < b)
    return c
