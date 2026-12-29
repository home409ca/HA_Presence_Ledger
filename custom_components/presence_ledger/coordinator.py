"""Serialized SQLite operations. Called in a Home Assistant executor."""
import json
from datetime import date
from .models import local, check, number, span, stamp, validate
from .storage import setup, transaction, add, observe, prune, save, load
from .reports import report, bounds

def work_edit(d,person,args,old):
    """Override a work day, leaving the measured visit intervals intact."""
    check("work" in person["zones"].values())
    mode=args["mode"]
    change=dict(mode=mode,previous=old.get("previous",old))
    if "plan" in old:
        change["plan"]=old["plan"]
    if mode=="overtime":
        minutes=number(args.get("minutes"),1,1440)
        change.update(status="long",minutes=minutes,note="Nadgodziny")
    elif mode=="hours":
        hours=args.get("hours")
        start,end=bounds(d,hours)
        check(end>start)
        change.update(hours=hours,note="Inne godziny pracy")
    else:
        check(mode=="remote")
        change.update(status="remote",note="Praca zdalna")
    return change


def mutate(db,c,op,a,now):
    k=a["person"]
    check(k in c["people"] or k in c["children"] or (op=="purge" and k=="*"))
    if op=="purge_zone":
        zone=a.get("zone")
        check(k in c["people"] and a.get("confirm")=="USUŃ" and isinstance(zone,str) and zone.startswith("zone."))
        check(db.execute("SELECT 1 FROM visits WHERE person=? AND zone=? AND id=?",
                         (k,zone,a.get("id"))).fetchone(),"Pobyt zmienił się. Odśwież historię.")
        db.execute("DELETE FROM visits WHERE person=? AND zone=?",(k,zone))
        return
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
    if "declare" in a or "mark" in a or "mode" in a:
        check(d<=local(now).date(),"Nie można zmieniać przyszłych dni.")
        child=k in c["children"]
        check(child or "work" in c["people"][k]["zones"].values())
        if "mode" in a:
            check(not child and "mark" not in a and "declare" not in a)
            mark="edit"
        elif "mark" in a:
            check("declare" not in a and a["mark"] in ("declared","partial","absent","off","undo"))
            mark=a["mark"]
            check(child or mark!="partial" or d==local(now).date(),
                  "Dla minionego dnia pracy wybierz rodzaj korekty i podaj szczegóły.")
        else:
            check(type(a["declare"]) is bool)
            mark="declared" if a["declare"] else "undo"
        stored=db.execute("SELECT data FROM days WHERE person=? AND day=?",(k,str(d))).fetchone()
        old=json.loads(stored[0]) if stored else {}
        check(old==a.get("previous",{}),"Wpis zmienił się. Odśwież dane")
        # A cycle is one reversible override, never a stack of nested edits.
        original=old.get("previous",old)
        if mark=="edit":
            change=work_edit(d,c["people"][k],a,old)
        elif old.get("mode") and a.get("replace_edit") is not True:
            raise ValueError("Ten dzień ma zapisaną korektę. Wybierz nowy status i kliknij Zapisz.")
        elif mark=="undo":
            check("previous" in old)
            change=original
        else:
            if "declare" in a:
                check(old.get("status")!="declared")
            status="closed" if child and mark=="off" else mark
            change=dict(status=status,note="Ręczna deklaracja",previous=original)
            if "plan" in old:
                change["plan"]=old["plan"]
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
        self.config=setup(path,config)
        self.pending={}
        self.last_day=None
        self.last_states=None
        self.deadlines=set()

    def tick(self,states,now,restart=False):
        c=self.config
        today=local(now).date()
        changed = states != self.last_states or restart
        due = {t for t in self.deadlines if t<=now}
        if not changed and not due and self.last_day==today:
            return
        with transaction(self.path) as db:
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
        if op=="work_edit":
            check(a.get("mode") in ("hours","remote","overtime"),"Wybierz rodzaj korekty.")
            op="day"
        check(op in ("settings","read","visit","day","purge","purge_zone"))
        with transaction(self.path) as db:
            if op=="read":
                begin=date.fromisoformat(a["from"])
                finish=date.fromisoformat(a["to"])
                check(0<=(finish-begin).days<=366,"Wybierz zakres do 367 dni")
                result=report(db,c,begin,finish,now,a.get("person"),a.get("zone"),a.get("kind"))

                result.update(work_edit_api=1,config=c,today=str(local(now).date()),now=now)
                return result
            if op=="settings":
                new=validate(a["config"],allow_empty=not c["people"])
                check(c==a["previous"],"Ustawienia zmieniły się. Odśwież panel")
                check(c["people"].keys()<=new["people"].keys() and c["children"].keys()<=new["children"].keys())
                for k,p in c["people"].items():
                    q=new["people"][k]
                    for z in p["zones"]:
                        if not q["active"] or q["zones"].get(z)!=p["zones"][z]:
                            db.execute("UPDATE visits SET quality='interrupted' WHERE person=? AND zone=? AND end IS NULL",(k,z))
                save(db,"config",new)
            else:
                mutate(db,c,op,a,now)
        if op=="settings":
            self.config=new
        if op=="day":
            return True
        self.pending.clear()
        self.last_states=None
        return True
