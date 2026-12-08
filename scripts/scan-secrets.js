/**
 * ============================================================================
 * EDUCATIONAL SANDBOX — LOCAL SECRET SCANNER (Lab 4: Repo Leak)
 * ============================================================================
 * Scans the repository for 64-character hexadecimal strings (the exact length
 * of an Ethereum private key) and prints the file path and line number.
 *
 * Run from the repository root:
 *   node scripts/scan-secrets.js
 * ============================================================================
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

// Skip dependency, build, and generated ABI directories
const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "artifacts",
  "cache",
  "typechain-types",
  "coverage",
]);

const IGNORED_FILES = new Set([
  "package-lock.json",
  "contracts.json",
  "scan-secrets.js",
]);

// Match standalone 64-character hex strings (with optional 0x prefix)
const HEX_64_REGEX = /(?<![0-9a-fA-F])(?:0x)?[0-9a-fA-F]{64}(?![0-9a-fA-F])/g;

function maskMatch(hex) {
  const prefix = hex.slice(0, 10);
  const suffix = hex.slice(-6);
  return `${prefix}...${suffix}`;
}

function scanDirectory(dirPath, findings) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      scanDirectory(path.join(dirPath, entry.name), findings);
      continue;
    }

    if (!entry.isFile() || IGNORED_FILES.has(entry.name)) continue;

    const fullPath = path.join(dirPath, entry.name);
    const relativePath = path.relative(REPO_ROOT, fullPath);

    // Skip binary or very large files (> 512 KB)
    const stat = fs.statSync(fullPath);
    if (stat.size > 512 * 1024) continue;

    let content;
    try {
      content = fs.readFileSync(fullPath, "utf8");
    } catch {
      continue;
    }

    // Skip files containing null bytes (binary assets)
    if (content.includes("\0")) continue;

    const lines = content.split(/\r?\n/);
    lines.forEach((line, index) => {
      const matches = line.match(HEX_64_REGEX);
      if (!matches) return;

      for (const match of matches) {
        findings.push({
          file: relativePath,
          line: index + 1,
          preview: maskMatch(match),
          length: match.startsWith("0x") ? match.length - 2 : match.length,
        });
      }
    });
  }
}

export function runScan() {
  const findings = [];
  scanDirectory(REPO_ROOT, findings);
  return findings;
}

export function formatScanReport(findings) {
  const lines = [
    "=== Web3 Security Lab: Secret Scanner (64-char hex check) ===",
    "",
  ];

  if (findings.length === 0) {
    lines.push("No 64-character hex strings found.");
  } else {
    lines.push(`Found ${findings.length} potential secret(s):`);
    lines.push("");
    for (const item of findings) {
      lines.push(
        `  [ALERT] ${item.file}:${item.line}  ->  ${item.preview} (${item.length}-char hex)`
      );
    }
    lines.push("");
    lines.push(
      "TIP: Never commit private keys or .env files. Rotate any leaked key immediately."
    );
  }

  return lines.join("\n");
}

// Print report when executed directly via `node scripts/scan-secrets.js`
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const findings = runScan();
  console.log(formatScanReport(findings));
}
