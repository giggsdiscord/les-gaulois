/**
 * Découpage du monde pour les conquêtes [GDD §5.25, V9.3] : à quel territoire du jeu appartient chaque
 * subdivision de Natural Earth (domaine public). Partagé par build-world-territories.mjs (données du
 * moteur) et build-conquest-map.mjs (contours), pour que les deux restent d'accord.
 *
 * - Portugal (districts), Italie (régions), Suisse (cantons), Belgique et Pays-Bas (provinces), Allemagne et
 *   Autriche (Länder), Royaume-Uni (régions statistiques de l'ONS) : vrai découpage, codes ISO 3166-2 ou ONS.
 * - Grandes régions officielles : États-Unis (Census Bureau), Brésil (IBGE), Russie (districts fédéraux), Chine
 *   (premier chiffre des codes GB/T 2260), Inde (conseils de zone, loi de 1956, et Conseil du Nord-Est).
 * - Ailleurs : pays entiers (code ISO). Très petites îles regroupées. Le découpage suit la liste des pays et
 *   zones de l'ONU ; il ne prend position dans aucun litige.
 */
const inv = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, list]) => list.split(' ').map((x) => [x, k])));

const IT = { Piemonte: 21, "Valle d'Aosta": 23, Lombardia: 25, 'Trentino-Alto Adige': 32, Veneto: 34, 'Friuli-Venezia Giulia': 36, Liguria: 42, 'Emilia-Romagna': 45, Toscana: 52, Umbria: 55, Marche: 57, Lazio: 62, Abruzzo: 65, Molise: 67, Campania: 72, Apulia: 75, Basilicata: 77, Calabria: 78, Sicily: 82, Sardegna: 88 };
const GB = { 'North East': 'E12000001', 'North West': 'E12000002', 'Yorkshire and the Humber': 'E12000003', 'East Midlands': 'E12000004', 'West Midlands': 'E12000005', East: 'E12000006', 'Greater London': 'E12000007', 'South East': 'E12000008', 'South West': 'E12000009' };
export const US = inv({ 1: 'CT ME MA NH RI VT NJ NY PA', 2: 'IL IN MI OH WI IA KS MN MO NE ND SD', 3: 'DE DC FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX', 4: 'AZ CO ID MT NV NM UT WY AK CA HI OR WA' });
export const BR = inv({ 1: 'AC AP AM PA RO RR TO', 2: 'AL BA CE MA PB PE PI RN SE', 3: 'ES MG RJ SP', 4: 'PR RS SC', 5: 'DF GO MT MS' });
export const RU = inv({
  C: 'BEL BRY IVA KLU KOS KRS LIP MOS MOW ORL RYA SMO TAM TUL TVE VLA VOR YAR', NW: 'ARK KGD KO KR LEN MUR NEN NGR PSK SPE VLG', S: 'AD AST KDA KL ROS VGG', NC: 'CE DA IN KB KC SE STA',
  V: 'BA CU KIR ME MO NIZ ORE PER PNZ SAM SAR TA UD ULY', U: 'CHE KGN KHM SVE TYU YAN', SIB: 'AL ALT IRK KEM KK KYA NVS OMS TOM TY', FE: 'AMU BU CHU KAM KHA MAG PRI SA SAK YEV ZAB',
});
export const CN = inv({ 1: 'BJ TJ HE SX NM', 2: 'LN JL HL', 3: 'SH JS ZJ AH FJ JX SD', 4: 'HA HB HN GD GX HI HK MO X01~', 5: 'CQ SC GZ YN XZ', 6: 'SN GS QH NX XJ' });
export const IN = inv({ N: 'CH DL HP HR JK LA PB RJ', C: 'CG CT UP UK UT MP', E: 'BR JH OR OD WB AN', W: 'GA GJ MH DH DN DD', S: 'AP KA KL TN TS TG PY LD', NE: 'AR AS MN ML MZ NL SK TR' });

