"""Exercise the real SQLite and calculation modules without booting HA."""
import json
import sys
import tempfile
import types
import unittest
from pathlib import Path
from datetime import date

root = Path(__file__).resolve().parents[1]
pkg=types.ModuleType("ledger")
pkg.__path__=[str(root/"custom_components"/"presence_ledger")]
sys.modules["ledger"]=pkg
from ledger.models import instant, local, profile, DAY, validate, stamp
from ledger.coordinator import Ledger
from ledger.storage import transaction, add, prune, save
from ledger.reports import work, balance, care, period

D=date(2026,1,5)
A,B,Z,C="person.anna","person.jan","zone.praca","zone.opieka"
T=instant(D)
P=profile(A,[],{Z:"work",C:"care"})
Q=profile(B,["device_tracker.b"],{C:"care"})
R=dict(name="Dziecko",parents=[A,B],zone=C,min=3,max=60,drop="06:00-11:00",pick="12:00-18:00",**{"return":20})
CFG=dict(people={A:P,B:Q},children={"child.a":R},delay=120,gap=10,retention=24)
def visit(a,b,k=A,z=Z):
    return dict(person=k,zone=z,start=instant(D,a),end=instant(D,b) if b else None,
                kind="work" if z==Z else "care",quality="complete")


class WorkTests(unittest.TestCase):
    def test_examples(self):
        for a,b,status,shift,delta in [
            ("07:00","15:00","standard",0,0),("06:00","14:00","shift",-60,0),
            ("08:00","16:00","shift",60,0),("07:00","14:00","short",0,-60),
            ("07:00","16:00","long",0,60),("06:45","15:05","standard",-15,0)]:
            with self.subTest(a=a,b=b):
                r=work(D,P,[visit(a,b)],{})
                self.assertEqual((r["status"],r["shift"],r["delta"]),(status,shift,delta))

    def test_breaks_and_union(self):
        rows=[visit("07:00","10:00"),visit("09:00","11:00"),visit("12:00","15:00")]
        r=work(D,dict(P,pause=30),rows,{})
        self.assertEqual((r["raw"],r["credit"],r["delta"]),(420,480,0))

    def test_custom(self):
        self.assertEqual(work(D,P,[visit("09:00","12:00")],{"plan":"09:00-12:00"})["delta"],0)
        self.assertEqual(work(D,P,[],{})["status"],"missing")
        self.assertEqual(work(D,P,[],{"status":"leave"})["delta"],0)
        self.assertEqual(work(D,dict(P,count_absence=True),[],{"status":"absent"})["delta"],0)

    def test_separate(self):
        other=dict(Q,schedule=["09:00-14:00"]*7)
        self.assertEqual(work(D,other,[visit("09:00","14:00")],{})["status"],"standard")
        self.assertEqual(work(D,P,[visit("09:00","14:00")],{})["status"],"short")

    def test_periods(self):
        rows=[dict(day="2026-01-05",posted=-60),dict(day="2026-01-07",posted=60),dict(day="2026-01-12",posted=10)]
        balance(rows,dict(P,period="week"))
        self.assertEqual([r["balance"] for r in rows],[-60,0,10])
        balance(rows,dict(P,compensate=False))
        self.assertEqual((rows[1]["plus"],rows[1]["minus"],rows[1]["balance"]),(60,-60,None))
        self.assertEqual(period(D,dict(P,period="custom",anchor="2026-01-01",length=3)),date(2026,1,4))

    def test_night(self):
        v=visit("22:00","06:00")
        v["end"]=instant(D+DAY,"06:00")
        self.assertEqual(work(D,P,[v],{"plan":"22:00-06:00"})["raw"],480)
        self.assertEqual(work(D+DAY,P,[v],{},"22:00-06:00")["raw"],0)

    def test_dst(self):
        with self.assertRaises(ValueError):
            stamp("2026-03-29T02:30")
        self.assertEqual(stamp("2026-10-25T02:30+01:00")-stamp("2026-10-25T02:30+02:00"),3600)
        for day,hours in [(date(2026,3,29),23),(date(2026,10,25),25)]:
            self.assertEqual(instant(day+DAY)-instant(day),hours*3600)


