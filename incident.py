"""Deterministic synthetic payment-acceptance incident. No live APIs or customer data."""
import csv, json, math, random, sqlite3
from collections import Counter
from pathlib import Path
ROOT=Path(__file__).parent
FIELDS='intent attempt revision minute arrived cohort merchant amount_paise code route'.split()
COHORTS=('App · saved card','App · new card','Web · saved card')
SEED=2196
CUTOFF=156
def fixture():
    rng=random.Random(SEED)
    rows=[]
    for minute in range(140):
        spike=45<=minute<100
        for j,(segment,vol) in enumerate(zip(COHORTS,(23,12,15))):
            for k in range(vol+rng.randrange(-3,5)):
                key=f'I{minute:03d}{j}{k:02d}'
                merchant=rng.choices(('Harbor Retail','Northstar Market','Bloom Travel','Field Supply'), (40,29,18,13))[0]
                amount=rng.randrange(25000,680000)
                pause=rng.random()
                code='APPROVED'
                if j==0 and spike and pause<.30: code='CFG_REJECT'
                elif pause<(.30 if j==0 and spike else 0)+(.048 if j==0 else .046):
                    code=rng.choices(('ISSUER_DECLINE','TIMEOUT','RISK_DECLINE'),(72,17,11))[0]
                if code=='CFG_REJECT': route='Edge A · bundle 18'
                elif j==0: route='Edge A · bundle '+('18' if spike else '17')
                else: route='Unchanged path'
                base=(key,1,2,minute,minute+rng.randrange(3),segment,merchant,amount,code,route)
                rows.append(base)
                if rng.random()<.042: rows.append(base) # duplicate delivery
                if rng.random()<.065: rows.append((key,1,1,minute,minute+1,segment,merchant,amount,'PROVISIONAL',route))
                if code in ('CFG_REJECT','TIMEOUT') and rng.random()<.43:
                    lag=rng.randrange(2,10)
                    # Observed in the fixture, not recommendations to replay customer payments.
                    good=(code=='TIMEOUT' or minute+lag>=100
                          or rng.random()<.30) and rng.random()<.89
                    follow='APPROVED' if good else code
                    rows.append((key,2,1,minute+lag,minute+lag+rng.randrange(3),segment,merchant,amount,follow,
                        'Edge A · bundle 17' if j==0 and minute+lag>=100 else route))
    rng.shuffle(rows)
    return rows
def stage(rows, cut=CUTOFF):
    con=sqlite3.connect(':memory:')
    con.row_factory=sqlite3.Row
    con.execute('''CREATE TABLE incoming(
      intent TEXT, attempt INT, revision INT, minute INT, arrived INT, cohort TEXT, merchant TEXT,
      amount_paise INT, code TEXT, route TEXT)''')
    con.executemany('INSERT INTO incoming VALUES(?,?,?,?,?,?,?,?,?,?)',rows)
    out=[dict(r) for r in con.execute((ROOT/'stage.sql').read_text(),{'cut':cut})]
    con.close()
    return out
def stat(rs):
    n=len(rs)
    fail=sum(r['first_code']!='APPROVED' for r in rs)
    recovered=sum(r['outcome']=='Recovered within 10m' for r in rs)
    missing=[r for r in rs if r['outcome']=='Not approved within 10m']
    return dict(n=n,fail=fail,recovered=recovered,unapproved=len(missing),
                value=sum(r['amount_paise'] for r in missing)/100,
                cfg=sum(r['first_code']=='CFG_REJECT' for r in rs),
                duplicate=sum(r['approvals']>1 for r in rs),rate=fail/n if n else None)
def analyze(rs,raw):
    phases=('Baseline','Incident','Recovery')
    group={phase:{c:stat([r for r in rs if r['phase']==phase and r['cohort']==c]) for c in COHORTS} for phase in phases}
    b,a=(group[k] for k in phases[:2])
    gap=(a[COHORTS[0]]['rate']-b[COHORTS[0]]['rate'])-(a[COHORTS[1]]['rate']-b[COHORTS[1]]['rate'])
    # Naive independent-binomial sensitivity band: ignores temporal dependence, descriptive only.
    se=math.sqrt(sum(v['rate']*(1-v['rate'])/v['n'] for d in (b,a) for c,v in d.items() if c in COHORTS[:2]))
    windows=[dict(start=t,end=t+10,**stat([r for r in rs if r['cohort']==COHORTS[0] and t<=r['minute']<t+10])) for t in (100,110,120)]
    threshold=b[COHORTS[0]]['rate']+.03
    for w in windows: w['pass']=w['rate']<=threshold and w['cfg']==0 and w['duplicate']==0
    slices=[]
    for t in range(0,140,5):
        slices.append(dict(minute=t,groups=[stat([r for r in rs if t<=r['minute']<t+5 and r['cohort']==c]) for c in COHORTS]))
    merchants=sorted({r['merchant'] for r in rs})
    bymerchant={m:stat([r for r in rs if r['phase']=='Incident' and r['cohort']==COHORTS[0] and r['merchant']==m]) for m in merchants}
    sampled={out:[dict(r) for r in rs if r['phase']=='Incident' and r['cohort']==COHORTS[0] and r['outcome']==out][:24] for out in ('Recovered within 10m','Not approved within 10m')}
    return dict(cohorts=COHORTS,source_rows=len(raw),intents=len(rs),groups=group,slices=slices,
                gap=gap,band=[gap-1.96*se,gap+1.96*se],windows=windows,threshold=threshold,
                merchants=bymerchant,sample=sampled,codes=dict(Counter(r['first_code'] for r in rs if r['phase']=='Incident' and r['cohort']==COHORTS[0] and r['first_code']!='APPROVED')),
                duplicates=sum(r['approvals']>1 for r in rs))
def write_csv(name, heads, rows):
    with (ROOT/name).open('w',newline='') as f:
        w=csv.writer(f,lineterminator='\n');w.writerow(heads);w.writerows(rows)
def build():
    raw=fixture();rs=stage(raw);d=analyze(rs,raw)
    write_csv('raw_events.csv',FIELDS,raw)
    write_csv('fact_intent.csv',list(rs[0]),[list(r.values()) for r in rs])
    (ROOT/'case-data.js').write_text('window.INCIDENT='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n')
    return d
if __name__=='__main__':
    d=build()
    print(json.dumps({k:v for k,v in d.items() if k not in ('slices','sample','merchants')},indent=2))
