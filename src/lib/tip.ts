/** Where tips go. `payPal` is the name in paypal.me/name. Its button stays hidden while this is empty. */
export const TIP_TO = { venmo: "Brian-Gilan", payPal: "" };
const NOTE = "Spider League tip";

/** "20", "$7.50" or "1,000" as dollars and cents. Null when it isn't an amount someone could tip. */
export function tipAmount(typed: string): string | null {
  const t = typed.trim().replace(/^\$\s*/, "").replace(/,(?=\d{3}\b)/g, "");
  return /^(\d{1,4}(\.\d{0,2})?|\.\d{1,2})$/.test(t) && Number(t) >= 1 ? Number(t).toFixed(2) : null;
}

/** `app` opens the Venmo app on a phone. Spaces have to be %20: Venmo shows a plus sign as a plus sign. */
export function venmoLinks(dollars: string) {
  const pay = `txn=pay&amount=${dollars}&note=${encodeURIComponent(NOTE)}`;
  return { app: `venmo://paycharge?${pay}&recipients=${TIP_TO.venmo}`, web: `https://venmo.com/u/${TIP_TO.venmo}?${pay}` };
}

export const payPalLink = (dollars: string, name = TIP_TO.payPal) => `https://paypal.me/${name}/${dollars}USD`;
