import { useState } from "react";
import { Link } from "react-router-dom";
import { ethers } from "ethers";
import contracts from "../contracts.json";
import BalancePanel from "../components/BalancePanel.jsx";
import ExplainPanel from "../components/ExplainPanel.jsx";
import HelpTip from "../components/HelpTip.jsx";
import WeaknessCard from "../components/WeaknessCard.jsx";
import { TRUSTED_STAKING_ADDRESS } from "../components/ApprovalsManager.jsx";
import { useSecurityMode } from "../context/SecurityModeContext.jsx";
import { useWallet, LOCAL_CHAIN_ID } from "../context/WalletContext.jsx";
import { formatWeb3Error } from "../utils/formatWeb3Error.js";

// FIX: Keep a safe list of trusted apps so unknown apps get blocked.
const ALLOWED_SPENDERS = {
  [TRUSTED_STAKING_ADDRESS.toLowerCase()]: "Trusted Staking",
};

const TEN_YEARS_SECONDS = 60 * 60 * 24 * 365 * 10;
const TEN_MINUTES_SECONDS = 60 * 10;

// Standard structure used by LabToken for hidden-yes spending slips
const PERMIT_TYPES = {
  Permit: [
    { name: "owner", type: "address" },
    { name: "spender", type: "address" },
    { name: "value", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
};

function formatDeadline(unixSeconds) {
  return new Date(Number(unixSeconds) * 1000).toLocaleTimeString();
}

/**
 * Lab 2: Fake "Check your wallet" page showing a hidden yes (no fee shown).
 * Unsafe version: asks for a 10-year unlimited spending slip for the thief.
 * Safe version: explains the slip, checks a safe list, and uses a small 10-minute limit.
 */
export default function Lab2PermitPage() {
  const { isVulnerable } = useSecurityMode();
  const {
    provider,
    signer,
    account,
    isConnected,
    isCorrectNetwork,
    assertLocalChain,
  } = useWallet();

  // Safe version controls: small amount + choice to test the safe list check
  const [fixedAmountInput, setFixedAmountInput] = useState("15");
  const [selectedSpenderKey, setSelectedSpenderKey] = useState("trusted");

  const [isSigning, setIsSigning] = useState(false);
  const [capturedPermit, setCapturedPermit] = useState(null);
  const [inboxSaved, setInboxSaved] = useState(false);
  const [inboxSaveNote, setInboxSaveNote] = useState("");
  const [fixedSignedPermit, setFixedSignedPermit] = useState(null);
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const tokenAddress = contracts?.LabToken?.address;
  const tokenAbi = contracts?.LabToken?.abi;
  const drainerAddress = contracts?.ToyDrainer?.address;

  const canSign =
    isConnected &&
    isCorrectNetwork &&
    Boolean(signer) &&
    Boolean(provider) &&
    Boolean(tokenAddress) &&
    Boolean(tokenAbi?.length);

  const fixedSpenderAddress =
    selectedSpenderKey === "trusted" ? TRUSTED_STAKING_ADDRESS : drainerAddress;
  const fixedSpenderName = fixedSpenderAddress
    ? ALLOWED_SPENDERS[fixedSpenderAddress.toLowerCase()] || null
    : null;
  const isSpenderAllowlisted = Boolean(fixedSpenderName);

  // Only allow small numbers between 1 and 100 in the Safe version
  const parsedFixedAmount = (() => {
    const trimmed = fixedAmountInput.trim();
    const numeric = Number(trimmed);
    if (!trimmed || Number.isNaN(numeric) || numeric <= 0 || numeric > 100) {
      return null;
    }
    try {
      return ethers.parseUnits(trimmed, 18);
    } catch {
      return null;
    }
  })();

  const previewShortDeadlineSec =
    Math.floor(Date.now() / 1000) + TEN_MINUTES_SECONDS;

  // Read the current counter and block time from the local practice network
  async function getPermitContext() {
    const labToken = new ethers.Contract(tokenAddress, tokenAbi, provider);
    const [nonce, latestBlock] = await Promise.all([
      labToken.nonces(account),
      provider.getBlock("latest"),
    ]);
    const nowSec = latestBlock
      ? Number(latestBlock.timestamp)
      : Math.floor(Date.now() / 1000);
    return { nonce, nowSec };
  }

  // VULNERABLE: Claims to be a free wallet check,
  // but asks you to say yes to an unlimited 10-year spending slip for the thief.
  async function handleVulnerableSign() {
    if (!canSign || !drainerAddress) return;

    setIsSigning(true);
    setErrorMessage("");
    setCapturedPermit(null);
    setInboxSaved(false);
    setInboxSaveNote("");
    setCopiedFlag(false);

    try {
      // Stop immediately if the wallet left the local practice network
      await assertLocalChain();
      const { nonce, nowSec } = await getPermitContext();

      // VULNERABLE: Unlimited value + 10-year deadline to ToyDrainer with zero gas fee shown
      const farFutureDeadline = BigInt(nowSec + TEN_YEARS_SECONDS);
      const domain = {
        name: "LabToken",
        version: "1",
        chainId: LOCAL_CHAIN_ID,
        verifyingContract: tokenAddress,
      };
      const message = {
        owner: account,
        spender: drainerAddress,
        value: ethers.MaxUint256,
        nonce,
        deadline: farFutureDeadline,
      };

      const rawSignature = await signer.signTypedData(
        domain,
        PERMIT_TYPES,
        message
      );
      const { v, r, s } = ethers.Signature.from(rawSignature);

      const captured = {
        chainId: LOCAL_CHAIN_ID,
        owner: account,
        spender: drainerAddress,
        value: ethers.MaxUint256.toString(),
        nonce: nonce.toString(),
        deadline: farFutureDeadline.toString(),
        v,
        r,
        s,
      };

      setCapturedPermit(captured);

      // Save the captured slip locally so the demo thief script can read it
      try {
        const res = await fetch("/api/local-permit-inbox", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(captured),
        });
        if (res.ok) {
          setInboxSaved(true);
          setInboxSaveNote("Saved to your computer for the demo test.");
        } else {
          setInboxSaved(false);
          setInboxSaveNote("Shown in the box below for the demo test.");
        }
      } catch {
        setInboxSaved(false);
        setInboxSaveNote("Shown in the box below for the demo test.");
      }
    } catch (err) {
      if (err?.code === "ACTION_REJECTED" || err?.code === 4001) {
        setErrorMessage(
          "Good catch! You clicked Cancel and refused the hidden yes."
        );
      } else {
        setErrorMessage(
          formatWeb3Error(
            err,
            "Could not finish that step. Check your wallet and try again."
          )
        );
      }
    } finally {
      setIsSigning(false);
    }
  }

  // FIX: Explain the request in plain words, block unlisted apps,
  // and force a small amount with a short 10-minute timer.
  async function handleFixedSign() {
    if (!canSign || !parsedFixedAmount || !isSpenderAllowlisted) return;

    setIsSigning(true);
    setErrorMessage("");
    setFixedSignedPermit(null);

    try {
      // Stop immediately if the wallet left the local practice network
      await assertLocalChain();
      const { nonce, nowSec } = await getPermitContext();

      // FIX: Force a short 10-minute deadline and small exact value
      const shortDeadline = BigInt(nowSec + TEN_MINUTES_SECONDS);
      const domain = {
        name: "LabToken",
        version: "1",
        chainId: LOCAL_CHAIN_ID,
        verifyingContract: tokenAddress,
      };
      const message = {
        owner: account,
        spender: fixedSpenderAddress,
        value: parsedFixedAmount,
        nonce,
        deadline: shortDeadline,
      };

      const rawSignature = await signer.signTypedData(
        domain,
        PERMIT_TYPES,
        message
      );
      const { v, r, s } = ethers.Signature.from(rawSignature);

      setFixedSignedPermit({
        spenderName: fixedSpenderName,
        amountLabel: `${fixedAmountInput.trim()} LAB`,
        deadlineLabel: formatDeadline(shortDeadline),
        v,
        r,
        s,
      });
    } catch (err) {
      setErrorMessage(
        formatWeb3Error(
          err,
          "Could not finish that step. Check your wallet and try again."
        )
      );
    } finally {
      setIsSigning(false);
    }
  }

  async function handleCopyPermitCommand() {
    if (!capturedPermit) return;
    const isWindows =
      typeof navigator !== "undefined" &&
      /win/i.test(navigator.userAgent || "");
    const permitJson = JSON.stringify(capturedPermit);
    const cmd = inboxSaved
      ? "npx hardhat run scripts/attacker-permit.js --network localhost"
      : isWindows
      ? `$env:PERMIT_JSON='${permitJson}'; npx hardhat run scripts/attacker-permit.js --network localhost`
      : `PERMIT_JSON='${permitJson}' npx hardhat run scripts/attacker-permit.js --network localhost`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedFlag(true);
    } catch {
      setCopiedFlag(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="hero-section">
        <Link to="/" className="back-link">
          &larr; Back to Home
        </Link>
        <h1 className="page-title">
          Lab 2: Hidden Yes With No Fee Shown
        </h1>
        <p className="meta-line">
          <span>Lab 2</span>
          <span aria-hidden="true">&middot;</span>
          <span>
            Current view: {isVulnerable ? "Unsafe version" : "Safe version"}
          </span>
        </p>
      </section>

      {/* Vulnerability name, target side, and overview */}
      <WeaknessCard
        attackName="Hidden Yes Trap (Off-Chain Message Hash Attack)"
        whereItHappens="User side + Message hash side (off-chain, then sent to chain)"
        whyThisSide="You sign a message hash off the chain with zero fee. Later, the thief sends it to the chain."
        explanation="Some coins accept a signed message hash instead of a normal on-chain step. Thieves disguise this as a free wallet check with no fee. Because no fee appears, people say yes without seeing the spending risk."
      />

      {/* Sections 1 & 2 */}
      <div className="lab-intro-grid">
        <section className="panel" aria-label="What is this">
          <h2 className="panel-title">1. What is this?</h2>
          <p className="explain-summary">
            This lab shows a hidden yes (no fee shown)
            <HelpTip
              term="hidden yes"
              meaning="A wallet yes with no fee shown that still lets an app take coins."
            />{" "}
            disguised as a quick login check.
          </p>
        </section>

        <section className="panel" aria-label="What could go wrong">
          <h2 className="panel-title">2. What could go wrong?</h2>
          <p className="explain-summary">
            Saying yes with no network fee
            <HelpTip
              term="network fee"
              meaning="A small fee paid to send an action on a coin network."
            />{" "}
            is like signing a blank check with no stamp. A thief can cash it
            later and empty your wallet.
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
              ? 'Click "Check my wallet (no fee)" below.'
              : 'Try picking "Unknown app" to see the safety block.'}
          </li>
          <li>
            {isVulnerable
              ? "Notice your wallet shows no network fee at all."
              : 'Pick "Trusted Staking" and set a small coin limit.'}
          </li>
          <li>
            {isVulnerable
              ? "Watch your hidden yes appear in the thief's inbox."
              : 'Read "What you are really about to do" before saying yes.'}
          </li>
        </ol>
      </section>

      <BalancePanel />

      {isVulnerable ? (
        <section className="panel" aria-label="Fake wallet check">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Check your wallet to continue</h2>
              <p className="panel-subtitle">
                This fake screen pretends to be a free sign-in check.
              </p>
            </div>
            <span className="mode-text mode-text--vulnerable">
              Unsafe version
            </span>
          </div>

          <div className="airdrop-box">
            <p className="airdrop-kicker">Quick check needed</p>
            <h3 className="airdrop-headline">Prove this wallet is yours</h3>
            <p className="airdrop-copy">
              Click below to say yes with your wallet
              <HelpTip
                term="say yes with your wallet"
                meaning="Clicking Confirm in your wallet to agree to a request."
              />
              . There is no network fee, so it looks totally free.
            </p>

            <div className="action-row">
              <button
                type="button"
                className="warning-btn"
                onClick={handleVulnerableSign}
                disabled={!canSign || isSigning}
              >
                {isSigning
                  ? "Check your wallet..."
                  : "Check my wallet (no fee)"}
              </button>
              {!isConnected && (
                <span className="inline-hint">
                  Your wallet is not connected. Click &ldquo;Connect wallet&rdquo;
                  to start.
                </span>
              )}
            </div>
          </div>

          {errorMessage && <p className="feedback-error">{errorMessage}</p>}

          {capturedPermit && (
            <div className="attacker-inbox" role="status">
              <div className="inbox-header">
                <div>
                  <h3 className="inbox-title">Thief&apos;s inbox</h3>
                  <p className="inbox-subtitle">
                    Even with no network fee, the thief got your permission slip
                    for 10 years.
                  </p>
                </div>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleCopyPermitCommand}
                >
                  {copiedFlag ? "Copied!" : "Copy test command"}
                </button>
              </div>

              {inboxSaveNote && <p className="inbox-note">{inboxSaveNote}</p>}

              <pre className="code-block">
                <code>{JSON.stringify(capturedPermit, null, 2)}</code>
              </pre>
            </div>
          )}
        </section>
      ) : (
        <section className="panel" aria-label="Safe wallet check">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">
                Safe spending slip with clear limits
              </h2>
              <p className="panel-subtitle">
                Blocks unknown apps, sets a small limit, and ends in 10 minutes.
              </p>
            </div>
            <span className="mode-text mode-text--fixed">Safe version</span>
          </div>

          <div className="fixed-grid">
            <div className="fixed-column">
              <div>
                <span className="field-label">
                  1. Pick the app that can spend your coins
                </span>
                <div
                  className="spender-switcher"
                  role="group"
                  aria-label="Choose app to test"
                >
                  <button
                    type="button"
                    className={`toggle-btn ${
                      selectedSpenderKey === "trusted"
                        ? "toggle-btn--fixed"
                        : ""
                    }`}
                    onClick={() => {
                      setSelectedSpenderKey("trusted");
                      setFixedSignedPermit(null);
                      setErrorMessage("");
                    }}
                  >
                    Trusted Staking (on safe list)
                  </button>
                  <button
                    type="button"
                    className={`toggle-btn ${
                      selectedSpenderKey === "drainer"
                        ? "toggle-btn--vulnerable"
                        : ""
                    }`}
                    onClick={() => {
                      setSelectedSpenderKey("drainer");
                      setFixedSignedPermit(null);
                      setErrorMessage("");
                    }}
                  >
                    Unknown app (not on safe list)
                  </button>
                </div>
              </div>

              {!isSpenderAllowlisted && (
                <div className="result-box result-box--danger" role="alert">
                  <strong>Stopped! This app is not on our safe list.</strong>
                  <p>
                    The Safe version refuses to ask your wallet to trust an
                    unknown app.
                  </p>
                </div>
              )}

              <div>
                <label className="field-label" htmlFor="fixed-permit-amount">
                  2. Pick a small limit (1 to 100 test coins)
                </label>
                <div className="input-row">
                  <input
                    id="fixed-permit-amount"
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={fixedAmountInput}
                    onChange={(e) => setFixedAmountInput(e.target.value)}
                    className="text-input"
                  />
                  <span className="input-unit">LAB (max 100)</span>
                </div>
                {!parsedFixedAmount && (
                  <p className="feedback-error">
                    Type a number from 1 to 100. Permission with no limit is
                    blocked here.
                  </p>
                )}
              </div>

              <div className="action-row">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={handleFixedSign}
                  disabled={
                    !canSign ||
                    !parsedFixedAmount ||
                    !isSpenderAllowlisted ||
                    isSigning
                  }
                >
                  {isSigning
                    ? "Check your wallet..."
                    : isSpenderAllowlisted
                    ? `Say yes to ${
                        parsedFixedAmount ? fixedAmountInput.trim() : "0"
                      } LAB (10 min)`
                    : "Blocked for your safety"}
                </button>
              </div>
            </div>

            <div className="fixed-column decode-box">
              <h3 className="decode-title">What you are really about to do</h3>
              <p className="decode-sentence">
                You are letting{" "}
                <strong>{fixedSpenderName || "an unknown app"}</strong> spend up
                to{" "}
                <strong>
                  {parsedFixedAmount ? `${fixedAmountInput.trim()} LAB` : "—"}
                </strong>
                . This permission ends in <strong>10 minutes</strong>.
              </p>

              <dl className="decode-list">
                <div>
                  <dt>App that can spend your coins</dt>
                  <dd>
                    <strong
                      className={
                        isSpenderAllowlisted
                          ? "status-text--safe"
                          : "status-text--danger"
                      }
                    >
                      {isSpenderAllowlisted
                        ? `${fixedSpenderName} (safe list)`
                        : "Not on safe list"}
                    </strong>
                  </dd>
                </div>
                <div>
                  <dt>Exact limit</dt>
                  <dd>
                    <strong>
                      {parsedFixedAmount
                        ? `${fixedAmountInput.trim()} LAB`
                        : "Pick 1 to 100 LAB"}
                    </strong>
                  </dd>
                </div>
                <div>
                  <dt>Ends at</dt>
                  <dd>
                    <strong>
                      10 minutes ({formatDeadline(previewShortDeadlineSec)})
                    </strong>
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {errorMessage && <p className="feedback-error">{errorMessage}</p>}

          {fixedSignedPermit && (
            <div className="result-box result-box--safe" role="status">
              <strong>
                Safe slip ready for {fixedSignedPermit.spenderName} (
                {fixedSignedPermit.amountLabel})
              </strong>
              <p>
                It ends at {fixedSignedPermit.deadlineLabel}. The thief cannot
                use it.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Sections 4 & 5 + collapsed For developers */}
      <ExplainPanel
        whatHappened={
          isVulnerable
            ? [
                "You saw no network fee because nothing went to the shared public record book yet.",
                "Instead, your wallet created a signed permission slip for the thief.",
                "It had no coin limit and lasted for 10 full years.",
                "The thief can pay the small network fee themselves and empty your wallet.",
              ]
            : [
                "The Safe version explained the slip in plain words first.",
                "It blocked any app that was not on the safe list.",
                "It locked the slip to a small limit and a 10-minute timer.",
              ]
        }
        safetyTips={[
          'Never think "no network fee" means "no danger".',
          "Read every line in your wallet popup before you say yes.",
          "Say no if a login screen asks for coin permission.",
        ]}
        developerNotes={
          <div className="cli-guide">
            <p>
              In Vulnerable mode, the app calls <code>signer.signTypedData</code>{" "}
              for an EIP-712 / EIP-2612 <code>Permit</code> with{" "}
              <code>value = MaxUint256</code> and a 10-year deadline.
            </p>
            <p>
              After signing in Vulnerable mode, run Hardhat Account #1 to submit{" "}
              <code>ToyDrainer.pullWithPermit()</code> on-chain:
            </p>
            <pre className="code-block">
              <code>{`cd contracts-project
npx hardhat run scripts/attacker-permit.js --network localhost`}</code>
            </pre>
            <p>
              Then click <strong>Update balances</strong> above to see the
              victim&apos;s LAB balance drop to 0 even though the victim paid 0
              gas.
            </p>
          </div>
        }
      />
    </div>
  );
}
