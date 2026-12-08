import { useSecurityMode } from "../context/SecurityModeContext.jsx";

/**
 * Reusable beginner-friendly sections for every lab:
 * - Section 4: "What just happened?"
 * - Section 5: "How to stay safe" (3 short tips)
 * - Collapsed "For developers" box at the bottom so beginners can ignore tech details.
 */
export default function ExplainPanel({
  whatHappenedTitle = "4. What just happened?",
  whatHappened = [],
  safetyTitle = "5. How to stay safe",
  safetyTips = [],
  developerNotes = null,
}) {
  const { mode } = useSecurityMode();
  const isUnsafe = mode === "vulnerable";

  return (
    <div className="page-stack">
      <section className="panel explain-panel" aria-label={whatHappenedTitle}>
        <div className="explain-header">
          <h2 className="panel-title">{whatHappenedTitle}</h2>
          <span
            className={`mode-text ${
              isUnsafe ? "mode-text--vulnerable" : "mode-text--fixed"
            }`}
          >
            Showing: {isUnsafe ? "Unsafe version" : "Safe version"}
          </span>
        </div>

        {Array.isArray(whatHappened) ? (
          <ol className="explain-list">
            {whatHappened.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ol>
        ) : (
          <p className="explain-summary">{whatHappened}</p>
        )}
      </section>

      {safetyTips.length > 0 && (
        <section className="panel" aria-label={safetyTitle}>
          <h2 className="panel-title">{safetyTitle}</h2>
          <ul className="explain-list safety-list">
            {safetyTips.map((tip, index) => (
              <li key={index}>{tip}</li>
            ))}
          </ul>
        </section>
      )}

      {developerNotes && (
        <section
          className="panel dev-notes-panel"
          aria-label="Setup and commands"
        >
          {developerNotes}
        </section>
      )}
    </div>
  );
}
