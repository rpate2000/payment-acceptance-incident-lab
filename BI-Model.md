# BI implementation notes
The model is Power BI-ready, not a PBIX. The case file is also portable to Tableau using the flat intent extract.

**Fact grain:** one earliest intent, keyed by `intent`. `minute` is minutes from 09:00 on a fictional clock; `amount_paise` is integer minor units; `approved_at` is blank if no approval was observed inside 10 minutes. `attempts` counts canonical attempts in that horizon; `approvals` counts approved authorization responses, not completed charges. For this shipped final extract, all retry observation windows are mature.

**Power Query:** import `fact_intent.csv`, promote headers, set text and whole-number types, preserving blank `approved_at` as null. Derive bucket start = `Number.IntegerDivide([minute], 5) * 5`. Create distinct `DimCohort`, `DimMerchant`, and `DimPhase` from the fact or normalize using the input logs if adding new days. Join each one-to-many and single direction. Keep `release_log.csv` as a separate event layer on the simulated minute axis, not a many-to-many join.

**DAX measures** (`Intent` is the imported fact table):
```dax
Intents = COUNTROWS(Intent)
First-pass failures = CALCULATE([Intents], Intent[first_code] <> "APPROVED")
Failure rate = DIVIDE([First-pass failures], [Intents])
Recovered in 10m = CALCULATE([Intents], Intent[outcome] = "Recovered within 10m")
Not approved in 10m = CALCULATE([Intents], Intent[outcome] = "Not approved within 10m")
Unapproved checkout value INR = DIVIDE(CALCULATE(SUM(Intent[amount_paise]), Intent[outcome] = "Not approved within 10m"), 100)
Duplicate approval intents = CALCULATE([Intents], Intent[approvals] > 1)
```

**Dashboard QA:** App saved card + Incident must produce 1,304 intents, 430 first-pass failures, 60 recovered within 10 minutes and 370 not approved by 10 minutes. If rebuilding from an earlier snapshot, exclude immature rows from outcome-rate denominators (but not known first attempts from first-pass failure rates), and surface the observation watermark.
