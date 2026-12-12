# PA-021 | Field notes and UAT
**Fictional incident, merchants and gateway labels. No employer data, card numbers, or real processing instructions.**
 
## The call: isolate the path first
App saved-card failures climb from 45/1,045 (4.3%) to 430/1,304 (33.0%). App new-card stays around 4%; web saved-card moves only from 3.6% to 4.7%. Of the 430 affected-path first-pass failures, 369 are the fictional CFG_REJECT code. The app saved-card path is the one touched by the synthetic bundle change. The event-specific evidence, comparator paths and recovery after reversal support a scoped configuration regression in the fixture, not a real-world causal claim.

## Operations ownership and escalation
1. Open the incident record at 09:50 and establish time window, denominator, scope and affected merchants. Preserve first-pass metrics separately from retries. Confirm using the last known revision available at the observation cut.
2. Log sample intent IDs and first response codes. Check activity on the app new-card and web saved-card flows. Review release history using read-only evidence.
3. Escalate scoped evidence to Technology by 10:05. Request review of reverting bundle 18 on the affected path; do not bypass security checks or make an unapproved change. No bulk replay. If the payment state is uncertain, place it with the owner for status verification; no assertion about capture or clearing.
4. Technology restores the prior synthetic bundle at 10:40. Operations verifies three consecutive 10-minute intake windows. An end-of-intake-reading at 11:10 is not closure: wait through the last 10-minute retry horizon and 2-minute ingestion buffer, then verify by 11:22. No authorizations are treated as capture, settlement, or merchant funds transferred.
5. Send a synthetic closeout: “Saved-card checkout returned within the pre-set threshold across three consecutive windows. We observed 370 incident-window intents without approval within 10 minutes; we have not treated them as lost sales. Continue monitoring for recurrence and review unsettled customer reports individually.”

## Functional requirements and acceptance tests
| ID | Requirement | Test and expected result |
|---|---|---|
| UAT-01 | Deduplicate exact deliveries and preserve revision lineage | Repeat raw event rows; unique intents and failure counts do not change. |
| UAT-02 | No future information at a point in time | Query before a later revision arrives; earlier known response remains visible. |
| UAT-03 | Bound retry recovery | Approval at minute 10 counts; minute 11 does not. Open horizon is marked immature. |
| UAT-04 | Use matched scope and denominators | Incident comparison visits app saved card, app new card, and web saved card; original chart checkbox toggles do not change KPI denominators. |
| UAT-05 | Gate closure on evidence | Each window at or below baseline +3 pp, zero first-pass CFG_REJECT, no duplicate approvals in the observed horizon. Fail any condition and keep investigation open. |
| UAT-06 | Reconcile operational outcomes | 430 first-pass failures = 60 approved within 10 minutes + 370 not approved by 10 minutes. Merchant exposure sums to the same unapproved population. |
| UAT-07 | Trace individual decisions | Filter recovered/not recovered examples; CSV contains full deduplicated fact table. Keyboard selects a chart bucket and mobile tables remain readable by scrolling. |

## Monitoring and limits
Reject-rate threshold is a fictional control, not a recommended real SLA. Data reflects injected issues; time-series confounding, merchant differences, p95 latency, refunds, capture and chargebacks are outside scope. A two-period before-and-after control adjustment does not establish parallel trends. Retain normal issuer and risk responses; no training signal here recommends bypassing them.
