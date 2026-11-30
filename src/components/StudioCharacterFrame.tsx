import React from 'react';
import { Lock, Zap } from 'lucide-react';
import { CastAssets, CharacterExpression, Club, PlayerSide } from '../types/game';
import { ClubBadge } from './ClubBadge';

interface StudioCharacterFrameProps {
  side: PlayerSide;
  score: number;
  expression: CharacterExpression;
  assets: CastAssets;
  revealedClub?: Club | null;
  isLocked?: boolean;
  isActiveTurn?: boolean;
  canBuzz?: boolean;
  soundEnabled?: boolean;
  muteReactionAudio?: boolean;
  reactionBanner?: string | null;
  badgeTag?: string | null;
  onBuzz?: () => void;
}

function resolveImage(
  side: PlayerSide,
  expression: CharacterExpression,
  assets: CastAssets
): string {
  if (side === 'erman') {
    if (expression === 'celebrate') {
      return assets.ermanCelebrate || './assets/cast/erman-celebrate.png';
    }
    if (expression === 'shocked') {
      return assets.ermanShocked || './assets/cast/erman-shocked.png';
    }
    return assets.ermanIdle || './assets/cast/erman-idle.png';
  }
  if (expression === 'celebrate') {
    return assets.htalksCelebrate || './assets/cast/htalks-celebrate.png';
  }
  if (expression === 'shocked') {
    return assets.htalksShocked || './assets/cast/htalks-shocked.png';
  }
  return assets.htalksIdle || './assets/cast/htalks-idle.png';
}

function resolveVideo(
  side: PlayerSide,
  expression: CharacterExpression,
  assets: CastAssets
): string {
  if (side === 'erman') {
    if (expression === 'celebrate') {
      return assets.ermanCelebrateVideo || './assets/cast/erman-celebrate.mp4';
    }
    if (expression === 'shocked') {
      return assets.ermanShockedVideo || './assets/cast/erman-shocked.mp4';
    }
    return assets.ermanIdleVideo || './assets/cast/erman-idle.mp4';
  }
  if (expression === 'celebrate') {
    return assets.htalksCelebrateVideo || './assets/cast/htalks-celebrate.mp4';
  }
  if (expression === 'shocked') {
    return assets.htalksShockedVideo || './assets/cast/htalks-shocked.mp4';
  }
  return assets.htalksIdleVideo || './assets/cast/htalks-idle.mp4';
}

export const StudioCharacterFrame: React.FC<StudioCharacterFrameProps> = ({
  side,
  score,
  expression,
  assets,
  revealedClub,
  isLocked,
  isActiveTurn,
  canBuzz,
  soundEnabled = true,
  muteReactionAudio = false,
  reactionBanner,
  badgeTag,
  onBuzz,
}) => {
  const isErman = side === 'erman';
  const imgSrc = resolveImage(side, expression, assets);
  const videoSrc = resolveVideo(side, expression, assets);
  const zoom = isErman ? assets.framing.ermanZoom : assets.framing.htalksZoom;
  const posX = isErman ? assets.framing.ermanPosX : assets.framing.htalksPosX;
  const posY = isErman ? assets.framing.ermanPosY : assets.framing.htalksPosY;

  const isReactionVideo = expression === 'celebrate' || expression === 'shocked';
  const shouldPlayAudio = isReactionVideo && soundEnabled && !muteReactionAudio;

  return (
    <div
      className={`harman-panel side-${side} expr-${expression} ${
        isActiveTurn ? 'is-active-turn' : ''
      } ${canBuzz ? 'is-buzzable' : ''}`}
      onClick={canBuzz && onBuzz ? onBuzz : undefined}
      role={canBuzz ? 'button' : undefined}
      tabIndex={canBuzz ? 0 : undefined}
    >
      {/* Live Motion Video (Kling Idle Loops + MAGI-2 Audio Reaction Clips) */}
      <video
        key={videoSrc}
        src={videoSrc}
        poster={imgSrc}
        autoPlay
        loop={!isReactionVideo}
        muted={!shouldPlayAudio}
        playsInline
        preload="auto"
        className="harman-panel-photo"
        style={{
          objectPosition: `${posX}% ${posY}%`,
          transform: `scale(${zoom})`,
        }}
      />

      {/* Subtle studio shadow gradient for corner readability */}
      <div className="harman-panel-vignette" />

      {/* Top Corner Broadcast Marks (Exact Harman 118 Placement) */}
      {isErman ? (
        <div className="corner-brand-left">
          <span className="harman-yellow-pill">
            HARMAN <strong>3-2-1</strong>
          </span>
          <span className="harman-yellow-sub">
            ERMAN YAŞAR {badgeTag ? `• ${badgeTag}` : ''}
          </span>
        </div>
      ) : (
        <div className="corner-brand-right">
          <span className="mantra-mark-m">H</span>
          <span className="mantra-mark-label">
            HTALKS {badgeTag ? `• ${badgeTag}` : ''}
          </span>
        </div>
      )}

      {/* Bold Yellow Score Counter (Outer Lower Corner — Harman Shorts Edit Style) */}
      <div className={`harman-score-tag ${isErman ? 'pos-bl' : 'pos-br'}`}>
        {score}
      </div>

      {/* Secret Locked Indicator */}
      {isLocked && !revealedClub && (
        <div className={`locked-corner-chip ${isErman ? 'pos-br-inner' : 'pos-bl-inner'}`}>
          <Lock size={14} /> KİLİTLENDİ
        </div>
      )}

      {/* Exact Harman 118 Lower-Inner Corner Club Crest (Direct PNG Pop!) */}
      {revealedClub && (
        <div
          className={`harman-crest-pop ${isErman ? 'pos-br-inner' : 'pos-bl-inner'}`}
          key={revealedClub.id}
          title={revealedClub.name}
        >
          <ClubBadge club={revealedClub} size="crest" loadOfficialCrest />
        </div>
      )}

      {/* Reaction Pop-Up Stamp */}
      {reactionBanner && (
        <div className={`harman-reaction-pop side-${side} stamp-${expression}`}>
          {reactionBanner}
        </div>
      )}

      {/* Interactive Buzzer Cue Overlay when waiting for buzz */}
      {canBuzz && (
        <div className={`panel-buzzer-bar side-${side}`}>
          <Zap size={16} />
          <span>{isErman ? 'ERMAN BULDUM!' : 'HTALKS BULDUM!'}</span>
          <kbd>{isErman ? 'A' : 'L'}</kbd>
        </div>
      )}
    </div>
  );
};
