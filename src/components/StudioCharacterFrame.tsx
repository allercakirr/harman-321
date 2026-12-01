import React, { useEffect, useRef, useState } from 'react';
import { Lock, Zap } from 'lucide-react';
import { CastAssets, CharacterExpression, Club, PlayerSide } from '../types/game';
import { ClubBadge } from './ClubBadge';

interface StudioCharacterFrameProps {
  side: PlayerSide;
  score: number;
  showScore: boolean;
  expression: CharacterExpression;
  assets: CastAssets;
  revealedClub?: Club | null;
  isLocked?: boolean;
  isActiveTurn?: boolean;
  isSpeaking?: boolean;
  canBuzz?: boolean;
  soundEnabled?: boolean;
  muteReactionAudio?: boolean;
  reactionBanner?: string | null;
  badgeTag?: string | null;
  onBuzz?: () => void;
}

export const StudioCharacterFrame: React.FC<StudioCharacterFrameProps> = ({
  side,
  score,
  showScore,
  expression,
  assets,
  revealedClub,
  isLocked,
  isActiveTurn,
  isSpeaking = false,
  canBuzz,
  soundEnabled = true,
  muteReactionAudio = false,
  reactionBanner,
  badgeTag,
  onBuzz,
}) => {
  const isErman = side === 'erman';

  const idlePoster = isErman
    ? assets.ermanIdle || './assets/cast/erman-idle.png'
    : assets.htalksIdle || './assets/cast/htalks-idle.png';
  const celebratePoster = isErman
    ? assets.ermanCelebrate || './assets/cast/erman-celebrate.png'
    : assets.htalksCelebrate || './assets/cast/htalks-celebrate.png';
  const shockedPoster = isErman
    ? assets.ermanShocked || './assets/cast/erman-shocked.png'
    : assets.htalksShocked || './assets/cast/htalks-shocked.png';

  const idleVideo = isErman
    ? assets.ermanIdleVideo || './assets/cast/erman-idle.mp4'
    : assets.htalksIdleVideo || './assets/cast/htalks-idle.mp4';
  const celebrateVideo = isErman
    ? assets.ermanCelebrateVideo || './assets/cast/erman-celebrate.mp4'
    : assets.htalksCelebrateVideo || './assets/cast/htalks-celebrate.mp4';
  const shockedVideo = isErman
    ? assets.ermanShockedVideo || './assets/cast/erman-shocked.mp4'
    : assets.htalksShockedVideo || './assets/cast/htalks-shocked.mp4';

  const idleRef = useRef<HTMLVideoElement | null>(null);
  const celebRef = useRef<HTMLVideoElement | null>(null);
  const shockRef = useRef<HTMLVideoElement | null>(null);

  // Smoothly crossfade back to the living idle video once a 5s reaction clip finishes
  const [activeLayer, setActiveLayer] = useState<'idle' | 'celebrate' | 'shocked'>('idle');

  useEffect(() => {
    if (idleRef.current) {
      idleRef.current.playbackRate = isSpeaking ? 1.14 : 0.94;
      idleRef.current.play().catch(() => {});
    }
  }, [isSpeaking]);

  useEffect(() => {
    const celeb = celebRef.current;
    const shock = shockRef.current;

    if (expression === 'celebrate') {
      setActiveLayer('celebrate');
      if (shock) {
        shock.pause();
        shock.currentTime = 0;
      }
      if (celeb) {
        celeb.muted = !soundEnabled || muteReactionAudio;
        celeb.currentTime = 0;
        celeb.play().catch(() => {
          // If autoplay with audio was blocked, still play visual motion smoothly!
          celeb.muted = true;
          celeb.play().catch(() => {});
        });
      }
    } else if (expression === 'shocked') {
      setActiveLayer('shocked');
      if (celeb) {
        celeb.pause();
        celeb.currentTime = 0;
      }
      if (shock) {
        shock.muted = !soundEnabled || muteReactionAudio;
        shock.currentTime = 0;
        shock.play().catch(() => {
          shock.muted = true;
          shock.play().catch(() => {});
        });
      }
    } else {
      setActiveLayer('idle');
      if (celeb) {
        celeb.pause();
        celeb.currentTime = 0;
      }
      if (shock) {
        shock.pause();
        shock.currentTime = 0;
      }
      idleRef.current?.play().catch(() => {});
    }
  }, [expression, soundEnabled, muteReactionAudio]);

  const zoom = isErman ? assets.framing.ermanZoom : assets.framing.htalksZoom;
  const posX = isErman ? assets.framing.ermanPosX : assets.framing.htalksPosX;
  const posY = isErman ? assets.framing.ermanPosY : assets.framing.htalksPosY;

  const mediaStyle: React.CSSProperties = {
    objectPosition: `${posX}% ${posY}%`,
    transform: `scale(${zoom})`,
  };

  return (
    <div
      className={`harman-panel side-${side} expr-${expression} ${
        isActiveTurn ? 'is-active-turn' : ''
      } ${isSpeaking ? 'is-speaking' : ''} ${canBuzz ? 'is-buzzable' : ''}`}
      onClick={canBuzz && onBuzz ? onBuzz : undefined}
      role={canBuzz ? 'button' : undefined}
      tabIndex={canBuzz ? 0 : undefined}
    >
      {/* Triple-Layered Pre-Decoded Studio Videos: Zero-Blink Instant Crossfade! */}
      <video
        ref={idleRef}
        src={idleVideo}
        poster={idlePoster}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className={`harman-panel-photo video-layer ${activeLayer === 'idle' ? 'is-visible' : ''}`}
        style={mediaStyle}
      />

      <video
        ref={celebRef}
        src={celebrateVideo}
        poster={celebratePoster}
        playsInline
        preload="auto"
        onEnded={() => setActiveLayer('idle')}
        className={`harman-panel-photo video-layer ${activeLayer === 'celebrate' ? 'is-visible' : ''}`}
        style={mediaStyle}
      />

      <video
        ref={shockRef}
        src={shockedVideo}
        poster={shockedPoster}
        playsInline
        preload="auto"
        onEnded={() => setActiveLayer('idle')}
        className={`harman-panel-photo video-layer ${activeLayer === 'shocked' ? 'is-visible' : ''}`}
        style={mediaStyle}
      />

      {/* Rich bottom scrim gradient for razor-sharp subtitle & crest legibility */}
      <div className="harman-panel-vignette" />

      {/* Top Corner Broadcast Marks (Exact Harman 118 Placement) */}
      {isErman ? (
        <div className="corner-brand-left">
          <span className="harman-yellow-pill">
            HARMAN <strong>3-2-1</strong>
          </span>
          <span className="harman-yellow-sub">
            ERMAN YAŞAR {badgeTag ? `• ${badgeTag}` : ''}
            {isSpeaking && (
              <span className="voice-eq" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
          </span>
        </div>
      ) : (
        <div className="corner-brand-right">
          <span className="mantra-mark-m">H</span>
          <span className="mantra-mark-label">
            {isSpeaking && (
              <span className="voice-eq" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
            HTALKS {badgeTag ? `• ${badgeTag}` : ''}
          </span>
        </div>
      )}

      {/* Bold Yellow Score Counter (Shown only during an active match) */}
      {showScore && (
        <div className={`harman-score-tag ${isErman ? 'pos-bl' : 'pos-br'}`}>
          {score}
        </div>
      )}

      {/* Secret Locked Indicator */}
      {isLocked && !revealedClub && (
        <div className={`locked-corner-chip ${isErman ? 'pos-br-inner' : 'pos-bl-inner'}`}>
          <Lock size={13} /> KİLİTLENDİ
        </div>
      )}

      {/* Exact Harman 118 Lower-Inner Corner Club Crest */}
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
          <Zap size={15} />
          <span>{isErman ? 'ERMAN BULDUM!' : 'HTALKS BULDUM!'}</span>
          <kbd>{isErman ? 'A' : 'L'}</kbd>
        </div>
      )}
    </div>
  );
};
