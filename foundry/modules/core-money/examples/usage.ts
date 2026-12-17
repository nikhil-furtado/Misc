// The one type-checked usage snippet, and the offline smoke: an invoice line with GST, totals per currency, and the
// formatter every screen and PDF shares. The supplier's state and the config come from the app, never from constants.
import { add, allocate, createFormatter, gstInvoice, money, parseMoney, placeOfSupply, sumByCurrency } from "../src/index";

const fmt = createFormatter({ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata" });
const pdf = createFormatter({ pdfSafe: true }); // PDF base fonts have no rupee glyph

const price = parseMoney("\u20B91,999", "INR"); // what a person typed; null if it is not an amount
if (price === null) throw new Error("unreachable: the literal above parses");

const supply = placeOfSupply({ supplierState: "27", kind: "b2c", customerState: "29" }); // across states: IGST
const invoice = gstInvoice(supply, [{ amount: price, rateBps: 1800, inclusive: true }]);

export const taxable = fmt.money(invoice.totals.taxable); // "₹1,694.07"
export const igst = fmt.money(invoice.totals.igst); // "₹304.93"
export const total = pdf.money(invoice.totals.total); // "Rs. 1,999.00"
export const words = fmt.moneyWords(invoice.totals.total); // "Rupees One Thousand Nine Hundred Ninety Nine Only"
export const headline = fmt.moneyCompact(money(999_999_950n, "INR")); // "₹1 Cr", never "₹100 L"
export const split = allocate(money(10_000, "INR"), [1, 1, 1]).map((m) => fmt.money(m)); // ["₹33.34", "₹33.33", "₹33.33"]
export const mixed = fmt.moneyByCurrency([...sumByCurrency([money(500, "USD"), add(price, price)]).values()]); // "₹3,998.00 · $5.00"
