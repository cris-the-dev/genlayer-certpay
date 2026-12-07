"""Opening an offer on a verification page without a credential, claims read by validators, the bonus or the refund, and payout settlement."""

import pytest

from tests.direct.conftest import BONUS, CERT, LINE, PERSON, URL, chain_balance, open_offer, page, tick, to_hex

def claim(vm, c, answer="pending", issued="", oid=0, **kw):
    page(vm, answer, issued, **kw)
    tick(vm)
    return c.claim(oid)

def test_open_reads_the_page(cp, direct_alice, direct_bob):
    o = cp.get_offer(0)
    assert (o["status"], o["person"], o["cert"], o["source"], o["bonus"]) == ("OPEN", PERSON, CERT, "issuer.example", BONUS)
    assert o["sponsor"].lower() == to_hex(direct_alice).lower() and o["earner"].lower() == to_hex(direct_bob).lower()
    assert cp.get_accounting()["expected_balance"] == BONUS

def test_a_page_already_showing_a_credential_is_refused(cp, direct_vm, direct_alice, direct_bob):
    with direct_vm.expect_revert("already shows a credential"):
        open_offer(direct_vm, cp, direct_alice, direct_bob, answer="valid", issued="2029-05-01")

def test_only_the_owner_approves_sources(cp, direct_vm, direct_alice, direct_bob):
    direct_vm.sender = direct_bob
    with direct_vm.expect_revert("not authorised"):
        cp.set_source("mine.example", "Mine")
    direct_vm.sender = direct_alice
    cp.set_source("board.example", "Board")
    assert cp.get_sources()["board.example"] == "Board"

@pytest.mark.parametrize(
    "kw, msg",
    [
        ({"person": "A"}, "person"),
        ({"person": "Ana <script>"}, "person"),
        ({"cert": "AB"}, "3-120"),
        ({"value": 0}, "send the bonus"),
        ({"days": 0}, "within a year"),
        ({"days": 400}, "within a year"),
        ({"url": "https://holder.example/me"}, "not an approved source"),
        ({"url": "https://issuer.example.evil/x"}, "not an approved source"),
        ({"url": "http://issuer.example/x"}, "https url"),
        ({"earner": "nobody"}, "earner must be an address"),
    ],
)
def test_open_validation(kw, msg, cp, direct_vm, direct_alice, direct_bob):
    earner = kw.pop("earner", direct_bob)
    with direct_vm.expect_revert(msg):
        open_offer(direct_vm, cp, direct_alice, earner, **kw)

def test_a_page_over_the_limit_is_refused_never_cut(cp, direct_vm):
    with direct_vm.expect_revert("over 20000 characters"):
        claim(direct_vm, cp, body="<p>" + "x " * 10_001 + "</p>")

def test_a_valid_credential_pays_the_bonus(cp, direct_vm, direct_bob, ledger):
    assert claim(direct_vm, cp, "valid", "2030-01-20") == "PAID"
    o = cp.get_offer(0)
    assert (o["answer"], o["issued"], o["quote"]) == ("valid", "2030-01-20", LINE) and len(o["page_hash"]) == 64
    assert ledger.paid_to(direct_bob) == BONUS
    p = cp.get_payout(0)
    assert (p["kind"], p["amount"], p["ref"]) == ("bonus", BONUS, 0)
    with direct_vm.expect_revert("offer is PAID"):
        claim(direct_vm, cp, "valid", "2030-01-20")

@pytest.mark.parametrize("answer, issued", [("revoked", "2030-01-20"), ("expired", "2030-01-20"), ("mismatch", "2030-01-20"), ("valid", "2029-12-31"), ("valid", "2030-03-01")])
def test_anything_else_decided_refunds_the_sponsor(answer, issued, cp, direct_vm, direct_alice, direct_bob, ledger):
    assert claim(direct_vm, cp, answer, issued) == "REFUNDED"
    assert ledger.paid_to(direct_alice) == BONUS and ledger.paid_to(direct_bob) == 0
    assert cp.get_payout(0)["kind"] == "refund"

def test_pending_waits_then_refunds_after_the_deadline(cp, direct_vm, direct_alice, ledger):
    assert claim(direct_vm, cp) == "OPEN" and ledger.transfers == []
    tick(direct_vm, 40 * 86_400)
    assert claim(direct_vm, cp) == "REFUNDED" and ledger.paid_to(direct_alice) == BONUS

