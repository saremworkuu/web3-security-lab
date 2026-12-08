/**
 * Turns wallet error messages into short, calm sentences.
 * Each message explains what happened and what you should do next.
 */
export function formatWeb3Error(
  err,
  fallback = "That step did not finish. Please try clicking the button again."
) {
  if (!err) return fallback;

  console.error("[Web3 Security Lab]", err);

  if (err?.code === "ACTION_REJECTED" || err?.code === 4001) {
    return "You clicked Cancel in your wallet. Nothing changed.";
  }

  const nestedError = err?.error || err?.info?.error;
  const rawText = [
    err?.shortMessage,
    err?.reason,
    nestedError?.message,
    nestedError?.data?.message,
    err?.message,
  ]
    .filter(Boolean)
    .join(" ");

  const lower = rawText.toLowerCase();
  const errorCode = nestedError?.code ?? err?.code;

  if (
    errorCode === -32002 ||
    lower.includes("already pending") ||
    lower.includes("request of type")
  ) {
    return "MetaMask already has an open or pending prompt. Click the MetaMask fox icon in your browser toolbar to approve or cancel it.";
  }

  if (errorCode === 4100 || lower.includes("not been authorized")) {
    return "MetaMask has not authorized this account. Disconnect and click 'Connect wallet' again.";
  }

  if (lower.includes("practice network") || lower.includes("wrong network")) {
    return "You are on the wrong network. Click 'Switch to practice network' to continue.";
  }

  if (
    lower.includes("nonce") &&
    (lower.includes("too high") ||
      lower.includes("too low") ||
      lower.includes("expected"))
  ) {
    return "Your wallet is out of sync. Open MetaMask settings and clear activity data.";
  }

  if (
    lower.includes("insufficient funds") ||
    lower.includes("doesn't have enough funds")
  ) {
    return "Your wallet needs practice ETH for network fees. Refresh the page or click 'Get 1,000 test coins' to top up automatically.";
  }

  if (
    lower.includes("erc20insufficientbalance") ||
    lower.includes("insufficient balance")
  ) {
    return "You do not have enough test coins. Click 'Get 1,000 test coins' first.";
  }

  if (lower.includes("erc20insufficientallowance")) {
    return "That app does not have permission to spend your coins.";
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("econnrefused") ||
    lower.includes("network error")
  ) {
    return "The practice network is not running. Start it in your terminal first.";
  }

  const method = err?.payload?.method ? `${err.payload.method}: ` : "";
  const detail =
    nestedError?.data?.message ||
    nestedError?.message ||
    err?.shortMessage ||
    err?.reason ||
    err?.message;
  if (detail) {
    const codePrefix =
      errorCode !== undefined && errorCode !== "UNKNOWN_ERROR"
        ? `[${errorCode}] `
        : "";
    const shortDetail = `${method}${codePrefix}${String(detail)}`.slice(0, 180);
    return `${fallback} (${shortDetail})`;
  }

  return fallback;
}
