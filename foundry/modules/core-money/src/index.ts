// core-money: integer minor-unit money, one configured formatter, India identifiers and the GST engine.
// Pure and browser-safe: no framework, no environment reads, no I/O, no Intl in the default (English) text path.
export { CURRENCY_EXPONENT, add, allocate, cmp, money, mulDivRound, mulRate, neg, parseMoney, sub, sumByCurrency, toDecimal } from "./money";
export type { CurrencyCode, MinorUnits, Money, RoundingMode } from "./money";
export { DEFAULT_FORMAT_CONFIG, createFormatter } from "./formatter";
export type { Formatter, FormatterConfig } from "./formatter";
export { noRawToLocale } from "./lint-rule";
export {
  GST_STATES, gstinCheckChar, isValidGstin, isValidIfsc, isValidPan, isValidPincode, stateFromGstin, validateGstin,
} from "./india";
export { maskPhone, normalisePhone, phoneMatches } from "./phone";
export type { PhoneResult } from "./phone";
export { gstInvoice, gstRateOn, gstSplit, indiaGst, placeOfSupply } from "./gst";
export type { PlaceOfSupply } from "./gst";
// Input and result types (SupplyInput, GstLineInput, GstRateVersion, PhoneOptions, MoneyFormatOptions, TaxRegime, ...).
export * as MoneyTypes from "./types";
