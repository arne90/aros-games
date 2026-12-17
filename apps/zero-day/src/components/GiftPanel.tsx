import { useState } from 'react';
import type { Friend } from '@/lib/types';

const playerLabel = ({ name, uid }: Friend) => `${name} (…${uid.slice(-6)})`;

export function GiftPanel({ friends, balance, onGift }: {
  friends: Friend[]; balance: number; onGift: (toUid: string, amount: number) => Promise<void>;
}) {
  const [uid, setUid] = useState('');
  const [input, setInput] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const recipient = friends.find((friend) => friend.uid === uid);
  const amount = /^\d+$/.test(input) ? Number(input) : NaN;
  const canSend = recipient && Number.isSafeInteger(amount) && amount > 0 && amount <= balance;

  if (!friends.length) return <p className="p-3 text-sm text-slate-300">Invite a friend or finish a game with signed-in players to add someone here.</p>;

  return (
    <form className="space-y-3 rounded-xl border border-violet-500/30 p-4 text-sm text-slate-100" onSubmit={async (event) => {
      event.preventDefault();
      if (!canSend || busy) return;
      setMessage(null);
      if (!confirming) { setConfirming(true); return; }
      setBusy(true);
      try {
        await onGift(recipient.uid, amount);
        setMessage({ text: `Sent ${amount.toLocaleString()} BTC to ${recipient.name}.` });
        setInput('');
        setConfirming(false);
      } catch (e) {
        setMessage({ text: e instanceof Error ? e.message : 'Could not send this gift.', error: true });
      } finally { setBusy(false); }
    }}>
      <label className="block">Friend
        <select value={uid} disabled={confirming || busy} onChange={(e) => setUid(e.target.value)} required
          className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 p-2">
          <option value="">Choose a friend</option>
          {friends.map((friend) => <option key={friend.uid} value={friend.uid}>{playerLabel(friend)}</option>)}
        </select>
      </label>
      <label className="block">Amount (BTC)
        <input value={input} inputMode="numeric" pattern="[0-9]+" disabled={confirming || busy} required onChange={(e) => setInput(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 p-2" />
      </label>
      {amount > balance && <p className="text-red-300">Not enough BTC.</p>}
      {confirming && recipient && <p>Send <strong>{amount.toLocaleString()} BTC</strong> to <strong>{playerLabel(recipient)}</strong>? Gifts can’t be undone.</p>}
      {message && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'cache-error' : 'cache-notice'}>{message.text}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={!canSend || busy} className="cache-button cache-button-primary">
          {busy ? 'Sending…' : confirming ? 'Confirm gift' : 'Review gift'}
        </button>
        {confirming && <button type="button" className="cache-button" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>}
      </div>
    </form>
  );
}
