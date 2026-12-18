// Generated from ontology/domain.yml and profile.yml. Do not edit: change the spec and regenerate.
export const SENSE_PREVIEW = {
  "domain": "Finance Enterprise",
  "contextName": "FINANCE_ENTERPRISE",
  "contextFqn": "MFG_FINANCE_ENT.PUBLIC.FINANCE_ENTERPRISE",
  "semanticView": "FINANCE_ENTERPRISE",
  "scope": [
    {
      "kind": "Ontology views",
      "pattern": "MFG_FINANCE_ENT.ONTOLOGY.*",
      "why": "the entity views and scenario inputs the governed concepts are bound to"
    },
    {
      "kind": "Consumption layer",
      "pattern": "MFG_FINANCE_ENT.GOLD.*",
      "why": "the marts every page and metric is built on"
    },
    {
      "kind": "Write-back",
      "pattern": "MFG_FINANCE_ENT.S4_WRITEBACK.*",
      "why": "the simulated S/4HANA tables the governed actions change"
    },
    {
      "kind": "Semantic view",
      "pattern": "MFG_FINANCE_ENT.SEMANTIC.FINANCE_ENTERPRISE",
      "why": "governed metrics and dimensions, with verified queries"
    },
    {
      "kind": "Query history",
      "pattern": "MFG_FINANCE_ENT.*",
      "why": "how people actually query and join these objects"
    }
  ],
  "questions": [
    "Which entities does a fall in the Mexican peso hit, and how much equity is at risk?",
    "Which entity can fund another without dropping below its liquidity floor?",
    "Which intercompany balances do the two sides record differently?"
  ],
  "ungoverned": [
    "DIM_ACCOUNT_DETERMINATION",
    "FCT_AR_AGING",
    "FCT_ASSET_REGISTER",
    "FCT_ASSET_ROLLFORWARD",
    "FCT_AUDIT_FINDINGS",
    "FCT_BALANCE_SHEET",
    "FCT_BANK_UNRECONCILED",
    "FCT_DOCUMENT_NUMBER_GAPS",
    "FCT_EXPENSE",
    "FCT_FINANCIAL_CLOSE_EXCEPTIONS",
    "FCT_GL_ACCOUNT_BALANCES",
    "FCT_INVENTORY_VALUATION",
    "FCT_JOURNAL_ENTRY_ANALYZER",
    "FCT_JOURNAL_ENTRY_ITEMS",
    "FCT_LEASE_SCHEDULE",
    "FCT_PLAN_VS_ACTUAL",
    "FCT_PNL",
    "FCT_PROFITABILITY",
    "FCT_REFERENCE_DOCUMENT_TRACE",
    "FCT_REVENUE_WATERFALL",
    "FCT_SUBLEDGER_RECON",
    "FCT_TAX_RECONCILIATION",
    "MART_BALANCE_SHEET_RATIOS",
    "MART_FORECAST_ACCURACY"
  ]
} as const;
