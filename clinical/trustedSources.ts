/**
 * Trusted Australian sources that an AI answer may name. The model picks
 * from this list by id, and the app shows the name and link from here, so a
 * link in an answer can only ever be one of these.
 */
export interface TrustedSource {
  id: string;
  name: string;
  url: string;
}

export const TRUSTED_SOURCES: readonly TrustedSource[] = [
  { id: 'rch', name: "Royal Children's Hospital Melbourne, Kids Health Info", url: 'https://www.rch.org.au/kidsinfo/fact_sheets/' },
  { id: 'rcn', name: 'Raising Children Network', url: 'https://raisingchildren.net.au/' },
  { id: 'healthdirect', name: 'healthdirect', url: 'https://www.healthdirect.gov.au/' },
  { id: 'aih', name: 'Australian Immunisation Handbook', url: 'https://immunisationhandbook.health.gov.au/' },
  { id: 'nip', name: 'Australian Government, immunisation', url: 'https://www.health.gov.au/topics/immunisation' },
  { id: 'chq', name: "Children's Health Queensland", url: 'https://www.childrens.health.qld.gov.au/' },
  { id: 'emerging-minds', name: 'Emerging Minds', url: 'https://emergingminds.com.au/' },
];

export const trustedSource = (id: string): TrustedSource | undefined =>
  TRUSTED_SOURCES.find(s => s.id === id.trim().toLowerCase());
