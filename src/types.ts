// Données utilisées par l'app (converties depuis l'API publique d'ESPN).

export type TeamLite = {
  id: number;
  name: string;
  shortName: string;
  tla: string;
  crest: string;
  color?: string; // couleur principale (hex, ex. "#004170")
  alt?: string; // couleur secondaire
  league?: string; // championnat principal (ex. "fra.1")
};

export type MatchStatus = 'SCHEDULED' | 'IN_PLAY' | 'PAUSED' | 'FINISHED' | 'POSTPONED' | 'SUSPENDED' | 'CANCELLED';

export type MatchSide = {
  id: number | null;
  name: string | null;
  shortName: string | null;
  tla: string | null;
  crest: string | null;
  color?: string;
};

export type Match = {
  id: number;
  utcDate: string;
  timeTbd: boolean; // horaire pas encore fixé (ESPN met une heure par défaut)
  status: MatchStatus;
  minute: string | null; // ex. "67'" pendant le match
  round: string; // ex. "8es de finale" (vide en championnat)
  roundKey: string; // identifiant du tour (ex. "round-of-16"), vide en championnat
  leg: number | null; // 1 ou 2 pour les matchs aller-retour
  adv: 'home' | 'away' | null; // équipe qualifiée (coupes)
  pens: { home: number; away: number } | null; // tirs au but
  competition: { code: string; name: string };
  homeTeam: MatchSide;
  awayTeam: MatchSide;
  score: {
    winner: 'HOME_TEAM' | 'AWAY_TEAM' | 'DRAW' | null;
    fullTime: { home: number | null; away: number | null };
  };
};

export type StandingRow = {
  position: number;
  team: TeamLite;
  playedGames: number;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goalDifference: number;
  zone: { color: string; label: string } | null; // ex. qualification Ligue des champions
};

export type Standing = { name: string; table: StandingRow[] };

export type TeamDetail = {
  id: number;
  name: string;
  color?: string;
  alt?: string;
  league?: string;
  record?: string;
  standingSummary?: string;
};
