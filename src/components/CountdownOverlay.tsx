import React, { useEffect, useState } from 'react';
import { CastAssets } from '../types/game';
import { soundEngine } from '../services/soundEngine';

interface CountdownOverlayProps {
  visible: boolean;
  modeLabel: string;
  assets: CastAssets;
  onComplete: () => void;
}

export const CountdownOverlay: React.FC<CountdownOverlayProps> = ({
  visible,
  modeLabel,
  assets,
  onComplete,
}) => {
  const [step, setStep] = useState<3 | 2 | 1 | 0>(3);

  useEffect(() => {
    if (!visible) return;
    setStep(3);

    const usedCustomAudio = soundEngine.playCustomCountdownIfAvailable();
    if (!usedCustomAudio) {
      soundEngine.playBeat(3);
    }

    const t1 = window.setTimeout(() => {
      setStep(2);
      if (!usedCustomAudio) soundEngine.playBeat(2);
    }, 820);

    const t2 = window.setTimeout(() => {
      setStep(1);
      if (!usedCustomAudio) soundEngine.playBeat(1);
    }, 1640);

    const t3 = window.setTimeout(() => {
      setStep(0);
      soundEngine.playSlamReveal();
    }, 2460);

    const t4 = window.setTimeout(() => {
      onComplete();
    }, 3050);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [visible, onComplete]);

  if (!visible) return null;

  return (
    <div className={`countdown-overlay step-${step}`}>
      <div className="countdown-split-bg">
        <div
          className="cd-half cd-left"
          style={{
            backgroundImage: `url(${assets.ermanIdle || './assets/cast/erman-idle.png'})`,
          }}
        />
        <div
          className="cd-half cd-right"
          style={{
            backgroundImage: `url(${assets.htalksIdle || './assets/cast/htalks-idle.png'})`,
          }}
        />
      </div>

      <div className="countdown-flash" key={`flash-${step}`} />

      <div className="countdown-center">
        <div className="countdown-eyebrow">🎙️ 3. KİŞİ SAYIYOR • {modeLabel}</div>
        <div className="countdown-number" key={`num-${step}`}>
          {step === 0 ? 'SÖYLE!' : step}
        </div>
        <div className="countdown-sub">
          {step === 3 && 'HAZIR OL...'}
          {step === 2 && 'TAKIMLAR KAFADA...'}
          {step === 1 && 'NEFESİNİ TUT...'}
          {step === 0 && 'ERMAN YAŞAR × HTALKS'}
        </div>
      </div>
    </div>
  );
};
