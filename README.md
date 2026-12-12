# Payment Acceptance Incident Lab
**A realistic, synthetic case study in payment operations, business intelligence, incident triage and controls.**

[Open the interactive dashboard](https://rpate2000.github.io/payment-acceptance-incident-lab/) · [Runbook and UAT](Runbook.md) · [Excel controls](Incident-Controls.xlsx) · [BI implementation](BI-Model.md)

![Preview of the incident dashboard](preview.webp)

## The decision
A checkout alert could signal a broad outage, a narrower release issue, or a reporting error. This project follows a fictional operations analyst who scopes the problem, quantifies merchant exposure, escalates a rollback to Technology, and checks three recovery windows before closure.

## What the evidence shows
- **7,193 unique payment intents from 8,102 source rows**, with out-of-order revisions and repeat deliveries.
- App saved-card first-pass failures rise from **4.3% to 33.0%**. The change net of the app new-card comparator is **28.6 percentage points**. This is descriptive, not a causal estimate from real data.
- **430 first-pass failures = 60 approved within 10 minutes + 370 not approved in that window.** Roughly ₹13.0 lakh of checkout value was not approved within 10 minutes. It is not lost revenue or a settlement break.
- **Three verification windows pass after rollback** under a fictional baseline +3 percentage-point threshold. Closure waits for the retry and ingestion horizons.

## Skill evidence
| Skill | Where it appears |
|---|---|
| Payment acceptance and operations | First-pass versus retry outcome, gateway-code isolation, evidence-led escalation and rollback verification. |
| SQL and data quality | [Version-aware SQL](stage.sql), timestamp-bounded visibility, deduplication and intent-grain facts. |
| Python and analytical methods | [Fixture and aggregation pipeline](incident.py), peer-path controls and before-and-after comparisons, [10 executable tests](test_incident.py). |
| Dashboard design | Linked five-minute trend, toggleable controls, explicit denominators, impact bridge, evidence filters. |
| Excel and BI | [Formula-driven recovery control workbook](Incident-Controls.xlsx), editable threshold, [Power Query model and DAX definitions](BI-Model.md). No PBIX or Tableau workbook is included. |
| Business analysis and automation | [Requirements/UAT, handoffs and example status updates](Runbook.md); versioned source and repeatable reporting. |

## Reproduce
Use Python 3.10+ and SQLite as bundled with Python. No network or dependencies for the pipeline.
```sh
python -m unittest -v
python incident.py
python -m http.server 8080
```
Open localhost:8080. The generator writes raw event CSV, intent fact CSV and the browser data payload. The Excel file is prebuilt and uses those aggregate inputs. The optional artifact-tool builder requires the OpenAI artifact runtime; the workbook opens normally in Excel.

## Scope and guardrails
All records, processor codes, times and companies are fictional. No card numbers, contact details or real transaction logs. “Approved” refers only to an observed authorization response. No capture, clearing, actual settlement, chargebacks or later conversion is modeled. The result inside the fixture does not represent a personal employment outcome or a production control recommendation.

### Recovery policy simulator

Adjust the maximum first-attempt failure rate and the minimum observed attempts for each ten-minute window. Results recalculate immediately and preserve the original recorded recovery checks above the simulator. Configuration rejects and duplicate approvals are hard failures in every scenario; this is not a production approval gate.
