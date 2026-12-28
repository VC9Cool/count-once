# Count Once

**Two wallets gained 10.70 credits. How much did the studio earn from work?** At 09:00 the answer after costs is 9.65. A vendor refund and a credit without evidence account for the rest. Thirty minutes later the answer is 9.90. No money moved in between.

Count Once is a local teaching pack for agents explaining a balance change. It pairs seven short, searchable rules with a fictional transfer journal. A reader can check three different questions separately. Which text did the agent retrieve? Does the citation belong to this decision? Do the amounts add up?

[Knolo challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294) · Lane 3 · [Apache-2.0](LICENSE)

## Try it without installing anything

1. Download [index.html](index.html) and open the saved file. All data and styles are inside. No login, wallet, model or server is involved.
2. At **09:00**, select Desk, then Reserve. Find the six-credit sweep. It changes the two wallets in opposite directions. Return to Project to see its zero combined effect.
3. Select **09:30**. The topup now matches a work record. Select **10:00**. The previously pending four-credit payment has settled.
4. Click any route for its decision, full source text and saved citation. **Check the totals** shows the reconciliation rule.

| Cutoff | Desk change | Reserve change | Combined | Work before costs | Work after costs | Recovery | Unassigned |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 09:00 | 2.30 | 8.40 | 10.70 | 10.00 | 9.65 | 0.80 | 0.25 |
| 09:30 | 2.30 | 8.40 | 10.70 | 10.25 | 9.90 | 0.80 | 0.00 |
| 10:00 | 6.30 | 8.40 | 14.70 | 14.25 | 13.90 | 0.80 | 0.00 |

The [case](case.mjs) includes an independent opening and closing count for each wallet. Each row is a full snapshot in time. Adding the three totals would count the same payments repeatedly. The [calculator](ledger.mjs) uses six-decimal integer atoms throughout and never converts currencies.

## Reproduce the checks

Use Node.js 22 or later and npm. Tested with Node 24.24.0 on Windows. The first two commands work without dependencies. The install fetches the locked packages from npm. After installation the replay uses local files and a local stdio child process.

```sh
node --test
node render.mjs --check
npm ci --ignore-scripts --no-audit --no-fund
npm run replay
```

The [13 tests](test/count.test.mjs) cover both wallets and their union, duplicate imports, two events in the same transaction, conflicting observations in both orders, ambiguous documents, an amount above the safe number range and the citation check. The render check rebuilds all nine time and scope combinations and compares the standalone page byte for byte.

[Replay](replay.mjs) stages only the seven named Markdown files in an empty directory. It runs `@knolo/box@0.1.2` with explicit empty roots for skills, memory and transcripts. It compares the regenerated image and policy with the committed bytes, then mounts the pinned image using `@knolo/mcp@0.2.4`. It calls `knolo_verify`, searches each phrase, retrieves the complete top object with `knolo_get` and compares that text with the source file. It then uses `@knolo/cli@6.2.11` to export each new receipt, verify and cite both new and saved receipts, and compare the saved outputs with [results.json](pack/results.json). Fresh receipt IDs and creation times can differ.

## Use the rules in a host

Mount [files.v5](pack/files.v5) with [policy.json](pack/policy.json) and [pin.json](pack/pin.json). The mount in `replay.mjs` uses image ID `files`, agent `box` and principal `box:reader`. The policy allows the reader to query and read chunks. Keep the audit directory local.

| Decision | Search phrase | Saved receipt |
| --- | --- | --- |
| [One batch, two payments](rules/identity.md) | duplicate imports log index | [identity](pack/receipts/identity.json) |
| [Two issuers, one symbol](rules/asset.md) | matching symbols issuing contract | [asset](pack/receipts/asset.json) |
| [Pending or removed](rules/finality.md) | pending final settlement | [finality](pack/receipts/finality.json) |
| [One wallet or the project](rules/boundary.md) | internal sweeps ownership | [boundary](pack/receipts/boundary.json) |
| [Payment purpose](rules/evidence.md) | unmatched credits evidence | [evidence](pack/receipts/evidence.json) |
| [Prior refund and current cost](rules/recovery.md) | refunds costs work | [recovery](pack/receipts/recovery.json) |
| [Independent balance check](rules/balance.md) | reconcile movement net work | [balance](pack/receipts/balance.json) |

**Why the extra check?** A valid receipt for asset selection cannot explain a sweep. After ordinary verification, [requireRule](questions.mjs) checks the query and returned object against the intended rule. The tests try all 42 wrong pairings of the seven saved receipts. They also check the same 42 swaps of expected object IDs. The check is intentionally narrow and assumes this fixed question list.

## Inspect one receipt

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify pack/receipts/boundary.json --pack pack/files.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite pack/receipts/boundary.json --pack pack/files.v5
```

| Field | Saved value |
| --- | --- |
| Image SHA-256 | `86c0e1f8d84d3aae5c7746a7e264e6a54faf17baf834daed80f1003d2d91b246` |
| State root | `sha256-eda32b7a0dd440f157144344b40b356de8a4c2c040e25b99ee6fd6ce9e8e31c4` |
| Boundary receipt | `qr_698b831ccc1e4ebf8b0ba313` |
| Verify | `ok=true` · `record-and-replay` · `allow` |
| Cite | `knolo-verified-answer-v1` · `sha256-2eff1fb39432dc0214963712464a450dd29b9df55121788db413a6673067421a` |

The [original Knolo guides](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md), [portable receipts](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) and [verified answers](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/verified-answer.md) explain the formats. A verified receipt demonstrates integrity and replay of a query under the supplied policy. It cannot establish what happened on a network, validate a work document or prove the arithmetic.

## Scope

All names, credits, identifiers, rules and observations are invented for this exercise. The inputs model one complete snapshot with simple aliases, one selected unit and independent work records. There is no exchange rate, protocol fee token, real financial history or tax treatment. The example and software were created with AI assistance for this challenge. Dependencies retain their own licenses.
