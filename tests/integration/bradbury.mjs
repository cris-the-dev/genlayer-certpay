// End-to-end on Testnet Bradbury (Phase 3), on the packed code that is deployed:
//
//   python deploy/shrink.py contracts/cert_pay.py build/cert_pay.py --pack
//   npm i genlayer-js@2.1.0
//   GL_PK0=0x... GL_PK1=0x... GL_PK2=0x... SWAP="ssh ..." node tests/integration/bradbury.mjs build/cert_pay.py [contract]
//
// GL_PK0 deploys with one approved host, the one serving evidence/ (EVIDENCE), and sponsors two
// offers: Ana Torres (bonus to GL_PK1) and Ben Okafor (bonus to GL_PK2), both for the Northgate
// Certified Cloud Architect, whose verification pages show no credential yet. A claim before the
// results changes nothing. `SWAP` is a shell command that publishes the issuer's update mid-run: Ana's
// credential issued today and active, Ben's revoked. Ana's claim pays her bonus with the line naming
// her quoted and the page pinned; Ben's refunds the sponsor. An unapproved host, a page that already
// shows a credential (Carl Weiss), a non-owner approving a host and a second claim are refused.
// Dana Reyes's offer has a deadline minutes after opening; after it passes, the issuer shows her
// credential valid, dated today but at a time after the deadline: the sponsor is refunded. The issued
// pages are templates (__DAY__, __TIME__): the run fills them with today's UTC date and times into OUT,
// and SWAP publishes OUT/<name>.html over <name>.html. Eve Park's offer opens on a pending page; the issuer
// then shows her credential valid with a time earlier that same UTC day, before the offer opened: a claim
// before the deadline refunds the sponsor. Every payout settles DELIVERED.
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createAccount, createClient, MessageType, encodeExternalMessageFeeParams } from "genlayer-js";
import { testnetBradbury } from "genlayer-js/chains";

