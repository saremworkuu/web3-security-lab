const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("LabToken & ToyDrainer (Local Teaching Sandbox)", function () {
  async function deployFixture() {
    // Hardhat built-in public test accounts (never real keys)
    const [deployer, victim, attacker] = await ethers.getSigners();

    const LabToken = await ethers.getContractFactory("LabToken");
    const labToken = await LabToken.deploy();
    await labToken.waitForDeployment();

    const ToyDrainer = await ethers.getContractFactory("ToyDrainer");
    const toyDrainer = await ToyDrainer.deploy();
    await toyDrainer.waitForDeployment();

    return { labToken, toyDrainer, deployer, victim, attacker };
  }

  it("mints 1000 LAB to the caller via claimTestTokens()", async function () {
    const { labToken, victim } = await deployFixture();

    await labToken.connect(victim).claimTestTokens();

    expect(await labToken.name()).to.equal("LabToken");
    expect(await labToken.symbol()).to.equal("LAB");
    expect(await labToken.balanceOf(victim.address)).to.equal(
      ethers.parseUnits("1000", 18)
    );
  });

  it("allows ToyDrainer.pullFunds() after the victim approves it", async function () {
    const { labToken, toyDrainer, victim, attacker } = await deployFixture();
    const tokenAddress = await labToken.getAddress();
    const drainerAddress = await toyDrainer.getAddress();
    const pullAmount = ethers.parseUnits("250", 18);

    // 1. Victim gets 1,000 test LAB from the faucet
    await labToken.connect(victim).claimTestTokens();

    // 2. Victim approves ToyDrainer to spend 250 LAB
    await labToken.connect(victim).approve(drainerAddress, pullAmount);

    // 3. Toy attacker triggers pullFunds()
    await toyDrainer
      .connect(attacker)
      .pullFunds(tokenAddress, victim.address, pullAmount);

    // 4. Verify balances changed: victim lost 250 LAB, ToyDrainer received 250 LAB
    expect(await labToken.balanceOf(victim.address)).to.equal(
      ethers.parseUnits("750", 18)
    );
    expect(await labToken.balanceOf(drainerAddress)).to.equal(pullAmount);
  });

  it("reverts ToyDrainer.pullFunds() when the victim has NOT granted approval", async function () {
    const { labToken, toyDrainer, victim, attacker } = await deployFixture();
    const tokenAddress = await labToken.getAddress();
    const pullAmount = ethers.parseUnits("100", 18);

    // Victim has 1,000 LAB, but never approved ToyDrainer
    await labToken.connect(victim).claimTestTokens();

    await expect(
      toyDrainer
        .connect(attacker)
        .pullFunds(tokenAddress, victim.address, pullAmount)
    ).to.be.revertedWithCustomError(labToken, "ERC20InsufficientAllowance");
  });

  it("allows ToyDrainer.pullWithPermit() with a valid EIP-2612 permit signature", async function () {
    const { labToken, toyDrainer, victim, attacker } = await deployFixture();
    const tokenAddress = await labToken.getAddress();
    const drainerAddress = await toyDrainer.getAddress();
    const value = ethers.parseUnits("400", 18);

    // 1. Victim gets 1,000 test LAB from the faucet
    await labToken.connect(victim).claimTestTokens();

    // 2. Victim signs an off-chain EIP-2612 Permit message (gasless approval)
    const nonce = await labToken.nonces(victim.address);
    const block = await ethers.provider.getBlock("latest");
    const deadline = block.timestamp + 3600; // 1 hour from now

    const domain = {
      name: "LabToken",
      version: "1",
      chainId: 31337,
      verifyingContract: tokenAddress,
    };

    const types = {
      Permit: [
        { name: "owner", type: "address" },
        { name: "spender", type: "address" },
        { name: "value", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    };

    const message = {
      owner: victim.address,
      spender: drainerAddress,
      value,
      nonce,
      deadline,
    };

    const signature = await victim.signTypedData(domain, types, message);
    const { v, r, s } = ethers.Signature.from(signature);

    // 3. Toy attacker submits the permit signature and pulls tokens in one transaction
    await toyDrainer
      .connect(attacker)
      .pullWithPermit(tokenAddress, victim.address, value, deadline, v, r, s);

    // 4. Verify balances changed
    expect(await labToken.balanceOf(victim.address)).to.equal(
      ethers.parseUnits("600", 18)
    );
    expect(await labToken.balanceOf(drainerAddress)).to.equal(value);
  });

  it("drains the victim's full balance when pullWithPermit() receives a MaxUint256 permit", async function () {
    const { labToken, toyDrainer, victim, attacker } = await deployFixture();
    const tokenAddress = await labToken.getAddress();
    const drainerAddress = await toyDrainer.getAddress();

    await labToken.connect(victim).claimTestTokens();

    const nonce = await labToken.nonces(victim.address);
    const block = await ethers.provider.getBlock("latest");
    const farFutureDeadline = block.timestamp + 60 * 60 * 24 * 365 * 10; // 10 years

    const domain = {
      name: "LabToken",
      version: "1",
      chainId: 31337,
      verifyingContract: tokenAddress,
    };

    const types = {
      Permit: [
        { name: "owner", type: "address" },
        { name: "spender", type: "address" },
        { name: "value", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    };

    const message = {
      owner: victim.address,
      spender: drainerAddress,
      value: ethers.MaxUint256,
      nonce,
      deadline: farFutureDeadline,
    };

    const signature = await victim.signTypedData(domain, types, message);
    const { v, r, s } = ethers.Signature.from(signature);

    await toyDrainer
      .connect(attacker)
      .pullWithPermit(
        tokenAddress,
        victim.address,
        ethers.MaxUint256,
        farFutureDeadline,
        v,
        r,
        s
      );

    expect(await labToken.balanceOf(victim.address)).to.equal(0n);
    expect(await labToken.balanceOf(drainerAddress)).to.equal(
      ethers.parseUnits("1000", 18)
    );
  });
});
