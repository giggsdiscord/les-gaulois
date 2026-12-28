/**
 * Textes d'aide (V8.9) : une phrase visible, le reste derrière « En savoir plus ».
 * Pur (aucun DOM) : testé dans tests/app/helpText.test.ts.
 */
export interface HelpSplit {
  short: string;
  /** Suite du texte ; null si tout tient dans la phrase visible. */
  more: string | null;
}

/** En dessous, un texte est montré en entier. */
export const HELP_SHORT_MAX = 110;
/** Une première phrase plus longue est coupée à une articulation (« : » ou « ; »). */
export const HELP_SENTENCE_MAX = 150;

const capital = (t: string) => t.charAt(0).toLocaleUpperCase('fr-FR') + t.slice(1);

export function splitHelp(text: string): HelpSplit {
  const t = text.trim();
  if (t.length <= HELP_SHORT_MAX) return { short: t, more: null };
  // Fin de phrase : ponctuation, espace, puis une majuscule (« 10 kg. Vendez » mais pas « env. 3 »)
  const m = /[.!?…]\s+(?=[A-ZÀ-ÖØ-Ý«])/.exec(t);
  const end = m ? m.index + 1 : t.length;
  if (end <= HELP_SENTENCE_MAX) return m ? { short: t.slice(0, end), more: t.slice(end).trim() } : { short: t, more: null };
  // Phrase trop longue : première articulation hors parenthèses, assez loin pour rester lisible
  let depth = 0;
  for (let i = 0; i < end - 2; i++) {
    if (t[i] === '(') depth++;
    else if (t[i] === ')') depth--;
    else if (depth === 0 && i >= 20 && (t[i] === ':' || t[i] === ';') && /\s/.test(t[i + 1] ?? '')) {
      return { short: `${t.slice(0, i).trimEnd()}.`, more: capital(t.slice(i + 1).trim()) };
    }
  }
  // Longue énumération : quelques exemples, le texte complet derrière
  const comma = t.lastIndexOf(', ', HELP_SHORT_MAX);
  return comma >= 20 ? { short: `${t.slice(0, comma)}…`, more: t } : { short: t, more: null };
}
