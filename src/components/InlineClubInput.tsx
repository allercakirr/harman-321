import React, { useEffect, useRef, useState } from 'react';
import { Check, Dices, Globe, Loader2, Lock, Plus, Search } from 'lucide-react';
import { LOCAL_CLUBS } from '../data/footballDb';
import {
  createCustomClub,
  searchLocalClubs,
  searchWikidataClubs,
} from '../services/footballEngine';
import { Club, PlayerSide } from '../types/game';
import { ClubBadge } from './ClubBadge';

interface InlineClubInputProps {
  side: PlayerSide;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  lockedClub?: Club | null;
  hideLockedName?: boolean;
  statusNote?: string;
  excludedClubId?: string;
  enableWikidataLive: boolean;
  autoFocus?: boolean;
  onSelect: (club: Club) => void;
}

export const InlineClubInput: React.FC<InlineClubInputProps> = ({
  side,
  label,
  placeholder = 'Kulüp ara... (ör. Beşiktaş, Chelsea, Göztepe)',
  disabled = false,
  lockedClub = null,
  hideLockedName = false,
  statusNote,
  excludedClubId,
  enableWikidataLive,
  autoFocus = false,
  onSelect,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [liveClubs, setLiveClubs] = useState<Club[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (autoFocus && !disabled && !lockedClub) {
      inputRef.current?.focus();
    }
  }, [autoFocus, disabled, lockedClub]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!enableWikidataLive || trimmed.length < 3) {
      setLiveClubs([]);
      setLoadingLive(false);
      return;
    }
    let cancelled = false;
    setLoadingLive(true);
    const t = window.setTimeout(async () => {
      const results = await searchWikidataClubs(trimmed);
      if (!cancelled) {
        setLiveClubs(results.filter((c) => c.id !== excludedClubId));
        setLoadingLive(false);
      }
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query, enableWikidataLive, excludedClubId]);

  const localResults = searchLocalClubs(query)
    .filter((c) => c.id !== excludedClubId)
    .slice(0, 7);
  const combined = [...localResults, ...liveClubs.slice(0, 4)];

  const handlePick = (club: Club) => {
    setQuery('');
    setOpen(false);
    onSelect(club);
  };

  const handleRandom = () => {
    const pool = LOCAL_CLUBS.filter((c) => c.id !== excludedClubId);
    const picked = pool[Math.floor(Math.random() * pool.length)];
    handlePick(picked);
  };

  if (lockedClub) {
    return (
      <div className={`inline-club-slot slot-${side} is-locked`}>
        <span className="slot-label">{label}</span>
        <div className="slot-locked-box">
          {hideLockedName ? (
            <>
              <Lock size={15} />
              <strong>TAKIM GİZLİCE KİLİTLENDİ</strong>
            </>
          ) : (
            <>
              <Check size={15} />
              <ClubBadge club={lockedClub} size="sm" />
              <strong>{lockedClub.name}</strong>
            </>
          )}
        </div>
      </div>
    );
  }

  if (disabled) {
    return (
      <div className={`inline-club-slot slot-${side} is-waiting`}>
        <span className="slot-label">{label}</span>
        <div className="slot-waiting-box">
          <span>{statusNote || 'Sıra bekleniyor...'}</span>
        </div>
      </div>
    );
  }

  const trimmed = query.trim();

  return (
    <div className={`inline-club-slot slot-${side} is-active`} ref={wrapRef}>
      <span className="slot-label">{label}</span>
      <div className="inline-search-bar">
        <Search size={16} className="inline-search-icon" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && trimmed.length >= 2) {
              e.preventDefault();
              if (combined.length > 0) {
                handlePick(combined[0]);
              } else {
                handlePick(createCustomClub(trimmed));
              }
            }
          }}
          placeholder={placeholder}
        />
        {loadingLive && <Loader2 size={15} className="spin-icon inline-loader" />}
        <button
          type="button"
          className="inline-dice-btn"
          onClick={handleRandom}
          title="Rastgele kulüp seç"
        >
          <Dices size={16} />
        </button>
      </div>

      {open && (trimmed.length > 0 || combined.length > 0) && (
        <div className="inline-dropdown">
          {combined.map((club) => (
            <button
              key={club.id}
              type="button"
              className="inline-dropdown-item"
              onMouseDown={(e) => {
                e.preventDefault();
                handlePick(club);
              }}
            >
              <ClubBadge club={club} size="sm" />
              <span className="dd-name">{club.name}</span>
              {club.isDynamic && (
                <span className="dd-wd">
                  <Globe size={11} /> Wikidata
                </span>
              )}
            </button>
          ))}

          {trimmed.length >= 2 && (
            <button
              type="button"
              className="inline-dropdown-item is-custom"
              onMouseDown={(e) => {
                e.preventDefault();
                handlePick(createCustomClub(trimmed));
              }}
            >
              <Plus size={14} />
              <span>
                <strong>"{trimmed}"</strong> olarak seç
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
