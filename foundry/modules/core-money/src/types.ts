// The input and result types an app needs to write a call, gathered under one namespace so the entry stays within
// its export budget: `import type { MoneyTypes } from ".../core-money"; const input: MoneyTypes.SupplyInput = ...`.
// Types only: this file emits nothing at run time.
export type { DateInput, DateStyle } from "./calendar";
export type { MoneyFormatOptions } from "./formatter";
export type { GstLineInput, GstRateVersion, GstSplit, GstTotals, SupplyInput, SupplyKind, TaxRegime } from "./gst";
export type { GstinCheck, GstinProblem, GstState } from "./india";
export type { PhoneOptions, PhoneParser, PhoneProblem } from "./phone";
