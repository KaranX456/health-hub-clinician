# Visual identity update

- [x] Apply shared color and font tokens without changing data access.
- [x] Retain shell navigation and restyle roster statistics and hairline rows.
- [x] Automatic build clean; desktop/mobile roster screenshots verified with isolated sample data, correct totals and no runtime errors or mobile overflow.
- [ ] Verify live signed-in roster (blocked: external backend has no available browser session).

# Patient-reported symptom checklist

- [x] Add latest-checklist display and send action without schema changes or changes to existing diagnosis features.
- [x] Verify grouping and answer rules with tests; browser-check loading, empty/error states, sending and mobile layout using isolated sample responses; compilation clean.
- [ ] Verify real clinician checklist read/send (blocked: no live external-service sign-in session available).

# Monitoring and safety fixes

- [x] Add crisis acknowledgement and confirmed resolution actions with roster refresh.
- [x] Persist drug-interaction resolution through the RPC and resolved_at field.
- [x] Use the 1–5 mood scale and show the last 14 nights of sleep logs.
- [x] Show pill counts and 14-day medication adherence for active medications.
- [x] Focused tests and build check pass.

# Question-list approval

- [x] Match question lists to the current differential conditions, group unapproved lists, and approve them through the existing external service.
- [x] Label patient_reported evidence as Patient check-in.
- [ ] Verify live approval against the external service (blocked: no clinician sign-in session available).

# Clinician record entry

- [x] Add manual lab-result and medical-history dialogs with required fields and list refresh.
- [x] Label patient-entered lab and history rows as unverified.
- [ ] Verify live inserts against the external service (blocked: no clinician sign-in session available).

# Differential diagnosis run history

- [x] Show only the newest generated_at run in the ranked list, ordered by rank, with its date and time.
- [x] Group earlier runs by generated_at, newest first, in a collapsed History section.
- [x] Focused tests and build check pass.
- [ ] Verify live run grouping against the external service (blocked: no clinician sign-in session available).

# Browser-only report scanning

- [x] Add local OCR, image/raw-text review and editable lab rows with mandatory review before saving.
- [x] Focused review/validation tests and compilation pass; browser tests skipped as requested.
- [ ] Verify live OCR and insert (blocked: browser tests excluded; no clinician session supplied).
