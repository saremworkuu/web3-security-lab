import { Link } from "react-router-dom";

/**
 * Simple beginner glossary ("Words you will meet").
 * Every entry uses short sentences (max 15 words) and a real-life comparison.
 */
const GLOSSARY_ITEMS = [
  {
    simple: "Wallet",
    meaning: "An app that holds your coins and asks you before anything moves.",
    comparison: "Like a locked purse where you hold the only key.",
  },
  {
    simple: "Permission to spend your coins",
    meaning: "A rule that lets an app take coins from your wallet later.",
    comparison: "Like giving someone a spare key to your house.",
  },
  {
    simple: "Permission with no limit",
    meaning: "Letting an app take all of your coins, now and later.",
    comparison: "Like handing over a blank check with no maximum amount.",
  },
  {
    simple: "Take back permission",
    meaning: "Setting an app's spending limit back to zero.",
    comparison: "Like changing your house lock so an old spare key stops working.",
  },
  {
    simple: "The app that can spend your coins",
    meaning: "The address or program you gave permission to move your coins.",
    comparison: "Like the person holding your spare house key.",
  },
  {
    simple: "Fake website or message that tricks you",
    meaning: "A look-alike page or link made to fool you into saying yes.",
    comparison: "Like a fake shop with a copied sign outside.",
  },
  {
    simple: "Say yes with your wallet",
    meaning: "Clicking confirm in your wallet to prove you agreed.",
    comparison: "Like signing your name on a paper form.",
  },
  {
    simple: "A hidden yes (no fee shown)",
    meaning: "A wallet yes with zero fee that still lets someone take coins.",
    comparison: "Like signing a delivery slip that secretly gives away your bike.",
  },
  {
    simple: "Thief / empty your wallet",
    meaning: "A trick program that takes all the coins you let it touch.",
    comparison: "Like a burglar using a spare key you gave them by mistake.",
  },
  {
    simple: "Secret password for your wallet",
    meaning: "The secret words or code that unlock everything in your wallet.",
    comparison: "Like the master key to your bank vault. Never share it.",
  },
  {
    simple: "The website you see / a website that was secretly changed",
    meaning: "The buttons and text in your browser, which attackers can tamper with.",
    comparison: "Like a menu board where someone quietly glued a fake price.",
  },
  {
    simple: "What you are really about to do",
    meaning: "A plain check of the real address and coin amount before sending.",
    comparison: "Like reading the shipping label before dropping a box in the mail.",
  },
  {
    simple: "Extra code from another company",
    meaning: "Small tools added to a website, like price boxes or charts.",
    comparison: "Like a helper in a shop who could swap the delivery label.",
  },
  {
    simple: "A small program on the blockchain",
    meaning: "Code that follows set rules automatically, like moving coins when allowed.",
    comparison: "Like a vending machine that gives snacks once you put coins in.",
  },
  {
    simple: "A shared public record book",
    meaning: "A list of coin moves that everyone can see and nobody can erase.",
    comparison: "Like a class notebook kept in plain view where old pages stay forever.",
  },
  {
    simple: "Network fee",
    meaning: "A tiny payment needed to write a move into the shared record book.",
    comparison: "Like buying a stamp before mailing a letter.",
  },
  {
    simple: "Unsafe version / Safe version",
    meaning: "Two modes in this lab so you can compare mistakes with safe habits.",
    comparison: "Like seeing a bike with no brakes, then trying one with good brakes.",
  },
  {
    simple: "The browser's memory",
    meaning: "A storage space inside your web browser that any page code can read.",
    comparison: "Like writing your secret password on a sticky note on your desk.",
  },
  {
    simple: "Real network / Practice network",
    meaning: "The real network uses real money. Our practice network uses fake play coins.",
    comparison: "Like real cash versus Monopoly play money.",
  },
];

export default function GlossaryPage() {
  return (
    <div className="page-stack">
      <section className="hero-section">
        <Link to="/" className="back-link">
          &larr; Back to Home
        </Link>
        <h1 className="page-title">Words you will meet</h1>
        <p className="page-lead">
          Crypto words can sound tricky at first. Here is every phrase in this
          lab, explained with everyday examples.
        </p>
      </section>

      <section className="panel" aria-label="Beginner Word List">
        <div className="glossary-grid">
          {GLOSSARY_ITEMS.map((item) => (
            <article key={item.simple} className="glossary-card">
              <h2 className="glossary-card__term">{item.simple}</h2>
              <p className="glossary-card__meaning">{item.meaning}</p>
              <p className="glossary-card__example">
                <strong>Real-life picture:</strong> {item.comparison}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
