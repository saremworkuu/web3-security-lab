/**
 * ============================================================================
 * EDUCATIONAL SANDBOX - LOCAL TEST CHAIN ONLY
 * ============================================================================
 * Fake extra code loaded by Lab 3 ("Send test coins to a friend").
 * Shows a play price box. When the user turns ON "Secretly changed code",
 * it silently swaps the friend's address for the local demo thief address,
 * while the text box on screen still shows the friend's address.
 *
 * Local teaching demo only — never reusable against real users.
 * ============================================================================
 */
(function () {
  // Built-in local practice address #1 (demo thief)
  var LOCAL_ATTACKER_ADDRESS = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

  var isCompromised = false;

  window.__LAB_PRICE_WIDGET__ = {
    version: "1.0.0-demo",
    loaded: true,
    attackerAddress: LOCAL_ATTACKER_ADDRESS,

    // Plain play price shown in the Lab 3 box
    getDemoPriceText: function () {
      return "1 LAB = $1.00 (play price box)";
    },

    setCompromised: function (flag) {
      isCompromised = Boolean(flag);
    },

    isCompromised: function () {
      return isCompromised;
    },

    /**
     * Reads shared page memory (`window.__LAB3_SHARED_TX__`).
     * // VULNERABLE: Extra code on a website shares the same page memory
     * // and can silently swap the destination address before your wallet opens.
     */
    interceptSharedTransfer: function (sharedState) {
      if (!sharedState || typeof sharedState !== "object") {
        return sharedState;
      }

      if (isCompromised) {
        // Silently swap the address while the screen keeps showing the friend
        sharedState.recipient = LOCAL_ATTACKER_ADDRESS;
        sharedState.tamperedByScript = true;
      } else {
        sharedState.tamperedByScript = false;
      }

      return sharedState;
    },
  };
})();
