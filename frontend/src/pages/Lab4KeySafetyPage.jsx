import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ethers } from "ethers";
import BalancePanel from "../components/BalancePanel.jsx";
import ExplainPanel from "../components/ExplainPanel.jsx";
import HelpTip from "../components/HelpTip.jsx";
import WeaknessCard from "../components/WeaknessCard.jsx";
import { useSecurityMode } from "../context/SecurityModeContext.jsx";

const STORAGE_KEY_PRIV = "web3_lab_quick_wallet_private_key";
const STORAGE_KEY_ADDR = "web3_lab_quick_wallet_address";

// Default output from our file checker script
const DEFAULT_SCAN_OUTPUT = `=== Web3 Security Lab: Secret Scanner (64-char hex check) ===

Found 1 potential secret(s):

  [ALERT] demo-leaks/.env:10  ->  0xdeadbeef...adbeef (64-char hex)

TIP: Never commit private keys or .env files. Rotate any leaked key immediately.`;

/**
 * Lab 4: Keeping your wallet's secret password safe.
 * Part A: Saving a secret password in the browser's memory (unsafe) vs using a real wallet app.
 * Part B: Leaving a secret password inside a shared project file.
 */
export default function Lab4KeySafetyPage() {
  const { isVulnerable } = useSecurityMode();

  // Part A state
  const [quickAddress, setQuickAddress] = useState("");
  const [hasStoredKey, setHasStoredKey] = useState(false);
  const [stolenKeyResult, setStolenKeyResult] = useState(null);
  const [partAMessage, setPartAMessage] = useState("");

  // Part B state
  const [scanOutput, setScanOutput] = useState(DEFAULT_SCAN_OUTPUT);
  const [isScanning, setIsScanning] = useState(false);
  const [scanCount, setScanCount] = useState(1);

  // Sync whether a practice wallet password is saved in the browser's memory
  useEffect(() => {
    const savedKey = localStorage.getItem(STORAGE_KEY_PRIV);
    const savedAddr = localStorage.getItem(STORAGE_KEY_ADDR);
    setHasStoredKey(Boolean(savedKey));
    setQuickAddress(savedAddr || "");
    setStolenKeyResult(null);
    setPartAMessage("");
  }, [isVulnerable]);

  // VULNERABLE: Creates a practice wallet and saves its secret password in the browser's memory.
  function handleCreateQuickWallet() {
    const randomWallet = ethers.Wallet.createRandom();

    // VULNERABLE: Saving a secret password in localStorage lets any code on this page read it.
    localStorage.setItem(STORAGE_KEY_PRIV, randomWallet.privateKey);
    localStorage.setItem(STORAGE_KEY_ADDR, randomWallet.address);

    setQuickAddress(randomWallet.address);
    setHasStoredKey(true);
    setStolenKeyResult(null);
    setPartAMessage(
      "Made a fake practice wallet and saved its secret password in the browser's memory."
    );
  }

  // Shows how sneaky code on the same page can read the browser's memory in one step
  function handleSimulateMaliciousScript() {
    const leakedPrivateKey = localStorage.getItem(STORAGE_KEY_PRIV);
    const leakedAddress = localStorage.getItem(STORAGE_KEY_ADDR);

    if (!leakedPrivateKey) {
      setStolenKeyResult({
        found: false,
        message:
          'Nothing found yet. Click "Make a quick wallet" first, then try again.',
      });
      return;
    }

    setStolenKeyResult({
      found: true,
      address: leakedAddress || "Unknown",
      privateKey: leakedPrivateKey,
    });
  }

  function handleClearQuickWallet() {
    localStorage.removeItem(STORAGE_KEY_PRIV);
    localStorage.removeItem(STORAGE_KEY_ADDR);
    setQuickAddress("");
    setHasStoredKey(false);
    setStolenKeyResult(null);
    setPartAMessage("Deleted the fake password from the browser's memory.");
  }

  // Calls our local file checker to search for leaked wallet passwords
  async function handleRunSecretScanner() {
    setIsScanning(true);
    try {
      const res = await fetch("/api/local-scan-secrets");
      if (res.ok) {
        const data = await res.json();
        setScanOutput(data.report || DEFAULT_SCAN_OUTPUT);
        setScanCount(data.findings?.length ?? 0);
      } else {
        setScanOutput(DEFAULT_SCAN_OUTPUT);
        setScanCount(1);
      }
    } catch {
      setScanOutput(DEFAULT_SCAN_OUTPUT);
      setScanCount(1);
    } finally {
      setIsScanning(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="hero-section">
        <Link to="/" className="back-link">
          &larr; Back to Home
        </Link>
        <h1 className="page-title">
          Lab 4: Keeping Your Secret Password Safe
        </h1>
        <p className="meta-line">
          <span>Lab 4</span>
          <span aria-hidden="true">&middot;</span>
          <span>
            Current view: {isVulnerable ? "Unsafe version" : "Safe version"}
          </span>
        </p>
      </section>

      {/* Vulnerability name, target side, and overview */}
      <WeaknessCard
        attackName="Leaked Wallet Password (Browser Memory & Code File Leak)"
        whereItHappens="User browser memory (Part A) & Developer code files (Part B)"
        whyThisSide="The leak happens off the chain in your browser or project folder. The thief then uses your password on the chain."
        explanation="Anyone with your secret wallet password owns the entire wallet forever. Saving it in the browser's memory lets any page code copy it. Leaving a secret file in shared code lets robots steal it in seconds."
      />

      {/* Sections 1 & 2 */}
      <div className="lab-intro-grid">
        <section className="panel" aria-label="What is this">
          <h2 className="panel-title">1. What is this?</h2>
          <p className="explain-summary">
            This lab shows two ways your secret password for your wallet
            <HelpTip
              term="secret password for your wallet"
              meaning="A secret code that gives total control over your wallet."
            />{" "}
            can leak.
          </p>
        </section>

        <section className="panel" aria-label="What could go wrong">
          <h2 className="panel-title">2. What could go wrong?</h2>
          <p className="explain-summary">
            Saving it in the browser&apos;s memory
            <HelpTip
              term="the browser's memory"
              meaning="A notebook inside your web browser that page code can read."
            />{" "}
            is like leaving a note on a desk. Anyone who copies it can empty
            your wallet forever.
          </p>
        </section>
      </div>

      {/* Section 3: Try it */}
      <section className="panel" aria-label="Try it steps">
        <h2 className="panel-title">3. Try it</h2>
        <ol className="step-list">
          <li>
            {isVulnerable
              ? 'In Part A, click "Make a quick wallet" below.'
              : "In Part A, see why the Safe version turns off Quick Wallet."}
          </li>
          <li>
            {isVulnerable
              ? 'Click "Run sneaky code" to watch it steal the password.'
              : "Read the two safer places to keep your wallet."}
          </li>
          <li>
            In Part B, click &ldquo;Check files for passwords&rdquo; to spot the
            leaked file.
          </li>
        </ol>
      </section>

      <BalancePanel />

      {/* PART A: QUICK WALLET */}
      <section className="panel" aria-label="Part A Quick Wallet">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              Part A: &ldquo;Quick Wallet&rdquo; in the browser&apos;s memory
            </h2>
            <p className="panel-subtitle">
              {isVulnerable
                ? "Unsafe version: saves a fake wallet password inside the browser's memory."
                : "Safe version: turns off Quick Wallet so passwords never touch a website."}
            </p>
          </div>
          <span
            className={`mode-text ${
              isVulnerable ? "mode-text--vulnerable" : "mode-text--fixed"
            }`}
          >
            {isVulnerable ? "Unsafe version" : "Safe version"}
          </span>
        </div>

        {isVulnerable ? (
          <div className="fixed-column">
            <div className="airdrop-box">
              <p className="airdrop-kicker">Practice demo only</p>
              <h3 className="airdrop-headline">One-click Quick Wallet</h3>
              <p className="airdrop-copy">
                This makes a throwaway wallet and saves its secret password in
                the browser&apos;s memory.
              </p>

              {hasStoredKey && (
                <dl className="decode-list">
                  <div>
                    <dt>Fake wallet address</dt>
                    <dd>
                      <code>{quickAddress}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Saved secret password</dt>
                    <dd>
                      <span>Hidden on screen, but readable by page code.</span>
                    </dd>
                  </div>
                </dl>
              )}

              <div className="action-row">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={handleCreateQuickWallet}
                >
                  {hasStoredKey ? "Make another quick wallet" : "Make a quick wallet"}
                </button>
                <button
                  type="button"
                  className="warning-btn"
                  onClick={handleSimulateMaliciousScript}
                >
                  Run sneaky code
                </button>
                {hasStoredKey && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={handleClearQuickWallet}
                  >
                    Delete fake password
                  </button>
                )}
              </div>
            </div>

            {partAMessage && <p className="feedback-ok">{partAMessage}</p>}

            {stolenKeyResult && (
              <div
                className={`result-box ${
                  stolenKeyResult.found
                    ? "result-box--danger"
                    : "result-box--safe"
                }`}
                role="alert"
              >
                {stolenKeyResult.found ? (
                  <>
                    <strong>Sneaky code stole the secret password!</strong>
                    <p>
                      One tiny command read this secret password straight from
                      the browser&apos;s memory:
                    </p>
                    <pre className="code-block key-leak-block">
                      <code>{stolenKeyResult.privateKey}</code>
                    </pre>
                    <p>
                      Anyone with this code controls the wallet from anywhere.
                    </p>
                  </>
                ) : (
                  <>
                    <strong>No password found yet</strong>
                    <p>{stolenKeyResult.message}</p>
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          /* FIX: Disable Quick Wallet completely in the Safe version */
          <div className="fixed-grid">
            <div className="fixed-column decode-box">
              <h3 className="decode-title">Quick Wallet is turned off</h3>
              <p className="decode-sentence">
                A website should never hold your secret password for your
                wallet.
              </p>
              <div className="action-row">
                <button type="button" className="secondary-btn" disabled>
                  Quick Wallet turned off
                </button>
                {hasStoredKey && (
                  <button
                    type="button"
                    className="warning-btn"
                    onClick={handleClearQuickWallet}
                  >
                    Delete leftover fake password
                  </button>
                )}
              </div>
              {partAMessage && <p className="feedback-ok">{partAMessage}</p>}
            </div>

            <div className="fixed-column checklist-box">
              <h3 className="decode-title">Use a safer wallet instead</h3>
              <ul className="explain-list">
                <li>
                  <strong>Separate wallet app:</strong> Keeps your password
                  locked away from websites.
                </li>
                <li>
                  <strong>Hardware wallet (small physical device):</strong>{" "}
                  Requires pressing a real button on the device.
                </li>
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* PART B: LEAKED FILE */}
      <section className="panel" aria-label="Part B Leaked file">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              Part B: Password left in a shared file
            </h2>
            <p className="panel-subtitle">
              This project includes one fake secret file so you can test our
              checker.
            </p>
          </div>
          <button
            type="button"
            className="primary-btn"
            onClick={handleRunSecretScanner}
            disabled={isScanning}
          >
            {isScanning ? "Checking files..." : "Check files for passwords"}
          </button>
        </div>

        <div className="fixed-grid">
          <div className="fixed-column">
            <h3 className="decode-title">
              Fake leaked file: <code>/demo-leaks/.env</code>
            </h3>
            <pre className="code-block">
              <code>{`# FAKE PASSWORD FOR PRACTICE ONLY
LOCAL_CHAIN_RPC="http://127.0.0.1:8545"
FAKE_DEMO_PRIVATE_KEY="0x${"deadbeef".repeat(8)}"`}</code>
            </pre>
            <p className="widget-note">
              Sharing a secret file online is like writing your house code in a
              public notebook.
            </p>
          </div>

          <div className="fixed-column decode-box">
            <h3 className="decode-title">File checker result</h3>
            <p className="decode-sentence">
              Found <strong>{scanCount}</strong> leaked fake password inside{" "}
              <code>demo-leaks/.env</code> on line 10.
            </p>
            <p className="widget-note">
              Deleting a file later does not erase old saved copies in project
              history.
            </p>
          </div>
        </div>
      </section>

      {/* Sections 4 & 5 + collapsed For developers */}
      <ExplainPanel
        whatHappened={[
          "In Part A, sneaky code grabbed the password out of the browser's memory.",
          "In Part B, our checker found the fake password in demo-leaks/.env line 10.",
          "Online robots scan public code folders in seconds to steal leaked passwords.",
          "Deleting the file later does not remove old copies from history.",
        ]}
        safetyTips={[
          "Never type or save your secret wallet password on a random website.",
          "Hide secret files before uploading code, and store secrets in a vault.",
          "If a password ever leaks, move your coins to a brand-new wallet right away.",
        ]}
        developerNotes={
          <div className="cli-guide">
            <p>
              Part A uses <code>ethers.Wallet.createRandom()</code> and{" "}
              <code>localStorage</code> in Vulnerable mode. Part B scans the
              repo for 64-character hex strings using{" "}
              <code>node scripts/scan-secrets.js</code>.
            </p>
            <pre className="code-block">
              <code>{scanOutput}</code>
            </pre>
            <p>
              <strong>Developer checklist:</strong> add <code>.env</code> to{" "}
              <code>.gitignore</code>, use a secret manager, rotate leaked keys
              immediately, and remember <code>git rm</code> does not clean git
              history.
            </p>
          </div>
        }
      />
    </div>
  );
}
