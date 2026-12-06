---
name: Somoni wallet payments
description: Payment-provider constraint for real-money TJS deposits in Crokodil Roulette.
---

The user's money wallet is denominated in Tajikistani somoni (TJS), distinct from the roulette-ticket balance. The user approved buying tickets from that wallet at 5 TJS each. They selected DC NEXT Internet Acquiring for a future provider integration and also approved manual bank-transfer requests pending administrator verification.

Public DC NEXT materials confirm transfers by phone number but do not document a supported deep link or API for prefilled transfers. Do not invent an app URL scheme; use copy/manual transfer until the bank supplies an official integration path.

**Why:** The wallet represents real money. Ticket purchases must atomically debit TJS and credit tickets; an uploaded receipt is evidence for review, not proof of settlement.

**How to apply:** Keep TJS and tickets as separate balances; convert at 5 TJS per ticket in a server-side atomic transaction. Keep uploaded receipts private and visible only to the configured administrator. Credit deposits only after server-verified provider confirmation or administrator approval. Do not route TJS through Stripe. For DC NEXT autofill, require official bank deep-link/API documentation.