const PRICE = 10n ** 14n;
const EVIDENCE = process.env.EVIDENCE ?? "https://certpay.cristhedev.com/evidence/";
const HOST = new URL(EVIDENCE).host, ARGS = [new Map([[HOST, "Northgate Cloud Academy credential registry (evidence pages)"]])];
const ANA = EVIDENCE + "ana-torres.html", BEN = EVIDENCE + "ben-okafor.html", CARL = EVIDENCE + "carl-weiss.html", DANA = EVIDENCE + "dana-reyes.html", EVE = EVIDENCE + "eve-park.html";
const OUT = process.env.OUT ?? tmpdir() + "/certpay-pages";
const hm = (t) => new Date(t * 1000).toISOString().slice(11, 16);
// Fill a template from evidence/ with today's UTC date and `time`, then publish it over `name`.html.
function publish(name, from, time) {
  mkdirSync(OUT, { recursive: true });
  const day = new Date().toISOString().slice(0, 10);
  writeFileSync(`${OUT}/${name}.html`, readFileSync(new URL(`../../evidence/${from}.html`, import.meta.url), "utf8").replaceAll("__DAY__", day).replaceAll("__TIME__", time));
  execSync(`${process.env.SWAP} ${OUT}/${name}.html ${name}.html`, { stdio: "inherit" });
}
const CERT = "Northgate Certified Cloud Architect";
const CONSENSUS_MAIN = testnetBradbury.consensusMainContract.address.toLowerCase();
const T_FINALIZED = "0x24196ec40f90671b7144e716978686b4f3c7d6b00b23da3971ef2b52af27d87f";
const PAYOUT_GAS = 100000n, PAYOUT_GAS_PRICE = 1000000000n;
// Bradbury Phase 3: writes and fee estimates go to the chain RPC (the preset default), which serves no
// gen_* methods; reads, receipts and logs go to the public full node.
const endpoint = "https://rpc.bradbury.genlayer.com";
const a0 = createAccount(process.env.GL_PK0);
const a1 = createAccount(process.env.GL_PK1);
const a2 = createAccount(process.env.GL_PK2);
const c0 = createClient({ chain: testnetBradbury, account: a0 });
const c1 = createClient({ chain: testnetBradbury, account: a1 });
const c2 = createClient({ chain: testnetBradbury, account: a2 });
const rd = createClient({ chain: testnetBradbury, endpoint, account: a0 });
const sha = (t) => createHash("sha256").update(t).digest("hex");
const page = async (url) => sha(Buffer.from(await (await fetch(url)).arrayBuffer()));
const fees = async (c, payee) => {
  const messageAllocations = payee && [{
    messageType: MessageType.External, onAcceptance: false, recipient: payee, budget: PAYOUT_GAS * PAYOUT_GAS_PRICE,
    callKey: "0x" + "00".repeat(32), feeParams: encodeExternalMessageFeeParams({ gasLimit: PAYOUT_GAS, maxGasPrice: PAYOUT_GAS_PRICE }),
  }];
  // A read, so retrying a dropped connection is safe.
  let e;
  for (let i = 0; !e; i++) {
    try { e = await c.estimateTransactionFees(payee ? { messageAllocations } : {}); }
    catch (err) { if (i >= 5 || !/fetch failed|ECONNRESET|timed out|timeout|socket|unknown RPC|base fee/i.test(String(err?.details ?? err?.message) + String(err?.cause?.cause ?? ""))) throw err; await new Promise((r) => setTimeout(r, 10000)); }
  }
  return { distribution: e.distribution, feeValue: e.feeValue, ...(payee && { messageAllocations: e.messageAllocations }) };
};
// The public RPC drops connections now and then; retry the wait, never the write.
async function wait(c, hash, waitUntil = "decided") {
  for (let i = 0; ; i++) {
    try {
      return await rd.waitForTransactionReceipt({ hash, waitUntil, interval: 10000, retries: 360 });
    } catch (e) {
      if (i >= 5 || !/fetch failed|ECONNRESET|timed out|timeout|socket|unknown RPC/i.test(String(e?.details ?? e?.message) + String(e?.cause?.cause ?? ""))) throw e;
      await new Promise((r) => setTimeout(r, 10000));
    }
  }
}
const check = (ok, what) => {
  console.log(ok ? "  ok  " : "  FAIL", what);
  if (!ok) process.exit(1);
};
// A finalized leader timeout (NOT_VOTED) or vote without a majority (NO_MAJORITY) applied nothing, so sending the call again is safe. Bradbury still
// moves the value of such a transaction, and of a reverted one, into the contract, where
// get_accounting shows it as unaccounted.
// A dropped connection while sending: send again only if the account's nonce did not move (nothing went out).
async function send(c, req) {
  for (let i = 0; ; i++) {
    const n = await rpc("eth_getTransactionCount", [c.account.address, "pending"]);
    try { return await c.writeContract(req); }
    catch (e) {
      if (i >= 5 || !/fetch failed|ECONNRESET|timed out|timeout|socket|unknown RPC/i.test(String(e?.details ?? e?.message) + String(e?.cause?.cause ?? ""))) throw e;
      await new Promise((r) => setTimeout(r, 15000));
      if ((await rpc("eth_getTransactionCount", [c.account.address, "pending"])) !== n) throw e;
    }
  }
}
let stray = 0n;
const NONE = new Set(["NO_MAJORITY", "MAJORITY_DISAGREE"]);
async function tx(c, label, functionName, args, { value = 0n, payee } = {}) {
  for (let i = 0; ; i++) {
    const hash = await send(c, { address, functionName, args, value, fees: await fees(c, payee) });
    let r = await wait(c, hash);
    // NOT_VOTED / NO_MAJORITY can be an intermediate round (one such buy later finalized and ran on
    // Bradbury): wait for finality and retry only if it still applied nothing.
    if (r.txExecutionResultName === "NOT_VOTED" || NONE.has(r.resultName)) r = await wait(c, hash, "finalized");
    // NO_MAJORITY / MAJORITY_DISAGREE (e.g. the leader's LLM quoted text not on the page, which no
    // validator accepts): nothing was applied, whatever the leader returned.
    const res = NONE.has(r.resultName) ? r.resultName : r.txExecutionResultName;
    console.log(`${label}: ${hash} ${res}`);
    // Only the attempt that is kept counts: a NOT_VOTED one that is sent again moved nothing.
    if ((res !== "NOT_VOTED" && !NONE.has(res)) || i >= 5) {
      if (res !== "FINISHED_WITH_RETURN") stray += value;
      return { ...r, txExecutionResultName: res, hash };
    }
  }
}
const ok = async (...a) => { const r = await tx(...a); check(r.txExecutionResultName === "FINISHED_WITH_RETURN", `${a[1]} succeeds`); return r; };
// A rejection is a transaction that ran and reverted, never one that was not voted on.
const fails = async (what, ...a) => check((await tx(...a)).txExecutionResultName === "FINISHED_WITH_ERROR", what);
const read = async (functionName, args = []) => {
  let v;
  for (let i = 0; ; i++) {
    try { v = await rd.readContract({ address, functionName, args }); break; }
    catch (e) { if (i >= 5 || !/fetch failed|ECONNRESET|timed out|timeout|socket|unknown RPC/i.test(String(e?.details ?? e?.message) + String(e?.cause?.cause ?? ""))) throw e; await new Promise((r) => setTimeout(r, 10000)); }
  }
  const plain = (x) => (x instanceof Map ? Object.fromEntries([...x].map(([k, y]) => [k, plain(y)])) : Array.isArray(x) ? x.map(plain) : x);
  return plain(v);
};
// RPC nodes behind the edge can lag the one that reported the receipt: re-read until `ok` holds (or give up).
async function settled(fn, args, ok) {
  for (let i = 0; ; i++) {
    const v = await read(fn, args);
    if (ok(v) || i >= 12) return v;
    await new Promise((r) => setTimeout(r, 10000));
  }
}
// Reads only, so retrying a dropped connection is safe.
const rpc = async (method, params) => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json", "user-agent": "certpay-e2e" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
      return (await r.json()).result;
    } catch (e) { if (i >= 5) throw e; await new Promise((r) => setTimeout(r, 10000)); }
  }
};
// The consensus-layer transaction that finalized `hash`: it emits TransactionFinalized(txId).
async function finalizeTx(hash, fromBlock) {
  for (;;) {
    const to = BigInt(await rpc("eth_blockNumber", []));
    for (let b = fromBlock; b <= to; b += 1000n) {
      const end = b + 999n > to ? to : b + 999n;
      const logs = await rpc("eth_getLogs", [{ address: CONSENSUS_MAIN, topics: [T_FINALIZED, hash], fromBlock: "0x" + b.toString(16), toBlock: "0x" + end.toString(16) }]);
      if (logs?.length) return logs[0].transactionHash;
    }
    await new Promise((r) => setTimeout(r, 30000));
  }
}
async function settle(id, paid, fromBlock, again) {
  await wait(c0, paid.hash, "finalized");
  const fin = await finalizeTx(paid.hash, fromBlock);
  console.log(`finalized by ${fin}`);
  await ok(c2, `settle payout ${id}`, "settle_payout", [id, paid.hash, fin]);
  check((await settled("get_payout", [id], (x) => x.status === "DELIVERED")).status === "DELIVERED", `payout ${id} DELIVERED`);
  if (again) await fails("a payout settles once", c2, "settle again", "settle_payout", [id, paid.hash, fin]);
}

