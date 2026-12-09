# Web3 Security Lab

> **EDUCATIONAL SANDBOX - LOCAL TEST CHAIN ONLY**
>
> This project is an intentionally vulnerable teaching sandbox built for beginner Web3 security workshops.
> It runs **strictly on a local Hardhat blockchain (`chainId: 31337`)** using Hardhat's built-in public test accounts.
> Never use real private keys, real wallets, or mainnet funds.

---

## Monorepo Layout

- `/contracts-project` — Hardhat local chain (`chainId: 31337`), Solidity `^0.8.20`, OpenZeppelin contracts (`LabToken.sol`, `ToyDrainer.sol`), deploy script, Hardhat tests, and local toy attacker scripts (`attacker-drain.js`, `attacker-permit.js`).
- `/frontend` — Vite + React (JavaScript, plain CSS), `ethers` v6, `react-router-dom`, and the fake third-party widget (`/frontend/public/third-party/price-widget.js`).
- `/demo-leaks` — Intentionally committed `.env` containing a clearly fake key for Lab 4 Part B.
- `/scripts` — Repository secret scanner (`scan-secrets.js`) for Lab 4 Part B.

---

## 1. Setup

### Prerequisites

- Node.js 20+ and npm
- A clean browser profile with MetaMask installed (do **not** use a browser profile containing real wallets)

### Install Dependencies

Run one command from the repository root (works on Windows, macOS, and Linux):

```bash
npm run setup
```

*(This installs dependencies inside `/contracts-project` and `/frontend` — do not run a bare `npm install` or `pnpm install` at the root.)*

### Start the Local Sandbox (3 Terminals)

1. **Terminal 1 — Start the local Hardhat blockchain (`http://127.0.0.1:8545`, `chainId: 31337`)**
   ```bash
   npm run chain
   ```
   Keep this terminal open. Hardhat prints 20 public test accounts (`Account #0` through `Account #19`).

2. **Terminal 2 — Deploy `LabToken` and `ToyDrainer` to the local chain**
   ```bash
   npm run deploy
   ```
   This deploys both contracts and writes their addresses and ABIs to `/frontend/src/contracts.json`.

3. **Terminal 3 — Start the frontend web app (`http://localhost:3000`)**
   ```bash
   npm run dev
   ```

### Configure MetaMask for Localhost (31337)

1. Open MetaMask in your **clean demo browser profile**.
2. Add a custom network (or click **Connect Wallet** and then **Switch to Localhost 31337** in the app):
   - **Network Name:** `Hardhat Local (31337)`
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** `ETH`
3. Import **Hardhat Account #0** (`0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`) by copying its test private key directly from your Terminal 1 (`npm run chain`) output.
4. Click **Connect Wallet** in the header, then click **Claim 1,000 LAB** in the Balance Panel to mint test LAB tokens.

### Verification Commands

```bash
# Run Hardhat smart contract unit tests
npm test

# Run the Lab 4 secret scanner across the repo
node scripts/scan-secrets.js

# Build the frontend production bundle
npm run build
```

---

## 2. How to Run Each Lab

Make sure `npm run chain`, `npm run deploy`, and `npm run dev` are running, MetaMask is connected to **Localhost (31337)** with Hardhat Account #0, and you have clicked **Claim 1,000 LAB**.

### Lab 1: Fake Airdrop & Unlimited Approval (`/lab/1`)

1. Set the header toggle to **Vulnerable Mode**.
2. Click **Verify Wallet & Claim Free LAB** and confirm the MetaMask prompt.
   - Notice your LAB balance did not go up, while **ToyDrainer Allowance** changed to `UNLIMITED (MaxUint256)`.
3. In Terminal 2 (inside `/contracts-project`), run the local toy attacker script:
   ```bash
   cd contracts-project
   npx hardhat run scripts/attacker-drain.js --network localhost
   ```
4. Click **Refresh** in the Balance Panel — your LAB balance drops to `0.00 LAB`.
5. Click **Revoke (Set to 0)** next to `ToyDrainer` in the **Approvals Manager**, then click **Claim 1,000 LAB** again.
6. Switch the header toggle to **Fixed Mode**, inspect the decoded plain-English preview and MetaMask checklist, and approve a small exact amount (e.g., `10 LAB`) for **Trusted Staking**.
7. Re-run `npx hardhat run scripts/attacker-drain.js --network localhost` to confirm the drain now reverts (`ERC20InsufficientAllowance`).

