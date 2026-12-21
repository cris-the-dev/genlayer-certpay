# CertPay — certification bonuses paid from the issuer's verification page

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Employers, mentors and scholarships promise a bonus for passing a
certification, then chase PDFs and screenshots to check it. **CertPay** fixes the
check before anyone studies: a sponsor escrows the bonus for one named person to
earn one certification by a deadline, and names that person's verification page
on an issuer host the owner approved. GenLayer validators read the page, agree on
the credential's status and issue date, pin its SHA-256 and quote the line naming
the person. Valid, for that person and that certification, issued after the offer
opened: the bonus goes to the earner. Revoked, expired, the wrong cert, issued
earlier, or nothing by the deadline: the sponsor gets it back.

```
owner   ── deploy(sources) / set_source(host, name)                    approved issuer hosts
sponsor ── open_offer(person, cert, url, earner, deadline) + bonus ─▶ CertPay
           url on an approved host; validators agree the page shows no credential yet
anyone  ── claim(offer)
           valid, issued between opening and deadline ─▶ PAID: bonus to the earner
           (claimed late, dated the deadline's day: only with the issuer's time before the deadline)
           revoked / expired / mismatch / issued outside the window ─▶ REFUNDED to the sponsor
           pending ─▶ nothing changes before the deadline; REFUNDED after it
anyone  ── settle_payout(payout, tx, finalize_tx) / payee ── recover(to)
```

## Live deployment