class NurseryTests(unittest.TestCase):
    def test_drop_pick(self):
        for parent in (A,B):
            r=care(D,R,[visit("07:18","07:32",A,C),visit("15:42","15:51",parent,C)],{},T+70000)
            self.assertEqual((r["driver"],r["collector"],r["raw"]),(A,parent,504))

    def test_driveby_and_return(self):
        self.assertEqual(care(D,R,[visit("07:00","07:01",A,C)],{},T+70000)["status"],"missing")
        visits=[visit("07:00","07:04",A,C),visit("07:08","07:12",A,C)]
        self.assertEqual(care(D,R,visits,{},T+70000)["status"],"incomplete")
        visits[-1]["person"]=B
        self.assertEqual(care(D,R,visits,{},T+70000)["status"],"review")

    def test_correction(self):
        self.assertEqual(care(D,R,[],{"status":"absent"},T)["status"],"absent")


class DbTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path=self.tmp.name+"/db.sqlite"
        self.l=Ledger(self.path,CFG)
        self.states={A:"Praca",Z:"Praca",C:"Żłobek","device_tracker.b":"home"}
        self.query={"from":str(D),"to":str(D)}

    def rows(self):
        return self.l.request("read",self.query,T+80000)["visits"]

    def enter(self):
        self.l.tick(self.states,T)
        self.assertFalse(self.rows())
        self.l.tick(self.states,T+120)

    def test_flap(self):
        self.l.tick(self.states,T)
        self.states[A]="home"
        self.l.tick(self.states,T+30)
        self.assertFalse(self.rows())

    def test_exit(self):
        self.enter()
        for i in range(1,12):
            self.l.tick(self.states,T+120+i)
        self.states[A]="home"
        self.l.tick(self.states,T+180)
        self.assertIsNone(self.rows()[0]["end"])
        self.l.tick(self.states,T+300)
        self.assertEqual([v["end"] for v in self.rows()],[T+180])

    def test_unknown(self):
        self.enter()
        del self.states[A]
        self.l.tick(self.states,T+180)
        self.l.tick(self.states,T+900)
        self.assertEqual(self.rows()[0]["quality"],"interrupted")
        self.assertIsNone(self.rows()[0]["end"])

    def test_missing_zone(self):
        self.enter()
        del self.states[Z]
        self.l.tick(self.states,T+200)
        self.assertIsNone(self.rows()[0]["end"])

    def test_restart(self):
        self.enter()
        self.l=Ledger(self.path,CFG)
        self.l.tick(self.states,T+600,True)
        self.assertEqual(self.rows()[0]["quality"],"review")
        self.states[A]="home"
        for t in (700,900):
            self.l.tick(self.states,T+t)
        self.assertIsNone(self.rows()[0]["end"])

    def test_invalid(self):
        for change in (dict(delay=-1),dict(retention=9),dict(people={}),dict(gap=0)):
            with self.assertRaises(ValueError):
                validate(dict(CFG,**change))

    def test_edits_and_rollback(self):
        a=dict(person=A,zone=Z,start=str(D)+"T07:00",end=str(D)+"T15:00",note="korekta")
        self.l.request("visit",a,T+80000)
        with self.assertRaises(ValueError):
            self.l.request("visit",a,T+80000)
        v=self.rows()[0]
        with self.assertRaises(ValueError):
            self.l.request("visit",dict(a,id=v["id"],original_end=v["end"],note=""),T+80000)
        self.assertEqual(self.rows(),[v])
        self.l.request("day",dict(person=A,day=str(D),status="leave",note="urlop"),T+80000)
        self.assertEqual(self.l.request("read",self.query,T+80000)["work"][0]["status"],"leave")
        self.l.request("purge",dict(person=A,confirm="USUŃ"),T+80000)
        self.assertFalse(self.rows())

    def test_retention(self):
        with transaction(self.path) as db:
            add(db,A,Z,"work",T,T+300,A)
            add(db,B,Z,"work",T,None,B,"open")
            prune(db,date(2028,2,29),24)
            self.assertEqual(db.execute("SELECT person FROM visits").fetchone()[0],B)
        self.assertEqual(Ledger(self.path,CFG).config,CFG)

    def test_child_purge(self):
        with transaction(self.path) as db:
            add(db,A,C,"care",T+26000,T+26600,A)
            add(db,B,C,"care",T+55000,T+55600,B)
        def child():
            return self.l.request("read",self.query,T+66000)["care"][0]
        self.assertEqual(child()["status"],"inferred")
        self.l.request("purge",dict(person="child.a",confirm="USUŃ"),T+65000)
        self.assertEqual(child()["status"],"absent")
        self.assertEqual(len(self.rows()),2)

    def test_settings_after_restart(self):
        self.l.request("settings",dict(config=dict(CFG,delay=45),previous=CFG),T)
        self.assertEqual(Ledger(self.path,CFG).config["delay"],45)
        with self.assertRaises(ValueError):
            self.l.request("settings",dict(config=CFG,previous=CFG),T)

    def test_dst_repeated_hour(self):
        with self.assertRaises(ValueError):
            stamp("2026-10-25T02:30")
        with self.assertRaises(ValueError):
            stamp("2026-03-29T02:30+01:00")

    def test_legacy_approval_ignored(self):
        p=dict(P,approve=True)
        self.assertEqual(work(D,p,[visit("07:00","16:00")],{})["posted"],60)
        self.assertEqual(work(D,p,[visit("07:00","16:00")],{"approved":True})["posted"],60)

    def test_multi_tracker_conflict(self):
        p=dict(P,sources=[A,"device_tracker.b"])
        self.l.request("settings",dict(config=dict(CFG,people={A:p,B:Q}),previous=CFG),T)
        self.l.tick(self.states,T)
        self.l.tick(self.states,T+300)
        self.assertFalse(self.rows())

    def legacy(self,config):
        with transaction(self.path) as db:
            save(db,"config",config)
            db.execute("PRAGMA user_version=1")
            for i,end in enumerate((T+500,None)):
                db.execute("INSERT INTO visits VALUES(?,?,?,?,?,?,?,?,?)",
                           (str(i),A,"zone.home","other",T+i*900,end,A,"complete" if end else "open",""))

    def test_migrate_only_ordinary_visits(self):
        old=dict(CFG,people={A:dict(P,zones={**P["zones"],"zone.home":"other"}),B:Q})
        self.legacy(old)
        with transaction(self.path) as db:
            add(db,A,Z,"work",T+25200,T+54000,A)
            add(db,B,C,"care",T+26000,T+26600,B)
            db.execute("INSERT INTO days VALUES(?,?,?)",(A,str(D),json.dumps({"status":"declared"})))
        for _ in range(2):
            ledger=Ledger(self.path,old)
            self.assertEqual(ledger.config,CFG)
            with transaction(self.path) as db:
                self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0],2)
                self.assertEqual(sorted(r[0] for r in db.execute("SELECT kind FROM visits")),["care","work"])
                self.assertEqual(db.execute("SELECT count(*) FROM days").fetchone()[0],1)
                self.assertNotIn("zone.home",db.execute("SELECT data FROM settings WHERE id='config'").fetchone()[0])

    def test_migrate_last_ordinary_profile(self):
        old=dict(CFG,people={A:profile(A,[],{"zone.home":"other"})},children={})
        self.legacy(old)
        ledger=Ledger(self.path,old)
        self.assertEqual(ledger.config["people"],{})
        self.assertEqual(ledger.request("read",self.query,T)["visits"],[])
        ledger.request("settings",dict(config=CFG,previous=ledger.config),T)
        self.assertEqual(Ledger(self.path,old).config,CFG)

    def test_migrate_profile_with_old_work(self):
        old=dict(CFG,people={A:profile(A,[],{"zone.home":"other"})},children={})
        self.legacy(old)
        with transaction(self.path) as db:
            add(db,A,Z,"work",T+25200,T+54000,A)
        ledger=Ledger(self.path,old)
        self.assertFalse(ledger.config["people"][A]["active"])
        self.assertEqual(ledger.config["people"][A]["zones"],{})
        self.assertEqual(ledger.request("read",self.query,T+70000)["work"][0]["raw"],480)

    def test_migration_rollback(self):
        old=dict(CFG,retention=99)
        self.legacy(old)
        with self.assertRaises(ValueError):
            Ledger(self.path,old)
        with transaction(self.path) as db:
            self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0],1)
            self.assertEqual(db.execute("SELECT count(*) FROM visits").fetchone()[0],2)

    def test_yellow_day_modes(self):
        now=T+80000
        with transaction(self.path) as db:
            add(db,A,Z,"work",T+25200,T+36000,A)
        previous={}
        for args,credit,net,status in [
            (dict(mark="partial"),180,0,"partial"),
            (dict(mode="overtime",minutes=75),555,75,"long"),
            (dict(mode="hours",hours="08:00-14:00"),360,-120,"short"),
            (dict(mode="hours",hours="22:00-06:00"),480,0,"shift"),
            (dict(mode="remote"),480,0,"remote")]:
            self.l.request("day",dict(person=A,day=str(D),previous=previous,**args),now)
            report=Ledger(self.path,CFG).request("read",self.query,now)
            previous=report["edits"][A+"|"+str(D)]
            r=report["work"][0]
            self.assertEqual((r["credit"],r["balance"],r["status"],r["raw"]),(credit,net,status,180))
            self.assertEqual((report["totals"][A]["attended"],report["totals"][A]["planned"]),(1,1))
            self.assertEqual(len(report["visits"]),1)

    def test_scoped_home_removal(self):
        now=T+80000
        with transaction(self.path) as db:
            first=add(db,A,"zone.home","care",T+100,T+200,A)
            second=add(db,A,"zone.home","care",T+300,T+400,A)
            other=add(db,B,"zone.home","care",T+100,T+200,B)
            office=add(db,A,Z,"work",T+25200,T+57600,A)
        self.l.request("day",dict(person=A,day=str(D),mark="partial"),now)
        args=dict(person=A,zone="zone.home",id=first,confirm="USUŃ")
        for bad in [dict(id=other),dict(zone=Z),dict(confirm=""),dict(person="*")]:
            with self.assertRaises(ValueError):
                self.l.request("purge_zone",{**args,**bad},now)
        self.l.request("purge_zone",args,now)
        with transaction(self.path) as db:
            self.assertEqual({r[0] for r in db.execute("SELECT id FROM visits")},{office,other})
            self.assertEqual(db.execute("SELECT count(*) FROM days").fetchone()[0],1)

    def test_confirm_replacement_only_after_edit(self):
        now=T+80000
        def read():
            return Ledger(self.path,CFG).request("read",self.query,now)
        def write(**kwargs):
            old=read()["edits"].get(A+"|"+str(D),{})
            self.l.request("day",dict(person=A,day=str(D),previous=old,**kwargs),now)
        write(status="standard",plan="06:00-14:00",note="Plan")
        for mode,options,mark in [("overtime",dict(minutes=90),"declared"),
                                  ("hours",dict(hours="09:00-17:00"),"absent"),
                                  ("remote",{},"off")]:
            write(mark="partial")
            write(mode=mode,**options)
            before=read()["edits"]
            with self.assertRaises(ValueError):
                write(mark=mark)
            self.assertEqual(read()["edits"],before)
            write(mark=mark,replace_edit=True)
            after=read()["edits"][A+"|"+str(D)]
            self.assertEqual(after["plan"],"06:00-14:00")
            self.assertEqual(after["status"],mark)
            self.assertNotIn("mode",after)
            self.assertNotIn("hours",after)
            self.assertNotIn("minutes",after)

    def test_corrected_hours_are_exact(self):
        for end,status,delta in [("16:59","short",-1),("17:00","shift",0),("17:01","long",1)]:
            row=work(D,P,[],dict(mode="hours",hours="09:00-"+end))
            self.assertEqual((row["status"],row["delta"]),(status,delta))

    def test_invalid_quick_edit(self):
        for who,args in [(A,dict(mode="overtime",minutes=0)),(A,dict(mode="hours",hours="11:00-11:00")),
                         (A,dict(mode="other")),(B,dict(mode="remote")),("child.a",dict(mode="remote")),
                         (A,dict(mode="remote",previous={"status":"absent"}))]:
            with self.assertRaises(ValueError):
                self.l.request("day",dict(person=who,day=str(D),**args),T+80000)
        self.assertEqual(self.l.request("read",self.query,T+80000)["edits"],{})

    def test_empty_shift_is_derived_not_stored(self):
        for minute in range(7*60,15*60+1):
            t=T+minute*60
            self.l.tick({A:"home",Z:"Praca"},t)
        r=self.l.request("read",self.query,T+16*3600)["work"][0]
        self.assertEqual((r["status"],r["balance"]),("absent",0))
        self.l.request("day",dict(person=A,day=str(D),status="leave",note="urlop"),T+60000)
        self.assertEqual(self.l.request("read",self.query,T+60000)["work"][0]["balance"],0)

    def test_empty_days_never_create_records(self):
        for minute in range(420,901):
            self.l.tick({A:"home",Z:"Praca"},T+minute*60)
        for _ in range(2):
            data=self.l.request("read",self.query,T+70000)
            self.assertEqual(data["work"][0]["status"],"absent")
            self.assertEqual(data["care"][0]["status"],"absent")
            self.assertEqual(data["totals"][A]["balance"],0)
            self.assertEqual(data["totals"]["child.a"]["absences"],1)
        with transaction(self.path) as db:
            for table in ("days","visits"):
                self.assertEqual(db.execute("SELECT COUNT(*) FROM "+table).fetchone()[0],0)

    def test_days_and_hours_are_separate(self):
        with transaction(self.path) as db:
            add(db,A,Z,"work",T+86400+7*3600,T+86400+12*3600,A)
        r=self.l.request("read",dict(self.query,to=str(D+DAY)),T+2*86400)
        t=r["totals"][A]
        self.assertEqual((t["absences"],t["balance"],t["attended"]),(1,-180,1))
        self.assertEqual([x["status"] for x in r["work"]],["absent","short"])
        self.assertEqual([x["delta"] for x in r["work"]],[0,-180])

    def test_pending_and_live(self):
        for hour in (5,10):
            data=self.l.request("read",self.query,T+hour*3600)
            self.assertEqual([data[k][0]["status"] for k in ("work","care")],["pending","pending"])
        with transaction(self.path) as db:
            add(db,A,Z,"work",T+7*3600,None,A,"open")
            add(db,A,C,"care",T+6*3600,T+6*3600+600,A)
        data=self.l.request("read",self.query,T+10*3600)
        self.assertEqual([data[k][0]["status"] for k in ("work","care")],["ongoing","incomplete"])

    def test_no_absence_on_day_off_or_before_pickup(self):
        before=self.l.request("read",self.query,T+16*3600)
        self.assertEqual(before["work"][0]["status"],"absent")
        self.assertEqual(before["care"][0]["status"],"pending")
        weekend=str(D+DAY*5)
        after=self.l.request("read",{"from":weekend,"to":weekend},T+6*86400)
        for group in ("work","care"):
            self.assertEqual(after[group][0]["status"],"off")
        for key in (A,"child.a"):
            self.assertEqual(after["totals"][key]["absences"],0)

    def test_breaks_preserve_measured_time_in_report(self):
        with transaction(self.path) as db:
            for start,end in ((7,10),(11,15)):
                add(db,A,Z,"work",T+start*3600,T+end*3600,A)
        r=self.l.request("read",self.query,T+70000)
        row=r["work"][0]
        self.assertEqual((row["status"],row["raw"],row["credit"],row["delta"]),("standard",420,480,0))
        self.assertEqual(len(r["visits"]),2)
        self.assertEqual(r["totals"][A]["absences"],0)

    def test_partial_and_internal_trips(self):
        for start,back,end,delta in [("07:00","13:00","15:00",0),("08:00","12:00","15:00",-180),
                                    ("07:00","12:00","14:00",-180),("07:00","15:30","16:00",-270)]:
            row=work(D,P,[visit(start,"10:00"),visit(back,end)],{})
            self.assertEqual(row["delta"],delta)
        self.assertEqual(work(D,P,[visit("08:00","16:00")],{})["status"],"shift")

    def test_ongoing_and_weekend(self):
        with transaction(self.path) as db:
            add(db,A,Z,"work",T+7*3600,T+10*3600,A)
            add(db,A,Z,"work",T+5*86400+3600,T+5*86400+5*3600,A)
        r=self.l.request("read",self.query,T+11*3600)["work"][0]
        self.assertEqual((r["status"],r["balance"]),("ongoing",0))
        result=self.l.request("read",dict(self.query,to=str(D+DAY*5)),T+6*86400)
        self.assertEqual(result["work"][-1]["status"],"extra")
        self.assertEqual(result["totals"][A]["balance"],-60)

    def test_family_ratio_and_separate_balances(self):
        first=date(2026,2,1)
        cfg=dict(CFG,people={A:P,B:dict(Q,zones={C:"care",Z:"work"})})
        self.l.request("settings",dict(config=cfg,previous=CFG),T)
        with transaction(self.path) as db:
            for i in range(28):
                d=first+DAY*i
                if d.weekday()>=5:
                    continue
                add(db,A,Z,"work",instant(d,"07:00"),instant(d,"14:00" if i==1 else "15:00"),A)
                add(db,B,Z,"work",instant(d,"07:00"),instant(d,"16:00" if i==1 else "15:00"),B)
                if i not in (2,3):
                    add(db,A,C,"care",instant(d,"06:30"),instant(d,"06:40"),A)
                    if i!=4:
                        add(db,B,C,"care",instant(d,"16:30"),instant(d,"16:40"),B)
        query={"from":str(first),"to":"2026-02-28"}
        now=instant(first+28*DAY)
        t=self.l.request("read",query,now)["totals"]
        self.assertEqual((t[A]["balance"],t[B]["balance"]),(-60,60))
        self.assertEqual((t["child.a"]["attended"],t["child.a"]["planned"]),(18,20))
        self.l.request("day",dict(person="child.a",day="2026-02-03",status="closed",note="Zamknięte"),now)
        child=self.l.request("read",dict(query,person="child.a"),now)["totals"]
        self.assertEqual(list(child),["child.a"])
        self.assertEqual((child["child.a"]["attended"],child["child.a"]["planned"]),(18,19))

    def test_on_site_vs_plan(self):
        with transaction(self.path) as db:
            add(db,A,Z,"work",T+7*3600,T+15*3600,A)
            add(db,A,Z,"work",T+5*86400+3600,T+5*86400+5*3600,A)
        totals=self.l.request("read",dict(self.query,to=str(D+DAY*6)),T+7*86400)["totals"][A]
        self.assertEqual((totals["attended"],totals["planned"],totals["extra"]),(1,5,1))
        self.assertEqual(totals["balance"],240)
        self.assertEqual((totals["unknown_month"],totals["absences"]),(0,4))

    def test_declare_without_times_and_undo(self):
        now=T+70000
        for key in (A,"child.a"):
            args=dict(person=key,day=str(D),declare=True)
            self.l.request("day",args,now)
            self.l=Ledger(self.path,CFG)
            r=self.l.request("read",self.query,now)
            item=r["work" if key==A else "care"][0]
            self.assertEqual(item["status"],"declared")
            self.assertIsNone(item["first"])
            self.assertIsNone(item["last"])
            self.assertEqual(r["totals"][key]["attended"],1)
            self.assertEqual(r["visits"],[])
            if key==A:
                self.assertEqual((item["credit"],item["raw"],item["balance"]),(480,0,0))
            else:
                self.assertIsNone(item["raw"])
            self.l.request("day",dict(args,declare=False,previous=r["edits"][key+"|"+str(D)]),now)
            self.assertEqual(self.l.request("read",self.query,now)["totals"][key]["attended"],0)

    def test_declaration_restores_previous_correction(self):
        now=T+70000
        self.l.request("day",dict(person=A,day=str(D),status="absent",plan="08:00-14:00",note="test"),now)
        def read():
            return self.l.request("read",self.query,now)
        old=read()["edits"][A+"|"+str(D)]
        args=dict(person=A,day=str(D),declare=True,previous=old)
        self.l.request("day",args,now)
        self.assertEqual(read()["work"][0]["credit"],360)
        with self.assertRaises(ValueError):
            self.l.request("day",args,now)
        self.l.request("day",dict(args,declare=False,previous=read()["edits"][A+"|"+str(D)]),now)
        self.assertEqual(read()["edits"][A+"|"+str(D)],old)
        self.assertEqual(read()["work"][0]["delta"],0)
        self.assertEqual(read()["totals"][A]["absences"],1)

    def test_declaration_limits(self):
        now=T+70000
        for who,d in ((B,D),(A,D+DAY),("child.a",D+DAY)):
            with self.assertRaises(ValueError):
                self.l.request("day",dict(person=who,day=str(d),declare=True),now)
        self.l.request("day",dict(person=A,day=str(D+DAY*5),declare=True),T+DAY.total_seconds()*6)
        result=self.l.request("read",dict(self.query,to=str(D+DAY*5)),T+6*86400)
        self.assertEqual(result["totals"][A]["extra"],1)
        self.assertEqual(result["work"][-1]["credit"],0)

    def test_declared_work_keeps_raw(self):
        with transaction(self.path) as db:
            add(db,A,Z,"work",T+7*3600,T+10*3600,A)
        self.l.request("day",dict(person=A,day=str(D),declare=True),T+70000)
        r=self.l.request("read",self.query,T+70000)
        self.assertEqual((r["work"][0]["raw"],r["work"][0]["credit"]),(180,480))
        self.assertEqual(len(r["visits"]),1)

    def test_quick_cycle_preserves_source_and_balance(self):
        now=T+70000
        with transaction(self.path) as db:
            add(db,A,Z,"work",T+7*3600,T+10*3600,A)
        def read():
            return self.l.request("read",self.query,now)
        for key in (A,"child.a"):
            prev={}
            for mark,count,plan in [("declared",1,1),("partial",1,1),("absent",0,1),("off",0,0)]:
                args=dict(person=key,day=str(D),mark=mark,previous=prev)
                self.l.request("day",args,now)
                with self.assertRaises(ValueError):
                    self.l.request("day",args,now)
                report=read()
                prev=report["edits"][key+"|"+str(D)]
                self.assertEqual(prev["previous"],{})
                t=report["totals"][key]
                self.assertEqual((t["attended"],t["planned"],t["extra"]),(count,plan,0))
                if key==A:
                    row=report["work"][0]
                    self.assertEqual(row["raw"],180)
                    self.assertEqual(row["delta"],dict(declared=0,partial=None,absent=0,off=0)[mark])
            self.l.request("day",dict(args,mark="undo",previous=prev),now)
            self.assertNotIn(key+"|"+str(D),read()["edits"])
        self.assertEqual(read()["work"][0]["delta"],-300)

    def test_work_edit_endpoint(self):
        now=T+80000
        edits={}
        self.assertEqual(self.l.request("read",self.query,now)["work_edit_api"],1)
        for args in [dict(mode="hours",hours="08:00-14:00"),dict(mode="remote"),dict(mode="overtime",minutes=63)]:
            self.l.request("work_edit",dict(person=A,day=str(D),previous=edits,**args),now)
            edits=self.l.request("read",self.query,now)["edits"][A+"|"+str(D)]
            self.assertEqual(edits["mode"],args["mode"])
        with self.assertRaises(ValueError):
            self.l.request("work_edit",dict(person=A,day=str(D),mark="off"),now)

    def test_past_partial_requires_details(self):
        day=str(D-2*DAY)
        query={"from":day,"to":day}
        args=dict(person=A,day=day)
        self.l.request("day",dict(args,mark="declared"),T)
        def read():
            return self.l.request("read",query,T)["edits"][A+"|"+day]
        old=read()
        for bad in [dict(mark="partial"),dict(mode=""),dict(mode="overtime",minutes=0)]:
            with self.assertRaises(ValueError):
                self.l.request("day",dict(args,previous=old,**bad),T)
            self.assertEqual(read(),old)
        self.l.request("day",dict(args,previous=old,mode="remote"),T)
        self.assertEqual(read()["mode"],"remote")

    def test_mark_validation(self):
        for who,d,mark in [(B,D,"off"),(A,D+DAY,"declared"),(A,D,"bad"),(A,D,"undo")]:
            with self.assertRaises(ValueError):
                self.l.request("day",dict(person=who,day=str(d),mark=mark),T+70000)

    def test_removed_operations(self):
        with self.assertRaises(ValueError):
            validate(dict(CFG,people={A:dict(P,zones={"zone.home":"other"}),B:Q}))
        with self.assertRaises((KeyError,ValueError)):
            self.l.request("csv",dict(self.query,table="visits"),T)


if __name__=="__main__":
    unittest.main()
