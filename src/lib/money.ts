import { OFFICE_CURRENCY } from "./config";

const formats = new Map<string, Intl.NumberFormat>();

/** Formatters are slow to build, and a report formats hundreds of values. */
function formatFor(currency: string): Intl.NumberFormat {
  let format = formats.get(currency);
  if (!format) {
    format = new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: 0 });
    formats.set(currency, format);
  }
  return format;
}

/**
 * Formats an order value for people to read.
 *
 * @returns "NPR 12,500", rounded to whole units
 */
export function formatMoney(value: number, currency: string = OFFICE_CURRENCY): string {
  return formatFor(currency).format(value);
}
