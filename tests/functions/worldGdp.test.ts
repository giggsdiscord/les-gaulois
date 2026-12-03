/** PIB des vrais pays (V6.8) : URL et lecture de l'API de la Banque mondiale, assemblage pour le moteur. */
import { describe, expect, it } from 'vitest';
import { WB_GDP, mergeWorldGdp, parseWorldBank, worldBankUrl } from '../../supabase/functions/_shared/core/world.ts';
import { applyWorldGdp, countryRows } from '../../src/engine/index.ts';
import { seedSnapshot } from '../fixtures.ts';

const sample = [
  { page: 1, pages: 1, per_page: 100, total: 3 },
  [
    { indicator: { id: 'NY.GDP.MKTP.CD' }, country: { id: 'TV', value: 'Tuvalu' }, countryiso3code: 'TUV', date: '2025', value: 57345434.72 },
    { indicator: { id: 'NY.GDP.MKTP.CD' }, country: { id: 'MC', value: 'Monaco' }, countryiso3code: 'MCO', date: '2024', value: 11125788838.28 },
    { indicator: { id: 'NY.GDP.MKTP.CD' }, country: { id: 'NR', value: 'Naoero' }, countryiso3code: 'NRU', date: '2025', value: null },
  ],
];

describe('Banque mondiale', () => {
  it('URL : plusieurs pays, dernière valeur non vide, sans clé', () => {
    expect(worldBankUrl(WB_GDP, ['TUV', 'MCO'])).toBe('https://api.worldbank.org/v2/country/TUV;MCO/indicator/NY.GDP.MKTP.CD?format=json&mrnev=1&per_page=100');
  });

  it('lecture : valeurs nulles ignorées, réponse d’erreur = vide', () => {
    expect(parseWorldBank(sample)).toEqual({ TUV: { value: 57345434.72, year: '2025' }, MCO: { value: 11125788838.28, year: '2024' } });
    expect(parseWorldBank([{ message: [{ id: '120', value: 'Invalid value' }] }])).toEqual({});
    expect(parseWorldBank(null)).toEqual({});
  });

  it('assemblage puis pose dans le moteur', () => {
    const merged = mergeWorldGdp(parseWorldBank(sample), { TUV: { value: 6041.4, year: '2025' } });
    expect(merged.TUV).toEqual({ gdp_usd: 57345434.72, pcap_usd: 6041.4, year: '2025' });
    expect(merged.MCO!.pcap_usd).toBeNull();
    const s = seedSnapshot();
    expect(applyWorldGdp(s, merged, '2026-12-03')).toBe(2);
    expect(countryRows(s.village).find((r) => r.iso3 === 'MCO')!.updated_day).toBe('2026-12-03');
  });
});
