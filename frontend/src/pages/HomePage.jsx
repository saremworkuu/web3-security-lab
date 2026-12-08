import { Link } from "react-router-dom";
import BalancePanel from "../components/BalancePanel.jsx";
import ExplainPanel from "../components/ExplainPanel.jsx";
import HelpTip from "../components/HelpTip.jsx";
import { LABS } from "../labsConfig.js";
import { useSecurityMode } from "../context/SecurityModeContext.jsx";
import contracts from "../contracts.json";

export default function HomePage() {
  const { mode } = useSecurityMode();
  const isUnsafe = mode === "vulnerable";

  return (
    <div className="page-stack">
      <section className="hero-section">
        <h1 className="page-title">Web3 Security Lab</h1>
        <p className="page-lead">
          Learn how online coin tricks work in a safe practice space. You use a
          wallet (an app that holds your coins).
          <HelpTip
            term="wallet"
            meaning="An app that holds your digital coins and asks you before sending them."
          />{" "}
          Everything runs on a practice network (fake play coins, no real
          money).
          <HelpTip
            term="practice network"
            meaning="A local play copy of a coin network. Nothing here uses real money."
          />{" "}
          Switch between <strong>Unsafe version</strong> and{" "}
          <strong>Safe version</strong> at the top.
        </p>
        <p className="meta-line">
          <span>Practice network (ID 31337)</span>
          <span aria-hidden="true">&middot;</span>
          <span>
            Current view: {isUnsafe ? "Unsafe version" : "Safe version"}
          </span>
        </p>
      </section>

      <BalancePanel />

      <section className="panel" aria-label="Choose a practice lab">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Choose a lab to try</h2>
            <p className="panel-subtitle">
              Pick any lab below. Each one uses fake coins on your own computer.
            </p>
          </div>
        </div>

        <div className="lab-grid">
          {LABS.map((lab) => (
            <Link key={lab.id} to={lab.path} className="lab-card">
              <div className="lab-card__meta">{lab.shortLabel}</div>
              <h3 className="lab-card__title">
                {lab.title.replace(/^Lab \d+:\s*/, "")}
              </h3>
              <p className="lab-card__desc">{lab.summary}</p>
              <span className="lab-card__cta">Open {lab.shortLabel} &rarr;</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="panel" aria-label="Practice accounts in these labs">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Who is who in these labs</h2>
            <p className="panel-subtitle">
              These are built-in practice addresses. Never send real money to
              them.
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Practice account</th>
                <th>Public address</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>You</strong>
                </td>
                <td>Account #0</td>
                <td className="mono-cell">
                  <code>0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266</code>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>The thief (demo)</strong>
                </td>
                <td>Account #1</td>
                <td className="mono-cell">
                  <code>0x70997970C51812dc3A010C7d01b50e0d17dc79C8</code>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Your friend / Trusted Staking</strong>
                </td>
                <td>Account #2</td>
                <td className="mono-cell">
                  <code>0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC</code>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <ExplainPanel
        whatHappenedTitle="How to get started"
        whatHappened={[
          'Click "Connect wallet" at the top right of this page.',
          'Check that the green text says "Practice network".',
          'Click "Get 1,000 test coins" above to fill your practice wallet.',
          "Open Lab 1 on the left menu and try both versions.",
        ]}
        safetyTitle="Three habits to remember"
        safetyTips={[
          "Slow down whenever a website rushes you with a free prize.",
          "Always read what your wallet popup says before you click confirm.",
          "Keep your secret password for your wallet offline and private.",
        ]}
        developerNotes={
          <>
            <p>
              This app connects only to a local Hardhat node (chainId 31337) on
              your computer.
            </p>
            <pre className="code-block">
              <code>{`npm run chain
npm run deploy
npm run dev`}</code>
            </pre>
            <p>
              Deployed LabToken:{" "}
              <code>{contracts?.LabToken?.address || "Not deployed"}</code>
              <br />
              Deployed ToyDrainer:{" "}
              <code>{contracts?.ToyDrainer?.address || "Not deployed"}</code>
            </p>
          </>
        }
      />
    </div>
  );
}
