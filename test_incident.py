import unittest
from incident import fixture, stage, analyze, COHORTS
class TestIncident(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw=fixture();cls.rows=stage(cls.raw);cls.d=analyze(cls.rows,cls.raw)
    def test_reproducible(self): self.assertEqual(self.raw,fixture())
    def test_unique_intents(self): self.assertEqual(len(self.rows),len({r['intent'] for r in self.rows}))
    def test_exact_redelivery(self): self.assertEqual(stage(self.raw+self.raw[:100]), self.rows)
    def test_late_revision_does_not_leak(self):
        r=('X',1,1,0,0,'A','B',100,'TIMEOUT','R')
        z=('X',1,2,0,5,'A','B',100,'APPROVED','R')
        self.assertEqual(stage([r,z],4)[0]['first_code'],'TIMEOUT')
        self.assertEqual(stage([r,z],5)[0]['first_code'],'APPROVED')
    def test_immature_denominator(self):
        r=('X',1,1,0,0,'A','B',100,'TIMEOUT','R')
        self.assertEqual(stage([r],8)[0]['outcome'],'Observation not mature')
        self.assertEqual(stage([r],10)[0]['outcome'],'Not approved within 10m')
    def test_approval_boundary(self):
        r=('X',1,1,0,0,'A','B',100,'TIMEOUT','R')
        ok=('X',2,1,10,10,'A','B',100,'APPROVED','R')
        out=('X',2,1,11,11,'A','B',100,'APPROVED','R')
        self.assertEqual(stage([r,ok],15)[0]['outcome'],'Recovered within 10m')
        self.assertEqual(stage([r,out],15)[0]['outcome'],'Not approved within 10m')
    def test_intent_bridge(self):
        for data in self.d['groups'].values():
            for v in data.values(): self.assertEqual(v['fail'],v['recovered']+v['unapproved'])
    def test_group_isolation(self):
        self.assertGreater(self.d['gap'],.2)
        self.assertEqual(self.d['groups']['Incident'][COHORTS[1]]['cfg'],0)
        self.assertEqual(self.d['groups']['Incident'][COHORTS[2]]['cfg'],0)
    def test_recovery_and_no_duplicates(self):
        self.assertTrue(all(w['pass'] for w in self.d['windows']))
        self.assertEqual(self.d['duplicates'],0)
    def test_merchant_reconciles(self):
        v=self.d['groups']['Incident'][COHORTS[0]]
        self.assertEqual(sum(x['unapproved'] for x in self.d['merchants'].values()),v['unapproved'])
        self.assertAlmostEqual(sum(x['value'] for x in self.d['merchants'].values()),v['value'])
if __name__=='__main__': unittest.main()
