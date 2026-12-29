"""Estimates calculated exclusively on the server."""
import json
from datetime import date, timedelta
from .models import local, instant, DAY, span
from .storage import load


def bounds(day, plan):
    a,b = span(plan)
    return instant(day,a), instant(day+DAY if b<a else day,b)


def period(day,p):
    if p["period"] == "month":
        return day.replace(day=1)
    if p["period"] == "week":
        return day - timedelta(days=day.weekday())
    return day - timedelta(days=(day-date.fromisoformat(p["anchor"])).days % p["length"])


def work(day,p,visits,change,previous=""):
    plan = change.get("plan",p["schedule"][day.weekday()])
    left,right = instant(day),instant(day+DAY)
    if previous:
        left = max(left,bounds(day-DAY,previous)[1])
    start,end = bounds(day,plan) if plan else (left,left)
    right = max(right,end)
    segments = []
    uncertain = False
    for v in visits:
        if v["kind"] != "work" or v["start"] >= right:
            continue
        if not v["end"]:
            uncertain |= v["start"] >= left or v["quality"] != "interrupted"
            continue
        if v["end"] > left:
            a,b = max(left,v["start"]),min(right,v["end"])
            if segments and a <= segments[-1][1]:
                segments[-1][1] = max(segments[-1][1],b)
            else:
                segments.append([a,b])
    raw = sum(b-a for a,b in segments)//60
    norm = max(0,(end-start)//60)
    credit = raw
    first,last = (segments[0][0],segments[-1][1]) if segments else (None,None)
    shift = (first-start)//60 if first and plan else None
    tol = p["tolerance"]
    if uncertain:
        status = "incomplete"
    elif not segments:
        status = "missing" if plan else "off"
    elif (plan and len(segments)>1 and first<=start+tol*60 and
          segments[-1][0]<end and last>=end-tol*60):
        # Internal exits never reduce a covered shift. Do not invent overtime.
        credit = raw if raw>norm+tol and (first<start-tol*60 or last>end+tol*60) else norm
        status = "long" if credit>norm else "standard"
    elif plan and (abs(credit-norm)<=tol or
            (abs(shift)<=tol and abs(last-end)<=tol*60)):
        credit = norm
        status = "shift" if abs(shift)>tol else "standard"
    else:
        status = "short" if credit < norm else "long"
    if not plan and segments and not uncertain:
        status="extra"
    status = change.get("status") or status
    credit = change.get("credit",credit)
    if status=="declared":
        # Credit the schedule once. Keep actual observations separate.
        credit = norm if plan else raw
    elif "previous" in change and status in ("absent","off","partial"):
        credit = raw if status=="partial" else 0
    if status=="absent":
        credit=0
    delta = credit-norm
    if status in ("missing","incomplete","review","partial"):
        delta = None
    elif status in ("absent","off","leave","sick","holiday","other","remote","trip"):
        delta = 0
    needs = status in ("incomplete","review","missing","partial")
    partial_shift=bool(plan and first and (first>start+tol*60 or last<end-tol*60)
                       and not change.get("status"))
    return dict(day=str(day),plan=plan,partial_shift=partial_shift,first=first,last=last,raw=raw,credit=credit,
                norm=norm,shift=shift,delta=delta,status=status,review=needs,
                posted=0 if needs else (delta or 0),note=change.get("note",""),manual=bool(change) and "auto_outside" not in change)


def balance(rows,p):
    last = None
    plus = minus = 0
    for r in rows:
        key = period(date.fromisoformat(r["day"]),p)
        if key != last and not p["carry"]:
            plus = minus = 0
        plus += max(0,r["posted"])
        minus += min(0,r["posted"])
        r.update(period=str(key),plus=plus,minus=minus,balance=plus+minus if p["compensate"] else None)
        last = key


def care(day,rule,visits,change,now):
    row = dict(day=str(day),zone=rule["zone"],first=None,last=None,driver="",collector="",
               status="missing",note=change.get("note",""),manual=bool(change) and "auto_outside" not in change)
    if change:
        row.update({k:v for k,v in change.items() if k!="previous"})
    else:
        until = 0
        conflict = False
        for v in visits:
            if v["zone"] != rule["zone"] or v["person"] not in rule["parents"] or local(v["start"]).date()!=day:
                continue
            t = v["start"]
            duration = ((v["end"] or now)-t)/60
            if v["quality"] in ("review","interrupted") or duration > rule["max"]:
                conflict = True
                continue
            if duration < rule["min"]:
                continue
            if t <= until:
                conflict |= v["person"] not in (row["collector"] or row["driver"],)
                until = max(until,(v["end"] or now)+rule["return"]*60)
                continue
            until = (v["end"] or now)+rule["return"]*60
            clock = local(t).strftime("%H:%M")
            matches = [k for k in ("drop","pick") if rule[k][:5]<=clock<=rule[k][6:]]
            if matches == ["drop"] and not row["first"]:
                row.update(first=t,driver=v["person"],status="incomplete")
            elif matches == ["pick"] and row["first"] and not row["last"]:
                row.update(last=t,collector=v["person"],status="inferred")
            else:
                conflict = True
        if conflict:
            row["status"]="review"
    row["raw"] = (row["last"]-row["first"])//60 if row["last"] and row["first"] else None
    return row


def attended(row):
    if row["status"] in ("off","absent","closed"):
        return False
    return row["status"] in ("declared","partial") or (row["first"] is not None and
        (not row.get("zone") or row["status"]!="review"))


def summarize(rows):
    return dict(days=sum(attended(r) for r in rows),
                absences=sum(r["status"]=="absent" for r in rows),
                raw=sum(r["raw"] or 0 for r in rows),
                credit=sum(r.get("credit",0) for r in rows),
                delta=sum(r.get("delta") or 0 for r in rows),
                review=sum(r.get("review",False) for r in rows),
                **{k:rows[-1].get(k) if rows else None for k in ("balance","plus","minus","period")})


def report(db,c,begin,finish,now,person="",zone="",kind=""):
    today = local(now).date()
    lo,hi = instant(begin),instant(finish+DAY)
    data = [dict(r) for r in db.execute("SELECT * FROM visits WHERE start < ? OR end IS NULL ORDER BY start",(hi+86400,))]
    edits = {(k,d):json.loads(v) for k,d,v in db.execute("SELECT * FROM days WHERE day<=?",(str(finish),))}
    result = dict(work=[],care=[],totals={},visits=[],active=[],days=[],edits={})

    for v in data:
        if person and v["person"]!=person:
            continue
        if not v["end"] and v["quality"]!="interrupted":
            result["active"].append(v)
        if v["start"]>=hi:
            continue
        if (zone and zone!=v["zone"]) or (kind and kind!=v["kind"]):
            continue
        if (v["end"] or (v["start"] if v["quality"]=="interrupted" else now)) < lo or v["end"]==lo:
            continue
        result["visits"].append(v)
    result["zone_totals"] = zone_totals(c,result["visits"],person,zone,kind,lo,hi,now)
    day = begin
    while day<=finish:
        a,b = instant(day),instant(day+DAY)
        result["days"].append(dict(day=str(day),weekday=day.weekday(),start=a,end=b))
        day+=DAY
    result["ordinary"]=[]
    for v in result["visits"]:
        if v["kind"]!="other" or v["quality"] in ("review","interrupted"):
            continue
        for d in result["days"]:
            start=max(d["start"],v["start"])
            stop=min(d["end"],v["end"] or now,now)
            if stop>start:
                result["ordinary"].append(dict(day=d["day"],person=v["person"],zone=v["zone"],seconds=stop-start))
    grouped={}
    for row in result["ordinary"]:
        group=(row["day"],row["person"],row["zone"])
        grouped[group]=grouped.get(group,0)+row["seconds"]
    result["ordinary"]=[dict(day=d,person=k,zone=z,minutes=seconds//60) for (d,k,z),seconds in sorted(grouped.items())]
    for k,p in c["people"].items():
        if (person and k!=person) or ("work" not in p["zones"].values() and not any(v["person"]==k and v["kind"]=="work" for v in data)):
            continue
        rows=[]
        own=[v for v in data if v["person"]==k and v["kind"]=="work"]
        p=dict(p,period="month",compensate=True,carry=False)
        day = period(begin,p)
        index=0
        while day<=min(finish,today):
            prev=day-DAY
            prior=edits.get((k,str(prev)),{}).get("plan",p["schedule"][prev.weekday()])
            while index<len(own) and (own[index]["end"] or now)<instant(day):
                index+=1
            near=[]
            stop = instant(day+2*DAY)
            for j in range(index,len(own)):
                if own[j]["start"]>=stop:
                    break
                near.append(own[j])
            try:
                r=work(day,p,near,edits.get((k,str(day)),{}),prior)
            except ValueError:
                r=work(day,p,near,{"plan":"","status":"review","note":"Sprawdź godzinę zmiany czasu"})
            # An empty scheduled day is derived on read, never inserted into days.
            if r["plan"] and not r["manual"] and now < bounds(day,r["plan"])[1]:
                started=r["first"] is not None or r["status"]=="incomplete"
                r.update(status="ongoing" if started else "pending",delta=None,posted=0,review=False)
            elif r["status"]=="missing" and r["plan"]:
                r.update(status="absent",credit=0,delta=0,posted=0,review=False)
            elif r["status"]=="incomplete" and any(v["quality"]=="open" and not v["end"] and local(v["start"]).date()==day for v in near):
                r.update(status="ongoing",review=False)
            rows.append(dict(person=k,**r))
            day+=DAY
        balance(rows,p)
        visible=[r for r in rows if r["day"]>=str(begin)]
        result["work"].extend(visible)
        totals=summarize(visible)
        month=[r for r in rows if r["period"]==totals["period"]]
        totals.update(absent_dates=[r["day"] for r in visible if r["status"]=="absent"],
                      unknown_dates=[r["day"] for r in visible if r["review"]],
                      short_dates=[r["day"] for r in visible if r["status"]=="short"],
                      absences=sum(r["status"]=="absent" and bool(r["plan"]) for r in visible),
                      # Only worked days contribute minutes. A full absence counts once, in days.
                      range_balance=sum(r["posted"] for r in visible if r["status"]!="absent"),
                      range_settled=any(r["delta"] is not None and (r["plan"] or r["raw"]) for r in visible),
                      unknown_month=sum(r["review"] for r in month),
                      settled=any(r["delta"] is not None and (r["plan"] or r["raw"]) for r in month))
        planned={d["day"] for d in result["days"]
                 if edits.get((k,d["day"]),{}).get("plan",p["schedule"][d["weekday"]])
                 and edits.get((k,d["day"]),{}).get("status") not in ("off","holiday","leave","sick","remote","trip","other")}
        attendance={r["day"] for r in visible if attended(r)}
        totals.update(planned=len(planned),attended=len(attendance & planned),
                      extra=len(attendance-planned))
        result["totals"][k]=totals
    by_day = {}
    for visit in data:
        if visit["start"]>=lo:
            by_day.setdefault(str(local(visit["start"]).date()),[]).append(visit)
    cutoffs=load(db,"child_cutoffs")
    for k,r in c["children"].items():
        if person and person!=k:
            continue
        rows=[]
        for d in result["days"]:
            if d["day"]>str(today):
                continue
            candidates=[v for v in by_day.get(d["day"],[]) if v["start"]>cutoffs.get(k,0)]
            row=care(date.fromisoformat(d["day"]),r,candidates,edits.get((k,d["day"]),{}),now)
            rows.append(dict(person=k,**row))
        result["care"].extend(rows)
        planned={d["day"] for d in result["days"]
                 if d["weekday"] in r.get("weekdays",[0,1,2,3,4])
                 and edits.get((k,d["day"]),{}).get("status")!="closed"}
        attendance={v["day"] for v in rows if attended(v)}
        for v in rows:
            if v["status"]!="missing":
                continue
            if v["day"] not in planned:
                v["status"]="off"
            elif v["day"]<str(today) or local(now).strftime("%H:%M")>r["pick"][6:]:
                v["status"]="absent"
            else:
                v["status"]="pending"
        result["totals"][k]=dict(summarize(rows),planned=len(planned),
            attended=len(attendance & planned),extra=len(attendance-planned),
            absent_dates=[v["day"] for v in rows if v["status"]=="absent"])
    result["edits"]={k+"|"+d:v for (k,d),v in edits.items() if str(begin)<=d<=str(finish) and (not person or person==k)}
    return result

def zone_totals(config,visits,person,zone,kind,lo,hi,now):
    """Clip intervals to the selected local dates, counting each second once."""
    groups={}
    for key,p in config["people"].items():
        if person and person!=key:
            continue
        for z,role in p["zones"].items():
            if (not zone or zone==z) and (not kind or kind==role):
                groups[key,z]=[]
    for v in visits:
        groups.setdefault((v["person"],v["zone"]),[]).append(v)
    rows=[]
    for (key,z),items in groups.items():
        seconds=current=count=uncertain=0
        active=False
        until=lo
        for v in items:
            if v["quality"] in ("review","interrupted"):
                uncertain+=1
                continue
            start=max(v["start"],lo)
            end=min(v["end"] or now,hi,now)
            if end<=start:
                continue
            count+=1
            seconds+=max(0,end-max(until,start))
            until=max(until,end)
            if not v["end"] and lo<=now<hi:
                active=True
                current=end-start
        rows.append(dict(person=key,zone=z,minutes=seconds//60,current=current//60,
                         active=active,count=count,uncertain=uncertain))
    return rows
