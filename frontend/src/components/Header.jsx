import { Link } from "react-router-dom";
import { useSecurityMode } from "../context/SecurityModeContext.jsx";
import { useWallet } from "../context/WalletContext.jsx";

function shortenAddress(address) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Top bar with the site name, Unsafe/Safe switch, and Connect wallet button.
 */
export default function Header() {
  const { mode, setMode } = useSecurityMode();
  const {
    account,
    hasMetaMask,
    isConnected,
    isCorrectNetwork,
    isConnecting,
    connectWallet,
    disconnectWallet,
  } = useWallet();

  return (
    <header className="site-header">
      <div className="header-inner">
        {/* Site logo and name */}
        <Link to="/" className="brand-link">
          <svg
            className="brand-logo"
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M14 2.5L4.5 6.5V13.4C4.5 19.3 8.55 24.45 14 26C19.45 24.45 23.5 19.3 23.5 13.4V6.5L14 2.5Z"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <rect
              x="10.25"
              y="12.5"
              width="7.5"
              height="6"
              rx="1.2"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d="M11.75 12.5V10.6C11.75 9.35 12.75 8.35 14 8.35C15.25 8.35 16.25 9.35 16.25 10.6V12.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span className="brand-text">Web3 Security Lab</span>
        </Link>

        {/* Switch between Unsafe version and Safe version */}
        <div className="mode-toggle" role="group" aria-label="Lab Version">
          <button
            type="button"
            className={`toggle-btn ${
              mode === "vulnerable" ? "toggle-btn--vulnerable" : ""
            }`}
            aria-pressed={mode === "vulnerable"}
            onClick={() => setMode("vulnerable")}
          >
            Unsafe version
          </button>
          <button
            type="button"
            className={`toggle-btn ${mode === "fixed" ? "toggle-btn--fixed" : ""}`}
            aria-pressed={mode === "fixed"}
            onClick={() => setMode("fixed")}
          >
            Safe version
          </button>
        </div>

        {/* Connect or disconnect your wallet */}
        <div className="wallet-zone">
          {isConnected ? (
            <div className="wallet-connected">
              <div className="wallet-meta">
                <span className="wallet-address" title={account}>
                  {shortenAddress(account)}
                </span>
                <span className="meta-separator" aria-hidden="true">
                  /
                </span>
                <span
                  className={
                    isCorrectNetwork
                      ? "network-label network-label--ok"
                      : "network-label network-label--warn"
                  }
                >
                  {isCorrectNetwork ? "Practice network" : "Wrong network"}
                </span>
              </div>
              <button
                type="button"
                className="secondary-btn"
                onClick={disconnectWallet}
              >
                Disconnect wallet
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="primary-btn"
              onClick={connectWallet}
              disabled={isConnecting}
            >
              {isConnecting
                ? "Connecting..."
                : hasMetaMask
                ? "Connect wallet"
                : "Connect wallet"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
