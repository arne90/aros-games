import { Crown, Hammer } from 'lucide-react';
import type { Snapshot } from '@/lib/types';
import './LeadershipPlacards.css';
import { Term } from './Term';

export type RoleView = {
  leadId: string | null;
  archId: string | null;
  /** Architect is only a nominee (ballot open). */
  proposed: boolean;
  /** Waiting for the Team Lead to nominate. */
  awaiting: boolean;
  over: boolean;
};

export function RolePlate({ kind, proposed }: { kind: 'lead' | 'arch'; proposed?: boolean }) {
  const Icon = kind === 'lead' ? Crown : Hammer;
  const label = kind === 'lead' ? 'Team Lead' : proposed ? 'Proposed Architect' : 'Architect';
  return (
    <span key={label} className={`zd-plate zd-plate-in ${kind === 'arch' ? 'zd-plate-arch' : ''} ${proposed ? 'zd-plate-proposed' : ''}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span className="zd-plate-label">{label}</span>
    </span>
  );
}

export function LeadershipBar({ snapshot, roles }: { snapshot: Snapshot; roles: RoleView }) {
  const nameOf = (id: string | null) => (id ? snapshot.players.find((p) => p.id === id)?.name ?? null : null);
  const lead = nameOf(roles.leadId);
  const arch = nameOf(roles.archId);
  return (
    <div className="zd-strip" role="group" aria-label="Role assignments">
      <div className={`zd-slot ${lead ? '' : 'zd-slot-idle'}`}>
        <Crown className="h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <div className="zd-slot-kicker"><Term id="team-lead">Team Lead</Term></div>
          <div title={lead ?? undefined} className={`zd-slot-name truncate ${lead ? '' : 'zd-slot-name-pending'}`}>{lead ?? '—'}</div>
        </div>
      </div>
      <div className={`zd-slot zd-slot-arch ${arch ? '' : 'zd-slot-idle'} ${roles.proposed ? 'zd-slot-proposed' : ''}`}>
        <Hammer className="h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <div className="zd-slot-kicker"><Term id="architect">{roles.proposed ? 'Proposed Architect' : 'Architect'}</Term></div>
          <div title={arch ?? undefined} className={`zd-slot-name truncate ${arch ? '' : 'zd-slot-name-pending'}`}>
            {arch ?? (roles.awaiting ? 'Not yet chosen' : '—')}
          </div>
        </div>
      </div>
    </div>
  );
}
