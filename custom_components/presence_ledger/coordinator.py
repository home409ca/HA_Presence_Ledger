"""Serialized SQLite operations. Called in a Home Assistant executor."""
import csv
import io
import json
from datetime import date
from .models import local, instant, DAY, check, number, span, stamp, validate
from .storage import setup, transaction, add, observe, prune, save, load
from .reports import report, bounds

LABELS = dict(person="Osoba",zone="Strefa",kind="Typ",start="Wejście",end="Wyjście",
               source="Źródło",quality="Jakość",note="Powód",day="Data",plan="Plan",
               first="Od",last="Do",raw="Obecność (min)",credit="Zaliczone (min)",
               norm="Norma (min)",shift="Przesunięcie (min)",delta="Odchylenie (min)",
               balance="Saldo (min)",plus="Nadwyżka",minus="Niedobór",status="Klasyfikacja",
               driver="Przywiózł",collector="Odebrał",manual="Korekta",review="Weryfikacja")


def export(rows):
    out = io.StringIO()
    writer = csv.writer(out,delimiter=";")
    fields=[k for k in LABELS if any(k in r for r in rows)] or ["person","day"]
    writer.writerow([LABELS[k] for k in fields])
    for row in rows:
        values=[]
        for k in fields:
            v=row.get(k)
            if k in ("start","end","first","last") and v:
                v=local(v).isoformat()
            if isinstance(v,str) and v.lstrip().startswith(("=","+","-","@","\t","\r")):
                v="'"+v
            values.append(v)
        writer.writerow(values)
    return "\ufeff"+out.getvalue()


def mutate(db,c,op,a,now):
    k=a["person"]
    check(k in c["people"] or k in c["children"] or (op=="purge" and k=="*"))
    if op=="purge":
        check(a["confirm"]=="USUŃ")
        if k in c["children"] or k=="*":
            cutoffs=load(db,"child_cutoffs")
            for child in c["children"]:
                if k in ("*",child):
                    cutoffs[child]=now
            save(db,"child_cutoffs",cutoffs)
        for table in ("visits","days"):
            db.execute(f"DELETE FROM {table} WHERE person=? OR ?='*'",(k,k))
        return
    if op=="visit":
        check(k in c["people"])
        uid=a.get("id")
        old=None
        if uid:
            old=db.execute("SELECT * FROM visits WHERE id=? AND person=?",(uid,k)).fetchone()
            check(old and old["end"]==a.get("original_end"),"Wpis zmienił się. Odśwież dane")
            db.execute("DELETE FROM visits WHERE id=?",(uid,))
            if a.get("delete"):
                check(a.get("confirm")=="USUŃ")
                return
        zone=a["zone"]
        kind=old["kind"] if old and old["zone"]==zone else c["people"][k]["zones"][zone]
        start,end=stamp(a["start"]),stamp(a.get("end"))
        check(start and 0<start<=now and (end is None or start<end<=now),"Nieprawidłowy przedział")
        check(not db.execute("SELECT 1 FROM visits WHERE person=? AND zone=? AND quality!='interrupted' AND start<coalesce(?,99999999999) AND coalesce(end,99999999999)>?",(k,zone,end,start)).fetchone(),"Pobyty nakładają się")
        check(0<len(a["note"].strip())<=500,"Podaj powód korekty")
        add(db,k,zone,kind,start,end,old["source"] if old else "manual","manual",a["note"],uid)
        return
    check(op=="day")
    d=date.fromisoformat(a["day"])
    if "declare" in a or "mark" in a:
        check(d<=local(now).date())
        child=k in c["children"]
        check(child or "work" in c["people"][k]["zones"].values())
        if "mark" in a:
            check("declare" not in a and a["mark"] in ("declared","partial","absent","off","undo"))
            mark=a["mark"]
        else:
            check(type(a["declare"]) is bool)
            mark="declared" if a["declare"] else "undo"
        stored=db.execute("SELECT data FROM days WHERE person=? AND day=?",(k,str(d))).fetchone()
        old=json.loads(stored[0]) if stored else {}
        check(old==a.get("previous",{}),"Wpis zmienił się. Odśwież dane")
        # A cycle is one reversible override, never a stack of nested edits.
        original=old.get("previous",old)
        if mark=="undo":
            check("previous" in old)
            change=original
        else:
            if "declare" in a:
                check(old.get("status")!="declared")
            status="closed" if child and mark=="off" else mark
            change=dict(status=status,note="Ręczna deklaracja",previous=original)
            if "plan" in original:
                change["plan"]=original["plan"]
        if change:
            db.execute("INSERT OR REPLACE INTO days VALUES(?,?,?)",(k,str(d),json.dumps(change)))
        else:
            db.execute("DELETE FROM days WHERE person=? AND day=?",(k,str(d)))
        return
    if a.get("reset"):
        db.execute("DELETE FROM days WHERE person=? AND day=?",(k,str(d)))
        return
    check(0<len(a["note"].strip())<=500,"Podaj powód korekty")
    change=dict(note=a["note"],status=a["status"])
    if k in c["children"]:
        check(a["status"] in ("absent","manual","incomplete","closed"))
        if a["status"] not in ("absent","closed"):
            start,end=stamp(a["first"]),stamp(a.get("last"))
            check(start and local(start).date()==d and start<=now)
            check(not end or (start<end<=now and local(end).date()==d))
            check(a["driver"] in c["people"] and (not end or a["collector"] in c["people"]))
            change.update(first=start,last=end,driver=a["driver"],collector=a["collector"] if end else "",status="manual" if end else "incomplete")
    else:
        check(a["status"] in ("","standard","shift","short","long","absent","off","leave","holiday","sick","other","remote","trip","review"))
        if a.get("plan"):
            span(a["plan"])
            change["plan"]=a["plan"]
        if a.get("credit") is not None:
            change["credit"]=number(a["credit"],0,1500)

    db.execute("INSERT OR REPLACE INTO days VALUES(?,?,?)",(k,str(d),json.dumps(change)))