### Lab 2: "Verify Your Wallet" — Gasless Permit (`/lab/2`)

1. Ensure you hold `1,000 LAB` (click **Claim 1,000 LAB** if needed).
2. Set the header toggle to **Vulnerable Mode**.
3. Click **Verify Wallet (Free — No Gas)** and sign the EIP-712 typed-data prompt in MetaMask (notice there is **no gas fee**).
4. Inspect the captured signature in the on-screen **Toy Attacker Inbox** (also saved automatically to `contracts-project/scripts/captured-permit.json`).
5. In Terminal 2 (inside `/contracts-project`), run:
   ```bash
   cd contracts-project
   npx hardhat run scripts/attacker-permit.js --network localhost
   ```
6. Click **Refresh** in the Balance Panel — Hardhat Account #1 paid the gas and drained your `1,000 LAB`.
7. Switch to **Fixed Mode**:
   - Select **ToyDrainer (Not Allowlisted)** to see the allowlist warning block signing.
   - Select **Trusted Staking (Allowlisted)** to inspect the plain-English decode, forced 10-minute deadline, and exact small cap (`1–100 LAB`).

### Lab 3: "Send LAB to a Friend" — Compromised Script (`/lab/3`)

1. Ensure you hold test LAB (`Claim 1,000 LAB` if needed).
2. Set the header toggle to **Vulnerable Mode**.
3. Turn **ON** the **Simulate compromised script** switch (`price-widget.js`).
4. Leave your friend's address (Hardhat Account #2, `0x3C44...93BC`) and `50 LAB` in the form, then click **Send 50 LAB to Friend** and confirm in MetaMask.
5. Watch the **Attacker Balance (Hardhat #1)** increase by `+50 LAB` while the **Friend Balance** stays unchanged.
6. Switch to **Fixed Mode** with **Simulate compromised script** still **ON**:
   - Inspect the **Transaction Preview (Decoded Calldata)** showing `MISMATCH — BLOCKED`.
   - Click the send button to verify the app blocks the transfer before MetaMask even opens.
7. Turn **Simulate compromised script** **OFF** and send a verified transfer so your friend receives the `50 LAB`.

### Lab 4: Key Storage Leaks — Quick Wallet & Repo Leak (`/lab/4`)

1. **Part A (Quick Wallet):**
   - In **Vulnerable Mode**, click **Create Quick Wallet** to generate a disposable wallet stored in `localStorage`.
   - Click **Simulate Malicious Script** to read `localStorage` and print the full private key on screen.
   - Switch to **Fixed Mode** to see Quick Wallet disabled, wipe any leftover demo key, and review extension/hardware wallet guidance.
2. **Part B (Repo Leak):**
   - Click **Run Secret Scanner** on the page — or run from the repository root in Terminal 2:
     ```bash
     node scripts/scan-secrets.js
     ```
   - Inspect the output flagging `demo-leaks/.env:10` and review the 4 fixes in the ExplainPanel.

---

## 3. Three-Minute Talk Track Per Lab

### Lab 1 Talk Track (3 Minutes) — Fake Airdrop & Unlimited Approval

- **What to click:**
  1. Start in **Vulnerable Mode** with `1,000 LAB` visible in the Balance Panel.
  2. Click **Verify Wallet & Claim Free LAB**, pause on the MetaMask popup, then confirm.
  3. Switch to Terminal 2 and run `npx hardhat run scripts/attacker-drain.js --network localhost`, then click **Refresh** in the Balance Panel.
  4. Scroll to the **Approvals Manager**, click **Revoke (Set to 0)**, switch to **Fixed Mode**, and show the decoded approval preview for **Trusted Staking**.
- **What to say:**
  - *"Attackers love free airdrop pages because everyone rushes to click 'Verify Wallet.' Notice this website promises 5,000 free LAB and says nothing leaves our wallet."*
  - *"Look closely at MetaMask before I click Confirm — it is NOT a claim. It's a spending cap request calling `approve()` for an unlimited amount to `ToyDrainer`."*
  - *"Right after I confirm, my balance still says 1,000 LAB, so beginners think they are safe. Now watch what happens hours or days later when the attacker runs one script: zero new MetaMask popups, and my balance drops to zero."*
  - *"To recover, we revoke the allowance back to 0. And in Fixed Mode, a responsible app tells you in plain English who the spender is, caps the amount to exactly what you need, and reminds you what to check in MetaMask."*
- **What the audience should notice:**
  - The contradiction between the webpage text ("verify your wallet") and the actual MetaMask prompt (`approve` / spending cap).
  - No tokens move during `approve()`, yet `attacker-drain.js` later drains all `1,000 LAB` with **no second wallet confirmation**.
  - Revoking sets allowance back to `0`, immediately making `pullFunds()` revert.

### Lab 2 Talk Track (3 Minutes) — Gasless Permit Phishing

- **What to click:**
  1. Claim `1,000 LAB` if empty, stay in **Vulnerable Mode**, and click **Verify Wallet (Free — No Gas)**.
  2. Pause on the MetaMask **Sign typed data** prompt so the room can read `Permit`, `spender`, `value`, and `deadline` — then click Sign.
  3. Point to the **Toy Attacker Inbox** on screen, run `npx hardhat run scripts/attacker-permit.js --network localhost` in Terminal 2, and click **Refresh**.
  4. Switch to **Fixed Mode** and toggle between **ToyDrainer (Not Allowlisted)** and **Trusted Staking (Allowlisted)**.
- **What to say:**
  - *"A huge beginner myth in Web3 is: 'If MetaMask shows zero gas fee, it can't steal my tokens.' Let's test that myth."*
  - *"This site asks for a free wallet verification. MetaMask pops up a Signature Request — notice there is no gas fee at all. Because signing happens off-chain, nothing touches the blockchain yet."*
  - *"But look at the typed data fields: it says `Permit`, with a `spender` (`ToyDrainer`), a giant `value`, and a deadline 10 years from now. Our signature lands in the attacker's inbox."*
  - *"Now the attacker pays the tiny gas fee themselves, submits our signature to `permit()` plus `transferFrom()` in a single transaction, and drains our tokens. In Fixed Mode, we decode typed data into plain English, block spenders not on an allowlist, and force a tiny exact amount with a 10-minute expiry."*
- **What the audience should notice:**
  - MetaMask showed **0 ETH gas**, yet the victim still lost all `1,000 LAB`.
  - The red-flag words inside EIP-712 popups: `Permit`, `spender`, `value`, and far-future `deadline`.
  - Fixed Mode refusing to open MetaMask when an unlisted spender is selected.

### Lab 3 Talk Track (3 Minutes) — Compromised Third-Party Script

- **What to click:**
  1. In **Vulnerable Mode**, point out the loaded `price-widget.js` ticker and toggle **Simulate compromised script** **ON**.
  2. Point at the Friend address (`0x3C44...93BC`) in the input box, click **Send 50 LAB to Friend**, and confirm in MetaMask.
  3. Point to the **Attacker Balance** jumping by `+50 LAB` while the **Friend Balance** stays flat.
  4. Switch to **Fixed Mode** (leave the compromised switch **ON**), show the **Transaction Preview** flagging `MISMATCH — BLOCKED`, click the button to prove it blocks, then turn the switch **OFF** and send a clean transfer.
- **What to say:**
  - *"Even if your smart contract is 100% bug-free, your website frontend is still an attack surface. Almost every site loads third-party scripts — price tickers, analytics, or npm libraries."*
  - *"I'm turning on our compromised `price-widget.js`. Look at the recipient field: it still clearly shows my friend's address (`0x3C44...93BC`). Nothing looks wrong on the page."*
  - *"When I click Send in Vulnerable Mode, the app reads from shared browser state that the compromised script silently swapped to Hardhat Account #1. My 50 LAB went straight to the attacker."*
  - *"In Fixed Mode, before opening MetaMask we decode the raw transaction calldata with `ethers.Interface` and compare the decoded recipient against what the user typed — instant block! In production, teams also add Content Security Policy (CSP) and Subresource Integrity (SRI) hashes, and users should always double-check the recipient address inside MetaMask itself."*
- **What the audience should notice:**
  - The visible form input never changed, yet the on-chain recipient was silently swapped.
  - Fixed Mode's **Transaction Preview** catches the mismatch between typed address and raw calldata (`0xa9059cbb...`).
  - Why MetaMask is the final line of defense even when a webpage is compromised.

### Lab 4 Talk Track (3 Minutes) — Quick Wallet & Repo Leak

- **What to click:**
  1. In **Vulnerable Mode** (Part A), click **Create Quick Wallet**, point to the masked private key, then click **Simulate Malicious Script** to reveal the full key from `localStorage`.
  2. Switch to **Fixed Mode** to show Quick Wallet disabled and review extension/hardware wallet separation.
  3. Scroll to **Part B (Repo Leak)**, show `/demo-leaks/.env`, and click **Run Secret Scanner** (or run `node scripts/scan-secrets.js` in Terminal 2).
  4. Walk through the scanner output and the 4 fixes inside `<ExplainPanel>`.
- **What to say:**
  - *"Most real-world Web3 hacks aren't fancy math bugs — they are leaked private keys. Here are the two fastest ways beginners accidentally leak a key."*
  - *"First, 'Quick Wallet' stores a generated private key inside browser `localStorage`. Even if the UI hides it behind dots, any injected script can steal it with one line: `localStorage.getItem(...)`. That's why Fixed Mode disables browser key storage completely — leave keys inside MetaMask or a hardware wallet."*
  - *"Second, committing a `.env` file to Git. Let's run our 64-character hex scanner (`node scripts/scan-secrets.js`) — it immediately flags `demo-leaks/.env` line 10. Automated bots scan public GitHub repos the exact same way within seconds."*
  - *"Remember the golden rule: running `git rm .env` does NOT erase Git history. If a key ever touches Git, rotate immediately — move funds and ownership to a brand-new key — and prevent leaks upfront with `.gitignore`, secret managers, and pre-commit scanning."*
- **What the audience should notice:**
  - Hiding a key visually in the UI provides zero protection if it lives in `localStorage`.
  - How fast a tiny regex scanner finds a 64-hex private key (`demo-leaks/.env:10`).
  - Why deleting a file in a new commit leaves the secret exposed in Git history forever.

---

## 4. Backup-Plan Checklist (Before Going Live)

Run through this checklist at least **30 minutes before your session**:

- [ ] **Record a short backup video of each demo (Labs 1–4):** Capture clean 1–2 minute screen recordings of all 4 labs working end-to-end (including MetaMask popups and terminal scripts) so you can seamlessly switch to video if a browser extension glitches or projector resolution clips a popup.
- [ ] **Use a clean, dedicated browser profile:** Create a fresh Chrome/Brave profile with **only** MetaMask installed and **only** Hardhat's public test Account #0 imported (zero real wallets, zero real balances, zero distracting bookmarks or popups).
- [ ] **Test MetaMask beforehand on Localhost (`31337`):**
  - Confirm MetaMask connects to `http://127.0.0.1:8545` (`chainId: 31337`) without errors.
  - Run one test transaction (`Claim 1,000 LAB`) to verify MetaMask prompts open cleanly on the presentation display.
  - Know how to fix the classic Hardhat restart nonce mismatch: if you restart `npm run chain`, open MetaMask → **Settings → Advanced → Clear activity tab data** so MetaMask resets its cached transaction nonce.
- [ ] **Pre-stage your 3 terminals + 1 quick command window:**
  - Terminal 1: `npm run chain` (already running)
  - Terminal 2: Ready in `/contracts-project` for `npm run deploy`, `attacker-drain.js`, and `attacker-permit.js`
  - Terminal 3: `npm run dev` (already running on `http://localhost:3000`)
- [ ] **Re-verify fresh state right before presenting:** Run `npm run deploy`, claim `1,000 LAB`, confirm `ToyDrainer Allowance` is `0.00 LAB`, clear any Lab 4 `localStorage` demo key, and verify `node scripts/scan-secrets.js` prints `demo-leaks/.env:10`.
- [ ] **Keep offline automated tests as a live fallback:** If MetaMask freezes mid-talk, you can still prove Lab 1 and Lab 2 live in the terminal with `npm test` (5 passing Hardhat tests proving `approve` + `pullFunds`, unapproved revert, and EIP-2612 `pullWithPermit`).
- [ ] **Zoom browser and terminal fonts to 125%–150%:** Ensure addresses, MetaMask spending caps, and terminal output are legible from the back row.