/** Très petites îles regroupées en un seul territoire (codes X…, réservés à l'usage privé par l'ISO). */
export const ISLES = {
  XA: 'AIA ATG ABW BRB VGB CYM CUW DMA GRD GLP MTQ MSR BLM MAF KNA LCA VCT SXM TCA VIR BES'.split(' '),
  XP: 'WSM TON TUV COK NIU PYF WLF ASM TKL PCN'.split(' '),
  XM: 'FSM MHL PLW KIR NRU GUM MNP'.split(' '),
  XI: 'MUS SYC COM REU MYT'.split(' '),
};
/** Rattachés à un pays : dépendances contiguës ou dessinées à part par Natural Earth. */
const PART_OF = { SOL: 'SOM', CYN: 'CYP', ESB: 'CYP', WSB: 'CYP', CNM: 'CYP', KAB: 'KAZ', SDS: 'SSD', PSX: 'PSE', SAH: 'ESH', KOS: 'XKX', USG: 'CUB', ALD: 'FIN', FRO: 'DNK', ATC: 'AUS' };
/** Dessinés en fond, jamais attaqués : bases, îles presque vides et dépendances isolées. */
export const LEFT_ALONE = 'ATA ATF BJN BMU CLP CSI FLK GGY HMD IMN IOA IOT JEY KAS NFK PGA SER SGS SHN SPM UMI'.split(' ');

const ISLE_OF = Object.fromEntries(Object.entries(ISLES).flatMap(([k, list]) => list.map((x) => [x, k])));
const OVERSEAS = { 'FR-GF': 'GUF', 'FR-MQ': 'MTQ', 'FR-GP': 'GLP', 'FR-RE': 'REU', 'FR-YT': 'MYT', 'NL-BQ1': 'BES', 'NL-BQ2': 'BES', 'NL-BQ3': 'BES' };
/** Provinces espagnoles : codes de Natural Earth → codes INE du jeu. */
const ES = { CE: 51, ML: 52, NA: 31, SS: 20, HU: 22, L: 25, GI: 17, BA: '06', CA: 11, OR: 32, CC: 10, SA: 37, ZA: 49, PO: 36, H: 21, B: '08', T: 43, CS: 12, V: 46, A: '03', MU: 30, AL: '04', GR: 18, MA: 29, SE: 41, C: 15, LU: 27, O: 33, S: 39, BI: 48, TF: 38, GC: 35, PM: '07', Z: 50, LO: 26, VI: '01', AB: '02', TE: 44, CU: 16, TO: 45, LE: 24, SO: 42, BU: '09', AV: '05', P: 34, CR: 13, CO: 14, GU: 19, J: 23, M: 28, SG: 40, VA: 47 };

/** Pays (ISO 3 lettres) d'une subdivision, dépendances rattachées ; null = laissé tranquille. */
export function countryOf(p) {
  const code = String(p.iso_3166_2);
  if (code === 'UA-43' || code === 'UA-40') return 'UKR';
  const a3 = OVERSEAS[code] ?? PART_OF[p.adm0_a3] ?? p.adm0_a3;
  return LEFT_ALONE.includes(a3) ? null : a3;
}

/** Identifiant du territoire du jeu ; `iso2` : code à 3 lettres → 2 lettres. */
export function territoryOf(p, iso2) {
  const a3 = countryOf(p);
  if (!a3) return null;
  if (ISLE_OF[a3]) return ISLE_OF[a3];
  const code = String(p.iso_3166_2);
  const sub = code.slice(3);
  const must = (x) => {
    if (x === undefined) throw new Error(`Subdivision inconnue : ${code} ${p.name} (${p.region})`);
    return x;
  };
  switch (a3) {
    case 'ESP': return `ES-${must(ES[sub])}`;
    case 'FRA': case 'PRT': case 'CHE': case 'BEL': case 'NLD': case 'DEU': case 'AUT': case 'AND': return code;
    case 'ITA': return `IT-${must(IT[p.region])}`;
    case 'GBR': return p.geonunit === 'England' ? `GB-${must(GB[p.region])}` : { Scotland: 'GB-SCT', Wales: 'GB-WLS', 'Northern Ireland': 'GB-NIR' }[p.geonunit];
    case 'USA': return `US-${must(US[sub])}`;
    case 'BRA': return `BR-${must(BR[sub])}`;
    case 'RUS': return `RU-${must(RU[sub] ?? (code === 'RU-X01~' ? 'U' : undefined))}`;
    case 'CHN': return `CN-${must(CN[sub])}`;
    case 'HKG': case 'MAC': return 'CN-4';
    case 'IND': return `IN-${must(IN[sub])}`;
    default: return must(iso2[a3]);
  }
}
