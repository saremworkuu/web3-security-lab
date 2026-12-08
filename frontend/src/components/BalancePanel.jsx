import { useCallback, useEffect, useRef, useState } from "react";
import { ethers } from "ethers";
import contracts from "../contracts.json";
import { useWallet } from "../context/WalletContext.jsx";
import { formatWeb3Error } from "../utils/formatWeb3Error.js";
import HelpTip from "./HelpTip.jsx";

// Treat very large numbers as "No limit" so beginners can read it easily
const UNLIMITED_THRESHOLD = 10n ** 30n;
const MIN_PRACTICE_ETH = 10n ** 16n; // 0.01 ETH threshold for auto gas top-up

async function requestLocalEthTopUp(address) {
  if (!address) return false;
  try {
    const res = await fetch("/api/local-fund-eth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.funded);
  } catch {
    return false;
  }
}

function formatTokenAmount(rawValue) {
  if (rawValue === null || rawValue === undefined) return "—";
  if (rawValue >= UNLIMITED_THRESHOLD) {
    return "No limit";
  }
  const formatted = Number(ethers.formatUnits(rawValue, 18));
  return `${formatted.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })} LAB`;
}

function formatEthAmount(rawValue) {
  if (rawValue === null || rawValue === undefined) return "—";
  const formatted = Number(ethers.formatEther(rawValue));
  return `${formatted.toLocaleString(undefined, {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  })} ETH`;
}

/**
 * Shows your practice coins and whether the thief app has permission to spend them.
 */
export default function BalancePanel() {
  const {
    provider,
    signer,
    account,
    isConnected,
    isCorrectNetwork,
    refreshTick,
    triggerBalanceRefresh,
    assertLocalChain,
  } = useWallet();

  const [ethBalance, setEthBalance] = useState(null);
  const [labBalance, setLabBalance] = useState(null);
  const [drainerAllowance, setDrainerAllowance] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const autoFundedAccountsRef = useRef(new Set());

  const tokenAddress = contracts?.LabToken?.address;
  const tokenAbi = contracts?.LabToken?.abi;
  const drainerAddress = contracts?.ToyDrainer?.address;

  const loadBalances = useCallback(async () => {
    if (!isConnected || !provider || !account || !isCorrectNetwork) {
      setEthBalance(null);
      setLabBalance(null);
      setDrainerAllowance(null);
      setErrorMessage("");
      return;
    }

    setIsLoading(true);
    setErrorMessage("");

    try {
      let eth = await provider.getBalance(account);
      if (
        eth < MIN_PRACTICE_ETH &&
        !autoFundedAccountsRef.current.has(account.toLowerCase())
      ) {
        autoFundedAccountsRef.current.add(account.toLowerCase());
        const funded = await requestLocalEthTopUp(account);
        if (funded) {
          eth = await provider.getBalance(account);
          setStatusMessage(
            "Added 10 practice ETH so your wallet can pay local network fees."
          );
        }
      }
      setEthBalance(eth);

      if (!tokenAddress || !tokenAbi?.length || !drainerAddress) {
        setLabBalance(null);
        setDrainerAllowance(null);
        setErrorMessage(
          "The practice apps are not ready yet. Run the deploy step first."
        );
        return;
      }

      // Check that the practice coin program exists on the running network
      const code = await provider.getCode(tokenAddress);
      if (code === "0x") {
        setLabBalance(null);
        setDrainerAllowance(null);
        setErrorMessage(
          "The practice network restarted. Run the deploy step again to load your coins."
        );
        return;
      }

      const tokenContract = new ethers.Contract(tokenAddress, tokenAbi, provider);
      const [bal, allow] = await Promise.all([
        tokenContract.balanceOf(account),
        tokenContract.allowance(account, drainerAddress),
      ]);

      setLabBalance(bal);
      setDrainerAllowance(allow);
    } catch (err) {
      setErrorMessage(
        formatWeb3Error(
          err,
          "Could not load your coins. Click 'Update balances' to try again."
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    account,
    drainerAddress,
    isConnected,
    isCorrectNetwork,
    provider,
    tokenAbi,
    tokenAddress,
  ]);

  useEffect(() => {
    loadBalances();
  }, [loadBalances, refreshTick]);

  async function handleClaimTestTokens() {
    if (!signer || !tokenAddress || !tokenAbi?.length) return;
    setIsClaiming(true);
    setStatusMessage("");
    setErrorMessage("");

    try {
      await assertLocalChain();
      if (ethBalance === null || ethBalance < MIN_PRACTICE_ETH) {
        await requestLocalEthTopUp(account);
      }
      const tokenWithSigner = new ethers.Contract(tokenAddress, tokenAbi, signer);
      const tx = await tokenWithSigner.claimTestTokens();
      setStatusMessage("Adding 1,000 test coins to your wallet...");
      await tx.wait();
      setStatusMessage("Done! You now have 1,000 more test coins.");
      triggerBalanceRefresh();
    } catch (err) {
      setErrorMessage(
        formatWeb3Error(
          err,
          "Could not get test coins. Please try clicking the button again."
        )
      );
    } finally {
      setIsClaiming(false);
    }
  }

  const hasPermission = drainerAllowance !== null && drainerAllowance > 0n;

  return (
    <section className="panel balance-panel" aria-label="Your practice wallet">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            Your practice wallet{" "}
            <HelpTip
              term="wallet"
              meaning="An app that holds your coins, like a locked purse."
            />
          </h2>
          <p className="panel-subtitle">
            All numbers here use fake play coins on our practice network.
          </p>
        </div>

        {isConnected && isCorrectNetwork && (
          <div className="panel-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={loadBalances}
              disabled={isLoading}
            >
              {isLoading ? "Updating..." : "Update balances"}
            </button>
            <button
              type="button"
              className="primary-btn"
              onClick={handleClaimTestTokens}
              disabled={isClaiming || Boolean(errorMessage)}
            >
              {isClaiming ? "Getting coins..." : "Get 1,000 test coins"}
            </button>
          </div>
        )}
      </div>

      {!isConnected ? (
        <p className="empty-state">
          Your wallet is not connected. Click &lsquo;Connect wallet&rsquo; at
          the top to start.
        </p>
      ) : !isCorrectNetwork ? (
        <p className="empty-state">
          You are on the wrong network. Click &lsquo;Switch to practice
          network&rsquo; to see your coins.
        </p>
      ) : (
        <>
          <div className="balance-grid">
            <div className="metric-block">
              <span className="metric-label">
                Practice ETH (for network fees){" "}
                <HelpTip
                  term="network fee"
                  meaning="A tiny payment to record a move, like buying a postage stamp."
                />
              </span>
              <span className="metric-value">{formatEthAmount(ethBalance)}</span>
            </div>

            <div className="metric-block">
              <span className="metric-label">Your test coins (LAB)</span>
              <span className="metric-value">{formatTokenAmount(labBalance)}</span>
            </div>

            <div className="metric-block">
              <span className="metric-label">
                Thief&apos;s permission to spend your coins{" "}
                <HelpTip
                  term="permission to spend your coins"
                  meaning="A rule that lets an app take your coins, like a spare house key."
                />
              </span>
              <span
                className={`metric-value ${
                  hasPermission ? "metric-value--danger" : "metric-value--safe"
                }`}
              >
                {formatTokenAmount(drainerAllowance)}
              </span>
              <span className="metric-note">
                {drainerAllowance === null
                  ? "Checking..."
                  : drainerAllowance >= UNLIMITED_THRESHOLD
                  ? "The thief app can take all your coins."
                  : drainerAllowance > 0n
                  ? "The thief app can take up to this amount."
                  : "Safe. The thief app cannot touch your coins."}
              </span>
            </div>
          </div>

          {labBalance === 0n && !errorMessage && (
            <p className="faucet-tip">
              You have 0 test coins right now. Click{" "}
              <strong>Get 1,000 test coins</strong> above to begin.
            </p>
          )}
          {statusMessage && <p className="feedback-ok">{statusMessage}</p>}
          {errorMessage && <p className="feedback-error">{errorMessage}</p>}
        </>
      )}
    </section>
  );
}
