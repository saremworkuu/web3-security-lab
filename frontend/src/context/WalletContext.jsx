import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ethers } from "ethers";

export const LOCAL_CHAIN_ID = 31337;
export const LOCAL_CHAIN_ID_HEX = "0x7a69"; // 31337 in hexadecimal
export const LOCAL_RPC_URL = "http://127.0.0.1:8545";
const DISCONNECTED_STORAGE_KEY = "web3_lab_disconnected";

/**
 * WalletContext manages MetaMask connection using ethers v6 BrowserProvider.
 *
 * SAFETY RULE:
 * - Only local Hardhat chain (chainId 31337) is considered safe for labs.
 * - Never ask users to paste private keys; always connect via MetaMask with
 *   Hardhat's public test accounts.
 */
const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [walletError, setWalletError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const hasMetaMask = typeof window !== "undefined" && Boolean(window.ethereum);
  const isConnected = Boolean(account);
  const isCorrectNetwork = chainId === LOCAL_CHAIN_ID;

  // Call this after any transaction so <BalancePanel> re-reads on-chain balances
  const triggerBalanceRefresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  // Check which wallet account and network are active in MetaMask
  const syncWalletState = useCallback(async (requestAccess = false) => {
    if (typeof window === "undefined" || !window.ethereum) {
      setWalletError(
        "No wallet app was found. Install MetaMask in this browser to try the labs."
      );
      return;
    }

    setWalletError("");
    if (requestAccess) {
      setIsConnecting(true);
    }

    try {
      const browserProvider = new ethers.BrowserProvider(window.ethereum);

      // Only open the wallet popup when you click "Connect wallet"
      const accounts = requestAccess
        ? await browserProvider.send("eth_requestAccounts", [])
        : await browserProvider.send("eth_accounts", []);

      const network = await browserProvider.getNetwork();
      const numericChainId = Number(network.chainId);

      setProvider(browserProvider);
      setChainId(numericChainId);

      if (accounts && accounts.length > 0) {
        const activeSigner = await browserProvider.getSigner(accounts[0]);
        setAccount(ethers.getAddress(accounts[0]));
        setSigner(activeSigner);
      } else {
        setAccount(null);
        setSigner(null);
      }
    } catch (err) {
      if (err?.code === 4001) {
        setWalletError(
          "You closed the wallet popup. Click 'Connect wallet' when you are ready."
        );
      } else {
        setWalletError(
          "Could not connect to your wallet. Open MetaMask and click 'Connect wallet' again."
        );
      }
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const connectWallet = useCallback(async () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(DISCONNECTED_STORAGE_KEY);
    }
    await syncWalletState(true);
  }, [syncWalletState]);

  const disconnectWallet = useCallback(async () => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(DISCONNECTED_STORAGE_KEY, "1");
      if (window.ethereum) {
        try {
          await window.ethereum.request({
            method: "wallet_revokePermissions",
            params: [{ eth_accounts: {} }],
          });
        } catch {
          // Older wallets without EIP-2255 fall back to local disconnect state
        }
      }
    }
    setProvider(null);
    setAccount(null);
    setSigner(null);
    setChainId(null);
    setWalletError("");
  }, []);

  // Ask MetaMask to switch to (or add) the local practice network (31337)
  const switchToLocalNetwork = useCallback(async () => {
    if (!window.ethereum) return;
    setWalletError("");

    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: LOCAL_CHAIN_ID_HEX }],
      });
    } catch (switchError) {
      // Error 4902 means MetaMask does not have the practice network saved yet
      if (switchError?.code === 4902) {
        try {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: LOCAL_CHAIN_ID_HEX,
                chainName: "Practice Network (Local 31337)",
                rpcUrls: [LOCAL_RPC_URL],
                nativeCurrency: {
                  name: "Practice ETH",
                  symbol: "ETH",
                  decimals: 18,
                },
              },
            ],
          });
        } catch {
          setWalletError(
            "Could not add the practice network. Please approve the popup in MetaMask."
          );
        }
      } else {
        setWalletError(
          "Could not switch networks. Open MetaMask and pick the practice network."
        );
      }
    }
  }, []);

  // Watch for wallet account or network changes
  useEffect(() => {
    if (typeof window === "undefined" || !window.ethereum) return;

    if (!sessionStorage.getItem(DISCONNECTED_STORAGE_KEY)) {
      syncWalletState(false);
    }

    const handleAccountsChanged = (accounts) => {
      if (
        sessionStorage.getItem(DISCONNECTED_STORAGE_KEY) ||
        !accounts ||
        accounts.length === 0
      ) {
        setAccount(null);
        setSigner(null);
        return;
      }
      syncWalletState(false);
      triggerBalanceRefresh();
    };

    const handleChainChanged = () => {
      if (sessionStorage.getItem(DISCONNECTED_STORAGE_KEY)) return;
      syncWalletState(false);
      triggerBalanceRefresh();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, [syncWalletState, triggerBalanceRefresh]);

  // Safety check before every wallet action so we only ever use the practice network
  const assertLocalChain = useCallback(async () => {
    if (!provider) {
      throw new Error(
        "Your wallet is not connected. Click 'Connect wallet' to start."
      );
    }
    const liveNetwork = await provider.getNetwork();
    if (liveNetwork.chainId !== BigInt(LOCAL_CHAIN_ID)) {
      setChainId(Number(liveNetwork.chainId));
      throw new Error(
        "You are on the wrong network. Click 'Switch to practice network' to continue."
      );
    }
  }, [provider]);

  const value = {
    provider,
    signer,
    account,
    chainId,
    hasMetaMask,
    isConnected,
    isCorrectNetwork,
    isConnecting,
    walletError,
    refreshTick,
    connectWallet,
    disconnectWallet,
    switchToLocalNetwork,
    triggerBalanceRefresh,
    assertLocalChain,
  };

  return (
    <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error("useWallet must be used inside WalletProvider");
  }
  return ctx;
}
