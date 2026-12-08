import fs from "fs";
import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { runScan, formatScanReport } from "../scripts/scan-secrets.js";

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const BYTES32_RE = /^0x[0-9a-fA-F]{64}$/;
const UINT_RE = /^\d{1,78}$/;
const LOCAL_RPC_URL = "http://127.0.0.1:8545";
const HARDHAT_FAUCET_ACCOUNT = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const TEN_ETH_HEX = "0x8ac7230489e80000"; // 10 ETH in wei
const ONE_ETH_WEI = 10n ** 18n;

async function callLocalRpc(method, params = []) {
  const rpcRes = await fetch(LOCAL_RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json = await rpcRes.json();
  if (json.error) {
    throw new Error(json.error.message || `RPC ${method} failed`);
  }
  return json.result;
}

/**
 * Blocks cross-site requests from unrelated browser tabs to local dev endpoints.
 * Allows requests with no Origin header (same-origin / CLI curl) or an Origin
 * whose host matches the current request's Host header.
 */
function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const reqHost = req.headers["x-forwarded-host"] || req.headers.host;
    return Boolean(reqHost) && originHost === reqHost;
  } catch {
    return false;
  }
}

/**
 * Tiny local-only dev endpoints for educational labs:
 * - POST /api/local-fund-eth     (Auto-faucet): sends 10 local test ETH on chain 31337
 * - POST /api/local-permit-inbox (Lab 2): saves captured EIP-712 Permit JSON
 * - GET  /api/local-scan-secrets (Lab 4): runs scripts/scan-secrets.js live
 */
function localLabHelpersPlugin() {
  const allowedScriptsDir = path.resolve(__dirname, "../contracts-project/scripts");

  return {
    name: "local-lab-helpers",
    configureServer(server) {
      server.middlewares.use("/api/local-fund-eth", (req, res) => {
        if (!isSameOriginRequest(req)) {
          res.statusCode = 403;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Cross-origin requests are blocked." }));
          return;
        }

        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        let body = "";
        let tooLarge = false;
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 4_096) {
            tooLarge = true;
            req.destroy();
          }
        });

        req.on("end", async () => {
          if (tooLarge) return;

          try {
            const payload = JSON.parse(body || "{}");
            if (typeof payload.address !== "string" || !ADDRESS_RE.test(payload.address)) {
              res.statusCode = 400;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Valid EVM address required." }));
              return;
            }

            const chainIdHex = await callLocalRpc("eth_chainId");
            if (Number(chainIdHex) !== 31337) {
              res.statusCode = 403;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Local chainId 31337 required." }));
              return;
            }

            const currentBalHex = await callLocalRpc("eth_getBalance", [
              payload.address,
              "latest",
            ]);
            if (BigInt(currentBalHex) >= ONE_ETH_WEI) {
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ funded: false, alreadyHasEth: true }));
              return;
            }

            const txHash = await callLocalRpc("eth_sendTransaction", [
              {
                from: HARDHAT_FAUCET_ACCOUNT,
                to: payload.address,
                value: TEN_ETH_HEX,
              },
            ]);

            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ funded: true, txHash }));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(
              JSON.stringify({
                error: err?.message || "Could not send local practice ETH.",
              })
            );
          }
        });
      });

      server.middlewares.use("/api/local-scan-secrets", (req, res) => {
        if (!isSameOriginRequest(req)) {
          res.statusCode = 403;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Cross-origin requests are blocked." }));
          return;
        }

        if (req.method !== "GET") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        try {
          const findings = runScan();
          const report = formatScanReport(findings);
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ findings, report }));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(
            JSON.stringify({
              error: err?.message || "Secret scan failed.",
            })
          );
        }
      });

      server.middlewares.use("/api/local-permit-inbox", (req, res) => {
        if (!isSameOriginRequest(req)) {
          res.statusCode = 403;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Cross-origin requests are blocked." }));
          return;
        }

        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        let body = "";
        let tooLarge = false;
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 16_384) {
            tooLarge = true;
            req.destroy();
          }
        });

        req.on("end", () => {
          if (tooLarge) return;

          try {
            const payload = JSON.parse(body);

            // Strictly validate local chainId 31337 and exact EIP-712 field formats
            const nonceStr = String(payload.nonce ?? "0");
            const isValid =
              Number(payload.chainId) === 31337 &&
              typeof payload.owner === "string" &&
              ADDRESS_RE.test(payload.owner) &&
              typeof payload.spender === "string" &&
              ADDRESS_RE.test(payload.spender) &&
              typeof payload.value === "string" &&
              UINT_RE.test(payload.value) &&
              typeof payload.deadline === "string" &&
              UINT_RE.test(payload.deadline) &&
              UINT_RE.test(nonceStr) &&
              (payload.v === 27 || payload.v === 28) &&
              typeof payload.r === "string" &&
              BYTES32_RE.test(payload.r) &&
              typeof payload.s === "string" &&
              BYTES32_RE.test(payload.s);

            if (!isValid) {
              res.statusCode = 400;
              res.setHeader("Content-Type", "application/json");
              res.end(
                JSON.stringify({
                  error:
                    "Invalid or non-local permit payload (valid EIP-712 fields on chainId 31337 required).",
                })
              );
              return;
            }

            const sanitized = {
              chainId: 31337,
              owner: payload.owner,
              spender: payload.spender,
              value: payload.value,
              nonce: nonceStr,
              deadline: payload.deadline,
              v: payload.v,
              r: payload.r,
              s: payload.s,
              capturedAt: new Date().toISOString(),
            };

            // Explicit path confinement check
            const outPath = path.resolve(
              allowedScriptsDir,
              "captured-permit.json"
            );
            if (!outPath.startsWith(allowedScriptsDir + path.sep)) {
              res.statusCode = 403;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Invalid destination path." }));
              return;
            }

            fs.writeFileSync(outPath, JSON.stringify(sanitized, null, 2));

            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(
              JSON.stringify({
                saved: true,
                filePath: "contracts-project/scripts/captured-permit.json",
              })
            );
          } catch {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Malformed JSON body." }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localLabHelpersPlugin()],
  server: {
    port: 3000,
    host: "0.0.0.0",
    allowedHosts: true,
    // Respect AI Studio's DISABLE_HMR environment variable when running in preview
    hmr: process.env.DISABLE_HMR !== "true",
    watch: process.env.DISABLE_HMR === "true" ? null : {},
  },
});
