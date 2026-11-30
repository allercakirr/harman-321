export type PlayerSide = 'erman' | 'htalks';

export type CharacterExpression =
  | 'idle'
  | 'thinking'
  | 'locked'
  | 'celebrate'
  | 'shocked';

export type GameMode = 'online-2p' | 'secret-2p' | 'live-studio' | 'solo-random';

export type RoundPhase =
  | 'lobby'
  | 'online-waiting'
  | 'online-pick'
  | 'pick-erman'
  | 'pick-htalks'
  | 'ready-countdown'
  | 'countdown'
  | 'live-pick-clubs'
  | 'reveal-clash'
  | 'buzzer-answer'
  | 'round-result'
  | 'match-over';

export interface Club {
  id: string;
  name: string;
  shortName: string;
  country: string;
  colors: [string, string];
  aliases: string[];
  wikidataSearch?: string;
  qid?: string;
  logoUrl?: string;
  isDynamic?: boolean;
}

export interface PlayerClubSpell {
  clubId: string;
  clubName?: string;
  years?: string;
}

export interface Footballer {
  id: string;
  name: string;
  aliases?: string[];
  nationality?: string;
  clubs: PlayerClubSpell[];
  source?: 'local' | 'wikidata' | 'referee';
}

export interface ValidationResult {
  valid: boolean;
  player?: Footballer;
  ermanSpell?: string;
  htalksSpell?: string;
  source: 'local' | 'wikidata' | 'referee';
  reason?: string;
}

export interface RoundRecord {
  roundNumber: number;
  ermanClub: Club;
  htalksClub: Club;
  winner: PlayerSide | 'draw';
  winningPlayerName?: string;
  ermanSpell?: string;
  htalksSpell?: string;
  answerTimeSec?: number;
  source?: 'local' | 'wikidata' | 'referee';
}

export type CastSlotKey =
  | 'ermanIdle'
  | 'ermanCelebrate'
  | 'ermanShocked'
  | 'htalksIdle'
  | 'htalksCelebrate'
  | 'htalksShocked'
  | 'studioBg';

export interface CastFraming {
  ermanZoom: number;
  ermanPosX: number;
  ermanPosY: number;
  htalksZoom: number;
  htalksPosX: number;
  htalksPosY: number;
}

export interface CastAssets {
  ermanIdle?: string;
  ermanCelebrate?: string;
  ermanShocked?: string;
  htalksIdle?: string;
  htalksCelebrate?: string;
  htalksShocked?: string;
  ermanIdleVideo?: string;
  ermanCelebrateVideo?: string;
  ermanShockedVideo?: string;
  htalksIdleVideo?: string;
  htalksCelebrateVideo?: string;
  htalksShockedVideo?: string;
  studioBg?: string;
  countdownAudio?: string;
  ermanCelebrateAudio?: string;
  ermanShockedAudio?: string;
  htalksCelebrateAudio?: string;
  htalksShockedAudio?: string;
  framing: CastFraming;
}

export interface MatchSettings {
  mode: GameMode;
  totalRounds: number;
  timerSeconds: number; // 0 means unlimited
  soundEnabled: boolean;
  enableWikidataLive: boolean;
}
