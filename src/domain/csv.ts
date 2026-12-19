// Export CSV lisible par Excel en français : séparateur « ; », BOM UTF-8,
// fins de ligne CRLF.
//
// Sécurité : une cellule qui commence par = + - @ (ou tabulation, retour
// chariot) serait interprétée comme une formule par le tableur (injection de
// formule). On la préfixe d'une apostrophe, qui force le texte.
export type CsvValue = string | number | null | undefined;

const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(header: string[], rows: CsvValue[][]): string {
  const lines = [header, ...rows].map((row) => row.map(csvCell).join(";"));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
