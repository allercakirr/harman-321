import React, { useEffect, useState } from 'react';
import { Dices, Globe, Loader2, Plus, Search, Sparkles } from 'lucide-react';
import { LOCAL_CLUBS } from '../data/footballDb';
import {
  createCustomClub,
  searchLocalClubs,
  searchWikidataClubs,
} from '../services/footballEngine';
import { Club } from '../types/game';
import { ClubBadge } from './ClubBadge';

interface ClubPickerProps {
  title: string;
  subtitle?: string;
  accentSide?: 'erman' | 'htalks' | 'neutral';
  excludedClubId?: string;
  enableWikidataLive: boolean;
  onSelect: (club: Club) => void;
}

const QUICK_POPULAR_IDS = [
  'galatasaray',
  'fenerbahce',
  'besiktas',
  'trabzonspor',
  'real-madrid',
  'barcelona',
  'chelsea',
  'manchester-united',
  'manchester-city',
  'liverpool',
  'arsenal',
  'inter',
  'ac-milan',
  'juventus',
  'bayern-munich',
  'psg',
];

export const ClubPicker: React.FC<ClubPickerProps> = ({
  title,
  subtitle,
  accentSide = 'neutral',
  excludedClubId,
  enableWikidataLive,
  onSelect,
}) => {
  const [query, setQuery] = useState('');
  const [liveClubs, setLiveClubs] = useState<Club[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);

  const localResults = searchLocalClubs(query).filter((c) => c.id !== excludedClubId);
  const quickPopular = LOCAL_CLUBS.filter(
    (c) => QUICK_POPULAR_IDS.includes(c.id) && c.id !== excludedClubId
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (!enableWikidataLive || trimmed.length < 3) {
      setLiveClubs([]);
      setLoadingLive(false);
      return;
    }

    let cancelled = false;
    setLoadingLive(true);
    const timer = window.setTimeout(async () => {
      const results = await searchWikidataClubs(trimmed);
      if (!cancelled) {
        setLiveClubs(results.filter((c) => c.id !== excludedClubId));
        setLoadingLive(false);
      }
    }, 340);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, enableWikidataLive, excludedClubId]);

  const handleRandom = () => {
    const pool = LOCAL_CLUBS.filter((c) => c.id !== excludedClubId);
    const picked = pool[Math.floor(Math.random() * pool.length)];
    onSelect(picked);
  };

  const trimmed = query.trim();
  const combinedResults = [...localResults.slice(0, 12), ...liveClubs];

  return (
    <div className={`club-picker-panel picker-${accentSide}`}>
      <div className="picker-header">
        <div>
          <h3 className="picker-title">{title}</h3>
          {subtitle && <p className="picker-subtitle">{subtitle}</p>}
        </div>
        <button
          type="button"
          className="btn-ghost-sm"
          onClick={handleRandom}
          title="Rastgele kulüp seç"
        >
          <Dices size={15} /> Rastgele
        </button>
      </div>

      <div className="picker-search-box">
        <Search size={17} className="search-icon" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Dünyadan herhangi bir kulüp yaz (ör. Beşiktaş, Göztepe, Palermo, Boca...)"
          autoFocus
        />
        {loadingLive && <Loader2 size={16} className="spin-icon" />}
      </div>

      {!trimmed ? (
        <div className="picker-quick-section">
          <div className="picker-section-label">
            <Sparkles size={13} /> HARMAN KLASİKLERİ
          </div>
          <div className="club-grid">
            {quickPopular.map((club) => (
              <button
                key={club.id}
                type="button"
                className="club-option-btn"
                onClick={() => onSelect(club)}
              >
                <ClubBadge club={club} size="sm" />
                <span className="club-option-name">{club.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="picker-results-section">
          <div className="picker-section-label">
            <span>SONUÇLAR ({combinedResults.length})</span>
            {enableWikidataLive && (
              <span className="wd-live-pill">
                <Globe size={11} /> Sınırsız Dünya Arşivi Açık
              </span>
            )}
          </div>

          <div className="club-grid">
            {combinedResults.map((club) => (
              <button
                key={club.id}
                type="button"
                className={`club-option-btn ${club.isDynamic ? 'is-dynamic' : ''}`}
                onClick={() => onSelect(club)}
              >
                <ClubBadge club={club} size="sm" />
                <div className="club-option-text">
                  <span className="club-option-name">{club.name}</span>
                  {club.isDynamic && <span className="club-option-sub">Wikidata</span>}
                </div>
              </button>
            ))}
          </div>

          {trimmed.length >= 2 && (
            <button
              type="button"
              className="custom-club-fallback-btn"
              onClick={() => onSelect(createCustomClub(trimmed))}
            >
              <Plus size={15} />
              <span>
                <strong>"{trimmed}"</strong> kulübünü direkt seç (Sınır yok!)
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
