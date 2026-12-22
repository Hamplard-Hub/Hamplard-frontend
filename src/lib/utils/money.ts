/**
 * Money utilities for handling prices in cents to avoid floating-point errors.
 *
 * Convention: every money value in the cart, checkout and payment flow is an
 * integer number of minor units (cents). Convert major-unit values coming
 * from the API (e.g. `course.price = 49.99`) with `priceInCents` as soon as
 * they enter that flow, and only turn cents into text with `formatMoney`.
 */

/**
 * Convert a price in dollars to cents.
 * Example: priceInDollars(19.99) => 1999
 */
export function priceInCents(dollars: number | string): number {
  const amount = typeof dollars === 'string' ? parseFloat(dollars) : dollars;
  return Math.round(amount * 100);
}

/**
 * Format an integer amount of cents for display. This is the single money
 * formatter for the cart, checkout and payment UI.
 * Example: formatMoney(1999) => "$19.99", formatMoney(-1999) => "-$19.99"
 */
export function formatMoney(cents: number): string {
  const dollars = Math.abs(Math.round(cents)) / 100;
  const sign = cents < 0 ? '-' : '';
  return `${sign}$${dollars.toFixed(2)}`;
}

/**
 * Calculate total price from a list of dollar amounts.
 * Avoids floating-point errors by working in cents.
 */
export function calculateTotal(...prices: (number | string)[]): number {
  return prices.reduce((sum, price) => sum + priceInCents(price), 0);
}

/**
 * Apply a discount (in cents) to a subtotal.
 * Clamps the discount to never exceed the subtotal.
 * Returns the discounted total in cents (never negative).
 */
export function applyDiscount(subtotalCents: number, discountCents: number): number {
  const clampedDiscount = Math.min(Math.max(0, discountCents), Math.max(0, subtotalCents));
  return Math.max(0, subtotalCents - clampedDiscount);
}

/**
 * Calculate a percentage of an amount (in cents).
 * Example: percentOf(1000, 2.5) => 25 (2.5% of 1000 cents)
 */
export function percentOf(amountCents: number, percentValue: number): number {
  return Math.round(amountCents * (percentValue / 100));
}
