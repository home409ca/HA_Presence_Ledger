import json
from test_ledger import DbTests, D, T, DAY, A, Z, add, transaction

def settlement_cases():
    # Monday and Tuesday have no visits. Wednesday has a five-hour shift.
    case=DbTests()
    case.setUp()
    try:
        with transaction(case.path) as db:
            for offset,end in [(2,12),(3,15),(4,16)]:
                start=T+offset*86400
                add(db,A,Z,"work",start+7*3600,start+end*3600,A)
        def totals(a,b):
            query={"from":str(D+a*DAY),"to":str(D+b*DAY)}
            return case.l.request("read",query,T+6*86400)["totals"][A]
        return [totals(a,b) for a,b in [(0,1),(0,2),(2,2),(3,3),(4,4)]]
    finally:
        case.doCleanups()

t=DbTests()
t.setUp()
try:
    t.enter()
    r=t.l.request("read",{"from":str(D),"to":str(D+DAY*26)},T+70000)
    r["states"]=t.states
    r["settlement_cases"]=settlement_cases()
    print(json.dumps(r))
finally:
    t.doCleanups()
