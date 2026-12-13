# ClaimCheck — on-chain fact-checking on GenLayer

Submit a claim + a public evidence URL. GenLayer validators fetch the
evidence live inside a non-deterministic block and judge whether it
supports or refutes the claim. Verdict (SUPPORTED / REFUTED /
UNVERIFIABLE), confidence and reason are recorded on-chain after
Equivalence Principle consensus.

## Why GenLayer

Fact-checking needs judgment over live web evidence — exactly what
Intelligent Contracts do. No oracle can return "this page supports
that claim"; validators running LLMs under consensus can.

## Contract

`contracts/claim_check.py` (Python Intelligent Contract)

- `submit_claim(claim, evidence_url) -> id` — immutable once submitted
- `check(claim_id) -> verdict` — nondet web fetch + LLM judge, once per claim
- `get_claim(id)`, `get_stats()`, `get_user_stats(address)` — views
- Per-submitter counters: submitted / supported / refuted

## Live demo (Studio testnet, chain 61999)

- Contract: `0x8a4FeBB1aE62BbD838a1BbEE6d49704Dd94bbB4e`
- Deploy tx: `0x274d56130812e2c0730f2f297dce96e9f3fe106e90b9e6641c9992b7df7b61d5`
- Demo claim #1: GenLayer docs describe a Prediction Market contract
  resolving a football outcome via the Equivalence Principle
  → **SUPPORTED, confidence 100**
- Check tx: `0x03fcbccc0321fae04eda7fb7d6ba6b7f9bddc4abb588e868441caa15f1c552a0`
- Explorer: https://explorer-studio.genlayer.com/address/0x8a4FeBB1aE62BbD838a1BbEE6d49704Dd94bbB4e

## Run it

```
node scripts/deploy_and_demo.mjs
```

Deploys a fresh contract and runs one claim end-to-end. Keys are read
from mode-600 files outside this repo and never printed.

## Frontend

`web/index.html` — static page explaining the flow with the real demo
verdict (labeled as static demo data).
