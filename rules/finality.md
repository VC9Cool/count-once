# Pending payments and final settlement

Use one complete observation at the stated cutoff. Admit a transfer only when the snapshot says final. Leave pending transfers visible with zero contribution to both movement and work. Ignore a removed transfer even if an invoice refers to it. A promised amount, screenshot or award notice is not a settled transfer.

To update, replace the old view with the new view and run the same checks. Never add the two snapshots. The demo trusts its fixture for settlement status. It does not query a network.

Desk example: a four-credit payment already has a job reference at 09:00. The first final observation is at 10:00. It belongs in the 10:00 total exactly once.
