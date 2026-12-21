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
  afk?: boolean;
  alive: boolean;
  equipped?: Partial<Equip>;
}

export interface AllyInfo {
  id: string;
  name: string;
}

export interface NarrationEntry {
  id: number;
  text: string;
  at: number;
}

export interface NudgeEvent {
  id: string;
  from: string;
  at: number;
  prompt: 'vote' | 'choice';
}

export interface RoomSettings {
  storyteller: boolean;
  /** Effective Black Hat adjustment for the current room size. */
  blackBonus: number;
  minBlackBonus: number;
  maxBlackBonus: number;
  /** Team split preview; the server assumes 5 players while the room is smaller. */
  teamCounts: { white: number; black: number; root: 1 };
  exploitBonus: number;
  minExploitBonus: number;
  maxExploitBonus: number;
  deckCounts: { exploit: number; patch: number };
  /** Host only: set after a winning streak by one side. */
  balanceSuggestion: { id: string; winner: Side; change: { blackBonus?: number; exploitBonus?: number } } | null;
}

export type SettingsChange =
  | { storyteller: boolean }
  | { blackBonus: number }
  | { exploitBonus: number }
  | { balanceDecision: 'accept' | 'dismiss'; suggestionId: string };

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
  canDriveBots?: boolean;
  markAfkIds?: string[];
  practice?: boolean;
  winner: 'white' | 'black' | null;
  reveal: { id: string; role: RoleKind }[] | null;
  winReason?: string | null;
  startedAt?: number | null;
  votedIds?: string[];
  /** Seats the table is currently waiting on (older servers omit this). */
  waitingIds?: string[];
  /** Waiting seats that this player may nudge right now (idle 20s+, cooldown honoured). */
  nudgeTargetIds?: string[];
  /** Storyteller intro for this game, or null when the storyteller is off. */
  story?: string | null;
  /** Recent narrator lines; ids increase per game. */
  narration?: NarrationEntry[];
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
    inviteReward?: number;
    afk?: boolean;
  };
  game?: GameView;
  settings?: RoomSettings;
  /** Nudges aimed at this player in the current phase (last ~12s). */
  nudges?: NudgeEvent[];
  /** Opaque revision of this snapshot; older servers omit it. */
  rev?: string;
}

/** Reply to a poll that sent the client's last `rev` and found nothing new. */
export interface SnapshotUnchanged {
  unchanged: true;
  rev: string;
}

export interface Session {
  token: string;
  playerId: string;
  code: string;
}

export interface Friend { uid: string; name: string }
export interface InviteNotice { id: string; name: string; amount: number; at: number }
export interface GiftHistoryEntry { kind: 'gift'; direction: 'sent' | 'received'; uid: string; amount: number; at: number }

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
  history: (CacheHistoryEntry | GiftHistoryEntry)[];
  uid?: string | null;
  displayName?: string | null;
  isAdmin?: boolean;
  friends?: Friend[];
  pendingNotices?: InviteNotice[];
  cacheTiers: typeof CACHE_TIERS;
}

export interface CacheOpenResult {
  drop: CacheDrop;
  wallet: WalletData;
}