class Ledger:
    def __init__(self,path,config):
        self.path=path
        self.config=validate(setup(path,validate(config)))
        self.pending={}
        self.last_day=None
        self.last_states=None
        self.deadlines=set()
        self.outside={}

    def covered_shifts(self,states,reported,now):
        """Keep only uninterrupted evidence outside work. Persist one fact per shift."""
        done=[]
        today=local(now).date()
        for key,p in self.config["people"].items():
            zones=[z for z,role in p["zones"].items() if role=="work"]
            if not p["active"] or not zones:
                continue
            values=[states.get(e) for e in p["sources"]]
            names={states[z].casefold() for z in zones if states.get(z)}
            names.update(zones)
            if "zone.home" in zones:
                names.add("home")
            reliable=(all(states.get(z) for z in zones) and all(values)
                      and len(set(values))==1 and values[0].casefold() not in names
                      and all(0<=now-reported.get(e,0)<=self.config["gap"]*60 for e in p["sources"]))
            for d in (today-DAY,today):
                plan=p["schedule"][d.weekday()]
                if not plan:
                    continue
                try:
                    start,end=bounds(d,plan)
                except ValueError:
                    continue
                ident=(key,str(d))
                if not start<=now<=end+60:
                    self.outside.pop(ident,None)
                    continue
                last=self.outside.get(ident)
                if last is False:
                    continue
                if not reliable or (now-(start if last is None else last))>60:
                    self.outside[ident]=False
                elif now>=end:
                    done.append((key,str(d),json.dumps(dict(auto_outside=plan))))
                    self.outside[ident]=False
                else:
                    self.outside[ident]=now
        return done

    def tick(self,states,now,restart=False,reported=None):
        c=self.config
        today=local(now).date()
        changed = states != self.last_states or restart
        due = {t for t in self.deadlines if t<=now}
        if restart:
            self.outside.clear()
        evidence=self.covered_shifts(states,reported or {},now)
        if not evidence and not changed and not due and self.last_day==today:
            return
        with transaction(self.path) as db:
            if evidence:
                db.executemany("INSERT OR IGNORE INTO days VALUES(?,?,?)",evidence)
            if self.last_day!=today:
                prune(db,today,c["retention"])
            for k,p in c["people"].items():
                if not p["active"]:
                    continue
                values=[states.get(s) for s in p["sources"]]
                for z,kind in p["zones"].items():
                    name=states.get(z)
                    inside=None
                    if name:
                        labels={name.casefold(),z.casefold()}
                        if z=="zone.home":
                            labels.add("home")
                        votes={v.casefold() in labels for v in values if v}
                        if len(votes)==1 and (True in votes or all(values)):
                            inside=votes.pop()
                    observe(db,k,z,kind,",".join(p["sources"]),inside,now,c["delay"],c["gap"],self.pending,restart)
        self.deadlines.difference_update(due)
        if changed:
            self.deadlines.update(t for t in (now+c["delay"],now+c["gap"]*60) if t>now)
        self.last_states=states.copy()
        self.last_day=today

    def request(self,op,a,now):
        c=self.config
        with transaction(self.path) as db:
            if op in ("read","csv"):
                begin=date.fromisoformat(a["from"])
                finish=date.fromisoformat(a["to"])
                check(0<=(finish-begin).days<=366,"Wybierz zakres do 367 dni")
                result=report(db,c,begin,finish,now,a.get("person"),a.get("zone"),a.get("kind"))
                if op=="csv":
                    check(a["table"] in ("visits","work","care"))
                    return export(result[a["table"]])
                result.update(config=c,today=str(local(now).date()),now=now)
                return result
            if op=="settings":
                new=validate(a["config"])
                check(c==a["previous"],"Ustawienia zmieniły się. Odśwież panel")
                check(c["people"].keys()<=new["people"].keys() and c["children"].keys()<=new["children"].keys())
                for k,p in c["people"].items():
                    q=new["people"][k]
                    for z in p["zones"]:
                        if not q["active"] or z not in q["zones"]:
                            db.execute("UPDATE visits SET quality='interrupted' WHERE person=? AND zone=? AND end IS NULL",(k,z))
                save(db,"config",new)
            else:
                mutate(db,c,op,a,now)
        if op=="settings":
            self.config=new
        if op in ("settings","purge"):
            self.outside.clear()
        self.pending.clear()
        self.last_states=None
        return True
