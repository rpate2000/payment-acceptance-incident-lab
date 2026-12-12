-- An immutable input row may be retransmitted or revised. Evaluate only what arrived by :cut.
WITH ranked AS (
 SELECT *, ROW_NUMBER() OVER (PARTITION BY intent, attempt ORDER BY revision DESC, arrived DESC, rowid DESC) AS keep
 FROM incoming WHERE arrived <= :cut AND minute <= :cut
), canonical AS (
 SELECT * FROM ranked WHERE keep=1
), firsts AS (
 SELECT * FROM canonical WHERE attempt=1
), outcome AS (
 SELECT f.intent, f.minute, f.cohort, f.merchant, f.amount_paise, f.code AS first_code,
        COUNT(a.attempt) AS attempts,
        SUM(CASE WHEN a.code='APPROVED' THEN 1 ELSE 0 END) AS approvals,
        MIN(CASE WHEN a.code='APPROVED' THEN a.minute END) AS approved_at
 FROM firsts f JOIN canonical a ON a.intent=f.intent AND a.minute BETWEEN f.minute AND f.minute+10
 GROUP BY f.intent,f.minute,f.cohort,f.merchant,f.amount_paise,f.code
)
SELECT *,
 CASE WHEN minute<45 THEN 'Baseline' WHEN minute<100 THEN 'Incident' ELSE 'Recovery' END AS phase,
 CASE WHEN first_code='APPROVED' THEN 'First-pass approval'
      WHEN approved_at IS NOT NULL THEN 'Recovered within 10m'
      WHEN minute+10>:cut THEN 'Observation not mature'
      ELSE 'Not approved within 10m' END AS outcome
FROM outcome ORDER BY minute,intent;