App: https://certpay.cristhedev.com (offers, the reading with its quote and every action; source in [`app/`](app/))  
Testnet Bradbury Phase 3 (chainId 4221, GenVM v0.4): [0xAF19313D24a05F5B94CbF701C1047A2F7f07c6C5](https://explorer-bradbury.genlayer.com/address/0xAF19313D24a05F5B94CbF701C1047A2F7f07c6C5)

## Bradbury evidence

Run by [`tests/integration/bradbury.mjs`](tests/integration/bradbury.mjs) on Bradbury Phase 3 (all checks passed). Contract `0xAF19313D24a05F5B94CbF701C1047A2F7f07c6C5` (deploy [`0x751694f8…`](https://explorer-bradbury.genlayer.com/tx/0x751694f80c81d665caef48fcf6725053277f0b53f91f818d6669849f4d0cac9a)), code `build/cert_pay.py` (sha256 `66e8210d…`), deployed with one approved issuer host: `certpay.cristhedev.com` (the demo Northgate Cloud Academy credential registry pages in [`evidence/`](evidence/)). Three accounts sponsor, earn and claim; each bonus is 0.0001 GEN. Offer **#0** (Ana Torres, bonus to GL_PK1) and **#1** (Ben Okafor, bonus to GL_PK2) are opened on [`ana-torres.html`](evidence/ana-torres.html) and [`ben-okafor.html`](evidence/ben-okafor.html) while they show no credential, then the run publishes the issuer's update at the same urls: [Ana issued and active, with the issue time](evidence/ana-torres-issued.html), [Ben revoked](evidence/ben-okafor-revoked.html). Offer **#2** (Dana Reyes) has a deadline 25 minutes after opening (05:02 UTC); once it passed, the run published [her credential](evidence/dana-reyes-issued.html) valid and dated that same UTC day, issued at 05:04 UTC: the claim refunded the sponsor. The issued pages are templates the run fills with the day's date and times. [Carl Weiss](evidence/carl-weiss.html) already holds the certification. An earlier run of this build stopped before the end and is not counted: it ran alongside the MatchPool run from the same account and a write was refused with "nonce too low".

| Step | Transaction | Outcome |
|---|---|---|
| approve a host as a holder | [`0xfe3a991d…`](https://explorer-bradbury.genlayer.com/tx/0xfe3a991db2c24e987b25bae118636c8be071c5a23956ca28d8a2d640c1123963) | rejected: only the owner approves hosts |
| open on an unapproved host | [`0x7951c547…`](https://explorer-bradbury.genlayer.com/tx/0x7951c547e69f826827a2f67596963f5cf59739f8ed2a996438b4fdb1aa5974c9) | rejected: a holder-controlled page is refused |
| open for Carl Weiss (already certified) | [`0x5b7c6f3b…`](https://explorer-bradbury.genlayer.com/tx/0x5b7c6f3bf57da7630e2486514c9208718f0cb42d478f6c8530f661b41f80641e) | rejected: a page already showing a credential is refused |
| open offer 0: Ana Torres, bonus to GL_PK1 | [`0x46b214b3…`](https://explorer-bradbury.genlayer.com/tx/0x46b214b375e44cb18523e1eb4b5cc47992b112639a067bce8984eb18d46bb3a6) | ok |
| open offer 1: Ben Okafor, bonus to GL_PK2 | [`0x4dcccc8f…`](https://explorer-bradbury.genlayer.com/tx/0x4dcccc8f8fc1c9c07b0b5af02e235c30c6c57841a7ba212ca9bbd3d26903eeb1) | ok: 2 offers OPEN |
| claim Ana's offer before the exam (pending) | [`0x4762639a…`](https://explorer-bradbury.genlayer.com/tx/0x4762639aafab430ca81f3f7e29bed5f918eb69e1bd3253ad73ab8216a6e91281) | ok: still open: The page says no credential has been issued to Ana Torres yet and the exam is only scheduled. |
| claim Ana's offer: credential valid | [`0xd586eed5…`](https://explorer-bradbury.genlayer.com/tx/0xd586eed5b7e1a6a44d0e65107c35a82bf00161f5bf435cc367c0bffd0eec9932) | ok: PAID: issued 2026-12-21, page pinned c57e8ac0b30c…, quoted: “Ana Torres holds Northgate Certified Cloud Architect, issued 2026-12-21 at 04:34 UTC. Status: Active.” |
| claim Ana's offer again | [`0x8330e04b…`](https://explorer-bradbury.genlayer.com/tx/0x8330e04bf253fdc92362c8054db5512793aaf4c178d3c1f9a1a2c0bc45c2d972) | rejected: an offer is decided once |
| claim Ben's offer: credential revoked | [`0x33372b99…`](https://explorer-bradbury.genlayer.com/tx/0x33372b99ebc4ebba484878b37c2e60fa25fbe452969da8e0122b5905eebda0d0) | ok: REFUNDED to the sponsor: “Ben Okafor: Northgate Certified Cloud Architect, issued 2026-12-21, revoked 2026-12-21 after an exam integrity review. This credential is not valid.” |
| open offer 2: Dana Reyes, deadline 2026-12-21T05:02:46.000Z | [`0xe430c75c…`](https://explorer-bradbury.genlayer.com/tx/0xe430c75c467d1f65bba7f62693a9ad8e28d20aee63b871544853e2a6b29ce242) | ok: Dana's credential shows 05:04 UTC, after the deadline 05:02 |
| claim Dana's offer after the deadline: issued later that same day | [`0x6b2c464e…`](https://explorer-bradbury.genlayer.com/tx/0x6b2c464e771f7fdf0d86ea4d7c2eed839d74643d7b4a93ea7d80084cd5a2260d) | ok: REFUNDED to the sponsor: issued 2026-12-21 05:04 UTC, after the deadline 2026-12-21 05:02 UTC |

Every payout was settled from its own transfer once the paying transaction finalized:

| Payout | Kind | Finalized by | `settle_payout` | Result |
|---|---|---|---|---|
| 0 | bonus 0.0001 GEN | [`0x69fc4de1…`](https://explorer-bradbury.genlayer.com/tx/0x69fc4de10d1ad9209be65f105a93847606bedbccc03049e1c0d81fa8618aad9a) | [`0x63fcf714…`](https://explorer-bradbury.genlayer.com/tx/0x63fcf7148528117956a133feda6109025e6d2a319a07a0ac2f332e67e41da9e7) | DELIVERED |
| 1 | refund 0.0001 GEN | [`0x3f392144…`](https://explorer-bradbury.genlayer.com/tx/0x3f39214498c18c00bded7c5e9761eed51a5c7556990e19b4d42f75a34e8ef4fc) | [`0x85788570…`](https://explorer-bradbury.genlayer.com/tx/0x8578857040007003c093e5166233ee03e72847b695b688c5e8bdd534e081bc77) | DELIVERED |
| 2 | refund 0.0001 GEN | [`0xa8fecffe…`](https://explorer-bradbury.genlayer.com/tx/0xa8fecffe7d3387a3d20fae514eaea7c0dc558a22ee5f6b29225688c85490c11d) | [`0x3c455a6a…`](https://explorer-bradbury.genlayer.com/tx/0x3c455a6ac1320e59b128f9d268b80058bf3e553345cf83f525a338b2297066df) | DELIVERED |


Settling the same payout again is rejected ([`0x3d4a81ba…`](https://explorer-bradbury.genlayer.com/tx/0x3d4a81baf2f30f30a83fe609148ec7b5b5b569e1026dacf5aaa29bbca20e94a3)). Afterwards the contract holds exactly what it expects plus 0.0002 GEN sent with the two offers that reverted (unapproved host, already certified): Bradbury still moves such a call's value into the contract, and `get_accounting` reports it as unaccounted.

## How an offer resolves

1. **A page the learner does not write.** The url must be `https://` on a host the
   owner approved as an issuer (or its subdomain); anything else is refused before it is read.
2. **Not earned at opening.** Validators read the page when the offer opens; one
   that already shows a credential is refused.
3. **One narrow question.** The LLM sees the person, the certification and the
   page, fenced as data: is the credential valid, revoked, expired, for someone or
   something else (mismatch), or not there yet (pending)? For valid it gives the
   issue date as `YYYY-MM-DD` and, if the page prints one, the issue time with its zone.
   Text over 20,000 characters is refused, never cut.
4. **Consensus on the answer, the date, the time and the page hash, quote checked by text.**
   Each validator reads the page itself and must agree on all four; the leader's
   quote must be on its own copy, and a valid quote must name the person.
5. **Earned inside the window.** Valid pays only if the issue date falls between
   the day the offer opened and the deadline's day (UTC); otherwise the sponsor is refunded.
6. **The deadline's own day needs a time.** A claim after the deadline for a credential
   dated the deadline's UTC day pays only if the issuer's page gives a time, with its zone,
   earlier than the deadline. Later that day, or no time on the page: the sponsor is refunded.
   (A claim before the deadline needs no time: the credential was issued before now.)

## Where the money goes

- The bonus stays in the contract until a claim decides the offer. It leaves as:
  - **bonus**: to the earner's wallet, once;
  - **refund**: to the sponsor, once.
- Anyone can claim; the money always goes to the earner or the sponsor.

## Payments and settlement

Every transfer is a recorded payout (sender and creation time). `settle_payout(payout_id, tx_hash, finalize_tx)`
has validators read the paying transaction (this contract's `claim` for that offer, by the recorded
sender at the recorded time, finalized with a successful result) and its finalization, and check the
transfer was executed: `DELIVERED`, or `FAILED` and recoverable by the payee with `recover(to)`.
`get_accounting` is informational only.

## Limits

- Validators read what the issuer publishes; the owner decides which hosts count as issuers.
- The person is matched by name as the page prints it; the contract cannot tell two people with the same name apart.
- Dates are days in UTC; only a credential dated the deadline's day and claimed after the deadline needs the issuer's time of day.
- A page taken down for good keeps the bonus locked until it can be read.

## The app

https://certpay.cristhedev.com ([`app/`](app/)) reads finalized state and treats a write as done only when it is `FINALIZED` with `FINISHED_WITH_RETURN`
and reading the contract back shows the change. GEN amounts use BigInt only. The claim button appears only on open offers, and budgets the transfer for both the earner and the sponsor,
since only the reading decides who is paid. `node app/check-actions.mjs app/index.html` (CI) asserts the controls per offer state and time. A bonus or refund reads as delivered only once its payout settles `DELIVERED`; a `FAILED` one shows as recoverable by the payee, and the delivered total counts settled payouts only.

## API

| Method | Who | Notes |
|---|---|---|
| `set_source(host, name)` | owner | approve an issuer host; empty name withdraws it |
| `open_offer(person, cert, url, earner, deadline)` payable | anyone | the value is the bonus; person 2–60 letters; cert 3–120 chars; deadline within a year; the page must show no credential |
| `claim(offer_id)` | anyone | returns OPEN, PAID or REFUNDED |
| `settle_payout(payout_id, tx_hash, finalize_tx)` / `recover(to)` | anyone / payee | |
| `get_offer`, `get_offers`, `get_sources`, `get_payout`, `get_payouts`, `get_accounting`, `get_recoverable` | view | |

## Run

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
genvm-lint check contracts/cert_pay.py
pytest tests/direct -v                         # 40 tests
python deploy/shrink.py contracts/cert_pay.py build/cert_pay.py --pack
SWAP="…" node tests/integration/bradbury.mjs build/cert_pay.py
```

Bradbury rejects deploys above ~20 KB; deploy the packed build (29.1 KB → 8.9 KB). CI re-runs the direct tests on it. The E2E pages are in [`evidence/`](evidence/).

## Tests (52 direct)

- **Opening**: the page is read; one that already shows a credential is refused; only the owner approves sources; person, cert, earner, bonus, deadline and host validation; a page over the limit is refused, never cut.
- **Claims**: valid pays the earner; revoked, expired, mismatch, or valid issued before the offer or after the deadline refund the sponsor; on the deadline's day, after it, an issuer time before the cutoff pays and a later one (any zone) or none refunds; an issue time without a zone or off the date is refused; validators check the time; pending changes nothing, then refunds after the deadline; a claim is decided once.
- **Readings**: a quote not on the page, a valid quote without the person, a missing or malformed date are LLM errors; validators reject a different answer, date or hash; an unreadable page moves nothing; the balance is needed.
- **Settlement**: delivered and failed payouts, recovery by the payee, a transaction that is not this payout is rejected.

## License

MIT
