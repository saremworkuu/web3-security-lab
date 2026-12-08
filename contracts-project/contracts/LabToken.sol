// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/**
 * @title LabToken (LAB)
 * @notice Beginner-friendly ERC-20 + ERC-20 Permit token for Web3 Security Lab.
 *
 * SAFETY NOTICE:
 * - EDUCATIONAL SANDBOX - LOCAL TEST CHAIN ONLY (chainId 31337).
 * - These tokens have zero real value and exist only for local learning demos.
 */
contract LabToken is ERC20, ERC20Permit {
    uint256 public constant FAUCET_AMOUNT = 1000 * 10 ** 18; // 1,000 LAB

    event TestTokensClaimed(address indexed recipient, uint256 amount);

    constructor() ERC20("LabToken", "LAB") ERC20Permit("LabToken") {
        require(block.chainid == 31337, "EDUCATIONAL SANDBOX: LOCAL TEST CHAIN ONLY");
    }

    /**
     * @notice Public test faucet that mints 1,000 LAB to whoever calls it.
     *         Kept intentionally simple so students can get test tokens in one click.
     */
    function claimTestTokens() external {
        require(block.chainid == 31337, "EDUCATIONAL SANDBOX: LOCAL TEST CHAIN ONLY");
        _mint(msg.sender, FAUCET_AMOUNT);
        emit TestTokensClaimed(msg.sender, FAUCET_AMOUNT);
    }
}
