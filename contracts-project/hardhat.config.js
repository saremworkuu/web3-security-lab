require("@nomicfoundation/hardhat-toolbox");

/**
 * Hardhat configuration for Web3 Security Lab.
 *
 * SAFETY RULE:
 * - Local chain ONLY (chainId 31337).
 * - Never add mainnet, public testnets, or real private keys here.
 * - Uses only Hardhat's built-in public test accounts.
 */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: false,
      },
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
  },
};
