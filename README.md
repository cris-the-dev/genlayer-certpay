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
           (an issuer time, when the page gives one, must fall between the exact opening time and deadline;
            with a date alone, a late claim dated the deadline's day refunds)
           revoked / expired / mismatch / issued outside the window ─▶ REFUNDED to the sponsor
           pending ─▶ nothing changes before the deadline; REFUNDED after it
anyone  ── settle_payout(payout, tx, finalize_tx) / payee ── recover(to)
```

## Live deployment

App: https://certpay.cristhedev.com (offers, the reading with its quote and every action; source in [`app/`](app/))  
Testnet Bradbury Phase 3 (chainId 4221, GenVM v0.4): [0xC5837008c78d2168455822F5A3D1b1cd04CBbdC5](https://explorer-bradbury.genlayer.com/address/0xC5837008c78d2168455822F5A3D1b1cd04CBbdC5)

## Bradbury evidence

Run by [`tests/integration/bradbury.mjs`](tests/integration/bradbury.mjs) on Bradbury Phase 3. Contract `0xC5837008c78d2168455822F5A3D1b1cd04CBbdC5` (deploy [`0x01f96bf3…`](https://explorer-bradbury.genlayer.com/tx/0x01f96bf3e9c7f3ed49842d0e8e501ea6c0dc1ad30123eb8ba3597bf144cec311)), code `build/cert_pay.py` (sha256 `8d7e146c…`), deployed with one approved issuer host: `certpay.cristhedev.com` (the demo Northgate Cloud Academy credential registry pages in [`evidence/`](evidence/)). Three accounts sponsor, earn and claim; each bonus is 0.0001 GEN. Offer **#0** (Ana Torres, bonus to GL_PK1) and **#1** (Ben Okafor, bonus to GL_PK2) are opened on [`ana-torres.html`](evidence/ana-torres.html) and [`ben-okafor.html`](evidence/ben-okafor.html) while they show no credential, then the run publishes the issuer's update at the same urls: [Ana issued and active, with the issue time](evidence/ana-torres-issued.html), [Ben revoked](evidence/ben-okafor-revoked.html). Offer **#2** (Dana Reyes) has a deadline 25 minutes after opening (08:24 UTC); once it passed, the run published [her credential](evidence/dana-reyes-issued.html) valid and dated that same UTC day, issued at 08:26 UTC: the claim refunded the sponsor. Offer **#3** (Eve Park) opened at 08:36 UTC on [`eve-park.html`](evidence/eve-park.html) while it read pending; the run then published [her credential](evidence/eve-park-issued.html) valid, issued at 08:06 UTC that same day, before the offer opened: a claim before the deadline refunded the sponsor. The issued pages are templates the run fills with the day's date and times. [Carl Weiss](evidence/carl-weiss.html) already holds the certification.

| Step | Transaction | Outcome |
|---|---|---|
| approve a host as a holder | [`0x258838b3…`](https://explorer-bradbury.genlayer.com/tx/0x258838b353ef7656c1656fc60eaae2aa54e368006f8602a8a8cfe824c52fca7e) | rejected: only the owner approves hosts |
| open on an unapproved host | [`0xeebd43e2…`](https://explorer-bradbury.genlayer.com/tx/0xeebd43e2ed03b58be60e6717883f2b2429b63ab205ca1f4bb5e4c4bc4228f15f) | rejected: a holder-controlled page is refused |
| open for Carl Weiss (already certified) | [`0xc807b900…`](https://explorer-bradbury.genlayer.com/tx/0xc807b9009ecf6a2bde434fb666816ab6c0bb87cc081a2e13a1bc216c12ebeba7) | rejected: a page already showing a credential is refused |
| open offer 0: Ana Torres, bonus to GL_PK1 | [`0x21e81568…`](https://explorer-bradbury.genlayer.com/tx/0x21e81568a6dabab6be5f3dfa933b77d2d82679eeeae45d3c462e561fa635fcdd) | ok |
| open offer 1: Ben Okafor, bonus to GL_PK2 | [`0xc3e551f5…`](https://explorer-bradbury.genlayer.com/tx/0xc3e551f534f8080b333895a3197304f8260a28f3895e54fde9fd02d739da4eae) | ok: 2 offers OPEN |
| claim Ana's offer before the exam (pending) | [`0x76263533…`](https://explorer-bradbury.genlayer.com/tx/0x762635331890a7372b00ad78a1e7ea99984edc0cfc31c2c3082559106dcb3d61) | ok: still open: The page says no credential has been issued to Ana Torres yet and an exam is scheduled. |
| claim Ana's offer: credential valid | [`0x93f69aba…`](https://explorer-bradbury.genlayer.com/tx/0x93f69aba301471e85a42c556b94800d9aaec5ef9d28d798b7d9f7786d7bcbefe) | ok: PAID: issued 2026-12-29, page pinned 65fb6567d7f1…, quoted: “Ana Torres holds Northgate Certified Cloud Architect, issued 2026-12-29 at 07:01 UTC. Status: Active.” |
| claim Ana's offer again | [`0xce7751a9…`](https://explorer-bradbury.genlayer.com/tx/0xce7751a96a02fa6b8dcbd7fc664460f9b8e79abcdae87c093b9e20abdfc29e10) | rejected: an offer is decided once |
| claim Ben's offer: credential revoked | [`0xecc1d6bf…`](https://explorer-bradbury.genlayer.com/tx/0xecc1d6bf92ffd8f90d046da10f1944271715decebf899741787bd6bd3b15648f) | ok: REFUNDED to the sponsor: “Ben Okafor: Northgate Certified Cloud Architect, issued 2026-12-29, revoked 2026-12-29 after an exam integrity review. This credential is not valid.” |
| open offer 2: Dana Reyes, deadline 2026-12-29T08:24:47.000Z | [`0xfb9b414f…`](https://explorer-bradbury.genlayer.com/tx/0xfb9b414f63f9161a65acfe788ea1ea35530ec3cac88ba96df29fdbdcc68dc274) | ok: Dana's credential shows 08:26 UTC, after the deadline 08:24 |
| claim Dana's offer after the deadline: issued later that same day | [`0xfdd9ea84…`](https://explorer-bradbury.genlayer.com/tx/0xfdd9ea84822b0a9cd62b2402f468cfb948e17b237b2f97a1ed53f1975a57fefe) | ok: REFUNDED to the sponsor: issued 2026-12-29 08:26 UTC, after the deadline 2026-12-29 08:24 UTC |
| open offer 3: Eve Park, page pending | [`0x5c071259…`](https://explorer-bradbury.genlayer.com/tx/0x5c071259e2280e9cd21f8dbea173f606bf36990312dcfca5bf7831d93204b701) | ok: Eve's credential shows 08:06 UTC, before the offer opened 08:36 |
| claim Eve's offer before the deadline: issued earlier that same day, before opening | [`0x9f74b640…`](https://explorer-bradbury.genlayer.com/tx/0x9f74b640b3dfcf4672b2de8d99f92a9a9be4b0f63a509cc9e8be4cc8fdc58359) | ok: REFUNDED to the sponsor: issued 2026-12-29 08:06 UTC, before the offer opened 2026-12-29 08:36 UTC |

Every payout was settled from its own transfer once the paying transaction finalized:

| Payout | Kind | Finalized by | `settle_payout` | Result |
|---|---|---|---|---|
| 0 | bonus 0.0001 GEN | [`0x5014a5ab…`](https://explorer-bradbury.genlayer.com/tx/0x5014a5ab074833032f1e533645c1eace18722ce8b7eb2307825ee9f9eab08c64) | [`0x5c04a5ef…`](https://explorer-bradbury.genlayer.com/tx/0x5c04a5ef77bd06b039b67fe96a02abf0d06c008f39c5a405bfd4c5215f3766a2) | DELIVERED |
| 1 | refund 0.0001 GEN | [`0xa47d10b0…`](https://explorer-bradbury.genlayer.com/tx/0xa47d10b0dd6b0f9fb5593a919e4e37d6999e05b04690d6424fae2d0f66129e43) | [`0x38db31cb…`](https://explorer-bradbury.genlayer.com/tx/0x38db31cb7038f1284939cd018d36964f20ffc8e5d8d8db9dc2cf36bf9beeb074) | DELIVERED |
| 2 | refund 0.0001 GEN | [`0x6f976e3a…`](https://explorer-bradbury.genlayer.com/tx/0x6f976e3a9b117bdb5626cf60a18202ded11bb005544f184c03124514c1bc222c) | [`0x52c8e6f1…`](https://explorer-bradbury.genlayer.com/tx/0x52c8e6f166d66fe3c28c945fe7528e9255663ab21ace42cf1e171e311761c883) | DELIVERED |
| 3 | refund 0.0001 GEN | [`0xde72f5af…`](https://explorer-bradbury.genlayer.com/tx/0xde72f5af34a72805e1fb80c8fd1a0dd0b52526a84a4066928490d4e4cd0d4445) | [`0x87ebc434…`](https://explorer-bradbury.genlayer.com/tx/0x87ebc43495c119ff7ff044e76da27262a4db2f2d638bd47f73a2ed64f01aa5be) | DELIVERED |

Settling the same payout again is rejected ([`0x207a3f60…`](https://explorer-bradbury.genlayer.com/tx/0x207a3f60fe8604d784f48cacf0fe513bc67c8292977691dffa2941f7ec0ea1e7)). Afterwards `get_accounting` reports a balance of 0.0002 GEN with 0 expected: the value sent with the two offers that reverted (unapproved host, already certified), which Bradbury still moves into the contract. The run's last check failed on its own count, not the contract: it also added the value of two opens whose first attempt was NOT_VOTED and was sent again (0.0005 GEN expected instead of 0.0002). The script now counts only the attempt it keeps.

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
6. **The issuer's time is compared with the exact window.** When the page gives an issue time
   with its zone, it must fall between the moment the offer opened and the deadline: a credential
   issued earlier on the opening day, before the offer opened, or later on the deadline's day,
   after the cutoff, refunds the sponsor, whenever the claim arrives. With a date alone, a claim
   after the deadline for a credential dated the deadline's day refunds; before the deadline the
   date is enough, since the page read pending at opening and the credential exists now.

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
- Dates are days in UTC; an issuer time, when printed, is checked to the second against opening and deadline. A page that prints only a date on the opening day is taken as after opening, because it read pending then.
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
pytest tests/direct -v                         # 59 tests
python deploy/shrink.py contracts/cert_pay.py build/cert_pay.py --pack
SWAP="…" node tests/integration/bradbury.mjs build/cert_pay.py
```

Bradbury rejects deploys above ~20 KB; deploy the packed build (29.1 KB → 8.9 KB). CI re-runs the direct tests on it. The E2E pages are in [`evidence/`](evidence/).

## Tests (59 direct)

- **Opening**: the page is read; one that already shows a credential is refused; only the owner approves sources; person, cert, earner, bonus, deadline and host validation; a page over the limit is refused, never cut.
- **Claims**: valid pays the earner; revoked, expired, mismatch, or valid issued before the offer or after the deadline refund the sponsor; on the opening day an issue time before the offer opened refunds (claim before the deadline) and a later one or none pays; an issue time after the cutoff refunds even when claimed before it; on the deadline's day, after it, an issuer time before the cutoff pays and a later one (any zone) or none refunds; an issue time without a zone or off the date is refused; validators check the time; pending changes nothing, then refunds after the deadline; a claim is decided once.
- **Readings**: a quote not on the page, a valid quote without the person, a missing or malformed date are LLM errors; validators reject a different answer, date or hash; an unreadable page moves nothing; the balance is needed.
- **Settlement**: delivered and failed payouts, recovery by the payee, a transaction that is not this payout is rejected.

## License

MIT
