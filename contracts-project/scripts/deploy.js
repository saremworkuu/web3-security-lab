const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  // Safety check: refuse to deploy anywhere except the local Hardhat chain (31337)
  const network = await hre.ethers.provider.getNetwork();
  if (network.chainId !== 31337n) {
    throw new Error(
      `SAFETY STOP: Refusing to deploy on chainId ${network.chainId}. Only local chainId 31337 is allowed.`
    );
  }

  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying to local Hardhat chain (chainId 31337)");
  console.log("Using Hardhat public test account #0:", deployer.address);

  // 1. Deploy LabToken (ERC20 + ERC20Permit with public 1000 LAB test faucet)
  const LabToken = await hre.ethers.getContractFactory("LabToken");
  const labToken = await LabToken.deploy();
  await labToken.waitForDeployment();
  const labTokenAddress = await labToken.getAddress();
  console.log("LabToken deployed to:  ", labTokenAddress);

  // 2. Deploy ToyDrainer (local teaching contract only)
  const ToyDrainer = await hre.ethers.getContractFactory("ToyDrainer");
  const toyDrainer = await ToyDrainer.deploy();
  await toyDrainer.waitForDeployment();
  const toyDrainerAddress = await toyDrainer.getAddress();
  console.log("ToyDrainer deployed to:", toyDrainerAddress);

  // Read compiled ABIs from Hardhat artifacts
  const labTokenArtifact = await hre.artifacts.readArtifact("LabToken");
  const toyDrainerArtifact = await hre.artifacts.readArtifact("ToyDrainer");

  // Write addresses + ABIs directly to /frontend/src/contracts.json
  const output = {
    chainId: 31337,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
    LabToken: {
      address: labTokenAddress,
      abi: labTokenArtifact.abi,
    },
    ToyDrainer: {
      address: toyDrainerAddress,
      abi: toyDrainerArtifact.abi,
    },
  };

  const outFile = path.resolve(__dirname, "../../frontend/src/contracts.json");
  fs.writeFileSync(outFile, JSON.stringify(output, null, 2));
  console.log("Saved addresses + ABIs to:", outFile);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
