/**
 * Shown near the top of every lab to clearly name the security weakness,
 * identify which side it happens on (user, website, message hash, or chain),
 * and explain how the attack works in plain language.
 */
export default function WeaknessCard({
  attackName,
  whereItHappens,
  whyThisSide,
  explanation,
}) {
  return (
    <section className="panel weakness-card" aria-label="About this weakness">
      <div className="weakness-card__grid">
        <div className="weakness-card__fact">
          <span className="weakness-card__label">Name of this weakness</span>
          <h2 className="weakness-card__value">{attackName}</h2>
        </div>

        <div className="weakness-card__fact">
          <span className="weakness-card__label">
            Which side it happens on
          </span>
          <p className="weakness-card__side">{whereItHappens}</p>
          {whyThisSide && (
            <p className="weakness-card__side-note">{whyThisSide}</p>
          )}
        </div>
      </div>

      <div className="weakness-card__about">
        <h3 className="weakness-card__about-title">About this weakness</h3>
        <p className="weakness-card__about-text">{explanation}</p>
      </div>
    </section>
  );
}
