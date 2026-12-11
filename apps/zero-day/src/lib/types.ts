export type Side = 'white' | 'black';
export type RoleKind = 'white' | 'black' | 'root';
export type Phase =
  | 'nominate'
  | 'vote'
  | 'legislate_president'
  | 'legislate_chancellor'
  | 'veto_proposed'
  | 'exec_investigate'
  | 'exec_peek'
  | 'exec_pick'
  | 'exec_execute'
  | 'game_over';

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  seat: number;
  isHost: boolean;
  isBot?: boolean;
  alive: boolean;
  equipped?: Partial<Equip>;
}

export interface AllyInfo {
  id: string;
  name: string;
}

export interface GameView {
  phase: Phase;
  patchCount: number;
  exploitCount: number;
  presidentId: string | null;
  chancellorId: string | null;
  failCount: number;
  vetoUnlocked: boolean;
  vetoRequested: boolean;
  log: string[];
  aliveIds: string[];
  deadIds: string[];
  termLimited: string[];
  investigatedIds?: string[];
  lastVotes?: Record<string, boolean> | null;
  votedCount: number | null;
  botTurn?: boolean;
  practice?: boolean;
  winner: 'white' | 'black' | null;
  reveal: { id: string; role: RoleKind }[] | null;
}

export interface Snapshot {
  status: 'lobby' | 'playing' | 'finished';
  code: string;
  theme: string;
  players: PublicPlayer[];
  you: {
    id: string;
    isHost: boolean;
    alive: boolean;
    role?: RoleKind;
    allies?: AllyInfo[];
    hand?: Side[] | null;
    willPeek?: boolean;
    investigation?: { targetId: string; role: RoleKind };
    wasInvestigated?: boolean;
    sawCards?: Side[];
    /** True once this player has cast a vote in the current ballot. */
    hasVoted?: boolean;
  };
  game?: GameView;
}

export interface Session {
  token: string;
  playerId: string;
  code: string;
}

export interface Equip {
  base: string;
  skin: string;
  hair: string;
  head: string;
  eyes: string;
  outfit: string;
  held: string;
  hairTint?: string;
  outfitTint?: string;
  beard?: string;
  beardTint?: string;
  eyeShape?: string;
  brows?: string;
  mouth?: string;
  makeup?: string;
  earrings?: string;
  age?: string;
  body?: string;
}

export interface WalletData {
  btc: number;
  owned: string[];
  equipped: Equip;
}
