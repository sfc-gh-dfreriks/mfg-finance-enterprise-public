# Finance Enterprise — public demo

A static, no-login build of the **Finance Enterprise** app (manufacturing use case 12 in
[`mfg-use-cases`](https://github.com/sfc-gh-dfreriks/mfg-use-cases)), deployed to GitHub Pages:

**https://sfc-gh-dfreriks.github.io/mfg-finance-enterprise-public/**

Record-to-report for a multi-entity manufacturer: how profitable, liquid and well-controlled is the group, from the ledger through plan,
cash, FX and consolidation to the subledgers, the close and the audit, and what should finance fix first? The live version runs on
Snowflake (dbt on Snowflake, dynamic tables, a semantic view and a Cortex Agent). This site is a read-only snapshot of it. **All data is
synthetic.**

## Landscape

Apex Flow Technologies, five company codes, group currency USD. Two SAP instances feed one canonical model; each slot can be switched
between SAP ECC, SAP S/4HANA and SAP Business Data Cloud (BDC data products, optional).

| Slot | In this snapshot | Company codes | Main tables |
|---|---|---|---|
| SAP B | S/4HANA group system | US01 Houston (USD), DE01 Stuttgart (EUR), MX01 Monterrey (MXN) | Universal Journal ACDOCA (0L leading, 2L extension ledger), BKPF, ACDOCP plan, ACDOCU group reporting, masters (T001, SKA1/SKB1, CSKS, CEPC, KNA1, LFA1, BUT000), FAA_DOC_IT, material ledger |
| SAP A | ECC 6.0 of the acquired Fortaleza group | BR01 Campinas (BRL), CA01 Toronto (CAD) | BKPF / BSEG, FAGLFLEXA / FAGLFLEXP, BSID/BSAD, BSIK/BSAK, KNC1/LFC1, ANLA/ANLC/ANEP, MBEW(H), CKML*, MSEG |

The S/4HANA entities' integrated ledgers tie to the subledgers by design; the ECC entity keeps separate subledgers that must be reconciled.

**Augmentation sources** (vendor examples; every feed is synthetic): account reconciliation (BlackLine style), intercompany hub (BlackLine
Intercompany Hub), close management (FloQast), planning / EPM (OneStream, Anaplan), treasury (Kyriba), bank statements (ISO 20022
camt.053), GRC and audit (AuditBoard), customer credit (D&B: PAYDEX, failure score), indirect tax engine (Vertex), travel and expense
(SAP Concur), FX rates, a lease subledger for IFRS 16 (Nakisa / Visual Lease) and a revenue subledger for ASC 606 (Zuora RevPro).

Data flow: native-shaped source tables -> spec-generated dbt adapters -> a canonical silver layer (36 objects) -> gold marts -> a semantic
view, a Cortex Agent and this React app.

## Pages

- **Ask Cortex** — the finance analyst agent (pre-generated answers here).
- **Business pages:** Overview / P&L, Profitability, Budget vs Actual, Balance Sheet, Working Capital (DSO, DIO, DPO, CCC), Cash &
  Treasury, FX (translation and CTA), Close & Controls, Intercompany, Tax & T&E. Filter by company code (none = consolidated GROUP after
  intercompany elimination) and fiscal year.
- **Income Statement** in eight formats: multi-step, single-step, comparative (months, quarters, vs prior year), common-size, variance
  (vs budget, three forecasts, prior year), segmented / contribution (by segment or company with an eliminations column), driver-based
  (volume x price x unit cost bridge) and composite; ledgers US GAAP or IFRS; periods TTM, FY, YTD, QTD, month; rows drill from
  account to company, profit / cost center and journal entries.
- **Balance Sheet (Statement)** — classified, comparative or common-size, equity split into share capital, retained earnings and CTA,
  ratios, drills to customers, vendors, IC counterparties, bank accounts and materials.
- **Subledger Accounting** — tie-out matrix (company x AR, AP, fixed assets, inventory, leases, revenue vs the GL control accounts),
  AR & AP aging with FBL5N / FBL1N customer and vendor line items, fixed-asset roll-forward and register, inventory valuation, IFRS 16
  leases, ASC 606 revenue waterfall.
- **General Ledger & Journals** — G/L account balances (FAGLB03), trial balance (S_ALR_87012277), Journal Entry Analyzer, document flow
  (FB03) with account-determination trace, document number gaps (RFBNUM00), account determination (OBYC / AO90 / VKOA) and financial
  close exceptions.
- **Data Sources, Field Mapping, SAP Metadata, Sources & Lineage (dbt), Pipeline in 3D** — which source system feeds each slot, how
  native SAP fields map to the canonical model (with DDIC descriptions), and the dbt lineage.

## Ontology & scenarios

A governed **Finance Enterprise** Business Ontology domain (32 concepts, 4 finance Actions plus approval) and four finance shocks
run on it: an FX move, a customer default, a liquidity squeeze and a close disruption. Each shows what it does to P&L, equity, cash,
the debt-to-equity covenant and the close per entity, how it spreads through intercompany balances, and a mitigation plan made of
governed S/4HANA actions (adjusting journals, credit limits and blocks, payment blocks, intercompany funding). This site ships the
six preset scenarios and a recorded write-back example; building your own scenario and executing it need the live app.

## What the data shows

January 2025 to November 2026, October 2026 the latest closed period. Group revenue USD 1.27B TTM, gross margin 35.4%, EBITDA margin 21.2%.
Planted stories, each findable in the app:

| | Story | Numbers |
|---|---|---|
| a | Intercompany mismatch MX01 -> US01 | USD 1,850,000 receivable not on US01's books at 31 Oct 2026 (goods-in-transit cut-off: invoiced 30 Oct, received 3 Nov) |
| b | The acquired ECC entity closes slower | BR01 9.6 workdays to close and 8.8% manual JEs vs US01 3.3 days / 0.7% |
| c | Unreconciled suspense account | DE01 199900 in exception since June 2026: EUR -6.24M (USD -6.85M), oldest item 152 days |
| d | FX translation swing | BRL 4.99 -> 6.00 per USD (Mar-Jun 2026): BR01 CTA USD -13.2M; MXN 17.3 -> 19.1: MX01 CTA USD -10.0M |
| e | Customer credit deteriorates as DSO grows | Ridgeline Industrial Supply: PAYDEX 80 -> 45, DSO 36 -> 92 days, overdue AR USD 0.1M -> 4.7M |
| f | Control deficiency tied to an audit adjustment | BR01 manual-JE review control ineffective in Q3 2026; BRL 4.2M (USD 0.71M) unrecorded services adjustment |
| g | Bank-to-book difference | US01 30 Nov 2026: bank exceeds book by USD 412,350 (unbooked fee, unapplied receipt) |
| h | AR subledger break | CA01: CAD +76,652.13, a customer document posted to the GL on 4 Nov (cut-off) |
| i | Fixed-asset break | BR01: BRL -6.77M (USD -1.19M) posted to the asset account with no asset behind it |
| j | Inventory break | CA01: CAD +48,250, material-ledger price difference not closed |
| k | Lease break | DE01: EUR 333,200 lease modification in the subledger, GL posting planned for November |
| l | Revenue break | US01: USD -45,161.26 YTD, obligation recognised in October, invoice posted 2 Nov |
| m-n | Legal numbering | BR01: three missing legal sequence numbers and one out-of-order number (August 2026) |
| o | Parked documents at month-end | US01 31 Oct 2026: USD 96,320 vendor invoice and USD 248,500 bonus accrual parked, not in the GL |

Forecast accuracy (MAPE on group revenue): budget 4.9%, Q1 forecast 3.4%, Q2 3.3%, Q3 0.4%.

## How the data is made

Every table is generated by a seeded Python generator in the source repo: SAP documents with realistic numbering, posting keys,
document types and reference transactions, subledgers derived from the generated GL without changing it, and the non-SAP feeds keyed the
way those products key them. Companies, customers, vendors and people are fictional. The planted stories are injected on purpose and the
dbt tests assert that each one is detected with its amount.

## How the public build works

- **Snapshot:** built with `VITE_STATIC=1`, the client reads pre-baked JSON in `public/data/` (about 65 MB) instead of a live `/api`.
  There is no backend, no Snowflake connection and no credentials. Landscape baked: SAP A = ECC, SAP B = S/4HANA, all other sources on.
- **Filters:** GROUP and each company code on every page; business pages also by fiscal year. Statements, Subledger and G/L offer three
  month-ends (Oct 2026, Jun 2026, Dec 2025); the Income Statement has every format, period and both ledgers at Oct 2026.
- **Drills:** two levels deep for the default view of each statement or tab and company (three for GROUP). Other drills show a "not
  included in the public snapshot" message. Document Flow includes its sample documents and the documents they clear or reverse.
- **Ask Cortex:** answers are pre-generated for each page's default analysis and every suggested question.
- **Read-only:** switching source systems (dbt Apply), metadata collection and free-text questions need the live deployment.

## Full deployment

Live queries, source switching and free-text Ask Cortex run on Snowflake from the source repo:
```bash
git clone https://github.com/sfc-gh-dfreriks/mfg-use-cases
cd mfg-use-cases/use_cases/12_finance_enterprise/app && npm install && npm run dev
```
See [use_cases/12_finance_enterprise/README.md](https://github.com/sfc-gh-dfreriks/mfg-use-cases/blob/main/use_cases/12_finance_enterprise/README.md).
