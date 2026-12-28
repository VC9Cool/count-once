# Internal sweeps and the ownership boundary

For a selected wallet, a credit adds atoms and a debit subtracts them. For the project, add effects across all owned wallets. A sweep between two owned wallets contributes two opposite entries. Its project movement is zero. Its earned amount is zero in every view.

Check both endpoints before classifying a transfer. If neither endpoint belongs to the project, omit it. If both do, record a sweep even if an attached description says payment. The ownership list is fixed by the demonstration, not guessed from labels.

Desk example: moving six credits from Desk to Reserve produces minus six for Desk and plus six for Reserve. The credits did not arrive from a customer.
