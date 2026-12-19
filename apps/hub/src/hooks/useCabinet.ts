import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { readStorage, writeStorage } from '../storage';
import { useArcadeAudio } from './useArcadeAudio';

const creditsKey = 'aros-arcade:credits';
const soundKey = 'aros-arcade:sound';
const secretKey = 'aros-arcade:secret';

function parseCredits(stored: string | null, fallback = 0) {
  if (stored === null) return fallback;
  const amount = Number(stored);
  return Number.isFinite(amount) ? Math.min(99, Math.max(0, Math.floor(amount))) : 0;
}

export function useCabinet() {
  const [credits, setCredits] = useState(() => parseCredits(readStorage(creditsKey)));
  const balance = useRef(credits);
  const [sound, setSound] = useState(() => readStorage(soundKey) === 'on');
  const { play, setAudioEnabled } = useArcadeAudio(sound);
  const [coinDrop, setCoinDrop] = useState(0);
  const [secretFx, setSecretFx] = useState(false);
  const secretClaimed = useRef(false);
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<number>();
  const secretTimer = useRef<number>();
  const launchTimer = useRef<number>();

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === creditsKey || event.key === null) {
        balance.current = parseCredits(readStorage(creditsKey));
        setCredits(balance.current);
      }
      if (event.key === soundKey || event.key === null) {
        const active = readStorage(soundKey) === 'on';
        setSound(active);
        setAudioEnabled(active);
      }
    };
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      balance.current = parseCredits(readStorage(creditsKey), balance.current);
      setCredits(balance.current);
      window.clearTimeout(launchTimer.current);
      launchTimer.current = undefined;
      setNotice('');
    };
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', restore);
      window.clearTimeout(noticeTimer.current);
      window.clearTimeout(secretTimer.current);
      window.clearTimeout(launchTimer.current);
    };
  }, [setAudioEnabled]);

  const adjustCredits = useCallback((delta: number) => {
    const before = parseCredits(readStorage(creditsKey), balance.current);
    balance.current = Math.min(99, Math.max(0, before + delta));
    writeStorage(creditsKey, String(balance.current));
    setCredits(balance.current);
    return before;
  }, []);

  const flash = useCallback((label: string) => {
    setNotice(label);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 1500);
  }, []);

  const insertCoin = useCallback(() => {
    adjustCredits(1);
    setCoinDrop((drop) => drop + 1);
    play('coin');
  }, [adjustCredits, play]);

  const toggleSound = useCallback(() => {
    const active = !sound;
    setSound(active);
    writeStorage(soundKey, active ? 'on' : 'off');
    setAudioEnabled(active);
    if (active) play('move');
  }, [play, setAudioEnabled, sound]);

  const revealSecret = useCallback(() => {
    const first = !secretClaimed.current && readStorage(secretKey) !== 'found';
    if (first) {
      secretClaimed.current = true;
      writeStorage(secretKey, 'found');
      adjustCredits(10);
    }
    setSecretFx(true);
    window.clearTimeout(secretTimer.current);
    secretTimer.current = window.setTimeout(() => setSecretFx(false), 1450);
    flash(first ? 'SECRET FOUND · +10 CREDITS' : 'SECRET FOUND');
    play('secret');
  }, [adjustCredits, flash, play]);

  const start = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (launchTimer.current !== undefined) {
      event.preventDefault();
      return;
    }
    flash(adjustCredits(-1) > 0 ? 'CREDIT USED' : 'FREE PLAY');
    play('start');
    // Preserve a real link; only pause same-tab activations for a short visible flash.
    const href = event.currentTarget.href;
    event.preventDefault();
    launchTimer.current = window.setTimeout(() => {
      launchTimer.current = undefined;
      window.location.assign(href);
    }, 190);
  }, [adjustCredits, flash, play]);

  return { credits, coinDrop, sound, notice, secretFx, insertCoin, toggleSound, revealSecret, start, play };
}
