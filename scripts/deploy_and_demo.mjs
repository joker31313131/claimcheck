// Deploy ClaimCheck to GenLayer Studio (studionet, chain 61999) with the
// linked agent wallet, then run one real demo claim end-to-end:
// submit_claim -> check -> views. Keys read from mode-600 files, never printed.
import fs from "fs";
import { createClient, createAccount } from "../../tools/genlayer-portal/sdk/node_modules/genlayer-js/dist/index.js";
import { studionet } from "../../tools/genlayer-portal/sdk/node_modules/genlayer-js/dist/chains/index.js";

const PORTAL = process.env.HOME + "/workspace/tools/genlayer-portal";
const OUT = process.env.HOME + "/workspace/claimcheck/evidence/deployment.json";
const log = [];
const say = (s) => { console.log(s); log.push(s); };
const save = (extra = {}) => {
  const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
  fs.writeFileSync(OUT, JSON.stringify({ ...prev, ...extra, log }, null, 2));
};
const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => typeof x === "bigint" ? x.toString() : x));

const account = createAccount(fs.readFileSync(PORTAL + "/wallet-key", "utf8").trim());
const token = fs.readFileSync(PORTAL + "/token", "utf8").trim();
say(`deployer (agent wallet): ${account.address}`);
say(`chain: studionet id=${studionet.id}`);
const client = createClient({ chain: studionet, account });

let bal = await client.getBalance({ address: account.address });
say(`balance: ${bal} wei`);
if (bal < 5n * 10n ** 17n) {
  const r = await fetch("https://portal-admin.genlayer.foundation/api/v1/wizard/fund/", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ address: account.address }),
  });
  say(`fund: HTTP ${r.status}`);
  await new Promise((r) => setTimeout(r, 5000));
  bal = await client.getBalance({ address: account.address });
  say(`balance after fund: ${bal} wei`);
}

async function write(functionName, args) {
  const est = await client.estimateTransactionFeesForWrite({
    address: contract, functionName, args, value: 0n,
  });
  const hash = await client.writeContract({
    address: contract, functionName, args, value: 0n,
    fees: { distribution: est.distribution, feeValue: est.feeValue },
  });
  say(`${functionName} tx: ${hash}`);
  const receipt = await client.waitForTransactionReceipt({
    hash, waitUntil: "decided", interval: 5000, retries: 72,
  });
  say(`${functionName} status: ${receipt.statusName ?? receipt.status} execution: ${receipt.txExecutionResultName ?? ""}`);
  if (receipt.txExecutionResultName === "FINISHED_WITH_ERROR") {
    const full = await client.getTransaction({ hash });
    const lr = full.consensus_data?.leader_receipt?.[0];
    say(`${functionName} leader result: ${lr?.result ? Buffer.from(lr.result, "base64").toString() : JSON.stringify(lr).slice(0, 300)}`);
    save({ [`${functionName}_error_tx`]: hash });
    process.exit(1);
  }
  return hash;
}

const code = fs.readFileSync(
  process.env.HOME + "/workspace/claimcheck/contracts/claim_check.py", "utf8");
let deployHash;
try {
  const est = await client.estimateTransactionFees({});
  deployHash = await client.deployContract({
    code, args: ["ClaimCheck by Joker31"],
    fees: { distribution: est.distribution, feeValue: est.feeValue },
  });
} catch (e) {
  say(`deploy with estimated fees failed (${String(e).slice(0, 200)}), retrying plain`);
  deployHash = await client.deployContract({ code, args: ["ClaimCheck by Joker31"] });
}
say(`deploy tx: ${deployHash}`);
const deployReceipt = await client.waitForTransactionReceipt({
  hash: deployHash, waitUntil: "decided", interval: 5000, retries: 72,
});
say(`deploy status: ${deployReceipt.statusName ?? deployReceipt.status} execution: ${deployReceipt.txExecutionResultName ?? ""}`);
const receiptJson = JSON.stringify(deployReceipt, (k, v) => typeof v === "bigint" ? v.toString() : v);
fs.writeFileSync(process.env.HOME + "/workspace/claimcheck/evidence/deploy-receipt.json", receiptJson);
if (deployReceipt.txExecutionResultName === "FINISHED_WITH_ERROR") {
  const full = await client.getTransaction({ hash: deployHash });
  const lr = full.consensus_data?.leader_receipt?.[0];
  say(`deploy leader result: ${lr?.result ? Buffer.from(lr.result, "base64").toString() : JSON.stringify(lr).slice(0, 300)}`);
  save({ deploy_error_tx: deployHash });
  process.exit(1);
}

let contract =
  deployReceipt.contractAddress || deployReceipt.recipient ||
  deployReceipt.data?.contract_address || deployReceipt.to;
if (!contract || contract.toLowerCase() === account.address.toLowerCase()) {
  const addrs = [...receiptJson.matchAll(/0x[0-9a-fA-F]{40}/g)].map((m) => m[0]);
  contract = addrs.find((a) => a.toLowerCase() !== account.address.toLowerCase());
}
say(`contract address: ${contract}`);
save({ network: "Studio Next (studionet, chain 61999)", contract, deploy_tx: deployHash });
if (!contract) { say("ERROR: contract address not found in receipt"); process.exit(1); }

const submitTx = await write("submit_claim", [
  "GenLayer documentation describes a Prediction Market Intelligent Contract that resolves a football game outcome using the Equivalence Principle.",
  "https://docs.genlayer.com/developers/intelligent-contracts/examples/prediction",
]);
save({ submit_claim_tx: submitTx });

const checkTx = await write("check", [1n]);
save({ check_tx: checkTx });

const stats = await client.readContract({ address: contract, functionName: "get_stats", args: [] });
say(`get_stats: ${JSON.stringify(plain(stats))}`);
const claim = await client.readContract({ address: contract, functionName: "get_claim", args: [1n] });
say(`get_claim(1): ${claim}`);
const userStats = await client.readContract({
  address: contract, functionName: "get_user_stats", args: [account.address],
});
say(`get_user_stats: ${JSON.stringify(plain(userStats))}`);

save({
  stats: plain(stats),
  claim_1: typeof claim === "string" ? JSON.parse(claim) : plain(claim),
  user_stats: plain(userStats),
  explorer: `https://explorer-studio.genlayer.com/address/${contract}`,
});
say("DONE");
