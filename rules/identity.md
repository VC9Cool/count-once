# Event identity and duplicate imports

One row in an export is an observation. One transfer is identified here by network, transaction and log index. Index zero and index one in a single batch are distinct. Two collectors reporting the same index with identical contents supply one observation twice. Keep one and mark the other as a duplicate.

Group before adding. If the records for a key disagree in this snapshot, withhold the entire key, show both observations and mark the totals incomplete. Input order must never decide the amount. Do not concatenate snapshots to simulate time.

Desk example: batch/0 brings in 7.25 and batch/1 brings in 2.75. A second copy of batch/0 does not turn 10.00 into 17.25.
