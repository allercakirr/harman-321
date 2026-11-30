import React, { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import { fetchClubLogoUrl } from '../services/footballEngine';
import { Club } from '../types/game';

interface ClubBadgeProps {
  club: Club;
  size?: 'sm' | 'md' | 'lg' | 'crest';
  showName?: boolean;
  loadOfficialCrest?: boolean;
}

export const ClubBadge: React.FC<ClubBadgeProps> = ({
  club,
  size = 'md',
  showName = false,
  loadOfficialCrest = false,
}) => {
  const [c1, c2] = club.colors;
  const [logoUrl, setLogoUrl] = useState<string | null>(club.logoUrl || null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setLogoUrl(club.logoUrl || null);
    setImgFailed(false);
    if (!loadOfficialCrest || club.logoUrl) return;

    let active = true;
    fetchClubLogoUrl(club).then((url) => {
      if (active && url) setLogoUrl(url);
    });
    return () => {
      active = false;
    };
  }, [club, loadOfficialCrest]);

  const showImg = Boolean(loadOfficialCrest && logoUrl && !imgFailed);

  return (
    <div className={`club-badge-wrap club-badge-${size}`}>
      {showImg ? (
        <div className="club-official-crest" title={club.name}>
          <img
            src={logoUrl!}
            alt={club.name}
            onError={() => setImgFailed(true)}
          />
        </div>
      ) : (
        <div
          className="club-shield"
          style={{
            background: `linear-gradient(135deg, ${c1} 0%, ${c1} 52%, ${c2} 52%, ${c2} 100%)`,
            borderColor: c2 === '#111111' ? 'rgba(255,255,255,0.45)' : c2,
          }}
          aria-label={club.name}
          title={club.name}
        >
          <span className="club-shield-code">{club.shortName}</span>
        </div>
      )}

      {showName && (
        <div className="club-badge-meta">
          <span className="club-badge-name">{club.name}</span>
          {club.isDynamic && (
            <span className="club-wd-tag" title="Wikidata Dünya Arşivi">
              <Globe size={11} /> Dünya Arşivi
            </span>
          )}
        </div>
      )}
    </div>
  );
};
