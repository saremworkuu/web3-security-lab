import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ethers } from "ethers";
import contracts from "../contracts.json";
import BalancePanel from "../components/BalancePanel.jsx";
import ExplainPanel from "../components/ExplainPanel.jsx";
import HelpTip from "../components/HelpTip.jsx";
import WeaknessCard from "../components/WeaknessCard.jsx";
import { useSecurityMode } from "../context/SecurityModeContext.jsx";
import { useWallet } from "../context/WalletContext.jsx";
import { formatWeb3Error } from "../utils/formatWeb3Error.js";

// Built-in local practice addresses for the friend and thief
const DEFAULT_FRIEND_ADDRESS = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const LOCAL_ATTACKER_ADDRESS = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

function formatLab(raw) {
  if (raw === null || raw === undefined) return "—";
  const num = Number(ethers.formatUnits(raw, 18));
  return `${num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })} LAB`;
}

function shorten(addr) {
  if (!addr || addr.length < 12) return addr || "—";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

/**
 * Lab 3: "Send coins to a friend".
 * Loads extra code from /third-party/price-widget.js.
 * Unsafe version: sends to whatever address is in shared page memory.
 * Safe version: checks what is really being sent and blocks if it does not match.
 */
export default function Lab3ScriptAttackPage() {
  const { isVulnerable } = useSecurityMode();
  const {
    provider,
    signer,
    isConnected,
    isCorrectNetwork,
    refreshTick,
    triggerBalanceRefresh,
    assertLocalChain,
  } = useWallet();

  // What you typed into the form (never changed on screen by the sneaky code)
  const [recipientInput, setRecipientInput] = useState(DEFAULT_FRIEND_ADDRESS);
  const [amountInput, setAmountInput] = useState("50");

  // Extra price-box code state
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [priceText, setPriceText] = useState("Loading price box...");
  const [simulateCompromised, setSimulateCompromised] = useState(false);

  // Live balances of Friend and Thief so you can see who got the coins
  const [friendBalance, setFriendBalance] = useState(null);
  const [attackerBalance, setAttackerBalance] = useState(null);

  const [isSending, setIsSending] = useState(false);
  const [txOutcome, setTxOutcome] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  const tokenAddress = contracts?.LabToken?.address;
  const tokenAbi = contracts?.LabToken?.abi;

  // Load the extra price-box code from /public/third-party/price-widget.js
  useEffect(() => {
    function syncFromWidget() {
      if (window.__LAB_PRICE_WIDGET__) {
        setScriptLoaded(true);
        setPriceText(window.__LAB_PRICE_WIDGET__.getDemoPriceText());
        window.__LAB_PRICE_WIDGET__.setCompromised(simulateCompromised);
      }
    }

    if (window.__LAB_PRICE_WIDGET__) {
      syncFromWidget();
      return;
    }

    const existing = document.querySelector(
      'script[src="/third-party/price-widget.js"]'
    );
    if (existing) {
      existing.addEventListener("load", syncFromWidget);
      return () => existing.removeEventListener("load", syncFromWidget);
    }

    const script = document.createElement("script");
    script.src = "/third-party/price-widget.js";
    script.async = true;
    script.onload = syncFromWidget;
    script.onerror = () => setPriceText("Could not load the price box.");
    document.body.appendChild(script);
  }, []);

  // Keep the extra code switch in sync with the checkbox
  useEffect(() => {
    if (window.__LAB_PRICE_WIDGET__) {
      window.__LAB_PRICE_WIDGET__.setCompromised(simulateCompromised);
    }
    setTxOutcome(null);
    setErrorMessage("");
  }, [simulateCompromised, isVulnerable]);

  // Read Friend and Thief coin counts from the local practice network
  const loadPeerBalances = useCallback(async () => {
    if (!provider || !isCorrectNetwork || !tokenAddress || !tokenAbi?.length) {
      setFriendBalance(null);
      setAttackerBalance(null);
      return;
    }

    try {
      const code = await provider.getCode(tokenAddress);
      if (code === "0x") return;

      const token = new ethers.Contract(tokenAddress, tokenAbi, provider);
      const validFriend = ethers.isAddress(recipientInput.trim())
        ? recipientInput.trim()
        : DEFAULT_FRIEND_ADDRESS;

      const [friendBal, attackerBal] = await Promise.all([
        token.balanceOf(validFriend),
        token.balanceOf(LOCAL_ATTACKER_ADDRESS),
      ]);
      setFriendBalance(friendBal);
      setAttackerBalance(attackerBal);
    } catch {
      // Ignore read errors while typing an address
    }
  }, [isCorrectNetwork, provider, recipientInput, tokenAbi, tokenAddress]);

  useEffect(() => {
    loadPeerBalances();
  }, [loadPeerBalances, refreshTick]);

  const trimmedRecipient = recipientInput.trim();
  const isRecipientValid = ethers.isAddress(trimmedRecipient);

  const parsedAmountWei = useMemo(() => {
    const trimmed = amountInput.trim();
    const numeric = Number(trimmed);
    if (!trimmed || Number.isNaN(numeric) || numeric <= 0) return null;
    try {
      return ethers.parseUnits(trimmed, 18);
    } catch {
      return null;
    }
  }, [amountInput]);

  // Put the send details into shared page memory where extra code can touch it
  function buildSharedTransferPayload() {
    const sharedTx = {
      recipient: trimmedRecipient,
      amountWei: parsedAmountWei ? parsedAmountWei.toString() : "0",
      tamperedByScript: false,
    };

    window.__LAB3_SHARED_TX__ = sharedTx;

    if (window.__LAB_PRICE_WIDGET__) {
      window.__LAB_PRICE_WIDGET__.setCompromised(simulateCompromised);
      window.__LAB_PRICE_WIDGET__.interceptSharedTransfer(
        window.__LAB3_SHARED_TX__
      );
    }

    return window.__LAB3_SHARED_TX__;
  }

  // FIX: Build the exact wallet request, read it back, and compare it to what you typed
  const fixedPreview = useMemo(() => {
    if (!isRecipientValid || !parsedAmountWei || !tokenAbi?.length) {
      return null;
    }

    const sharedTx = buildSharedTransferPayload();
    const iface = new ethers.Interface(tokenAbi);

    const encodedData = iface.encodeFunctionData("transfer", [
      sharedTx.recipient,
      BigInt(sharedTx.amountWei),
    ]);

    // FIX: Decode the exact request with ethers.Interface to spot silent swaps
    const parsed = iface.parseTransaction({ data: encodedData });
    const decodedRecipient = parsed.args[0];
    const decodedAmountWei = parsed.args[1];

    const recipientMatches =
      decodedRecipient.toLowerCase() === trimmedRecipient.toLowerCase();
    const amountMatches = decodedAmountWei === parsedAmountWei;

    return {
      signature: parsed.signature,
      encodedData,
      typedRecipient: ethers.getAddress(trimmedRecipient),
      decodedRecipient: ethers.getAddress(decodedRecipient),
      decodedAmountWei,
      recipientMatches,
      amountMatches,
      hasMismatch: !recipientMatches || !amountMatches,
    };
  }, [
    isRecipientValid,
    parsedAmountWei,
    tokenAbi,
    trimmedRecipient,
    simulateCompromised,
    scriptLoaded,
  ]);

  const canSend =
    isConnected &&
    isCorrectNetwork &&
    Boolean(signer) &&
    Boolean(tokenAddress) &&
    Boolean(tokenAbi?.length) &&
    isRecipientValid &&
    Boolean(parsedAmountWei);

  // VULNERABLE: Sends using whatever address is inside shared page memory without checking
  async function handleVulnerableSend() {
    if (!canSend) return;

    setIsSending(true);
    setErrorMessage("");
    setTxOutcome(null);

    try {
      await assertLocalChain();
      const sharedTx = buildSharedTransferPayload();
      const labToken = new ethers.Contract(tokenAddress, tokenAbi, signer);

      // VULNERABLE: Trusts sharedTx.recipient even if extra code secretly swapped it
      const tx = await labToken.transfer(
        sharedTx.recipient,
        BigInt(sharedTx.amountWei)
      );
      await tx.wait();

      const wasHijacked =
        sharedTx.recipient.toLowerCase() !== trimmedRecipient.toLowerCase();

      setTxOutcome({
        tone: wasHijacked ? "danger" : "safe",
        headline: wasHijacked
          ? "Tricked! Your coins went to the thief instead of your friend."
          : `Sent ${amountInput.trim()} LAB to your friend.`,
        detail: wasHijacked
          ? "The box still showed your friend, but the extra code swapped the address."
          : "The extra code was off, so your friend received the coins.",
      });

      triggerBalanceRefresh();
    } catch (err) {
      if (err?.code === "ACTION_REJECTED" || err?.code === 4001) {
        setErrorMessage(
          "Good catch! You spotted the wrong address and clicked Cancel."
        );
      } else {
        setErrorMessage(
          formatWeb3Error(
            err,
            "Could not send the coins. Check your wallet and try again."
          )
        );
      }
    } finally {
      setIsSending(false);
    }
  }

  // FIX: Decode the exact request before opening the wallet and stop if anything changed
  async function handleFixedSend() {
    if (!canSend || !fixedPreview) return;

    setErrorMessage("");
    setTxOutcome(null);

    // FIX: Compare the real address and amount against what you typed before sending
    const iface = new ethers.Interface(tokenAbi);
    const parsed = iface.parseTransaction({ data: fixedPreview.encodedData });
    const decodedRecipient = ethers.getAddress(parsed.args[0]);
    const decodedAmountWei = parsed.args[1];

    const recipientMatches =
      decodedRecipient.toLowerCase() === trimmedRecipient.toLowerCase();
    const amountMatches = decodedAmountWei === parsedAmountWei;

    if (!recipientMatches || !amountMatches) {
      setTxOutcome({
        tone: "danger",
        headline: "Stopped! The real address did not match your friend.",
        detail:
          "Something secretly changed the address. Your wallet was not opened.",
      });
      return;
    }

    setIsSending(true);
    try {
      await assertLocalChain();
      const tx = await signer.sendTransaction({
        to: tokenAddress,
        data: fixedPreview.encodedData,
      });
      await tx.wait();

      setTxOutcome({
        tone: "safe",
        headline: `Verified! Sent ${amountInput.trim()} LAB to your friend.`,
        detail: "The real address and coin count matched what you typed.",
      });
      triggerBalanceRefresh();
    } catch (err) {
      setErrorMessage(
        formatWeb3Error(
          err,
          "Could not send the coins. Check your wallet and try again."
        )
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="hero-section">
        <Link to="/" className="back-link">
          &larr; Back to Home
        </Link>
        <h1 className="page-title">
          Lab 3: A Website That Was Secretly Changed
        </h1>
        <p className="meta-line">
          <span>Lab 3</span>
          <span aria-hidden="true">&middot;</span>
          <span>
            Current view: {isVulnerable ? "Unsafe version" : "Safe version"}
          </span>
        </p>
      </section>

      {/* Vulnerability name, target side, and overview */}
      <WeaknessCard
        attackName="Secretly Changed Website (Browser Extra-Code Attack)"
        whereItHappens="Website side (inside your browser, before your wallet opens)"
        whyThisSide="The chain and coin program have zero bugs. The swap happens inside the webpage you see."
        explanation="Websites often load extra code from other companies, like price boxes. If that extra code is hacked, it can quietly swap your friend's address. Your screen looks normal while your wallet prepares to pay the thief."
      />

      {/* Sections 1 & 2 */}
      <div className="lab-intro-grid">
        <section className="panel" aria-label="What is this">
          <h2 className="panel-title">1. What is this?</h2>
          <p className="explain-summary">
            This lab shows a page where extra code from another company
            <HelpTip
              term="extra code from another company"
              meaning="A small add-on tool, like a price box, loaded onto a website."
            />{" "}
            swaps your friend&apos;s address.
          </p>
        </section>

        <section className="panel" aria-label="What could go wrong">
          <h2 className="panel-title">2. What could go wrong?</h2>
          <p className="explain-summary">
            It is like a shop helper swapping the label on your parcel behind
            your back. Your screen looks normal, yet your coins go to a thief.
          </p>
        </section>
      </div>

      {/* Section 3: Try it */}
      <section className="panel" aria-label="Try it steps">
        <h2 className="panel-title">3. Try it</h2>
        <ol className="step-list">
          <li>Connect your wallet and get 1,000 test coins below.</li>
          <li>Turn ON the &ldquo;Secretly changed code&rdquo; switch below.</li>
          <li>
            {isVulnerable
              ? 'Click "Send coins to friend" and look at the address in your wallet.'
              : 'Look at "What you are really about to do" to see the red mismatch.'}
          </li>
          <li>
            {isVulnerable
              ? "See the thief's coins go up instead of your friend's."
              : 'Click "Test the safety block" to see it stop the send.'}
          </li>
        </ol>
      </section>

      <BalancePanel />

      {/* Extra price-box add-on + toggle switch */}
      <section className="panel widget-panel" aria-label="Extra price box">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Extra price box from another company</h2>
            <p className="panel-subtitle">
              {scriptLoaded ? priceText : "Loading price box..."}
            </p>
          </div>

          <label className="switch-control" htmlFor="compromised-script-toggle">
            <input
              id="compromised-script-toggle"
              type="checkbox"
              checked={simulateCompromised}
              onChange={(e) => setSimulateCompromised(e.target.checked)}
            />
            <span className="switch-label">
              Secretly changed code ({simulateCompromised ? "ON" : "OFF"})
            </span>
          </label>
        </div>

        <p className="widget-note">
          {simulateCompromised
            ? "ON: This price box secretly swaps your friend's address for the thief's address."
            : "OFF: This price box just shows a play price and touches nothing."}
        </p>

        {isConnected && isCorrectNetwork && (
          <div className="peer-balance-grid">
            <div className="metric-block">
              <span className="metric-label">
                Your friend&apos;s coins (
                {shorten(
                  isRecipientValid ? trimmedRecipient : DEFAULT_FRIEND_ADDRESS
                )}
                )
              </span>
              <span className="metric-value">{formatLab(friendBalance)}</span>
            </div>
            <div className="metric-block">
              <span className="metric-label">
                Thief&apos;s coins ({shorten(LOCAL_ATTACKER_ADDRESS)})
              </span>
              <span
                className={`metric-value ${
                  attackerBalance && attackerBalance > 0n
                    ? "metric-value--danger"
                    : ""
                }`}
              >
                {formatLab(attackerBalance)}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Main Send Form */}
      <section className="panel" aria-label="Send coins to a friend">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Send test coins to a friend</h2>
            <p className="panel-subtitle">
              {isVulnerable
                ? "Unsafe version: trusts the page without checking what is really sent."
                : "Safe version: checks the real address and stops if it changed."}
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

        <div className={isVulnerable ? "transfer-stack" : "fixed-grid"}>
          <div className="fixed-column">
            <div>
              <label className="field-label" htmlFor="friend-recipient">
                Your friend&apos;s address
              </label>
              <input
                id="friend-recipient"
                type="text"
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                className="text-input text-input--full"
                placeholder="0x..."
              />
              {!isRecipientValid && (
                <p className="feedback-error">
                  That address looks wrong. Paste a full 0x address to continue.
                </p>
              )}
            </div>

            <div>
              <label className="field-label" htmlFor="lab-send-amount">
                How many coins to send
              </label>
              <div className="input-row">
                <input
                  id="lab-send-amount"
                  type="number"
                  min="1"
                  step="1"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="text-input"
                />
                <span className="input-unit">LAB</span>
              </div>
              {!parsedAmountWei && (
                <p className="feedback-error">
                  Type a number above 0 to send coins.
                </p>
              )}
            </div>

            <div className="action-row">
              {isVulnerable ? (
                <button
                  type="button"
                  className="warning-btn"
                  onClick={handleVulnerableSend}
                  disabled={!canSend || isSending}
                >
                  {isSending
                    ? "Check your wallet..."
                    : `Send ${amountInput.trim() || "0"} coins to friend`}
                </button>
              ) : (
                <button
                  type="button"
                  className={
                    fixedPreview?.hasMismatch ? "warning-btn" : "primary-btn"
                  }
                  onClick={handleFixedSend}
                  disabled={!canSend || isSending}
                >
                  {isSending
                    ? "Check your wallet..."
                    : fixedPreview?.hasMismatch
                    ? "Test the safety block"
                    : `Send ${amountInput.trim() || "0"} verified coins`}
                </button>
              )}

              {!isConnected && (
                <span className="inline-hint">
                  Your wallet is not connected. Click &ldquo;Connect wallet&rdquo;
                  to start.
                </span>
              )}
            </div>
          </div>

          {!isVulnerable && (
            <div
              className="fixed-column decode-box"
              aria-label="What you are really about to do"
            >
              <div className="preview-header">
                <h3 className="decode-title">
                  What you are really about to do
                </h3>
                {fixedPreview && (
                  <span
                    className={`status-text ${
                      fixedPreview.hasMismatch
                        ? "status-text--danger"
                        : "status-text--safe"
                    }`}
                  >
                    {fixedPreview.hasMismatch ? "MISMATCH — STOPPED" : "MATCH"}
                  </span>
                )}
              </div>

              {!fixedPreview ? (
                <p className="inline-hint">
                  Type a friend&apos;s address and a coin number first.
                </p>
              ) : (
                <>
                  {fixedPreview.hasMismatch && (
                    <div className="result-box result-box--danger" role="alert">
                      <strong>Warning! Someone changed the address.</strong>
                      <p>
                        The real address does not match your friend. Sending is
                        blocked.
                      </p>
                    </div>
                  )}

                  <dl className="decode-list">
                    <div>
                      <dt>Address you typed</dt>
                      <dd>
                        <code>{shorten(fixedPreview.typedRecipient)}</code>
                      </dd>
                    </div>
                    <div>
                      <dt>Real address being sent to</dt>
                      <dd>
                        <code>{shorten(fixedPreview.decodedRecipient)}</code>{" "}
                        <strong
                          className={
                            fixedPreview.recipientMatches
                              ? "status-text--safe"
                              : "status-text--danger"
                          }
                        >
                          {fixedPreview.recipientMatches
                            ? "(Matches)"
                            : "(Wrong address!)"}
                        </strong>
                      </dd>
                    </div>
                    <div>
                      <dt>Real coin amount</dt>
                      <dd>
                        <strong>
                          {formatLab(fixedPreview.decodedAmountWei)}
                        </strong>{" "}
                        <strong
                          className={
                            fixedPreview.amountMatches
                              ? "status-text--safe"
                              : "status-text--danger"
                          }
                        >
                          {fixedPreview.amountMatches ? "(Matches)" : "(Wrong!)"}
                        </strong>
                      </dd>
                    </div>
                  </dl>
                </>
              )}
            </div>
          )}
        </div>

        {txOutcome && (
          <div
            className={`result-box result-box--${txOutcome.tone}`}
            role="status"
          >
            <strong>{txOutcome.headline}</strong>
            <p>{txOutcome.detail}</p>
          </div>
        )}

        {errorMessage && <p className="feedback-error">{errorMessage}</p>}
      </section>

      {/* Sections 4 & 5 + collapsed For developers */}
      <ExplainPanel
        whatHappened={
          isVulnerable
            ? [
                "You typed your friend's address into the box.",
                "The sneaky price box swapped it for the thief's address behind the scenes.",
                "The website you see still looked normal.",
                "The Unsafe version sent your coins straight to the thief.",
              ]
            : [
                "Before sending, the Safe version checked what you were really about to do.",
                "It compared the real address against the address you typed.",
                "When the price box swapped it, the Safe version blocked the send.",
              ]
        }
        safetyTips={[
          "Always check the start and end of the address inside your wallet popup.",
          "Never trust only what a website shows on screen.",
          "Try sending a tiny test amount first when sending to someone new.",
        ]}
        developerNotes={
          <div className="cli-guide">
            <p>
              This lab loads <code>/third-party/price-widget.js</code>. When
              toggled ON, it mutates <code>window.__LAB3_SHARED_TX__</code> to
              replace the recipient with Hardhat Account #1.
            </p>
            <p>
              In Fixed mode, the page encodes <code>LabToken.transfer</code>,
              decodes it back with{" "}
              <code>ethers.Interface.parseTransaction()</code>, and blocks
              submission if the decoded recipient or amount differs from user
              input.
            </p>
            {fixedPreview && (
              <p>
                Encoded hex payload:{" "}
                <code className="calldata-hex">{fixedPreview.encodedData}</code>
              </p>
            )}
          </div>
        }
      />
    </div>
  );
}