let address = process.argv[3];
if (!address) {
  const hash = await c0.deployContract({ code: readFileSync(process.argv[2], "utf8"), args: ARGS, fees: await fees(c0) });
  const r = await wait(c0, hash);
  address = r.txDataDecoded?.contractAddress;
  console.log(`deploy: ${hash} ${r.txExecutionResultName} -> ${address}`);
  check(r.txExecutionResultName === "FINISHED_WITH_RETURN", "deployed");
}
const fromBlock = BigInt(await rpc("eth_blockNumber", []));
stray = BigInt((await read("get_accounting")).unaccounted);
const pid = Number((await read("get_accounting")).payout_count), low = (x) => x?.toLowerCase();
const now = () => Math.floor(Date.now() / 1000), a = (x) => x.address, p = PRICE;
const oid = Number((await read("get_offers", [0, 1])).total);
const flat = async (url) => (await (await fetch(url, { cache: "no-store" })).text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").toLowerCase();
const o = (i, ok) => settled("get_offer", [oid + i], ok);
const due = now() + 30 * 86400;
check(new Date().getUTCHours() >= 1 && new Date().getUTCHours() < 21, "far enough from midnight UTC for same-day times");

check(JSON.stringify(await read("get_sources")).includes(HOST), `${HOST} is the approved host`);
await fails("only the owner approves hosts", c1, "approve a host as a holder", "set_source", ["holder.cristhedev.com", "Holder"]);
await fails("a holder-controlled page is refused", c0, "open on an unapproved host", "open_offer", ["Ana Torres", CERT, ANA.replace(HOST, "holder.cristhedev.com"), a(a1), due], { value: p });
await fails("a page already showing a credential is refused", c0, "open for Carl Weiss (already certified)", "open_offer", ["Carl Weiss", CERT, CARL, a(a1), due], { value: p });
await ok(c0, `open offer ${oid}: Ana Torres, bonus to GL_PK1`, "open_offer", ["Ana Torres", CERT, ANA, a(a1), due], { value: p });
await ok(c0, `open offer ${oid + 1}: Ben Okafor, bonus to GL_PK2`, "open_offer", ["Ben Okafor", CERT, BEN, a(a2), due], { value: p });
check((await o(1, (x) => !!x?.person)).status === "OPEN", "2 offers OPEN");
await ok(c2, "claim Ana's offer before the exam (pending)", "claim", [oid], { payee: a(a1) });
let x = await o(0, (y) => y.reason !== "");
check(x.status === "OPEN", `still open: ${x.reason}`);

console.log("the issuer publishes the results…");
publish("ana-torres", "ana-torres-issued", hm(now() - 60));
publish("ben-okafor", "ben-okafor-revoked", "");
check((await flat(ANA)).includes("status: active") && (await flat(BEN)).includes("revoked"), "Ana issued, Ben revoked");
const w1 = await ok(c2, "claim Ana's offer: credential valid", "claim", [oid], { payee: a(a1) });
x = await o(0, (y) => y.status !== "OPEN");
check(x.status === "PAID" && x.answer === "valid" && x.page_hash === await page(ANA) && (await flat(ANA)).includes(x.quote.toLowerCase()) && x.quote.includes("Ana Torres"),
  `PAID: issued ${x.issued}, page pinned ${x.page_hash.slice(0, 12)}…, quoted: “${x.quote}”`);
await fails("an offer is decided once", c2, "claim Ana's offer again", "claim", [oid], { payee: a(a1) });
const r1 = await ok(c1, "claim Ben's offer: credential revoked", "claim", [oid + 1], { payee: a(a0) });
x = await o(1, (y) => y.status !== "OPEN");
check(x.status === "REFUNDED" && x.answer === "revoked" && (await flat(BEN)).includes(x.quote.toLowerCase()), `REFUNDED to the sponsor: “${x.quote}”`);

const dDue = now() + 1500; // opening can take minutes on Bradbury
await ok(c0, `open offer ${oid + 2}: Dana Reyes, deadline ${new Date(dDue * 1000).toISOString()}`, "open_offer", ["Dana Reyes", CERT, DANA, a(a1), dDue], { value: p });
while (now() < dDue + 120) await new Promise((r) => setTimeout(r, 15000));
publish("dana-reyes", "dana-reyes-issued", hm(dDue + 120));
check((await flat(DANA)).includes(hm(dDue + 120)), `Dana's credential shows ${hm(dDue + 120)} UTC, after the deadline ${hm(dDue)}`);
const r2 = await ok(c2, "claim Dana's offer after the deadline: issued later that same day", "claim", [oid + 2], { payee: a(a0) });
x = await o(2, (y) => y.status !== "OPEN");
check(x.status === "REFUNDED" && x.answer === "valid" && Number(x.issued_at) >= dDue, `REFUNDED to the sponsor: ${x.reason}`);
check((await o(0, (y) => !!y)).issued_at > 0, "Ana's issue time is stored");

const eOpen = await ok(c0, `open offer ${oid + 3}: Eve Park, page pending`, "open_offer", ["Eve Park", CERT, EVE, a(a1), now() + 30 * 86400], { value: p });
const eAt = Number((await o(3, (y) => !!y?.person)).at);
publish("eve-park", "eve-park-issued", hm(eAt - 1800));
check((await flat(EVE)).includes(hm(eAt - 1800)), `Eve's credential shows ${hm(eAt - 1800)} UTC, before the offer opened ${hm(eAt)}`);
const r3 = await ok(c2, "claim Eve's offer before the deadline: issued earlier that same day, before opening", "claim", [oid + 3], { payee: a(a0) });
x = await o(3, (y) => y.status !== "OPEN");
check(x.status === "REFUNDED" && x.answer === "valid" && Number(x.issued_at) < eAt, `REFUNDED to the sponsor: ${x.reason}`);

const pays = [["bonus", p, a(a1)], ["refund", p, a(a0)], ["refund", p, a(a0)], ["refund", p, a(a0)]];
for (const [i, [kind, amount, to]] of pays.entries()) {
  const q = await settled("get_payout", [pid + i], (y) => !!y?.kind);
  check(q.kind === kind && BigInt(q.amount) === amount && low(q.to) === low(to), `payout ${pid + i}: ${kind} ${amount} to ${to.slice(0, 8)}`);
}
for (const [i, t] of [w1, r1, r2, r3].entries()) await settle(pid + i, t, fromBlock, i === 0);
check(BigInt((await read("get_accounting")).unaccounted) === stray, `balance matches what the contract expects to hold (+${stray} from unexecuted or reverted txs)`);
console.log("contract", address, "offers", oid, oid + 1, oid + 2, oid + 3);
