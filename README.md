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
           revoked / expired / mismatch / issued outside the window ─▶ REFUNDED to the sponsor
           pending ─▶ nothing changes before the deadline; REFUNDED after it
anyone  ── settle_payout(payout, tx, finalize_tx) / payee ── recover(to)
```

## Live deployment

App: https://certpay.cristhedev.com (offers, the reading with its quote and every action; source in [`app/`](app/))  
Testnet Bradbury Phase 3 (chainId 4221, GenVM v0.4): [0x03701cc61919F3da32Bd682fe1D484e2BbEFE32f](https://explorer-bradbury.genlayer.com/address/0x03701cc61919F3da32Bd682fe1D484e2BbEFE32f)

## Bradbury evidence

Run by [`tests/integration/bradbury.mjs`](tests/integration/bradbury.mjs) on Bradbury Phase 3 (all checks passed). Contract `0x03701cc61919F3da32Bd682fe1D484e2BbEFE32f` (deploy [`0x94f2a929…`](https://explorer-bradbury.genlayer.com/tx/0x94f2a9298d2596c89375a4817ac130e8c3b36d104d842f0791d271725c53cf0f)), code `build/cert_pay.py` (sha256 `7a90f7b4…`), deployed with one approved issuer host: `certpay.cristhedev.com` (the demo Northgate Cloud Academy credential registry pages in [`evidence/`](evidence/)). Three accounts sponsor, earn and claim; each bonus is 0.0001 GEN. Offer **#0** (Ana Torres, bonus to GL_PK1) and **#1** (Ben Okafor, bonus to GL_PK2) are opened on [`ana-torres.html`](evidence/ana-torres.html) and [`ben-okafor.html`](evidence/ben-okafor.html) while they show no credential, then the run publishes the issuer's update at the same urls: [Ana issued and active](evidence/ana-torres-issued.html), [Ben revoked](evidence/ben-okafor-revoked.html). [Carl Weiss](evidence/carl-weiss.html) already holds the certification.

| Step | Transaction | Outcome |
|---|---|---|
| approve a host as a holder | [`0xd63d3db1…`](https://explorer-bradbury.genlayer.com/tx/0xd63d3db158db843cadaa05ab913de70541646de8b6590d1397bd0fd261ceda42) | rejected: only the owner approves hosts |
| open on an unapproved host | [`0xd0f95a76…`](https://explorer-bradbury.genlayer.com/tx/0xd0f95a765bbc0a8d4a4a0b078fb9bc84f0f2fa91a2bdbc578667689c9b031905) | rejected: a holder-controlled page is refused |
| open for Carl Weiss (already certified) | [`0xb4b45c3f…`](https://explorer-bradbury.genlayer.com/tx/0xb4b45c3f88471a2af33949fe26bff7b738d1bf8d1faf60a72b4dae660e1e2331) | rejected: a page already showing a credential is refused |
| open offer 0: Ana Torres, bonus to GL_PK1 | [`0x5798cdba…`](https://explorer-bradbury.genlayer.com/tx/0x5798cdbaf4d4149e33511dee361726b1879492e7c5269ad668f6a0316489c7a6) | ok |
| open offer 1: Ben Okafor, bonus to GL_PK2 | [`0x7b71b1f0…`](https://explorer-bradbury.genlayer.com/tx/0x7b71b1f02e37e97678fe9d9a70f600e627ae89021c72917e01940de981a9f2fe) | ok: 2 offers OPEN |
| claim Ana's offer before the exam (pending) | [`0xa8c83855…`](https://explorer-bradbury.genlayer.com/tx/0xa8c83855942d216cb0e4de62b0e2eb3919cf599ecec05232bd1000d370d59ace) | ok: still open: No credential has been issued to Ana Torres yet, and the page says the exam is scheduled. |
| claim Ana's offer: credential valid | [`0x88bb187e…`](https://explorer-bradbury.genlayer.com/tx/0x88bb187e36b1957a703d1be41098a7b13bc548f9e8c8fd25ec164a9a2d8a2e5d) | ok: PAID: issued 2026-12-07, page pinned e1b3c1df3987…, quoted: “Ana Torres holds Northgate Certified Cloud Architect, issued 2026-12-07. Status: Active.” |
| claim Ana's offer again | [`0xd3fc99c3…`](https://explorer-bradbury.genlayer.com/tx/0xd3fc99c3e23480c6692315e931feac2d07371716251d20f87fb122d56033a875) | rejected: an offer is decided once |
| claim Ben's offer: credential revoked | [`0xf0402364…`](https://explorer-bradbury.genlayer.com/tx/0xf040236455ca381564a06daff788b44e41b17d68f4adc2a7477e191bd8ed8d62) | ok: REFUNDED to the sponsor, quoted: “Ben Okafor: Northgate Certified Cloud Architect, issued 2026-12-07, revoked 2026-12-07 after an exam integrity review. This credential is not valid.” |

Every payout was settled from its own transfer once the paying transaction finalized:

| Payout | Kind | Finalized by | `settle_payout` | Result |
|---|---|---|---|---|
| 0 | bonus 0.0001 GEN to the earner | [`0xb9f8c020…`](https://explorer-bradbury.genlayer.com/tx/0xb9f8c02077910e3548b47871bdb3a740eceba8f1f1ce5d666cbf1b2cf5243427) | [`0x134e2d3b…`](https://explorer-bradbury.genlayer.com/tx/0x134e2d3b667c9844884ed2f7dd11ecade1facf6f9b8a7b9a9f100c825e71910a) | DELIVERED |
| 1 | refund 0.0001 GEN to the sponsor | [`0x7abcab16…`](https://explorer-bradbury.genlayer.com/tx/0x7abcab16f83c6f90196787a154ef9a65aa84c2f16ba08c4648972196c452defb) | [`0x2014eeeb…`](https://explorer-bradbury.genlayer.com/tx/0x2014eeeb2c506c372a4e6c8c3119821054eab7eeb229708da7c6b0ef1fa69e88) | DELIVERED |

Settling the same payout again is rejected ([`0x160888a9…`](https://explorer-bradbury.genlayer.com/tx/0x160888a9ee723e6a7eed2bd28ad7faa2dee3fa7fa7b3833d658ecae6b47c76e8)). Afterwards the contract holds exactly what it expects plus 0.0002 GEN sent with the two offers that reverted (unapproved host, already certified): Bradbury still moves such a call's value into the contract, and `get_accounting` reports it as unaccounted.

## How an offer resolves

1. **A page the learner does not write.** The url must be `https://` on a host the
   owner approved as an issuer (or its subdomain); anything else is refused before it is read.
