import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  FolderOpen,
  ImagePlus,
  RotateCcw,
  Sliders,
  Trash2,
  Volume2,
  X,
  Youtube,
} from 'lucide-react';
import {
  CAST_SLOT_META,
  clearStoredCastAssets,
  compressImageFile,
  DEFAULT_CAST_ASSETS,
  extractYouTubeVideoId,
  getYouTubeThumbUrl,
  readAudioFileAsDataUrl,
} from '../services/castAssetManager';
import { CastAssets, CastSlotKey } from '../types/game';

interface RejiModalProps {
  open: boolean;
  assets: CastAssets;
  onUpdate: (next: CastAssets) => void;
  onClose: () => void;
}

export const RejiModal: React.FC<RejiModalProps> = ({
  open,
  assets,
  onUpdate,
  onClose,
}) => {
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ytInput, setYtInput] = useState('');
  const [ytSwapped, setYtSwapped] = useState(false);

  if (!open) return null;

  const handleApplyYouTube = (swapped = ytSwapped) => {
    const id = extractYouTubeVideoId(ytInput);
    if (!id) {
      setNotice('Geçerli bir YouTube video veya Shorts linki yapıştır.');
      return;
    }
    const thumb = getYouTubeThumbUrl(id);
    onUpdate({
      ...assets,
      ermanIdle: thumb,
      htalksIdle: thumb,
      framing: {
        ...assets.framing,
        ermanZoom: 1.85,
        ermanPosX: swapped ? 80 : 20,
        ermanPosY: 24,
        htalksZoom: 1.85,
        htalksPosX: swapped ? 20 : 80,
        htalksPosY: 24,
      },
    });
    setYtSwapped(swapped);
    setNotice('Harman YouTube karesi iki kadraja otomatik bölündü! Aşağıdan ince hiza yapabilirsin.');
  };

  const handleImageUpload = async (slot: CastSlotKey, file?: File) => {
    if (!file) return;
    setBusySlot(slot);
    setNotice(null);
    try {
      const dataUrl = await compressImageFile(file, slot === 'studioBg' ? 1400 : 820);
      onUpdate({
        ...assets,
        [slot]: dataUrl,
      });
      setNotice('Görsel stüdyo kadrajına eklendi!');
    } catch {
      setNotice('Görsel işlenemedi, farklı bir PNG/JPG deneyin.');
    } finally {
      setBusySlot(null);
    }
  };

  const handleAudioUpload = async (file?: File) => {
    if (!file) return;
    if (file.size > 1_800_000) {
      setNotice('3-2-1 ses kesiti 1.8 MB altında (3-4 saniyelik MP3) olmalı.');
      return;
    }
    setBusySlot('countdownAudio');
    try {
      const dataUrl = await readAudioFileAsDataUrl(file);
      onUpdate({
        ...assets,
        countdownAudio: dataUrl,
      });
      setNotice('Özel 3-2-1 ses kesiti yüklendi!');
    } catch {
      setNotice('Ses dosyası yüklenemedi.');
    } finally {
      setBusySlot(null);
    }
  };

  const handleClearSlot = (slot: CastSlotKey | 'countdownAudio') => {
    const next = { ...assets };
    delete next[slot];
    onUpdate(next);
  };

  const handleResetAll = () => {
    clearStoredCastAssets();
    onUpdate({ ...DEFAULT_CAST_ASSETS });
    setNotice('Varsayılan stüdyo görsellerine dönüldü.');
  };

  const renderGroup = (group: 'erman' | 'htalks' | 'studio', heading: string) => {
    const items = CAST_SLOT_META.filter((m) => m.group === group);
    return (
      <div className="reji-group">
        <h4>{heading}</h4>
        <div className="reji-slot-grid">
          {items.map((meta) => {
            const currentSrc = assets[meta.key];
            return (
              <div key={meta.key} className="reji-slot-card">
                <div className="reji-thumb">
                  {currentSrc ? (
                    <img src={currentSrc} alt={meta.title} />
                  ) : (
                    <div className="reji-thumb-empty">
                      <ImagePlus size={20} />
                      <span>{meta.fileHint}</span>
                    </div>
                  )}
                  {currentSrc && (
                    <button
                      type="button"
                      className="reji-clear-btn"
                      onClick={() => handleClearSlot(meta.key)}
                      title="Kaldır"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
                <div className="reji-slot-info">
                  <strong>{meta.title}</strong>
                  <span>{meta.subtitle}</span>
                  <label className="reji-upload-label">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(meta.key, e.target.files?.[0])}
                    />
                    {busySlot === meta.key
                      ? 'Yükleniyor...'
                      : currentSrc
                      ? 'Değiştir'
                      : 'Fotoğraf Seç'}
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card reji-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">HARMAN REJİ MASASI</span>
            <h2>Gerçek Yüzler, YouTube Karesi & 3-2-1 Sesi</h2>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="reji-body">
          {/* Instant YouTube Frame Importer */}
          <div className="reji-yt-box">
            <div className="reji-yt-head">
              <Youtube size={19} />
              <div>
                <strong>HIZLI YOL: Harman YouTube Linkinden Gerçek Yüzleri Çek!</strong>
                <span>
                  Herhangi bir Harman / Mantra bölüm linkini yapıştır — kareyi otomatik olarak Sol
                  (Erman) ve Sağ (HTalks) kadrajlarına böler.
                </span>
              </div>
            </div>
            <div className="reji-yt-form">
              <input
                type="text"
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... veya youtu.be/..."
              />
              <button
                type="button"
                className="btn-primary"
                onClick={() => handleApplyYouTube(ytSwapped)}
              >
                Kareyi Böl & Uygula
              </button>
              <button
                type="button"
                className="btn-secondary-sm"
                onClick={() => handleApplyYouTube(!ytSwapped)}
                title="Erman ve HTalks'un ekrandaki sağ/sol yerini değiştir"
              >
                <ArrowLeftRight size={14} /> Yön Değiştir
              </button>
            </div>
          </div>

          <div className="reji-tip-banner">
            <FolderOpen size={18} />
            <div>
              <strong>Twitter'da yayınlarken kalıcı yapmak için:</strong> Aynı PNG/JPG dosyalarını{' '}
              <code>public/assets/cast/</code> klasörüne koyduğunda (ör. <code>erman-idle.png</code>,{' '}
              <code>htalks-idle.png</code>) siteyi açan herkes direkt o gerçek kareleri görür.
            </div>
          </div>

          {notice && (
            <div className="reji-notice">
              <Check size={15} /> {notice}
            </div>
          )}

          {renderGroup('erman', '🟡 ERMAN YAŞAR (SOL KADRAJ)')}
          {renderGroup('htalks', '🔴 HTALKS / HASAN ARDA KAŞIKÇI (SAĞ KADRAJ)')}
          {renderGroup('studio', '🎬 STÜDYO DEKORU')}

          {/* Audio Upload */}
          <div className="reji-group">
            <h4>🎙️ 3. KİŞİ "3-2-1!" SES KESİTİ (OPSİYONEL)</h4>
            <div className="reji-audio-row">
              <div className="reji-audio-info">
                <Volume2 size={18} />
                <div>
                  <strong>
                    {assets.countdownAudio ? 'Özel 3-2-1 sesi aktif' : 'Dahili stüdyo ritmi aktif'}
                  </strong>
                  <span>
                    Videodan kestiğin 3 saniyelik <code>countdown-321.mp3</code> sesini buraya yükleyebilirsin.
                  </span>
                </div>
              </div>
              <div className="reji-audio-actions">
                <label className="btn-secondary-sm">
                  <input
                    type="file"
                    accept="audio/*"
                    style={{ display: 'none' }}
                    onChange={(e) => handleAudioUpload(e.target.files?.[0])}
                  />
                  {busySlot === 'countdownAudio' ? 'Yükleniyor...' : 'MP3/WAV Yükle'}
                </label>
                {assets.countdownAudio && (
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={() => handleClearSlot('countdownAudio')}
                  >
                    <Trash2 size={14} /> Sil
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Framing Sliders (Zoom + X + Y) */}
          <div className="reji-group">
            <h4>
              <Sliders size={15} /> YÜZ KADRAJ AYARI (YAKINLAŞTIRMA, SAĞ/SOL & DİKEY HİZA)
            </h4>
            <div className="framing-grid">
              <div className="framing-box">
                <span>Erman Yakınlaştırma ({assets.framing.ermanZoom.toFixed(2)}x)</span>
                <input
                  type="range"
                  min="1"
                  max="2.8"
                  step="0.05"
                  value={assets.framing.ermanZoom}
                  onChange={(e) =>
                    onUpdate({
                      ...assets,
                      framing: { ...assets.framing, ermanZoom: parseFloat(e.target.value) },
                    })
                  }
                />
                <span>Erman Yatay Konum ({assets.framing.ermanPosX}%)</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="2"
                  value={assets.framing.ermanPosX}
                  onChange={(e) =>
                    onUpdate({
                      ...assets,
                      framing: { ...assets.framing, ermanPosX: parseInt(e.target.value, 10) },
                    })
                  }
                />
                <span>Erman Dikey Hiza ({assets.framing.ermanPosY}%)</span>
                <input
                  type="range"
                  min="0"
                  max="85"
                  step="2"
                  value={assets.framing.ermanPosY}
                  onChange={(e) =>
                    onUpdate({
                      ...assets,
                      framing: { ...assets.framing, ermanPosY: parseInt(e.target.value, 10) },
                    })
                  }
                />
              </div>

              <div className="framing-box">
                <span>HTalks Yakınlaştırma ({assets.framing.htalksZoom.toFixed(2)}x)</span>
                <input
                  type="range"
                  min="1"
                  max="2.8"
                  step="0.05"
                  value={assets.framing.htalksZoom}
                  onChange={(e) =>
                    onUpdate({
                      ...assets,
                      framing: { ...assets.framing, htalksZoom: parseFloat(e.target.value) },
                    })
                  }
                />
                <span>HTalks Yatay Konum ({assets.framing.htalksPosX}%)</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="2"
                  value={assets.framing.htalksPosX}
                  onChange={(e) =>
                    onUpdate({
                      ...assets,
                      framing: { ...assets.framing, htalksPosX: parseInt(e.target.value, 10) },
                    })
                  }
                />
                <span>HTalks Dikey Hiza ({assets.framing.htalksPosY}%)</span>
                <input
                  type="range"
                  min="0"
                  max="85"
                  step="2"
                  value={assets.framing.htalksPosY}
                  onChange={(e) =>
                    onUpdate({
                      ...assets,
                      framing: { ...assets.framing, htalksPosY: parseInt(e.target.value, 10) },
                    })
                  }
                />
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-ghost-sm" onClick={handleResetAll}>
            <RotateCcw size={14} /> Sıfırla
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>
            Kaydet ve Oyuna Dön
          </button>
        </div>
      </div>
    </div>
  );
};
