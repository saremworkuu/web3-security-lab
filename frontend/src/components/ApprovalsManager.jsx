import { useCallback, useEffect, useState } from "react";
import { ethers } from "ethers";
import contracts from "../contracts.json";
import { useWallet } from "../context/WalletContext.jsx";
import { formatWeb3Error } from "../utils/formatWeb3Error.js";
import HelpTip from "./HelpTip.jsx";

// Practice address for the Trusted Staking app used in Safe version
export const TRUSTED_STAKING_ADDRESS =
  "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";

const UNLIMITED_THRESHOLD = 10n ** 30n;

function formatPermission(rawValue) {
  if (rawValue === null || rawValue === undefined) return "—";
  if (rawValue === 0n) return "0.00 LAB";
  if (rawValue >= UNLIMITED_THRESHOLD) return "No limit";
  const num = Number(ethers.formatUnits(rawValue, 18));
  return `${num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })} LAB`;
}

function getPermissionStatus(rawValue, isUntrusted) {
  if (rawValue === null || rawValue === undefined) {
    return { label: "Checking...", tone: "neutral" };
  }
  if (rawValue === 0n) {
    return { label: "Safe (cannot spend)", tone: "safe" };
  }
  if (rawValue >= UNLIMITED_THRESHOLD) {
    return { label: "Can spend all your coins", tone: "danger" };
  }
  if (isUntrusted) {
    return { label: "Untrusted app can spend", tone: "danger" };
  }
  return { label: "Small limit set", tone: "neutral" };
}

/**
 * Lists apps that have permission to spend your coins, with a button to take
 * back permission (set the limit back to 0).
 */
export default function ApprovalsManager() {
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

  const [allowances, setAllowances] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [revokingAddress, setRevokingAddress] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [errorText, setErrorText] = useState("");

  const tokenAddress = contracts?.LabToken?.address;
  const tokenAbi = contracts?.LabToken?.abi;
  const drainerAddress = contracts?.ToyDrainer?.address;

  const spenders = [
    {
      id: "toy-drainer",
      label: "Fake gift app (thief)",
      address: drainerAddress,
      isUntrusted: true,
    },
    {
      id: "trusted-staking",
      label: "Trusted Staking app",
      address: TRUSTED_STAKING_ADDRESS,
      isUntrusted: false,
    },
  ].filter((item) => Boolean(item.address));

  const loadAllowances = useCallback(async () => {
    if (
      !isConnected ||
      !provider ||
      !account ||
      !isCorrectNetwork ||
      !tokenAddress ||
      !tokenAbi?.length
    ) {
      setAllowances({});
      return;
    }

    setIsLoading(true);
    setErrorText("");

    try {
      const code = await provider.getCode(tokenAddress);
      if (code === "0x") {
        setAllowances({});
        setErrorText(
          "The practice network restarted. Run the deploy step again."
        );
        return;
      }

      const token = new ethers.Contract(tokenAddress, tokenAbi, provider);
      const entries = await Promise.all(
        spenders.map(async (spender) => {
          const amount = await token.allowance(account, spender.address);
          return [spender.address, amount];
        })
      );

      setAllowances(Object.fromEntries(entries));
    } catch (err) {
      setErrorText(
        formatWeb3Error(
          err,
          "Could not check permissions. Click 'Check permissions' to try again."
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [account, isConnected, isCorrectNetwork, provider, tokenAbi, tokenAddress]);

  useEffect(() => {
    loadAllowances();
  }, [loadAllowances, refreshTick]);

  // FIX: Taking back permission sets the app's spending limit back to zero.
  async function handleTakeBackPermission(spender) {
    if (!signer || !tokenAddress || !tokenAbi?.length) return;

    setRevokingAddress(spender.address);
    setFeedback("");
    setErrorText("");

    try {
      await assertLocalChain();
      const tokenWithSigner = new ethers.Contract(tokenAddress, tokenAbi, signer);
      const tx = await tokenWithSigner.approve(spender.address, 0n);
      setFeedback(`Taking back permission from ${spender.label}...`);
      await tx.wait();
      setFeedback(
        `Done! ${spender.label} now has zero permission to spend your coins.`
      );
      triggerBalanceRefresh();
    } catch (err) {
      setErrorText(
        formatWeb3Error(
          err,
          "Could not take back permission. Please try again."
        )
      );
    } finally {
      setRevokingAddress(null);
    }
  }

  return (
    <section className="panel" aria-label="Apps with permission to spend your coins">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            Apps with permission to spend your coins{" "}
            <HelpTip
              term="take back permission"
              meaning="Sets an app's spending limit back to zero, like changing your house lock."
            />
          </h2>
          <p className="panel-subtitle">
            Check which apps can move your test coins. Take back permission at
            any time.
          </p>
        </div>

        {isConnected && isCorrectNetwork && (
          <button
            type="button"
            className="secondary-btn"
            onClick={loadAllowances}
            disabled={isLoading}
          >
            {isLoading ? "Checking..." : "Check permissions"}
          </button>
        )}
      </div>

      {!isConnected ? (
        <p className="empty-state">
          Your wallet is not connected. Click &lsquo;Connect wallet&rsquo; to
          see your permissions.
        </p>
      ) : !isCorrectNetwork ? (
        <p className="empty-state">
          You are on the wrong network. Click &lsquo;Switch to practice
          network&rsquo; to continue.
        </p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>The app that can spend your coins</th>
                  <th>Spending limit</th>
                  <th>Status</th>
                  <th className="table-col-action">Action</th>
                </tr>
              </thead>
              <tbody>
                {spenders.map((spender) => {
                  const amount = allowances[spender.address];
                  const status = getPermissionStatus(amount, spender.isUntrusted);
                  const isZero = amount === 0n || amount === undefined;
                  const isBusy = revokingAddress === spender.address;

                  return (
                    <tr key={spender.id}>
                      <td>
                        <div className="spender-name">{spender.label}</div>
                        <code className="spender-addr">{spender.address}</code>
                      </td>
                      <td className="mono-cell">{formatPermission(amount)}</td>
                      <td>
                        <span
                          className={`status-text status-text--${status.tone}`}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="table-col-action">
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => handleTakeBackPermission(spender)}
                          disabled={isZero || isBusy}
                        >
                          {isBusy ? "Working..." : "Take back permission"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {feedback && <p className="feedback-ok">{feedback}</p>}
          {errorText && <p className="feedback-error">{errorText}</p>}
        </>
      )}
    </section>
  );
}
