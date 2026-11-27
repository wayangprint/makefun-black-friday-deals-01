// Verdict logic for DealHunt Friday: turns a deal's signal into the label,
// short explanation and badge class the cards show, and ranks deals so the
// best ones surface first.

export const SIGNALS = {
  "new-low": {
    label: "NEW LOW",
    short: "Lowest price seen",
    rank: 0,
    className: "signal-new-low",
  },
  strong: {
    label: "STRONG DEAL",
    short: "A real bargain",
    rank: 1,
    className: "signal-strong",
  },
  routine: {
    label: "ROUTINE SALE",
    short: "Ordinary seasonal cut",
    rank: 2,
    className: "signal-routine",
  },
  inflated: {
    label: "WEAK LIST PRICE",
    short: "Headline discount overstates it",
    rank: 3,
    className: "signal-inflated",
  },
};

// How much a deal saves, in dollars, rounded to cents.
export function saving(deal) {
  return Math.round((deal.was - deal.sale) * 100) / 100;
}

// Discount percent, whole number, always computed from the two prices so
// the card's numbers can never disagree with each other.
export function discountPct(deal) {
  return Math.round((1 - deal.sale / deal.was) * 100);
}

// Money as "$1,049" or "$169.99": cents shown only when they are not zero.
export function money(amount) {
  const cents = Math.round(amount * 100) % 100;
  const whole = Math.floor(amount).toLocaleString("en-US");
  return cents === 0 ? "$" + whole : "$" + whole + "." + String(cents).padStart(2, "0");
}

// The signal record for a deal, falling back to "routine" for unknown values.
export function signalOf(deal) {
  return SIGNALS[deal.signal] || SIGNALS.routine;
}

// Sort orders the finder offers. Each takes a pair of deals and returns the
// usual -1 / 0 / 1, with the signal rank as the tie-break so a new low
// always outranks a routine sale at the same discount.
export const SORTS = {
  "best-deal": (a, b) =>
    discountPct(b) - discountPct(a) ||
    signalOf(a).rank - signalOf(b).rank ||
    saving(b) - saving(a),
  "biggest-saving": (a, b) =>
    saving(b) - saving(a) || discountPct(b) - discountPct(a),
  "lowest-price": (a, b) => a.sale - b.sale || discountPct(b) - discountPct(a),
  "new-lows": (a, b) =>
    signalOf(a).rank - signalOf(b).rank || discountPct(b) - discountPct(a),
};

export const SORT_LABELS = {
  "best-deal": "Best discount",
  "biggest-saving": "Biggest $ saving",
  "lowest-price": "Lowest price",
  "new-lows": "New lows first",
};
