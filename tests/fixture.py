import json
from test_ledger import DbTests, D, T, DAY
t=DbTests()
t.setUp()
try:
    t.enter()
    r=t.l.request("read",{"from":str(D),"to":str(D+DAY*26)},T+70000)
    r["states"]=t.states
    print(json.dumps(r))
finally:
    t.doCleanups()
