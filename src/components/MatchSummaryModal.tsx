import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, RotateCcw, Share2, Trophy, X } from 'lucide-react';
import {
  buildTwitterShareText,
  generateTwitterShareCard,
} from '../services/shareCardGenerator';
import { CastAssets, RoundRecord } from '../types/game';

interface MatchSummaryModalProps {
  open: boolean;
  ermanScore: number;
  htalksScore: number;
  rounds: RoundRecord[];
  assets: CastAssets;
  onRematch: () => void;
  onBackToLobby: () => void;
}

export const MatchSummaryModal: React.FC<MatchSummaryModalProps> = ({
  open,
  ermanScore,
  htalksScore,
  rounds,
  assets,
  onRematch,
  onBackToLobby,
}) => {
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    generateTwitterShareCard(ermanScore, htalksScore, rounds, assets).then((url) => {
      if (active) setCardUrl(url);
    });
    return () => {
      active = false;
    };
  }, [open, ermanScore, htalksScore, rounds, assets]);

  if (!open) return null;

  const tweetText = buildTwitterShareText(ermanScore, htalksScore, rounds);
  const winnerTitle =
    ermanScore > htalksScore
      ? 'ERMAN YAŞAR KAZANDI!'
      : htalksScore > ermanScore
      ? 'HTALKS KAZANDI!'
      : 'MAÇ BERABERE BİTTİ!';

  const handleDownloadCard = () => {
    if (!cardUrl) return;
    const link = document.createElement('a');
    link.href = cardUrl;
    link.download = `harman-321-skor-${ermanScore}-${htalksScore}.png`;
    link.click();
  };

  const handleShareX = () => {
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(intentUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(tweetText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card summary-modal">
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">
              <Trophy size={13} /> MAÇ SONU RAPORU
            </span>
            <h2>{winnerTitle}</h2>
          </div>
          <button type="button" className="icon-close-btn" onClick={onBackToLobby}>
            <X size={20} />
          </button>
        </div>

        <div className="summary-body">
          {/* Generated Twitter Share Card Preview */}
          <div className="share-card-preview">
            {cardUrl ? (
              <img src={cardUrl} alt="Harman 3-2-1 Twitter Skor Kartı" />
            ) : (
              <div className="share-card-loading">Skor kartı hazırlanıyor...</div>
            )}
          </div>

          <div className="summary-share-actions">
            <button type="button" className="btn-twitter" onClick={handleShareX}>
              <Share2 size={17} /> X'te (Twitter) Paylaş
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleDownloadCard}
              disabled={!cardUrl}
            >
              <Download size={17} /> HD Kartı İndir (PNG)
            </button>
            <button type="button" className="btn-secondary-sm" onClick={handleCopyText}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Kopyalandı!' : 'Metni Kopyala'}
            </button>
          </div>

          {/* Round-by-round breakdown */}
          <div className="summary-rounds-list">
            {rounds.map((r) => (
              <div key={r.roundNumber} className="summary-round-item">
                <span className="sr-num">T{r.roundNumber}</span>
                <span className="sr-clubs">
                  {r.ermanClub.name} <strong>×</strong> {r.htalksClub.name}
                </span>
                <span className={`sr-winner winner-${r.winner}`}>
                  {r.winner === 'draw'
                    ? 'Pas / Bulunamadı'
                    : `${r.winningPlayerName} (${r.winner === 'erman' ? 'Erman' : 'HTalks'})`}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-ghost-sm" onClick={onBackToLobby}>
            Lobiye Dön
          </button>
          <button type="button" className="btn-primary" onClick={onRematch}>
            <RotateCcw size={16} /> Rövanş Başlat
          </button>
        </div>
      </div>
    </div>
  );
};
