import { useState } from "react";
import { Link } from "react-router-dom";
import { ethers } from "ethers";
import contracts from "../contracts.json";
import BalancePanel from "../components/BalancePanel.jsx";
import ExplainPanel from "../components/ExplainPanel.jsx";
import HelpTip from "../components/HelpTip.jsx";
import WeaknessCard from "../components/WeaknessCard.jsx";
import ApprovalsManager, {
  TRUSTED_STAKING_ADDRESS,
} from "../components/ApprovalsManager.jsx";
import { useSecurityMode } from "../context/SecurityModeContext.jsx";
import { useWallet } from "../context/WalletContext.jsx";
import { formatWeb3Error } from "../utils/formatWeb3Error.js";

/**
 * Lab 1: Fake "free coins" website.
 * Unsafe version: asks for permission with no limit to the thief program.
 * Safe version: asks for a small exact limit for Trusted Staking and explains it first.
 */
export default function Lab1AirdropPage() {
  const { isVulnerable } = useSecurityMode();
  const {
    signer,
    account,
    isConnected,
    isCorrectNetwork,
    triggerBalanceRefresh,
    assertLocalChain,
  } = useWallet();

  // Small exact amount used in the Safe version (starts at 10 coins)
  const [fixedAmountInput, setFixedAmountInput] = useState("10");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [txResult, setTxResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  const tokenAddress = contracts?.LabToken?.address;
  const tokenAbi = contracts?.LabToken?.abi;
  const drainerAddress = contracts?.ToyDrainer?.address;

  const canTransact =
    isConnected &&
    isCorrectNetwork &&
    Boolean(signer) &&
    Boolean(tokenAddress) &&
    Boolean(tokenAbi?.length);

  // Check that the typed number is greater than zero
  const parsedFixedAmount = (() => {
    const trimmed = fixedAmountInput.trim();
    if (!trimmed || Number.isNaN(Number(trimmed)) || Number(trimmed) <= 0) {
      return null;
    }
    try {
      return ethers.parseUnits(trimmed, 18);
    } catch {
      return null;
    }
  })();

  // VULNERABLE: The fake prize page says "check your wallet",
  // but really gives the thief permission with no limit to spend your coins.
  async function handleVulnerableClaim() {
    if (!canTransact || !drainerAddress) return;

    setIsSubmitting(true);
    setErrorMessage("");
    setTxResult(null);

    try {
      // Stop immediately if the wallet left the local practice network
      await assertLocalChain();
      const labToken = new ethers.Contract(tokenAddress, tokenAbi, signer);

      // VULNERABLE: Grants unlimited spending permission (MaxUint256) to ToyDrainer
      const tx = await labToken.approve(drainerAddress, ethers.MaxUint256);
      await tx.wait();

      setTxResult({
        type: "vulnerable",
        headline: "Trap sprung! No free coins arrived.",
        detail:
          "You gave the thief permission with no limit. The thief can now empty your wallet later without asking.",
      });
      triggerBalanceRefresh();
    } catch (err) {
      if (err?.code === "ACTION_REJECTED" || err?.code === 4001) {
        setErrorMessage(
          "Good catch! You clicked Cancel and stopped the trick."
        );
      } else {
        setErrorMessage(
          formatWeb3Error(
            err,
            "Something went wrong. Check your wallet and try again."
          )
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  // FIX: Ask only for a small exact amount for Trusted Staking,
  // and show what you are really about to do first.
  async function handleFixedApprove() {
    if (!canTransact || !parsedFixedAmount) return;

    setIsSubmitting(true);
    setErrorMessage("");
    setTxResult(null);

    try {
      // Stop immediately if the wallet left the local practice network
      await assertLocalChain();
      const labToken = new ethers.Contract(tokenAddress, tokenAbi, signer);

      // FIX: Sets a small exact limit for Trusted Staking instead of unlimited access
      const tx = await labToken.approve(
        TRUSTED_STAKING_ADDRESS,
        parsedFixedAmount
      );
      await tx.wait();

      setTxResult({
        type: "fixed",
        headline: `Done! Trusted Staking can spend at most ${fixedAmountInput.trim()} LAB.`,
        detail:
          "The thief still has zero permission. Your other coins stay safe.",
      });
      triggerBalanceRefresh();
    } catch (err) {
      setErrorMessage(
        formatWeb3Error(
          err,
          "Something went wrong. Check your wallet and try again."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const isWindows =
    typeof navigator !== "undefined" &&
    /win/i.test(navigator.userAgent || "");

  const victimCommandHint = account
    ? isWindows
      ? `$env:VICTIM_ADDRESS="${account}"\nnpx hardhat run scripts/attacker-drain.js --network localhost`
      : `VICTIM_ADDRESS=${account} npx hardhat run scripts/attacker-drain.js --network localhost`
    : `npx hardhat run scripts/attacker-drain.js --network localhost`;

  const altCommandHint = account
    ? isWindows
      ? `VICTIM_ADDRESS=${account} npx hardhat run scripts/attacker-drain.js --network localhost`
      : `$env:VICTIM_ADDRESS="${account}"\nnpx hardhat run scripts/attacker-drain.js --network localhost`
    : null;

  return (
    <div className="page-stack">
      <section className="hero-section">
        <Link to="/" className="back-link">
          &larr; Back to Home
        </Link>
        <h1 className="page-title">Lab 1: Fake Free Coins Trick</h1>
        <p className="meta-line">
          <span>Lab 1</span>
          <span aria-hidden="true">&middot;</span>
          <span>
            Current view: {isVulnerable ? "Unsafe version" : "Safe version"}
          </span>
        </p>
      </section>

      {/* Vulnerability name, target side, and overview */}
      <WeaknessCard
        attackName="Unlimited Permission Trap (Token Approval Attack)"
        whereItHappens="User side + Chain side (shared public record book)"
        whyThisSide="The trick starts when you click a fake site. Your permission gets saved on the chain."
        explanation="Coin programs let you give apps permission to spend your coins later. Thieves disguise a permission with no limit as a free gift button. Once saved on the chain, the thief can empty your wallet anytime."
      />

      {/* Sections 1 & 2: Exact consistent beginner structure */}
      <div className="lab-intro-grid">
        <section className="panel" aria-label="What is this">
          <h2 className="panel-title">1. What is this?</h2>
          <p className="explain-summary">
            This lab shows a fake website that promises free coins to trick you.
          </p>
        </section>

        <section className="panel" aria-label="What could go wrong">
          <h2 className="panel-title">2. What could go wrong?</h2>
          <p className="explain-summary">
            Giving permission with no limit
            <HelpTip
              term="permission with no limit"
              meaning="A rule that lets an app take all of your coins anytime."
            />{" "}
            is like giving a stranger your spare house key. A thief can empty
            your wallet later without asking you again.
          </p>
        </section>
      </div>

      {/* Section 3: Try it */}
      <section className="panel" aria-label="Try it steps">
        <h2 className="panel-title">3. Try it</h2>
        <ol className="step-list">
          <li>Connect your wallet and get 1,000 test coins below.</li>
          <li>
            {isVulnerable
              ? 'Click "Claim free coins" in the fake box below.'
              : 'Pick a small number and click "Allow 10 test coins" below.'}
          </li>
          <li>
            {isVulnerable
              ? 'Watch the thief permission jump to "No limit" below.'
              : 'Read "What you are really about to do" before confirming.'}
          </li>
          <li>
            Click &ldquo;Take back permission&rdquo; to lock the door again.
          </li>
        </ol>
      </section>

      <BalancePanel />

      {isVulnerable ? (
        <section className="panel airdrop-trap-panel" aria-label="Fake free coins page">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Claim 5,000 free test coins</h2>
              <p className="panel-subtitle">
                This is a fake website or message that tricks you.
                <HelpTip
                  term="fake website"
                  meaning="A copied site that looks real so it can steal your coins."
                />{" "}
                Think of a fake shop with a copied sign.
              </p>
            </div>
            <span className="mode-text mode-text--vulnerable">
              Unsafe version
            </span>
          </div>

          <div className="airdrop-box">
            <p className="airdrop-kicker">You won a free gift!</p>
            <h3 className="airdrop-headline">5,000 test coins waiting</h3>
            <p className="airdrop-copy">
              Click below to check your wallet and unlock your prize. The page
              says no coins will leave your wallet.
            </p>

            <div className="action-row">
              <button
                type="button"
                className="warning-btn"
                onClick={handleVulnerableClaim}
                disabled={!canTransact || isSubmitting}
              >
                {isSubmitting ? "Check your wallet..." : "Claim free coins"}
              </button>
              {!isConnected && (
                <span className="inline-hint">
                  Your wallet is not connected. Click &ldquo;Connect wallet&rdquo;
                  to start.
                </span>
              )}
            </div>
          </div>

          {txResult && (
            <div className="result-box result-box--danger" role="status">
              <strong>{txResult.headline}</strong>
              <p>{txResult.detail}</p>
            </div>
          )}

          {errorMessage && <p className="feedback-error">{errorMessage}</p>}
        </section>
      ) : (
        <section className="panel" aria-label="Safe permission request">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">
                Set a small limit for Trusted Staking
              </h2>
              <p className="panel-subtitle">
                This safe version asks only for the exact coins needed.
              </p>
            </div>
            <span className="mode-text mode-text--fixed">Safe version</span>
          </div>

          <div className="fixed-grid">
            <div className="fixed-column">
              <label className="field-label" htmlFor="exact-lab-amount">
                Choose how many test coins Trusted Staking may spend
              </label>
              <div className="input-row">
                <input
                  id="exact-lab-amount"
                  type="number"
                  min="1"
                  max="100"
                  step="1"
                  value={fixedAmountInput}
                  onChange={(e) => setFixedAmountInput(e.target.value)}
                  className="text-input"
                />
                <span className="input-unit">LAB</span>
              </div>

              <div className="decode-box">
                <h3 className="decode-title">
                  What you are really about to do
                  <HelpTip
                    term="what you are really about to do"
                    meaning="A plain summary of the exact action your wallet will run."
                  />
                </h3>
                <p className="decode-sentence">
                  You will let <strong>Trusted Staking</strong> spend up to{" "}
                  <strong>
                    {parsedFixedAmount ? `${fixedAmountInput.trim()} LAB` : "—"}
                  </strong>
                  . It can never touch your other coins.
                </p>
                <dl className="decode-list">
                  <div>
                    <dt>App that can spend your coins</dt>
                    <dd>
                      Trusted Staking (<code>0x3C44...93BC</code>)
                    </dd>
                  </div>
                  <div>
                    <dt>Exact limit</dt>
                    <dd>
                      <strong>
                        {parsedFixedAmount
                          ? `${fixedAmountInput.trim()} LAB`
                          : "Type a number above 0"}
                      </strong>
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="action-row">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={handleFixedApprove}
                  disabled={!canTransact || !parsedFixedAmount || isSubmitting}
                >
                  {isSubmitting
                    ? "Check your wallet..."
                    : `Allow ${
                        parsedFixedAmount ? fixedAmountInput.trim() : "0"
                      } test coins`}
                </button>
                {!isConnected && (
                  <span className="inline-hint">
                    Your wallet is not connected. Click &ldquo;Connect wallet&rdquo;
                    to start.
                  </span>
                )}
              </div>
            </div>

            <div className="fixed-column checklist-box">
              <h3 className="decode-title">What to check in your wallet</h3>
              <ol className="explain-list">
                <li>
                  Check the action name. It should ask for a spending limit.
                </li>
                <li>
                  Check the app address. It should end in{" "}
                  <code>93BC</code> (Trusted Staking).
                </li>
                <li>
                  Check the number. It should match{" "}
                  <strong>
                    {parsedFixedAmount ? fixedAmountInput.trim() : "10"} LAB
                  </strong>
                  , never &ldquo;No limit&rdquo;.
                </li>
                <li>Check that you are on the practice network.</li>
              </ol>
            </div>
          </div>

          {txResult && (
            <div className="result-box result-box--safe" role="status">
              <strong>{txResult.headline}</strong>
              <p>{txResult.detail}</p>
            </div>
          )}

          {errorMessage && <p className="feedback-error">{errorMessage}</p>}
        </section>
      )}

      {/* Permissions manager shown in both versions */}
      <ApprovalsManager />

      {/* Sections 4 & 5 + collapsed For developers */}
      <ExplainPanel
        whatHappened={
          isVulnerable
            ? [
                "You clicked a button that promised free coins.",
                "Instead, it gave the thief permission with no limit.",
                "Your coins did not move yet, so the trick looked harmless.",
                "Now the thief can empty your wallet at any time.",
              ]
            : [
                "The page showed what you were really about to do first.",
                "You gave Trusted Staking a small exact limit only.",
                "The thief got zero permission, so it cannot touch your coins.",
              ]
        }
        safetyTips={[
          "Never give permission with no limit to get a free gift.",
          "Always check the number inside your wallet popup before confirming.",
          'Use "Take back permission" to cancel old permissions you no longer need.',
        ]}
        developerNotes={
          <div className="cli-guide">
            <p>
              In Vulnerable mode, the button calls{" "}
              <code>LabToken.approve(ToyDrainer, ethers.MaxUint256)</code>. In
              Fixed mode, it calls{" "}
              <code>LabToken.approve(TrustedStaking, exactAmount)</code>.
            </p>
            <p>
              To simulate Hardhat Account #1 calling{" "}
              <code>ToyDrainer.pullFunds()</code> locally (
              {isWindows ? "Windows PowerShell" : "macOS / Linux"}), run:
            </p>
            <pre className="code-block">
              <code>{`cd contracts-project\n${victimCommandHint}`}</code>
            </pre>
            {altCommandHint && (
              <p>
                On {isWindows ? "macOS / Linux" : "Windows PowerShell"}:{" "}
                <code>{altCommandHint}</code>
              </p>
            )}
            <p>
              After clicking <strong>Take back permission</strong> (which calls{" "}
              <code>approve(spender, 0)</code>), the script reverts with{" "}
              <code>ERC20InsufficientAllowance</code>.
            </p>
          </div>
        }
      />
    </div>
  );
}
