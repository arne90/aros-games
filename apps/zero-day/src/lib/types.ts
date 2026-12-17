import type { AchievementId, CacheDrop, CacheHistoryEntry, CacheInventory, CACHE_TIERS, Stats } from '@catalog';
import type { Equip } from './characters';
export type { Equip };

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
  winReason?: string | null;
  startedAt?: number | null;
  votedIds?: string[];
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
    /** Cosmetics granted to this player by this game's payout. */
    newUnlocks?: string[];
    /** Encrypted Caches earned from achievements in this game's payout. */
    newCaches?: number;
  };
  game?: GameView;
}

export interface Session {
  token: string;
  playerId: string;
  code: string;
}

export interface WalletData {
  btc: number;
  owned: string[];
  equipped: Equip;
  /** Older API responses and the offline fallback omit achievement data. */
  stats?: Stats;
  achievements?: AchievementId[];
  caches: CacheInventory;
  bytes: number;
  pity: number;
  history: CacheHistoryEntry[];
  cacheTiers: typeof CACHE_TIERS;
}

export interface CacheOpenResult {
  drop: CacheDrop;
  wallet: WalletData;
}