def test_valid_after_the_deadline_still_pays_if_issued_in_time(cp, direct_vm, direct_bob, ledger):
    tick(direct_vm, 41 * 86_400)
    assert claim(direct_vm, cp, "valid", "2030-02-01") == "PAID" and ledger.paid_to(direct_bob) == BONUS

@pytest.mark.parametrize(
    "answer, issued, quote, msg",
    [
        ("valid", "2030-01-20", "Used by every Fortune 500 company.", "not on the page"),
        ("valid", "2030-01-20", "Credential verification", "does not name the person"),
        ("valid", "", LINE, "issue date"),
        ("valid", "20 Jan 2030", LINE, "issue date"),
        ("revoked", "", "", "not on the page"),
    ],
)
def test_a_reading_that_does_not_match_the_page_is_refused(answer, issued, quote, msg, cp, direct_vm):
    with direct_vm.expect_revert(msg):
        claim(direct_vm, cp, answer, issued, quote=quote)
    assert cp.get_offer(0)["status"] == "OPEN"

def test_validator_checks_answer_date_and_quote(cp, direct_vm):
    claim(direct_vm, cp, "valid", "2030-01-20")
    stored = direct_vm._captured_validators[-1][0]
    assert direct_vm.run_validator() is True
    assert direct_vm.run_validator(leader_result={**stored, "issued": "2030-01-19"}) is False
    assert direct_vm.run_validator(leader_result={**stored, "answer": "revoked"}) is False
    assert direct_vm.run_validator(leader_result={**stored, "quote": "Ana Torres holds a PhD"}) is False
    assert direct_vm.run_validator(leader_result={**stored, "quote": "  ana torres HOLDS certified cloud practitioner"}) is True

def test_an_unreadable_page_moves_nothing(cp, direct_vm):
    with direct_vm.expect_revert("unavailable"):
        claim(direct_vm, cp, status=404)
    assert cp.get_offer(0)["status"] == "OPEN"

def test_a_payout_needs_the_balance(cp, direct_vm):
    chain_balance(direct_vm, 0)
    with direct_vm.expect_revert("balance below payout"):
        claim(direct_vm, cp, "valid", "2030-01-20")
    assert cp.get_offer(0)["status"] == "OPEN"

def test_delivered_bonus_settles(cp, direct_vm, chain):
    claim(direct_vm, cp, "valid", "2030-01-20")
    tx, fin = chain.pay(cp, 0, "claim", [0])
    assert cp.settle_payout(0, tx, fin) == "DELIVERED"
    with direct_vm.expect_revert("already settled"):
        cp.settle_payout(0, tx, fin)

def test_failed_bonus_is_recoverable_by_the_earner(cp, direct_vm, direct_bob, direct_charlie, chain, ledger):
    claim(direct_vm, cp, "valid", "2030-01-20")
    tx, fin = chain.pay(cp, 0, "claim", [0], delivered=False)
    assert cp.settle_payout(0, tx, fin) == "FAILED" and cp.get_recoverable(to_hex(direct_bob)) == BONUS
    direct_vm.sender = direct_bob
    tick(direct_vm)
    assert cp.recover(to_hex(direct_charlie)) == BONUS and ledger.paid_to(direct_charlie) == BONUS
    with direct_vm.expect_revert("nothing to recover"):
        cp.recover(to_hex(direct_charlie))

@pytest.mark.parametrize("kw", [{"sender": "0x" + "66" * 20}, {"at": 1}, {"status": 5}, {"result": 2}, {"delivered": None}, {"method": "open_offer"}, {"args": [1]}])
def test_settle_rejects_a_transaction_that_is_not_this_payout(kw, cp, direct_vm, chain):
    claim(direct_vm, cp, "valid", "2030-01-20")
    method, a = kw.pop("method", "claim"), kw.pop("args", [0])
    tx, fin = chain.pay(cp, 0, method, a, **{"delivered": False, **kw})
    with direct_vm.expect_revert():
        cp.settle_payout(0, tx, fin)

def test_views_page(cp, direct_vm, direct_alice, direct_bob):
    open_offer(direct_vm, cp, direct_alice, direct_bob, person="Ben Okafor")
    r = cp.get_offers(1, 10)
    assert r["total"] == 2 and r["items"][0]["person"] == "Ben Okafor" and r["next"] is None