2. **Not earned at opening.** Validators read the page when the offer opens; one
   that already shows a credential is refused.
3. **One narrow question.** The LLM sees the person, the certification and the
   page, fenced as data: is the credential valid, revoked, expired, for someone or
   something else (mismatch), or not there yet (pending)? For valid it gives the
   issue date as `YYYY-MM-DD`. Text over 20,000 characters is refused, never cut.
4. **Consensus on the answer, the date and the page hash, quote checked by text.**
   Each validator reads the page itself and must agree on all three; the leader's
   quote must be on its own copy, and a valid quote must name the person.
5. **Earned inside the window.** Valid pays only if the issue date falls between
   the day the offer opened and the deadline's day (UTC); otherwise the sponsor is refunded.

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
- Dates are days in UTC.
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

## Tests (40 direct)

- **Opening**: the page is read; one that already shows a credential is refused; only the owner approves sources; person, cert, earner, bonus, deadline and host validation; a page over the limit is refused, never cut.
- **Claims**: valid pays the earner; revoked, expired, mismatch, or valid issued before the offer or after the deadline refund the sponsor; pending changes nothing, then refunds after the deadline; a claim is decided once.
- **Readings**: a quote not on the page, a valid quote without the person, a missing or malformed date are LLM errors; validators reject a different answer, date or hash; an unreadable page moves nothing; the balance is needed.
- **Settlement**: delivered and failed payouts, recovery by the payee, a transaction that is not this payout is rejected.

## License

MIT
