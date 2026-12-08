import { useState } from "react";

/**
 * Small "?" help button placed next to new words.
 * Shows a short plain-English meaning on hover, keyboard focus, or tap.
 */
export default function HelpTip({ term, meaning }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <span
      className={`help-tip ${isOpen ? "help-tip--open" : ""}`}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        type="button"
        className="help-tip__btn"
        aria-label={`What does ${term} mean? ${meaning}`}
        onClick={() => setIsOpen((prev) => !prev)}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
      >
        ?
      </button>
      <span className="help-tip__bubble" role="tooltip">
        {meaning}
      </span>
    </span>
  );
}
