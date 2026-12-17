// Asserts which CertPay app controls appear per offer state and time, and that GEN amounts are exact
// (run: node app/check-actions.mjs app/index.html).
import { readFileSync } from "node:fs";
const html = readFileSync(process.argv[2], "utf8");
const js = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
const body = js.slice(js.indexOf("function actions"), js.indexOf("async function show"));
const gl = readFileSync(new URL("./gl.js", import.meta.url), "utf8");
const pick = (name) => gl.slice(gl.indexOf(`export const ${name} =`), gl.indexOf("\n};\n", gl.indexOf(`export const ${name} =`)) + 3).replace("export ", "");
const { gen, toWei } = new Function(`${pick("gen")}\n${pick("toWei")}\nreturn { gen, toWei };`)();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const line = (name) => js.match(new RegExp(`const ${name} = .*;`))[0];
const make = new Function("esc", "gen", "B", "me", `const when = (t) => String(t); ${line("shown")} ${body}; return { actions, ruling };`);
const DUE = 2000, P = 10n ** 15n;
const of = { id: 0, status: "OPEN", answer: "", issued: "", quote: "", reason: "", page_hash: "", bonus: P, deadline: DUE };
const run = (me, o = {}, now = 10, recov = 0n) => make(esc, gen, BigInt, me).actions({ ...of, ...o }, recov, now);
const has = (s, f) => s.includes(`data-form="${f}"`);
const check = (name, ok) => { console.log(ok ? "ok  " : "FAIL", name); if (!ok) process.exitCode = 1; };

check("no wallet: prompt only", run(null).includes("Connect a wallet") && !run(null).includes("form"));
check("claim only while open", has(run("0xA"), "claim") && !has(run("0xA", { status: "PAID" }), "claim") && !has(run("0xA", { status: "REFUNDED" }), "claim"));
check("after the deadline the claim is a last reading", run("0xA", {}, DUE).includes("Read once more") && !run("0xA", {}, 10).includes("Read once more"));
check("recover only with a failed transfer", has(run("0xX", {}, 10, 5n), "recover") && !run("0xX", {}, 10, 0n).includes("recover"));
const r = make(esc, gen, BigInt, "0xX").ruling;
check("ruling: paid shows the issue date and escaped quote", ((h) => h.includes("issued 2026-12-07") && h.includes("&lt;b&gt;") && !h.includes("<b>Ana"))(r({ ...of, status: "PAID", answer: "valid", issued: "2026-12-07", quote: "<b>Ana", page_hash: "ab" })));
check("ruling: refund names the answer; pending shows the last reason", r({ ...of, status: "REFUNDED", answer: "revoked", quote: "revoked", page_hash: "ab" }).includes("revoked: refunded") && r({ ...of, reason: "exam booked" }).includes("exam booked") && r(of) === "");
const paid = { ...of, status: "PAID", answer: "valid", issued: "2026-12-07", quote: "x", page_hash: "ab" };
check("ruling: delivered only once the payout settles DELIVERED", r(paid, { status: "DELIVERED" }).includes("Delivered to the earner") && r(paid, { status: "FAILED" }).includes("the earner can recover it") && !r(paid, { status: "FAILED" }).includes("Delivered") && r(paid, { status: "SENT" }).includes("not settled yet") && r(paid).includes("not settled yet") && r({ ...paid, status: "REFUNDED", answer: "revoked" }, { status: "FAILED" }).includes("the sponsor can recover it"));
check("exact amounts", gen(10n ** 14n) === "0.0001" && toWei("0.009007199254740993") === 9007199254740993n);
