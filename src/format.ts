// Dates, heures et libellés en français (sans dépendre d'Intl).
import type { Match } from './types';

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MONTHS_FULL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const p2 = (n: number) => String(n).padStart(2, '0');

export function hhmm(d: Date): string {
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

// « Aujourd'hui », « Demain », « Hier » ou « samedi 27 déc. »
export function dayLabel(d: Date, now = new Date()): string {
  const diff = Math.round((startOfDay(d) - startOfDay(now)) / 86_400_000);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return 'Demain';
  if (diff === -1) return 'Hier';
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function dayLong(d: Date): string {
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS_FULL[d.getMonth()]}`;
}

// Heure du coup d'envoi, ou « À conf. » si ESPN ne la connaît pas encore.
export function kickoffTime(m: Match): string {
  return m.timeTbd ? 'À conf.' : hhmm(new Date(m.utcDate));
}

// « samedi 20:45 », « ce soir 21:00 », « samedi 17 janv. · horaire à confirmer »…
export function whenLabel(d: Date, now = new Date(), tbd = false): string {
  const lbl = dayLabel(d, now);
  if (tbd) return `${lbl} · horaire à confirmer`;
  if (lbl === "Aujourd'hui") return (d.getHours() >= 18 ? 'Ce soir ' : "Aujourd'hui ") + hhmm(d);
  return `${lbl} · ${hhmm(d)}`;
}

// tbd : horaire pas encore fixé → on ne compte qu'en jours (l'heure d'ESPN est fictive).
export function countdown(target: Date, now = new Date(), tbd = false) {
  const ms = Math.max(0, target.getTime() - now.getTime());
  const totalMin = Math.floor(ms / 60_000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (tbd) {
    const days = Math.round((startOfDay(target) - startOfDay(now)) / 86_400_000);
    const short = days <= 0 ? "aujourd'hui" : days === 1 ? 'demain' : `dans ${days} j`;
    return { d, h, m, short, aria: `Match ${short}, horaire à confirmer`, soon: false };
  }
  const parts = [d ? `${d} jour${d > 1 ? 's' : ''}` : '', h ? `${h} heure${h > 1 ? 's' : ''}` : '', `${m} minute${m > 1 ? 's' : ''}`];
  // Version courte affichée : « dans 2 j 4 h », « dans 3 h 12 », « dans 37 min »
  const short = totalMin <= 0 ? 'Coup d’envoi imminent' : d > 0 ? `dans ${d} j ${h} h` : h > 0 ? `dans ${h} h ${String(m).padStart(2, '0')}` : `dans ${m} min`;
  return { d, h, m, short, aria: 'Coup d’envoi dans ' + parts.filter(Boolean).join(' '), soon: totalMin < 60 };
}

export const isLive = (m: Match) => m.status === 'IN_PLAY' || m.status === 'PAUSED';
export const isUpcoming = (m: Match) => m.status === 'SCHEDULED';
export const isFinished = (m: Match) => m.status === 'FINISHED';

// Minute de jeu : celle d'ESPN si présente, sinon estimée depuis le coup d'envoi.
export function liveMinute(m: Match, now = Date.now()): string {
  if (m.status === 'PAUSED') return 'Mi-temps';
  if (m.minute) return m.minute.endsWith("'") ? m.minute : `${m.minute}'`;
  const elapsed = Math.floor((now - new Date(m.utcDate).getTime()) / 60_000);
  if (elapsed <= 0) return "1'";
  const min = elapsed > 47 ? elapsed - 15 : elapsed; // on retire la mi-temps
  return `≈ ${Math.min(90, Math.max(1, min))}'`;
}

export function liveProgress(m: Match, now = Date.now()): number {
  if (m.status === 'PAUSED') return 0.5;
  const elapsed = (now - new Date(m.utcDate).getTime()) / 60_000;
  const min = elapsed > 47 ? elapsed - 15 : elapsed;
  return Math.min(1, Math.max(0.02, min / 90));
}

export function statusLabel(m: Match): string {
  switch (m.status) {
    case 'POSTPONED':
      return 'Reporté';
    case 'SUSPENDED':
      return 'Suspendu';
    case 'CANCELLED':
      return 'Annulé';
    default:
      return '';
  }
}

// Noms des sélections nationales en français (ESPN les donne en anglais).
const COUNTRIES: Record<string, string> = {
  Spain: 'Espagne', England: 'Angleterre', Germany: 'Allemagne', Italy: 'Italie', Belgium: 'Belgique',
  Netherlands: 'Pays-Bas', Croatia: 'Croatie', Switzerland: 'Suisse', 'Türkiye': 'Turquie', Turkey: 'Turquie',
  Denmark: 'Danemark', Austria: 'Autriche', Poland: 'Pologne', Scotland: 'Écosse', Wales: 'Pays de Galles',
  Norway: 'Norvège', Sweden: 'Suède', Czechia: 'Tchéquie', 'Czech Republic': 'Tchéquie', Hungary: 'Hongrie',
  Serbia: 'Serbie', Greece: 'Grèce', 'Rep Ireland': 'Irlande', 'Republic of Ireland': 'Irlande', Ireland: 'Irlande',
  'N Ireland': 'Irlande du Nord', 'Northern Ireland': 'Irlande du Nord', Romania: 'Roumanie', Slovakia: 'Slovaquie',
  Slovenia: 'Slovénie', Georgia: 'Géorgie', Albania: 'Albanie', Iceland: 'Islande', Finland: 'Finlande',
  'Bosnia-Herz': 'Bosnie-Herzégovine', 'Bosnia-Herzegovina': 'Bosnie-Herzégovine', 'Bosnia and Herzegovina': 'Bosnie-Herzégovine',
  'North Macedonia': 'Macédoine du Nord', Montenegro: 'Monténégro', Israel: 'Israël', Lithuania: 'Lituanie',
  Latvia: 'Lettonie', Estonia: 'Estonie', Cyprus: 'Chypre', Malta: 'Malte', Moldova: 'Moldavie', Belarus: 'Biélorussie',
  Armenia: 'Arménie', Azerbaijan: 'Azerbaïdjan', Bulgaria: 'Bulgarie', 'Faroe Islands': 'Îles Féroé', Andorra: 'Andorre',
  'San Marino': 'Saint-Marin', Brazil: 'Brésil', Argentina: 'Argentine', Morocco: 'Maroc', Algeria: 'Algérie',
  Senegal: 'Sénégal', Tunisia: 'Tunisie', Cameroon: 'Cameroun', 'Ivory Coast': "Côte d'Ivoire", "Côte d'Ivoire": "Côte d'Ivoire",
  Mexico: 'Mexique', 'United States': 'États-Unis', USA: 'États-Unis', Japan: 'Japon', 'South Korea': 'Corée du Sud',
  'Korea Republic': 'Corée du Sud', Colombia: 'Colombie', Egypt: 'Égypte', Australia: 'Australie',
  'Saudi Arabia': 'Arabie saoudite', Ecuador: 'Équateur', Peru: 'Pérou', Chile: 'Chili', Jordan: 'Jordanie',
  Uzbekistan: 'Ouzbékistan', 'Cape Verde': 'Cap-Vert', 'New Zealand': 'Nouvelle-Zélande', 'South Africa': 'Afrique du Sud',
  Haiti: 'Haïti', Curacao: 'Curaçao', Iraq: 'Irak', 'DR Congo': 'RD Congo',
};

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// « maroc » → « Morocco » : ESPN ne cherche qu'en anglais.
export function englishCountry(query: string): string | null {
  const q = plain(query.trim());
  if (q.length < 3) return null;
  for (const [en, fr] of Object.entries(COUNTRIES)) if (plain(fr).startsWith(q) && plain(en) !== plain(fr)) return en;
  return null;
}

export function frName(name: string | null | undefined): string {
  if (!name) return '';
  return COUNTRIES[name] ?? name;
}

export function teamName(side: { shortName: string | null; name: string | null }): string {
  return frName(side.shortName || side.name) || 'À définir';
}

export function ordinal(n: number): string {
  return n === 1 ? '1er' : `${n}e`;
}
