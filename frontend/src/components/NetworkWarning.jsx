import { useWallet } from "../context/WalletContext.jsx";

/**
 * Calm notice shown if your wallet is on the wrong network or could not connect.
 */
export default function NetworkWarning() {
  const {
    chainId,
    isConnected,
    isCorrectNetwork,
    walletError,
    switchToLocalNetwork,
  } = useWallet();

  const showWrongNetwork = isConnected && chainId !== null && !isCorrectNetwork;

  if (!showWrongNetwork && !walletError) {
    return null;
  }

  return (
    <div className="notice-stack">
      {showWrongNetwork && (
        <div className="network-warning" role="alert">
          <div className="network-warning__text">
            <strong>You are on the wrong network.</strong> This site only works
            on our practice network. Please switch before clicking any lab
            buttons.
          </div>
          <button
            type="button"
            className="warning-btn"
            onClick={switchToLocalNetwork}
          >
            Switch to practice network
          </button>
        </div>
      )}

      {walletError && (
        <div className="wallet-error-bar" role="status">
          <strong>Wallet note:</strong> {walletError}
        </div>
      )}
    </div>
  );
}
