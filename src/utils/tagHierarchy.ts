export interface TagHierarchyStats {
  nishthaPrakarata: number;
  nishthaVisheshyata: number;
  mukhyaVisheshyata: number;
  praMukhyaVisheshyata: number;
  praPraMukhyaVisheshyata: number;
  padaBrackets: number;
  vakyaBrackets: number;
  mahavakyaBrackets: number;
}

function countMatches(text: string, regex: RegExp): number {
  const m = text.match(regex);
  return m ? m.length : 0;
}

export function analyzeTagHierarchy(expression: string): TagHierarchyStats {
  const expr = expression || '';

  const praPraMukhyaVisheshyata = countMatches(expr, /प्र-प्र-मुख्य-?विशेष्यता/g);

  // Strip प्र-प्र-मुख्य-विशेष्यता before counting प्र-मुख्य-विशेष्यता
  const withoutPraPra = expr.replace(/प्र-प्र-मुख्य-?विशेष्यता/g, '');
  const praMukhyaVisheshyata = countMatches(withoutPraPra, /प्र-मुख्य-?विशेष्यता/g);

  // Strip प्र-मुख्य-विशेष्यता before counting मुख्य-विशेष्यता
  const withoutPra = withoutPraPra.replace(/प्र-मुख्य-?विशेष्यता/g, '');
  const mukhyaVisheshyata = countMatches(withoutPra, /मुख्य-?विशेष्यता/g);

  // Pada-level tags
  const nishthaPrakarata =
    countMatches(expr, /निष्ठ-?प्रकारता/g) + countMatches(expr, /_प्रनि_/g);

  // Strip मुख्य-विशेष्यता variants before counting निष्ठ-विशेष्यता / विशेष्यता
  const withoutMukhya = withoutPra.replace(/मुख्य-?विशेष्यता/g, '');
  const nishthaVisheshyata =
    countMatches(withoutMukhya, /निष्ठ-?विशेष्यता/g) +
    countMatches(withoutMukhya, /_वि(?=[)\s}\],]|$)/g);

  return {
    nishthaPrakarata,
    nishthaVisheshyata,
    mukhyaVisheshyata,
    praMukhyaVisheshyata,
    praPraMukhyaVisheshyata,
    padaBrackets: countMatches(expr, /\(/g),
    vakyaBrackets: countMatches(expr, /\{/g),
    mahavakyaBrackets: countMatches(expr, /\[/g),
  };
}
