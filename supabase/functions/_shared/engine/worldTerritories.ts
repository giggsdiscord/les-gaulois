// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/worldTerritories.ts
/**
 * Territoires de l'Europe et du monde [GDD §5.25, V9.3]. **Fichier généré** par scripts/build-world-territories.mjs :
 * ne pas éditer ; les sources (ONU, Eurostat, instituts nationaux, Natural Earth) sont citées en tête du script.
 */
export type ZoneId = 'home' | 'we' | 'se' | 'ne' | 'me' | 'af' | 'as' | 'na' | 'sa' | 'oc';
/** Partie du monde de chaque pays (codes ISO 3166-1 ; XK Kosovo ; XA, XP, XM, XI : petites îles regroupées). */
export const ZONE_COUNTRIES: Record<ZoneId, string> = {
  home: 'ES AD FR',
  we: 'PT GI CH LI MC LU BE NL DE AT GB IE',
  se: 'IT SM VA MT SI HR BA RS ME XK AL MK GR CY BG RO',
  ne: 'DK NO SE FI IS EE LV LT PL CZ SK HU BY UA MD RU',
  me: 'MA EH DZ TN LY EG TR GE AM AZ SY LB IL PS JO SA IQ KW BH QA AE OM YE IR',
  af: 'MR SN GM GW GN SL LR CI GH TG BJ NG NE BF ML CV CM TD CF GQ GA CG CD ST AO SD SS ER DJ ET SO KE UG RW BI TZ MW MZ ZM ZW BW NA ZA LS SZ MG XI',
  as: 'KZ UZ TM KG TJ AF PK IN NP BT BD LK MV MM TH LA KH VN MY SG BN ID TL PH CN MN KP KR JP TW',
  na: 'US CA GL MX GT BZ SV HN NI CR PA CU JM HT DO PR BS TT XA',
  sa: 'CO VE GY SR GF BR EC PE BO PY UY AR CL',
  oc: 'AU NZ PG SB VU FJ NC XP XM',
};
/** Pays découpés en plusieurs territoires. */
export const SPLIT_COUNTRIES: Readonly<Record<string, string>> = {
  PT: 'Portugal',
  IT: 'Italie',
  CH: 'Suisse',
  BE: 'Belgique',
  DE: 'Allemagne',
  AT: 'Autriche',
  NL: 'Pays-Bas',
  GB: 'Royaume-Uni',
  US: 'États-Unis',
  BR: 'Brésil',
  RU: 'Russie',
  CN: 'Chine',
  IN: 'Inde',
};
/** Code, nom, nom avec article, population, relief (p plaine, h collines, m montagne), capitale, voisins par la terre. */
export type WorldRow = readonly [string, string, string, number, 'p' | 'h' | 'm', 0 | 1, string];
export const WORLD_ROWS: readonly WorldRow[] = [
  ['AT-1', 'Burgenland', 'le Burgenland', 301790, 'h', 0, 'AT-3 AT-6 HU SI SK'],
  ['AT-2', 'Carinthie', 'la Carinthie', 570095, 'm', 0, 'AT-5 AT-6 AT-7 IT-34 IT-36 SI'],
  ['AT-3', 'Basse-Autriche', 'la Basse-Autriche', 1727514, 'h', 0, 'AT-1 AT-4 AT-6 AT-9 CZ SK'],
  ['AT-4', 'Haute-Autriche', 'la Haute-Autriche', 1535519, 'm', 0, 'AT-3 AT-5 AT-6 CZ DE-BY'],
  ['AT-5', 'Salzbourg', 'Salzbourg', 572846, 'm', 0, 'AT-2 AT-4 AT-6 AT-7 DE-BY IT-32'],
  ['AT-6', 'Styrie', 'la Styrie', 1271716, 'm', 0, 'AT-1 AT-2 AT-3 AT-4 AT-5 SI'],
  ['AT-7', 'Tyrol', 'le Tyrol', 777660, 'm', 0, 'AT-2 AT-5 AT-8 CH-GR DE-BY IT-32 IT-34'],
  ['AT-8', 'Vorarlberg', 'le Vorarlberg', 411784, 'm', 0, 'AT-7 CH-GR CH-SG CH-TG DE-BW DE-BY LI'],
  ['AT-9', 'Vienne (Autriche)', 'Vienne (Autriche)', 2028289, 'p', 1, 'AT-3'],
  ['BE-BRU', 'Bruxelles', 'Bruxelles', 1271709, 'p', 1, 'BE-VBR'],
  ['BE-VAN', 'Anvers', 'la province d’Anvers', 1947973, 'p', 0, 'BE-VBR BE-VLI BE-VOV NL-NB NL-ZE'],
  ['BE-VBR', 'Brabant flamand', 'le Brabant flamand', 1205743, 'p', 0, 'BE-BRU BE-VAN BE-VLI BE-VOV BE-WBR BE-WHT BE-WLG'],
  ['BE-VLI', 'Limbourg belge', 'le Limbourg belge', 909455, 'p', 0, 'BE-VAN BE-VBR BE-WLG NL-LI NL-NB'],
  ['BE-VOV', 'Flandre-Orientale', 'la Flandre-Orientale', 1586436, 'p', 0, 'BE-VAN BE-VBR BE-VWV BE-WHT NL-ZE'],
  ['BE-VWV', 'Flandre-Occidentale', 'la Flandre-Occidentale', 1234664, 'p', 0, 'BE-VOV BE-WHT FR-59 NL-ZE'],
  ['BE-WBR', 'Brabant wallon', 'le Brabant wallon', 416504, 'p', 0, 'BE-VBR BE-WHT BE-WLG BE-WNA'],
  ['BE-WHT', 'Hainaut', 'le Hainaut', 1369741, 'p', 0, 'BE-VBR BE-VOV BE-VWV BE-WBR BE-WNA FR-02 FR-08 FR-59'],
  ['BE-WLG', 'Liège', 'la province de Liège', 1131687, 'h', 0, 'BE-VBR BE-VLI BE-WBR BE-WLX BE-WNA DE-NW DE-RP LU NL-LI'],
  ['BE-WLX', 'Luxembourg belge', 'le Luxembourg belge', 299812, 'p', 0, 'BE-WLG BE-WNA FR-08 FR-54 FR-55 LU'],
  ['BE-WNA', 'Namur', 'la province de Namur', 509771, 'p', 0, 'BE-WBR BE-WHT BE-WLG BE-WLX FR-08'],
  ['CH-AG', 'Argovie', 'l’Argovie', 735808, 'h', 0, 'CH-BE CH-BL CH-LU CH-SO CH-ZG CH-ZH DE-BW'],
  ['CH-AI', 'Appenzell Rhodes-Intérieures', 'le canton d’Appenzell Rhodes-Intérieures', 16733, 'm', 0, 'CH-AR CH-SG'],
  ['CH-AR', 'Appenzell Rhodes-Extérieures', 'le canton d’Appenzell Rhodes-Extérieures', 56705, 'h', 0, 'CH-AI CH-SG'],
  ['CH-BE', 'Berne', 'le canton de Berne', 1071216, 'm', 1, 'CH-AG CH-FR CH-JU CH-LU CH-NE CH-NW CH-OW CH-SO CH-UR CH-VD CH-VS'],
  ['CH-BL', 'Bâle-Campagne', 'le canton de Bâle-Campagne', 301323, 'h', 0, 'CH-AG CH-BS CH-JU CH-SO DE-BW FR-68'],
  ['CH-BS', 'Bâle-Ville', 'le canton de Bâle-Ville', 201384, 'p', 0, 'CH-BL DE-BW FR-68'],
  ['CH-FR', 'Fribourg', 'le canton de Fribourg', 346674, 'm', 0, 'CH-BE CH-NE CH-VD'],
  ['CH-GE', 'Genève', 'le canton de Genève', 531102, 'p', 0, 'CH-VD FR-01 FR-74'],
  ['CH-GL', 'Glaris', 'le canton de Glaris', 42371, 'm', 0, 'CH-GR CH-SG CH-SZ CH-UR'],
  ['CH-GR', 'Grisons', 'les Grisons', 206138, 'm', 0, 'AT-7 AT-8 CH-GL CH-SG CH-TI CH-UR IT-25 IT-32 LI'],
  ['CH-JU', 'Jura suisse', 'le Jura suisse', 74840, 'h', 0, 'CH-BE CH-BL CH-NE CH-SO FR-25 FR-68 FR-90'],
  ['CH-LU', 'Lucerne', 'le canton de Lucerne', 437944, 'm', 0, 'CH-AG CH-BE CH-NW CH-OW CH-SZ CH-ZG'],
  ['CH-NE', 'Neuchâtel', 'le canton de Neuchâtel', 179518, 'm', 0, 'CH-BE CH-FR CH-JU CH-VD FR-25'],
  ['CH-NW', 'Nidwald', 'le canton de Nidwald', 45345, 'm', 0, 'CH-BE CH-LU CH-OW CH-SZ CH-UR'],
  ['CH-OW', 'Obwald', 'le canton d’Obwald', 39662, 'm', 0, 'CH-BE CH-LU CH-NW CH-UR'],
  ['CH-SG', 'Saint-Gall', 'le canton de Saint-Gall', 540036, 'm', 0, 'AT-8 CH-AI CH-AR CH-GL CH-GR CH-SZ CH-TG CH-ZH LI'],
  ['CH-SH', 'Schaffhouse', 'le canton de Schaffhouse', 88667, 'h', 0, 'CH-TG CH-ZH DE-BW'],
  ['CH-SO', 'Soleure', 'le canton de Soleure', 289792, 'h', 0, 'CH-AG CH-BE CH-BL CH-JU FR-68'],
  ['CH-SZ', 'Schwytz', 'le canton de Schwytz', 168931, 'm', 0, 'CH-GL CH-LU CH-NW CH-SG CH-UR CH-ZG CH-ZH'],
  ['CH-TG', 'Thurgovie', 'la Thurgovie', 299509, 'p', 0, 'AT-8 CH-SG CH-SH CH-ZH DE-BW'],
  ['CH-TI', 'Tessin', 'le Tessin', 358903, 'm', 0, 'CH-GR CH-UR CH-VS IT-21 IT-25'],
  ['CH-UR', 'Uri', 'le canton d’Uri', 38275, 'm', 0, 'CH-BE CH-GL CH-GR CH-NW CH-OW CH-SZ CH-TI CH-VS'],
  ['CH-VD', 'Vaud', 'le canton de Vaud', 855106, 'm', 0, 'CH-BE CH-FR CH-GE CH-NE CH-VS FR-01 FR-25 FR-39 FR-74'],
  ['CH-VS', 'Valais', 'le Valais', 371288, 'm', 0, 'CH-BE CH-TI CH-UR CH-VD FR-74 IT-21 IT-23'],
  ['CH-ZG', 'Zoug', 'le canton de Zoug', 133739, 'h', 0, 'CH-AG CH-LU CH-SZ CH-ZH'],
  ['CH-ZH', 'Zurich', 'le canton de Zurich', 1620020, 'h', 0, 'CH-AG CH-SG CH-SH CH-SZ CH-TG CH-ZG DE-BW'],
  ['DE-BB', 'Brandebourg', 'le Brandebourg', 2556747, 'p', 0, 'DE-BE DE-MV DE-NI DE-SN DE-ST PL'],
  ['DE-BE', 'Berlin', 'Berlin', 3685265, 'p', 1, 'DE-BB'],
  ['DE-BW', 'Bade-Wurtemberg', 'le Bade-Wurtemberg', 11245898, 'h', 0, 'AT-8 CH-AG CH-BL CH-BS CH-SH CH-TG CH-ZH DE-BY DE-HE DE-RP FR-67 FR-68'],
  ['DE-BY', 'Bavière', 'la Bavière', 13248928, 'h', 0, 'AT-4 AT-5 AT-7 AT-8 CZ DE-BW DE-HE DE-SN DE-TH'],
  ['DE-HB', 'Brême', 'Brême', 704881, 'p', 0, 'DE-NI'],
  ['DE-HE', 'Hesse', 'la Hesse', 6280793, 'h', 0, 'DE-BW DE-BY DE-NI DE-NW DE-RP DE-TH'],
  ['DE-HH', 'Hambourg', 'Hambourg', 1862565, 'p', 0, 'DE-NI DE-SH'],
  ['DE-MV', 'Mecklembourg-Poméranie-Occidentale', 'le Mecklembourg-Poméranie-Occidentale', 1573597, 'p', 0, 'DE-BB DE-NI DE-SH PL'],
  ['DE-NI', 'Basse-Saxe', 'la Basse-Saxe', 8004489, 'p', 0, 'DE-BB DE-HB DE-HE DE-HH DE-MV DE-NW DE-SH DE-ST DE-TH NL-DR NL-GR NL-OV'],
  ['DE-NW', 'Rhénanie-du-Nord-Westphalie', 'la Rhénanie-du-Nord-Westphalie', 18034454, 'h', 0, 'BE-WLG DE-HE DE-NI DE-RP NL-GE NL-LI NL-OV'],
  ['DE-RP', 'Rhénanie-Palatinat', 'la Rhénanie-Palatinat', 4129569, 'h', 0, 'BE-WLG DE-BW DE-HE DE-NW DE-SL FR-57 FR-67 LU'],
  ['DE-SH', 'Schleswig-Holstein', 'le Schleswig-Holstein', 2959517, 'p', 0, 'DE-HH DE-MV DE-NI DK'],
  ['DE-SL', 'Sarre', 'la Sarre', 1012141, 'p', 0, 'DE-RP FR-57 LU'],
  ['DE-SN', 'Saxe', 'la Saxe', 4042422, 'h', 0, 'CZ DE-BB DE-BY DE-ST DE-TH PL'],
  ['DE-ST', 'Saxe-Anhalt', 'la Saxe-Anhalt', 2135597, 'h', 0, 'DE-BB DE-NI DE-SN DE-TH'],
  ['DE-TH', 'Thuringe', 'la Thuringe', 2100277, 'h', 0, 'DE-BY DE-HE DE-NI DE-SN DE-ST'],
  ['GB-E12000001', 'Nord-Est de l’Angleterre', 'le Nord-Est de l’Angleterre', 2762746, 'h', 0, 'GB-E12000002 GB-E12000003 GB-SCT'],
  ['GB-E12000002', 'Nord-Ouest de l’Angleterre', 'le Nord-Ouest de l’Angleterre', 7772854, 'h', 0, 'GB-E12000001 GB-E12000003 GB-E12000004 GB-E12000005 GB-SCT GB-WLS'],
  ['GB-E12000003', 'Yorkshire-et-Humber', 'le Yorkshire-et-Humber', 5672166, 'h', 0, 'GB-E12000001 GB-E12000002 GB-E12000004'],
  ['GB-E12000004', 'Midlands de l’Est', 'les Midlands de l’Est', 5085641, 'p', 0, 'GB-E12000002 GB-E12000003 GB-E12000005 GB-E12000006 GB-E12000008'],
  ['GB-E12000005', 'Midlands de l’Ouest', 'les Midlands de l’Ouest', 6205854, 'p', 0, 'GB-E12000002 GB-E12000004 GB-E12000008 GB-E12000009 GB-WLS'],
  ['GB-E12000006', 'Est de l’Angleterre', 'l’Est de l’Angleterre', 6613801, 'p', 0, 'GB-E12000004 GB-E12000007 GB-E12000008'],
  ['GB-E12000007', 'Grand Londres', 'le Grand Londres', 9122909, 'p', 1, 'GB-E12000006 GB-E12000008'],
  ['GB-E12000008', 'Sud-Est de l’Angleterre', 'le Sud-Est de l’Angleterre', 9691844, 'p', 0, 'GB-E12000004 GB-E12000005 GB-E12000006 GB-E12000007 GB-E12000009'],
  ['GB-E12000009', 'Sud-Ouest de l’Angleterre', 'le Sud-Ouest de l’Angleterre', 5906997, 'p', 0, 'GB-E12000005 GB-E12000008 GB-WLS'],
  ['GB-NIR', 'Irlande du Nord', 'l’Irlande du Nord', 1928446, 'p', 0, 'IE'],
  ['GB-SCT', 'Écosse', 'l’Écosse', 5545500, 'h', 0, 'GB-E12000001 GB-E12000002'],
  ['GB-WLS', 'Pays de Galles', 'le Pays de Galles', 3175181, 'h', 0, 'GB-E12000002 GB-E12000005 GB-E12000009'],
  ['GI', 'Gibraltar', 'Gibraltar', 40126, 'p', 1, 'ES-11'],
  ['IE', 'Irlande', 'l’Irlande', 5308039, 'p', 1, 'GB-NIR'],
  ['LI', 'Liechtenstein', 'le Liechtenstein', 40128, 'm', 1, 'AT-8 CH-GR CH-SG'],
  ['LU', 'Luxembourg', 'le Luxembourg', 680454, 'p', 1, 'BE-WLG BE-WLX DE-RP DE-SL FR-54 FR-57'],
  ['MC', 'Monaco', 'Monaco', 38341, 'h', 1, 'FR-06'],
  ['NL-DR', 'Drenthe', 'la Drenthe', 506529, 'p', 0, 'DE-NI NL-FR NL-GR NL-OV'],
  ['NL-FL', 'Flevoland', 'le Flevoland', 456395, 'p', 0, 'NL-FR NL-GE NL-NH NL-OV NL-UT'],
  ['NL-FR', 'Frise', 'la Frise', 664222, 'p', 0, 'NL-DR NL-FL NL-GR NL-NH NL-OV'],
  ['NL-GE', 'Gueldre', 'la Gueldre', 2161358, 'p', 0, 'DE-NW NL-FL NL-LI NL-NB NL-OV NL-UT NL-ZH'],
  ['NL-GR', 'Groningue', 'la Groningue', 602833, 'p', 0, 'DE-NI NL-DR NL-FR'],
  ['NL-LI', 'Limbourg néerlandais', 'le Limbourg néerlandais', 1135328, 'p', 0, 'BE-VLI BE-WLG DE-NW NL-GE NL-NB'],
  ['NL-NB', 'Brabant-Septentrional', 'le Brabant-Septentrional', 2664047, 'p', 0, 'BE-VAN BE-VLI NL-GE NL-LI NL-ZE NL-ZH'],
  ['NL-NH', 'Hollande-Septentrionale', 'la Hollande-Septentrionale', 2992016, 'p', 1, 'NL-FL NL-FR NL-UT NL-ZH'],
  ['NL-OV', 'Overijssel', 'l’Overijssel', 1195789, 'p', 0, 'DE-NI DE-NW NL-DR NL-FL NL-FR NL-GE'],
  ['NL-UT', 'Utrecht', 'Utrecht', 1409144, 'p', 0, 'NL-FL NL-GE NL-NH NL-ZH'],
  ['NL-ZE', 'Zélande', 'la Zélande', 392969, 'p', 0, 'BE-VAN BE-VOV BE-VWV NL-NB NL-ZH'],
  ['NL-ZH', 'Hollande-Méridionale', 'la Hollande-Méridionale', 3863397, 'p', 0, 'NL-GE NL-NB NL-NH NL-UT NL-ZE'],
  ['PT-01', 'Aveiro', 'le district d’Aveiro', 748716, 'h', 0, 'PT-06 PT-13 PT-18'],
  ['PT-02', 'Beja', 'le district de Beja', 169810, 'p', 0, 'ES-06 ES-21 PT-07 PT-08 PT-15'],
  ['PT-03', 'Braga', 'le district de Braga', 901282, 'h', 0, 'ES-32 PT-13 PT-16 PT-17'],
  ['PT-04', 'Bragance', 'le district de Bragance', 123642, 'h', 0, 'ES-32 ES-37 ES-49 PT-09 PT-17 PT-18'],
  ['PT-05', 'Castelo Branco', 'le district de Castelo Branco', 189090, 'h', 0, 'ES-10 PT-06 PT-09 PT-10 PT-12 PT-14'],
  ['PT-06', 'Coimbra', 'le district de Coimbra', 438242, 'h', 0, 'PT-01 PT-05 PT-09 PT-10 PT-18'],
  ['PT-07', 'Évora', 'le district d’Évora', 161642, 'p', 0, 'ES-06 PT-02 PT-12 PT-14 PT-15'],
  ['PT-08', 'Faro', 'le district de Faro', 578032, 'h', 0, 'ES-21 PT-02'],
  ['PT-09', 'Guarda', 'le district de Guarda', 138823, 'h', 0, 'ES-10 ES-37 PT-04 PT-05 PT-06 PT-18'],
  ['PT-10', 'Leiria', 'le district de Leiria', 514503, 'h', 0, 'PT-05 PT-06 PT-11 PT-14'],
  ['PT-11', 'Lisbonne', 'le district de Lisbonne', 2655832, 'p', 1, 'PT-10 PT-14 PT-15'],
  ['PT-12', 'Portalegre', 'le district de Portalegre', 108485, 'h', 0, 'ES-06 ES-10 PT-05 PT-07 PT-14'],
  ['PT-13', 'Porto', 'le district de Porto', 1906626, 'h', 0, 'PT-01 PT-03 PT-17 PT-18'],
  ['PT-14', 'Santarém', 'le district de Santarém', 469361, 'h', 0, 'PT-05 PT-07 PT-10 PT-11 PT-12 PT-15'],
  ['PT-15', 'Setúbal', 'le district de Setúbal', 1012127, 'p', 0, 'PT-02 PT-07 PT-11 PT-14'],
  ['PT-16', 'Viana do Castelo', 'le district de Viana do Castelo', 244343, 'm', 0, 'ES-32 ES-36 PT-03'],
  ['PT-17', 'Vila Real', 'le district de Vila Real', 187197, 'h', 0, 'ES-32 PT-03 PT-04 PT-13 PT-18'],
  ['PT-18', 'Viseu', 'le district de Viseu', 364820, 'h', 0, 'PT-01 PT-04 PT-06 PT-09 PT-13 PT-17'],
  ['PT-20', 'Açores', 'les Açores', 245328, 'h', 0, ''],
  ['PT-30', 'Madère', 'Madère', 266130, 'm', 0, ''],
  ['AL', 'Albanie', 'l’Albanie', 2771508, 'm', 1, 'GR ME MK XK'],
  ['BA', 'Bosnie-Herzégovine', 'la Bosnie-Herzégovine', 3140096, 'm', 1, 'HR ME RS'],
  ['BG', 'Bulgarie', 'la Bulgarie', 6714560, 'm', 1, 'GR MK RO RS TR'],
  ['CY', 'Chypre', 'Chypre', 1370754, 'h', 1, ''],
  ['GR', 'Grèce', 'la Grèce', 9938844, 'm', 1, 'AL BG MK TR'],
  ['HR', 'Croatie', 'la Croatie', 3848160, 'h', 1, 'BA HU ME RS SI'],
  ['IT-21', 'Piémont', 'le Piémont', 4251868, 'm', 0, 'CH-TI CH-VS FR-04 FR-05 FR-06 FR-73 IT-23 IT-25 IT-42 IT-45'],
  ['IT-23', 'Vallée d’Aoste', 'la Vallée d’Aoste', 122532, 'm', 0, 'CH-VS FR-73 FR-74 IT-21'],
  ['IT-25', 'Lombardie', 'la Lombardie', 10033918, 'm', 0, 'CH-GR CH-TI IT-21 IT-32 IT-34 IT-45'],
  ['IT-32', 'Trentin-Haut-Adige', 'le Trentin-Haut-Adige', 1086252, 'm', 0, 'AT-5 AT-7 CH-GR IT-25 IT-34'],
  ['IT-34', 'Vénétie', 'la Vénétie', 4853472, 'm', 0, 'AT-2 AT-7 IT-25 IT-32 IT-36 IT-45'],
  ['IT-36', 'Frioul-Vénétie julienne', 'le Frioul-Vénétie julienne', 1193284, 'm', 0, 'AT-2 IT-34 SI'],
  ['IT-42', 'Ligurie', 'la Ligurie', 1510143, 'm', 0, 'FR-06 IT-21 IT-45 IT-52'],
  ['IT-45', 'Émilie-Romagne', 'l’Émilie-Romagne', 4461998, 'm', 0, 'IT-21 IT-25 IT-34 IT-42 IT-52 IT-57 SM'],
  ['IT-52', 'Toscane', 'la Toscane', 3657716, 'm', 0, 'IT-42 IT-45 IT-55 IT-57 IT-62'],
  ['IT-55', 'Ombrie', 'l’Ombrie', 851473, 'h', 0, 'IT-52 IT-57 IT-62'],
  ['IT-57', 'Marches', 'les Marches', 1480545, 'm', 0, 'IT-45 IT-52 IT-55 IT-62 IT-65 SM'],
  ['IT-62', 'Latium', 'le Latium', 5709178, 'm', 1, 'IT-52 IT-55 IT-57 IT-65 IT-67 IT-72 VA'],
  ['IT-65', 'Abruzzes', 'les Abruzzes', 1269118, 'm', 0, 'IT-57 IT-62 IT-67'],
  ['IT-67', 'Molise', 'le Molise', 287814, 'm', 0, 'IT-62 IT-65 IT-72 IT-75'],
  ['IT-72', 'Campanie', 'la Campanie', 5582337, 'm', 0, 'IT-62 IT-67 IT-75 IT-77'],
  ['IT-75', 'Pouilles', 'les Pouilles', 3877395, 'h', 0, 'IT-67 IT-72 IT-77'],
  ['IT-77', 'Basilicate', 'la Basilicate', 530004, 'm', 0, 'IT-72 IT-75 IT-78'],
  ['IT-78', 'Calabre', 'la Calabre', 1834646, 'm', 0, 'IT-77'],
  ['IT-82', 'Sicile', 'la Sicile', 4787390, 'm', 0, ''],
  ['IT-88', 'Sardaigne', 'la Sardaigne', 1562381, 'h', 0, ''],
  ['ME', 'Monténégro', 'le Monténégro', 632729, 'm', 1, 'AL BA HR RS XK'],
  ['MK', 'Macédoine du Nord', 'la Macédoine du Nord', 1813791, 'm', 1, 'AL BG GR RS XK'],
  ['MT', 'Malte', 'Malte', 545405, 'p', 1, ''],
  ['RO', 'Roumanie', 'la Roumanie', 18908650, 'm', 1, 'BG HU MD RS UA'],
  ['RS', 'Serbie', 'la Serbie', 6689039, 'm', 1, 'BA BG HR HU ME MK RO XK'],
  ['SI', 'Slovénie', 'la Slovénie', 2117072, 'm', 1, 'AT-1 AT-2 AT-6 HR HU IT-36'],
  ['SM', 'Saint-Marin', 'Saint-Marin', 33572, 'h', 1, 'IT-45 IT-57'],
  ['VA', 'Vatican', 'le Vatican', 501, 'p', 1, 'IT-62'],
  ['XK', 'Kosovo', 'le Kosovo', 1674125, 'm', 1, 'AL ME MK RS'],
  ['BY', 'Biélorussie', 'la Biélorussie', 8997603, 'p', 1, 'LT LV PL RU-C RU-NW UA'],
  ['CZ', 'Tchéquie', 'la Tchéquie', 10609240, 'h', 1, 'AT-3 AT-4 DE-BY DE-SN PL SK'],
  ['DK', 'Danemark', 'le Danemark', 6002507, 'p', 1, 'DE-SH'],
  ['EE', 'Estonie', 'l’Estonie', 1344232, 'p', 1, 'LV RU-NW'],
  ['FI', 'Finlande', 'la Finlande', 5623330, 'p', 1, 'NO RU-NW SE'],
  ['HU', 'Hongrie', 'la Hongrie', 9632287, 'p', 1, 'AT-1 HR RO RS SI SK UA'],
  ['IS', 'Islande', 'l’Islande', 398266, 'm', 1, ''],
  ['LT', 'Lituanie', 'la Lituanie', 2830144, 'p', 1, 'BY LV PL RU-NW'],
  ['LV', 'Lettonie', 'la Lettonie', 1853559, 'p', 1, 'BY EE LT RU-NW'],
  ['MD', 'Moldavie', 'la Moldavie', 2996106, 'p', 1, 'RO UA'],
  ['NO', 'Norvège', 'la Norvège', 5623071, 'm', 1, 'FI RU-NW SE'],
  ['PL', 'Pologne', 'la Pologne', 38140910, 'h', 1, 'BY CZ DE-BB DE-MV DE-SN LT RU-NW SK UA'],
  ['RU-C', 'Russie centrale', 'la Russie centrale', 39623299, 'p', 1, 'BY RU-NW RU-S RU-V UA'],
  ['RU-FE', 'Extrême-Orient russe', 'l’Extrême-Orient russe', 7932960, 'm', 0, 'CN-1 CN-2 KP MN RU-SIB'],
  ['RU-NC', 'Caucase du Nord', 'le Caucase du Nord', 10293773, 'm', 0, 'AZ GE RU-S'],
  ['RU-NW', 'Russie du Nord-Ouest', 'la Russie du Nord-Ouest', 14049392, 'h', 0, 'BY EE FI LT LV NO PL RU-C RU-U RU-V'],
  ['RU-S', 'Russie du Sud', 'la Russie du Sud', 14273027, 'h', 0, 'GE KZ RU-C RU-NC RU-V UA'],
  ['RU-SIB', 'Sibérie', 'la Sibérie', 16661764, 'm', 0, 'CN-6 KZ MN RU-FE RU-U'],
  ['RU-U', 'Oural', 'l’Oural', 12367185, 'h', 0, 'KZ RU-NW RU-SIB RU-V'],
  ['RU-V', 'Volga', 'la Volga', 28795992, 'h', 0, 'KZ RU-C RU-NW RU-S RU-U'],
  ['SE', 'Suède', 'la Suède', 10656633, 'h', 1, 'FI NO'],
  ['SK', 'Slovaquie', 'la Slovaquie', 5474881, 'm', 1, 'AT-1 AT-3 CZ HU PL UA'],
  ['UA', 'Ukraine', 'l’Ukraine', 38980376, 'h', 1, 'BY HU MD PL RO RU-C RU-S SK'],
  ['AE', 'Émirats arabes unis', 'les Émirats arabes unis', 11346000, 'h', 1, 'OM SA'],
  ['AM', 'Arménie', 'l’Arménie', 2952365, 'm', 1, 'AZ GE IR TR'],
  ['AZ', 'Azerbaïdjan', 'l’Azerbaïdjan', 10397713, 'm', 1, 'AM GE IR RU-NC TR'],
  ['BH', 'Bahreïn', 'Bahreïn', 1643332, 'p', 1, ''],
  ['DZ', 'Algérie', 'l’Algérie', 47435312, 'm', 1, 'EH LY MA ML MR NE TN'],
  ['EG', 'Égypte', 'l’Égypte', 118365994, 'h', 1, 'IL LY PS SD'],
  ['EH', 'Sahara occidental', 'le Sahara occidental', 600904, 'p', 1, 'DZ MA MR'],
  ['GE', 'Géorgie', 'la Géorgie', 3806671, 'm', 1, 'AM AZ RU-NC RU-S TR'],
  ['IL', 'Israël', 'Israël', 9517180, 'h', 1, 'EG JO LB PS SY'],
  ['IQ', 'Irak', 'l’Irak', 47020774, 'm', 1, 'IR JO KW SA SY TR'],
  ['IR', 'Iran', 'l’Iran', 92417681, 'm', 1, 'AF AM AZ IQ PK TM TR'],
  ['JO', 'Jordanie', 'la Jordanie', 11520684, 'h', 1, 'IL IQ PS SA SY'],
  ['KW', 'Koweït', 'le Koweït', 5026078, 'p', 1, 'IQ SA'],
  ['LB', 'Liban', 'le Liban', 5849420, 'm', 1, 'IL SY'],
  ['LY', 'Libye', 'la Libye', 7458554, 'h', 1, 'DZ EG NE SD TD TN'],
  ['MA', 'Maroc', 'le Maroc', 38430770, 'm', 1, 'DZ EH ES-51 ES-52'],
  ['OM', 'Oman', 'Oman', 5494691, 'h', 1, 'AE SA YE'],
  ['PS', 'Palestine', 'la Palestine', 5589623, 'h', 1, 'EG IL JO'],
  ['QA', 'Qatar', 'le Qatar', 3115888, 'p', 1, 'SA'],
  ['SA', 'Arabie saoudite', 'l’Arabie saoudite', 34566328, 'm', 1, 'AE IQ JO KW OM QA YE'],
  ['SY', 'Syrie', 'la Syrie', 25620427, 'h', 1, 'IL IQ JO LB TR'],
  ['TN', 'Tunisie', 'la Tunisie', 12348573, 'h', 1, 'DZ LY'],
  ['TR', 'Turquie', 'la Turquie', 87685426, 'm', 1, 'AM AZ BG GE GR IQ IR SY'],
  ['YE', 'Yémen', 'le Yémen', 41773878, 'm', 1, 'OM SA'],
  ['AO', 'Angola', 'l’Angola', 39040039, 'm', 1, 'CD CG NA ZM'],
  ['BF', 'Burkina Faso', 'le Burkina Faso', 24074580, 'p', 1, 'BJ CI GH ML NE TG'],
  ['BI', 'Burundi', 'le Burundi', 14390002, 'm', 1, 'CD RW TZ'],
  ['BJ', 'Bénin', 'le Bénin', 14814460, 'h', 1, 'BF NE NG TG'],
  ['BW', 'Botswana', 'le Botswana', 2562122, 'm', 1, 'NA ZA ZM ZW'],
  ['CD', 'Congo-Kinshasa', 'le Congo-Kinshasa', 112832473, 'm', 1, 'AO BI CF CG RW SS TZ UG ZM'],
  ['CF', 'République centrafricaine', 'la République centrafricaine', 5513282, 'h', 1, 'CD CG CM SD SS TD'],
  ['CG', 'Congo-Brazzaville', 'le Congo-Brazzaville', 6484437, 'h', 1, 'AO CD CF CM GA'],
  ['CI', 'Côte d’Ivoire', 'la Côte d’Ivoire', 32711547, 'h', 1, 'BF GH GN LR ML'],
  ['CM', 'Cameroun', 'le Cameroun', 29879337, 'm', 1, 'CF CG GA GQ NG TD'],
  ['CV', 'Cap-Vert', 'le Cap-Vert', 527326, 'm', 1, ''],
  ['DJ', 'Djibouti', 'Djibouti', 1184076, 'h', 1, 'ER ET SO'],
  ['ER', 'Érythrée', 'l’Érythrée', 3607003, 'm', 1, 'DJ ET SD'],
  ['ET', 'Éthiopie', 'l’Éthiopie', 135472051, 'm', 1, 'DJ ER KE SD SO SS'],
  ['GA', 'Gabon', 'le Gabon', 2593130, 'h', 1, 'CG CM GQ'],
  ['GH', 'Ghana', 'le Ghana', 35064272, 'p', 1, 'BF CI TG'],
  ['GM', 'Gambie', 'la Gambie', 2822093, 'p', 1, 'SN'],
  ['GN', 'Guinée', 'la Guinée', 15099727, 'h', 1, 'CI GW LR ML SL SN'],
  ['GQ', 'Guinée équatoriale', 'la Guinée équatoriale', 1938431, 'h', 1, 'CM GA'],
  ['GW', 'Guinée-Bissau', 'la Guinée-Bissau', 2249515, 'p', 1, 'GN SN'],
  ['KE', 'Kenya', 'le Kenya', 57532492, 'm', 1, 'ET SO SS TZ UG'],
  ['LR', 'Liberia', 'le Liberia', 5731206, 'h', 1, 'CI GN SL'],
  ['LS', 'Lesotho', 'le Lesotho', 2363325, 'm', 1, 'ZA'],
  ['MG', 'Madagascar', 'Madagascar', 32740678, 'm', 1, ''],
  ['ML', 'Mali', 'le Mali', 25198821, 'p', 1, 'BF CI DZ GN MR NE SN'],
  ['MR', 'Mauritanie', 'la Mauritanie', 5315065, 'h', 1, 'DZ EH ML SN'],
  ['MW', 'Malawi', 'le Malawi', 22216120, 'm', 1, 'MZ TZ ZM'],
  ['MZ', 'Mozambique', 'le Mozambique', 35631653, 'h', 1, 'MW SZ TZ ZA ZM ZW'],
  ['NA', 'Namibie', 'la Namibie', 3092816, 'm', 1, 'AO BW ZA ZM'],
  ['NE', 'Niger', 'le Niger', 27917831, 'h', 1, 'BF BJ DZ LY ML NG TD'],
  ['NG', 'Nigeria', 'le Nigeria', 237527782, 'h', 1, 'BJ CM NE TD'],
  ['RW', 'Rwanda', 'le Rwanda', 14569340, 'm', 1, 'BI CD TZ UG'],
  ['SD', 'Soudan', 'le Soudan', 51662148, 'h', 1, 'CF EG ER ET LY SS TD'],
  ['SL', 'Sierra Leone', 'la Sierra Leone', 8819794, 'h', 1, 'GN LR'],
  ['SN', 'Sénégal', 'le Sénégal', 18931966, 'p', 1, 'GM GN GW ML MR'],
  ['SO', 'Somalie', 'la Somalie', 19654739, 'm', 1, 'DJ ET KE'],
  ['SS', 'Soudan du Sud', 'le Soudan du Sud', 12188788, 'h', 1, 'CD CF ET KE SD UG'],
  ['ST', 'Sao Tomé-et-Principe', 'Sao Tomé-et-Principe', 240254, 'm', 1, ''],
  ['SZ', 'Eswatini', 'l’Eswatini', 1256174, 'm', 1, 'MZ ZA'],
  ['TD', 'Tchad', 'le Tchad', 21003705, 'm', 1, 'CF CM LY NE NG SD'],
  ['TG', 'Togo', 'le Togo', 9721608, 'h', 1, 'BF BJ GH'],
  ['TZ', 'Tanzanie', 'la Tanzanie', 70545865, 'm', 1, 'BI CD KE MW MZ RW UG ZM'],
  ['UG', 'Ouganda', 'l’Ouganda', 51384894, 'm', 1, 'CD KE RW SS TZ'],
  ['XI', 'Îles du sud-ouest de l’océan Indien', 'les îles du sud-ouest de l’océan Indien', 3503324, 'm', 1, ''],
  ['ZA', 'Afrique du Sud', 'l’Afrique du Sud', 64747319, 'm', 1, 'BW LS MZ NA SZ ZW'],
  ['ZM', 'Zambie', 'la Zambie', 21913874, 'm', 1, 'AO BW CD MW MZ NA TZ ZW'],
  ['ZW', 'Zimbabwe', 'le Zimbabwe', 16950795, 'm', 1, 'BW MZ ZA ZM'],
  ['AF', 'Afghanistan', 'l’Afghanistan', 43844112, 'm', 1, 'CN-6 IR PK TJ TM UZ'],
  ['BD', 'Bangladesh', 'le Bangladesh', 175686900, 'p', 1, 'IN-E IN-NE MM'],
  ['BN', 'Brunei', 'le Brunei', 466330, 'h', 1, 'MY'],
  ['BT', 'Bhoutan', 'le Bhoutan', 796682, 'm', 1, 'CN-5 IN-E IN-NE'],
  ['CN-1', 'Chine du Nord', 'la Chine du Nord', 170092914, 'm', 1, 'CN-2 CN-3 CN-4 CN-6 MN RU-FE'],
  ['CN-2', 'Chine du Nord-Est', 'la Chine du Nord-Est', 98956404, 'h', 0, 'CN-1 KP RU-FE'],
  ['CN-3', 'Chine de l’Est', 'la Chine de l’Est', 425367458, 'h', 0, 'CN-1 CN-4'],
  ['CN-4', 'Chine du Centre-Sud', 'la Chine du Centre-Sud', 419737853, 'm', 0, 'CN-1 CN-3 CN-5 CN-6 VN'],
  ['CN-5', 'Chine du Sud-Ouest', 'la Chine du Sud-Ouest', 206067843, 'm', 0, 'BT CN-4 CN-6 IN-C IN-N IN-NE LA MM NP VN'],
  ['CN-6', 'Chine du Nord-Ouest', 'la Chine du Nord-Ouest', 103991705, 'm', 0, 'AF CN-1 CN-4 CN-5 IN-N KG KZ MN PK RU-SIB TJ'],
  ['ID', 'Indonésie', 'l’Indonésie', 285721236, 'm', 1, 'MY PG TL'],
  ['IN-C', 'Inde centrale', 'l’Inde centrale', 372483844, 'm', 0, 'CN-5 IN-E IN-N IN-S IN-W NP'],
  ['IN-E', 'Inde de l’Est', 'l’Inde de l’Est', 327321901, 'h', 0, 'BD BT IN-C IN-NE IN-S NP'],
  ['IN-N', 'Inde du Nord', 'l’Inde du Nord', 192114708, 'm', 1, 'CN-5 CN-6 IN-C IN-W PK'],
  ['IN-NE', 'Inde du Nord-Est', 'l’Inde du Nord-Est', 55180440, 'm', 0, 'BD BT CN-5 IN-E MM NP'],
  ['IN-S', 'Inde du Sud', 'l’Inde du Sud', 305344458, 'h', 0, 'IN-C IN-E IN-W'],
  ['IN-W', 'Inde de l’Ouest', 'l’Inde de l’Ouest', 211420174, 'h', 0, 'IN-C IN-N IN-S PK'],
  ['JP', 'Japon', 'le Japon', 123103479, 'm', 1, ''],
  ['KG', 'Kirghizistan', 'le Kirghizistan', 7295034, 'm', 1, 'CN-6 KZ TJ UZ'],
  ['KH', 'Cambodge', 'le Cambodge', 17847982, 'h', 1, 'LA TH VN'],
  ['KP', 'Corée du Nord', 'la Corée du Nord', 26571036, 'm', 1, 'CN-2 KR RU-FE'],
  ['KR', 'Corée du Sud', 'la Corée du Sud', 51667029, 'h', 1, 'KP'],
  ['KZ', 'Kazakhstan', 'le Kazakhstan', 20843754, 'm', 1, 'CN-6 KG RU-S RU-SIB RU-U RU-V TM UZ'],
  ['LA', 'Laos', 'le Laos', 7873046, 'm', 1, 'CN-5 KH MM TH VN'],
  ['LK', 'Sri Lanka', 'Sri Lanka', 23229470, 'm', 1, ''],
  ['MM', 'Birmanie', 'la Birmanie', 54850648, 'm', 1, 'BD CN-5 IN-NE LA TH'],
  ['MN', 'Mongolie', 'la Mongolie', 3517100, 'm', 1, 'CN-1 CN-6 RU-FE RU-SIB'],
  ['MV', 'Maldives', 'les Maldives', 529676, 'p', 1, ''],
  ['MY', 'Malaisie', 'la Malaisie', 35977838, 'm', 1, 'BN ID TH'],
  ['NP', 'Népal', 'le Népal', 29618118, 'm', 1, 'CN-5 IN-C IN-E IN-NE'],
  ['PH', 'Philippines', 'les Philippines', 116786962, 'm', 1, ''],
  ['PK', 'Pakistan', 'le Pakistan', 255219554, 'm', 1, 'AF CN-6 IN-N IN-W IR'],
  ['SG', 'Singapour', 'Singapour', 5870750, 'p', 1, ''],
  ['TH', 'Thaïlande', 'la Thaïlande', 71619863, 'h', 1, 'KH LA MM MY'],
  ['TJ', 'Tadjikistan', 'le Tadjikistan', 10786734, 'm', 1, 'AF CN-6 KG UZ'],
  ['TL', 'Timor oriental', 'le Timor oriental', 1418517, 'm', 1, 'ID'],
  ['TM', 'Turkménistan', 'le Turkménistan', 7618848, 'h', 1, 'AF IR KZ UZ'],
  ['TW', 'Taïwan', 'Taïwan', 23112793, 'm', 1, ''],
  ['UZ', 'Ouzbékistan', 'l’Ouzbékistan', 37053428, 'm', 1, 'AF KG KZ TJ TM'],
  ['VN', 'Viêt Nam', 'le Viêt Nam', 101598527, 'm', 1, 'CN-4 CN-5 KH LA'],
  ['BS', 'Bahamas', 'les Bahamas', 403033, 'p', 1, ''],
  ['BZ', 'Belize', 'le Belize', 422924, 'h', 1, 'GT MX'],
  ['CA', 'Canada', 'le Canada', 40126723, 'm', 1, 'US-1 US-2 US-4'],
  ['CR', 'Costa Rica', 'le Costa Rica', 5152950, 'm', 1, 'NI PA'],
  ['CU', 'Cuba', 'Cuba', 10937204, 'h', 1, ''],
  ['DO', 'République dominicaine', 'la République dominicaine', 11520487, 'm', 1, 'HT'],
  ['GL', 'Groenland', 'le Groenland', 55745, 'm', 1, ''],
  ['GT', 'Guatemala', 'le Guatemala', 18687881, 'm', 1, 'BZ HN MX SV'],
  ['HN', 'Honduras', 'le Honduras', 11005850, 'm', 1, 'GT NI SV'],
  ['HT', 'Haïti', 'Haïti', 11906096, 'm', 1, 'DO'],
  ['JM', 'Jamaïque', 'la Jamaïque', 2837077, 'h', 1, ''],
  ['MX', 'Mexique', 'le Mexique', 131946900, 'm', 1, 'BZ GT US-3 US-4'],
  ['NI', 'Nicaragua', 'le Nicaragua', 7007502, 'h', 1, 'CR HN'],
  ['PA', 'Panama', 'le Panama', 4571189, 'm', 1, 'CO CR'],
  ['PR', 'Porto Rico', 'Porto Rico', 3235289, 'h', 1, ''],
  ['SV', 'Salvador', 'le Salvador', 6365503, 'm', 1, 'GT HN'],
  ['TT', 'Trinité-et-Tobago', 'Trinité-et-Tobago', 1511155, 'h', 1, ''],
  ['US-1', 'Nord-Est des États-Unis', 'le Nord-Est des États-Unis', 58042054, 'h', 0, 'CA US-2 US-3'],
  ['US-2', 'Midwest', 'le Midwest', 69762666, 'h', 0, 'CA US-1 US-3 US-4'],
  ['US-3', 'Sud des États-Unis', 'le Sud des États-Unis', 133833983, 'm', 1, 'MX US-1 US-2 US-4'],
  ['US-4', 'Ouest des États-Unis', 'l’Ouest des États-Unis', 80146154, 'm', 0, 'CA MX US-2 US-3'],
  ['XA', 'Petites îles des Caraïbes', 'les petites îles des Caraïbes', 2272137, 'h', 1, ''],
  ['AR', 'Argentine', 'l’Argentine', 45851378, 'm', 1, 'BO BR-4 CL PY UY'],
  ['BO', 'Bolivie', 'la Bolivie', 12581842, 'm', 1, 'AR BR-1 BR-5 CL PE PY'],
  ['BR-1', 'Nord du Brésil', 'le Nord du Brésil', 18801282, 'h', 0, 'BO BR-2 BR-5 CO GF GY PE SR VE'],
  ['BR-2', 'Nordeste du Brésil', 'le Nordeste du Brésil', 57244485, 'h', 0, 'BR-1 BR-3 BR-5'],
  ['BR-3', 'Sudeste du Brésil', 'le Sudeste du Brésil', 88825643, 'h', 0, 'BR-2 BR-4 BR-5'],
  ['BR-4', 'Sud du Brésil', 'le Sud du Brésil', 31310809, 'm', 0, 'AR BR-3 BR-5 PY UY'],
  ['BR-5', 'Centre-Ouest du Brésil', 'le Centre-Ouest du Brésil', 17238818, 'h', 1, 'BO BR-1 BR-2 BR-3 BR-4 PY'],
  ['CL', 'Chili', 'le Chili', 19859921, 'm', 1, 'AR BO PE'],
  ['CO', 'Colombie', 'la Colombie', 53425635, 'm', 1, 'BR-1 EC PA PE VE'],
  ['EC', 'Équateur', 'l’Équateur', 18289896, 'm', 1, 'CO PE'],
  ['GF', 'Guyane', 'la Guyane', 313666, 'p', 1, 'BR-1 SR'],
  ['GY', 'Guyana', 'le Guyana', 835986, 'h', 1, 'BR-1 SR VE'],
  ['PE', 'Pérou', 'le Pérou', 34576665, 'm', 1, 'BO BR-1 CL CO EC'],
  ['PY', 'Paraguay', 'le Paraguay', 7013078, 'p', 1, 'AR BO BR-4 BR-5'],
  ['SR', 'Suriname', 'le Suriname', 639850, 'h', 1, 'BR-1 GF GY'],
  ['UY', 'Uruguay', 'l’Uruguay', 3384688, 'p', 1, 'AR BR-4'],
  ['VE', 'Venezuela', 'le Venezuela', 28516896, 'm', 1, 'BR-1 CO GY'],
  ['AU', 'Australie', 'l’Australie', 26974026, 'h', 1, ''],
  ['FJ', 'Fidji', 'les Fidji', 933154, 'h', 1, ''],
  ['NC', 'Nouvelle-Calédonie', 'la Nouvelle-Calédonie', 295333, 'h', 1, ''],
  ['NZ', 'Nouvelle-Zélande', 'la Nouvelle-Zélande', 5251899, 'm', 1, ''],
  ['PG', 'Papouasie-Nouvelle-Guinée', 'la Papouasie-Nouvelle-Guinée', 10762817, 'm', 1, 'ID'],
  ['SB', 'Îles Salomon', 'les îles Salomon', 838646, 'h', 1, ''],
  ['VU', 'Vanuatu', 'le Vanuatu', 335169, 'h', 1, ''],
  ['XM', 'Micronésie', 'la Micronésie', 528681, 'h', 1, ''],
  ['XP', 'Polynésie', 'la Polynésie', 689918, 'm', 1, ''],
];
/** Traversées : deux côtes et le nombre de bateaux (1 jusqu'à 150 km, 2 jusqu'à 600, 3 jusqu'à 2 000, 4 au-delà). */
export const WORLD_SEA_ROUTES: readonly (readonly [string, string, number])[] = [
  ['BH', 'QA', 1], // 1 km
  ['IT-78', 'IT-82', 1], // 2 km
  ['MY', 'SG', 1], // 2 km
  ['CN-3', 'TW', 1], // 9 km
  ['DK', 'SE', 1], // 11 km
  ['RU-FE', 'US-4', 1], // 12 km
  ['FR-2A', 'IT-88', 1], // 12 km
  ['AU', 'PG', 1], // 13 km
  ['PG', 'SB', 1], // 13 km
  ['ES-11', 'MA', 1], // 15 km
  ['TT', 'VE', 1], // 17 km
  ['BH', 'SA', 1], // 18 km
  ['DJ', 'YE', 1], // 19 km
  ['ES-51', 'GI', 1], // 21 km
  ['GI', 'MA', 1], // 21 km
  ['GB-NIR', 'GB-SCT', 1], // 22 km
  ['JP', 'RU-FE', 1], // 22 km
  ['PR', 'XA', 1], // 23 km
  ['FR-2B', 'IT-52', 1], // 26 km
  ['ID', 'SG', 1], // 26 km
  ['VE', 'XA', 1], // 27 km
  ['IN-S', 'LK', 1], // 28 km
  ['ER', 'YE', 1], // 29 km
  ['FR-62', 'GB-E12000008', 1], // 33 km
  ['BS', 'XA', 1], // 47 km
  ['MY', 'PH', 1], // 49 km
  ['JP', 'KR', 1], // 57 km
  ['CA', 'GL', 1], // 58 km
  ['DO', 'PR', 1], // 62 km
  ['BS', 'CU', 1], // 67 km
  ['FR-2B', 'IT-88', 1], // 67 km
  ['IT-82', 'TN', 1], // 70 km
  ['AL', 'IT-75', 1], // 73 km
  ['CY', 'TR', 1], // 75 km
  ['GB-WLS', 'IE', 1], // 79 km
  ['IT-82', 'MT', 1], // 82 km
  ['CU', 'HT', 1], // 85 km
  ['SO', 'YE', 1], // 95 km
  ['ES-35', 'MA', 1], // 97 km
  ['CY', 'SY', 1], // 103 km
  ['GR', 'IT-75', 1], // 105 km
  ['PH', 'TW', 1], // 107 km
  ['HR', 'IT-75', 1], // 107 km
  ['DK', 'NO', 1], // 116 km
  ['IN-S', 'MV', 1], // 128 km
  ['TT', 'XA', 1], // 129 km
  ['DE-SH', 'SE', 1], // 142 km
  ['CU', 'JM', 1], // 147 km
  ['DZ', 'ES-04', 2], // 153 km
  ['SB', 'VU', 2], // 156 km
  ['ES-38', 'PT-30', 2], // 161 km
  ['BA', 'IT-75', 2], // 162 km
  ['ES-15', 'PT-01', 2], // 171 km
  ['IT-75', 'ME', 2], // 173 km
  ['HT', 'JM', 2], // 188 km
  ['NZ', 'XP', 2], // 188 km
  ['GQ', 'ST', 2], // 188 km
  ['ER', 'SA', 2], // 196 km
  ['AU', 'ID', 2], // 199 km
  ['ES-35', 'PT-30', 2], // 209 km
  ['NC', 'VU', 2], // 215 km
  ['DZ', 'ES-07', 2], // 232 km
  ['GA', 'ST', 2], // 234 km
  ['IT-78', 'MT', 2], // 244 km
  ['FJ', 'XP', 2], // 278 km
  ['GL', 'IS', 2], // 287 km
  ['ES-38', 'MA', 2], // 288 km
  ['MZ', 'XI', 2], // 293 km
  ['MG', 'XI', 2], // 297 km
  ['ID', 'XM', 2], // 313 km
  ['ES-07', 'IT-88', 2], // 333 km
  ['XM', 'XP', 2], // 346 km
  ['MG', 'MZ', 2], // 416 km
  ['DK', 'IS', 2], // 430 km
  ['NZ', 'XM', 2], // 449 km
  ['FJ', 'VU', 2], // 514 km
  ['CV', 'SN', 2], // 570 km
  ['CV', 'MR', 3], // 655 km
  ['FJ', 'NC', 3], // 667 km
  ['LK', 'MV', 3], // 706 km
  ['PT-20', 'PT-30', 3], // 843 km
  ['ES-38', 'PT-20', 3], // 1116 km
  ['GB-SCT', 'GL', 3], // 1383 km
  ['CL', 'XP', 3], // 1561 km
  ['BR-2', 'CV', 3], // 1631 km
  ['JP', 'US-4', 4], // 2221 km
];
