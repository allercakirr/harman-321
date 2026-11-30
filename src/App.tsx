import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Film,
  Flame,
  Globe,
  HelpCircle,
  Link2,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { ClubBadge } from './components/ClubBadge';
import { CountdownOverlay } from './components/CountdownOverlay';
import { InlineClubInput } from './components/InlineClubInput';
import { MatchSummaryModal } from './components/MatchSummaryModal';
import { RejiModal } from './components/RejiModal';
import { StudioCharacterFrame } from './components/StudioCharacterFrame';
import {
  discoverBundledCastAssets,
  loadStoredCastAssets,
  saveStoredCastAssets,
} from './services/castAssetManager';
import {
  fetchWikidataCommonPlayers,
  getAutocompletePlayers,
  getLocalCommonPlayers,
  getRandomPlayablePair,
  mergeUniquePlayers,
  validatePlayerAnswer,
} from './services/footballEngine';
import { ConnectionState, onlineRoom, RoomMessage } from './services/onlineRoom';
import { soundEngine } from './services/soundEngine';
import {
  CastAssets,
  CharacterExpression,
  Club,
  Footballer,
  GameMode,
  MatchSettings,
  PlayerSide,
  RoundPhase,
  RoundRecord,
} from './types/game';

const WIN_STAMPS = ['ŞOV YAPTI! 🔥', 'HELAL OLSUN!', 'NOKTA ATIŞI!', 'HARMAN KRALI!'];
const SHOCK_STAMPS = ['KAFAYI YEDİ!', 'NASIL BİLDİ?!', 'YAPMA YA!', 'STÜDYO KARIŞTI!'];
const MISS_STAMPS = ['ALAKASIZ!', 'BOŞ ATTI!', 'YOK ÖYLE BİR ŞEY!', 'OFSAYT!'];

function pickOne<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function App() {
  const [settings, setSettings] = useState<MatchSettings>({
    mode: 'online-2p',
    totalRounds: 5,
    timerSeconds: 30,
    soundEnabled: true,
    enableWikidataLive: true,
  });

  const [assets, setAssets] = useState<CastAssets>(() => loadStoredCastAssets());
  const [rejiOpen, setRejiOpen] = useState(false);

  // Online multiplayer state
  const [mySide, setMySide] = useState<PlayerSide>('erman');
  const [roomCode, setRoomCode] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [connState, setConnState] = useState<ConnectionState>('idle');
  const [connNote, setConnNote] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [opponentLocked, setOpponentLocked] = useState(false);

  // Match state
  const [phase, setPhase] = useState<RoundPhase>('lobby');
  const [currentRound, setCurrentRound] = useState(1);
  const [ermanScore, setErmanScore] = useState(0);
  const [htalksScore, setHtalksScore] = useState(0);
  const [roundsHistory, setRoundsHistory] = useState<RoundRecord[]>([]);
  const [usedPairKeys, setUsedPairKeys] = useState<string[]>([]);

  // Active round state
  const [ermanClub, setErmanClub] = useState<Club | null>(null);
  const [htalksClub, setHtalksClub] = useState<Club | null>(null);
  const [buzzingSide, setBuzzingSide] = useState<PlayerSide | null>(null);
  const [guessInput, setGuessInput] = useState('');
  const [validating, setValidating] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [lastSubmittedGuess, setLastSubmittedGuess] = useState('');

  // Common players state (local + live Wikidata)
  const [wdCommonPlayers, setWdCommonPlayers] = useState<Footballer[]>([]);
  const [loadingWdCommon, setLoadingWdCommon] = useState(false);

  // Timer state
  const [timeLeft, setTimeLeft] = useState<number>(30);
  const roundStartRef = useRef<number>(Date.now());

  // Expressions & reaction banners
  const [ermanExpr, setErmanExpr] = useState<CharacterExpression>('idle');
  const [htalksExpr, setHtalksExpr] = useState<CharacterExpression>('idle');
  const [ermanBanner, setErmanBanner] = useState<string | null>(null);
  const [htalksBanner, setHtalksBanner] = useState<string | null>(null);

  // Last round result details
  const [roundOutcome, setRoundOutcome] = useState<{
    winner: PlayerSide | 'draw';
    playerName?: string;
    ermanSpell?: string;
    htalksSpell?: string;
    source?: 'local' | 'wikidata' | 'referee';
  } | null>(null);

  const answerInputRef = useRef<HTMLInputElement | null>(null);

  // Refs for fresh state inside online message callbacks
  const stateRef = useRef({
    settings,
    mySide,
    phase,
    currentRound,
    ermanScore,
    htalksScore,
    ermanClub,
    htalksClub,
    buzzingSide,
    wdCommonPlayers,
  });
  stateRef.current = {
    settings,
    mySide,
    phase,
    currentRound,
    ermanScore,
    htalksScore,
    ermanClub,
    htalksClub,
    buzzingSide,
    wdCommonPlayers,
  };

  // Discover bundled photos, videos & voice clips on mount
  useEffect(() => {
    [
      './assets/cast/erman-idle.png',
      './assets/cast/erman-celebrate.png',
      './assets/cast/erman-shocked.png',
      './assets/cast/htalks-idle.png',
      './assets/cast/htalks-celebrate.png',
      './assets/cast/htalks-shocked.png',
    ].forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    discoverBundledCastAssets().then((bundled) => {
      setAssets((prev) => {
        const merged: CastAssets = {
          ...prev,
          ermanIdle: prev.ermanIdle || bundled.ermanIdle,
          ermanCelebrate: prev.ermanCelebrate || bundled.ermanCelebrate,
          ermanShocked: prev.ermanShocked || bundled.ermanShocked,
          htalksIdle: prev.htalksIdle || bundled.htalksIdle,
          htalksCelebrate: prev.htalksCelebrate || bundled.htalksCelebrate,
          htalksShocked: prev.htalksShocked || bundled.htalksShocked,
          ermanIdleVideo: prev.ermanIdleVideo || bundled.ermanIdleVideo,
          ermanCelebrateVideo: prev.ermanCelebrateVideo || bundled.ermanCelebrateVideo,
          ermanShockedVideo: prev.ermanShockedVideo || bundled.ermanShockedVideo,
          htalksIdleVideo: prev.htalksIdleVideo || bundled.htalksIdleVideo,
          htalksCelebrateVideo: prev.htalksCelebrateVideo || bundled.htalksCelebrateVideo,
          htalksShockedVideo: prev.htalksShockedVideo || bundled.htalksShockedVideo,
          studioBg: prev.studioBg || bundled.studioBg,
          countdownAudio: prev.countdownAudio || bundled.countdownAudio,
          ermanCelebrateAudio: prev.ermanCelebrateAudio || bundled.ermanCelebrateAudio,
          ermanShockedAudio: prev.ermanShockedAudio || bundled.ermanShockedAudio,
          htalksCelebrateAudio: prev.htalksCelebrateAudio || bundled.htalksCelebrateAudio,
          htalksShockedAudio: prev.htalksShockedAudio || bundled.htalksShockedAudio,
        };
        soundEngine.setCustomCountdownAudio(merged.countdownAudio);
        soundEngine.setVoiceClips({
          ermanCelebrate: merged.ermanCelebrateAudio,
          ermanShocked: merged.ermanShockedAudio,
          htalksCelebrate: merged.htalksCelebrateAudio,
          htalksShocked: merged.htalksShockedAudio,
        });
        return merged;
      });
    });
  }, []);

  useEffect(() => {
    soundEngine.enabled = settings.soundEnabled;
  }, [settings.soundEnabled]);

  useEffect(() => {
    soundEngine.setCustomCountdownAudio(assets.countdownAudio);
    soundEngine.setVoiceClips({
      ermanCelebrate: assets.ermanCelebrateAudio,
      ermanShocked: assets.ermanShockedAudio,
      htalksCelebrate: assets.htalksCelebrateAudio,
      htalksShocked: assets.htalksShockedAudio,
    });
  }, [assets]);

  const handleUpdateAssets = (next: CastAssets) => {
    setAssets(next);
    saveStoredCastAssets(next);
  };

  const localCommonPlayers = useMemo(() => {
    if (!ermanClub || !htalksClub) return [];
    return getLocalCommonPlayers(ermanClub, htalksClub);
  }, [ermanClub, htalksClub]);

  const allCommonPlayers = useMemo(
    () => mergeUniquePlayers(localCommonPlayers, wdCommonPlayers),
    [localCommonPlayers, wdCommonPlayers]
  );

  const autocompleteList = useMemo(
    () => getAutocompletePlayers(guessInput, wdCommonPlayers),
    [guessInput, wdCommonPlayers]
  );

  const resetRoundVisuals = useCallback(() => {
    setErmanExpr('idle');
    setHtalksExpr('idle');
    setErmanBanner(null);
    setHtalksBanner(null);
    setFeedbackError(null);
    setGuessInput('');
    setLastSubmittedGuess('');
    setBuzzingSide(null);
    setRoundOutcome(null);
    setOpponentLocked(false);
    setWdCommonPlayers([]);
    setLoadingWdCommon(false);
  }, []);

  // Kick off background Wikidata intersection query on clash
  useEffect(() => {
    if (
      (phase !== 'reveal-clash' && phase !== 'buzzer-answer') ||
      !ermanClub ||
      !htalksClub ||
      !settings.enableWikidataLive
    ) {
      return;
    }

    let cancelled = false;
    setLoadingWdCommon(true);
    fetchWikidataCommonPlayers(ermanClub, htalksClub).then((players) => {
      if (!cancelled) {
        setWdCommonPlayers(players);
        setLoadingWdCommon(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [phase, ermanClub, htalksClub, settings.enableWikidataLive]);

  const enterClashPhase = useCallback(
    (clubE: Club, clubH: Club) => {
      setErmanClub(clubE);
      setHtalksClub(clubH);
      setFeedbackError(null);
      setGuessInput('');
      setErmanExpr('thinking');
      setHtalksExpr('thinking');
      setErmanBanner(null);
      setHtalksBanner(null);
      setTimeLeft(stateRef.current.settings.timerSeconds);
      roundStartRef.current = Date.now();

      if (stateRef.current.settings.mode === 'solo-random') {
        setBuzzingSide('erman');
        setPhase('buzzer-answer');
      } else {
        setBuzzingSide(null);
        setPhase('reveal-clash');
      }
    },
    []
  );

  const applyRoundResultLocally = useCallback(
    (record: RoundRecord, nextErmanScore: number, nextHtalksScore: number) => {
      setErmanClub(record.ermanClub);
      setHtalksClub(record.htalksClub);
      setErmanScore(nextErmanScore);
      setHtalksScore(nextHtalksScore);
      setRoundsHistory((prev) => {
        if (prev.some((r) => r.roundNumber === record.roundNumber)) return prev;
        return [...prev, record];
      });

      if (record.winner === 'erman') {
        if (!soundEngine.playVoiceReaction('erman', 'celebrate')) {
          soundEngine.playCorrect();
        }
        setErmanExpr('celebrate');
        setHtalksExpr('shocked');
        setErmanBanner(pickOne(WIN_STAMPS));
        setHtalksBanner(pickOne(SHOCK_STAMPS));
      } else if (record.winner === 'htalks') {
        if (!soundEngine.playVoiceReaction('htalks', 'celebrate')) {
          soundEngine.playCorrect();
        }
        setHtalksExpr('celebrate');
        setErmanExpr('shocked');
        setHtalksBanner(pickOne(WIN_STAMPS));
        setErmanBanner(pickOne(SHOCK_STAMPS));
      } else {
        soundEngine.playWrong();
        setErmanExpr('shocked');
        setHtalksExpr('shocked');
        setErmanBanner('PAS GEÇİLDİ');
        setHtalksBanner('PAS GEÇİLDİ');
      }

      setRoundOutcome({
        winner: record.winner,
        playerName: record.winningPlayerName,
        ermanSpell: record.ermanSpell,
        htalksSpell: record.htalksSpell,
        source: record.source,
      });
      setPhase('round-result');
    },
    []
  );

  const finalizeRound = useCallback(
    (
      winner: PlayerSide | 'draw',
      playerName?: string,
      ermanSpell?: string,
      htalksSpell?: string,
      source?: 'local' | 'wikidata' | 'referee'
    ) => {
      const s = stateRef.current;
      if (!s.ermanClub || !s.htalksClub) return;

      const elapsedSec = Math.max(1, Math.round((Date.now() - roundStartRef.current) / 1000));
      const nextErman = winner === 'erman' ? s.ermanScore + 1 : s.ermanScore;
      const nextHtalks = winner === 'htalks' ? s.htalksScore + 1 : s.htalksScore;

      const record: RoundRecord = {
        roundNumber: s.currentRound,
        ermanClub: s.ermanClub,
        htalksClub: s.htalksClub,
        winner,
        winningPlayerName: playerName,
        ermanSpell,
        htalksSpell,
        answerTimeSec: elapsedSec,
        source,
      };

      applyRoundResultLocally(record, nextErman, nextHtalks);

      if (s.settings.mode === 'online-2p' && s.mySide === 'erman') {
        onlineRoom.send({
          type: 'ROUND_RESULT',
          record,
          ermanScore: nextErman,
          htalksScore: nextHtalks,
        });
      }
    },
    [applyRoundResultLocally]
  );

  const startNewRound = useCallback(
    (roundNum: number, modeOverride?: GameMode, prevUsedKeys?: string[]) => {
      const activeMode = modeOverride || stateRef.current.settings.mode;
      resetRoundVisuals();
      setCurrentRound(roundNum);
      setErmanClub(null);
      setHtalksClub(null);

      if (activeMode === 'online-2p') {
        setErmanExpr('thinking');
        setHtalksExpr('thinking');
        setPhase('online-pick');
      } else if (activeMode === 'secret-2p') {
        setErmanExpr('thinking');
        setPhase('pick-erman');
      } else if (activeMode === 'live-studio') {
        setPhase('ready-countdown');
      } else {
        const [c1, c2] = getRandomPlayablePair(prevUsedKeys || usedPairKeys);
        setErmanClub(c1);
        setHtalksClub(c2);
        setUsedPairKeys((prev) => [...prev, `${c1.id}:${c2.id}`]);
        setPhase('countdown');
      }
    },
    [resetRoundVisuals, usedPairKeys]
  );

  // Host validates a guess (used both locally and when online guest submits!)
  const evaluateGuessAsAuthority = useCallback(
    async (side: PlayerSide, value: string) => {
      const s = stateRef.current;
      if (!s.ermanClub || !s.htalksClub) return;

      setValidating(true);
      setFeedbackError(null);
      setLastSubmittedGuess(value);

      const res = await validatePlayerAnswer(
        value,
        s.ermanClub,
        s.htalksClub,
        s.wdCommonPlayers,
        s.settings.enableWikidataLive
      );

      setValidating(false);

      if (res.valid && res.player) {
        finalizeRound(side, res.player.name, res.ermanSpell, res.htalksSpell, res.source);
        return;
      }

      const reason = res.reason || 'Bu eşleşmede doğrulanamadı.';
      soundEngine.playWrong();
      setFeedbackError(reason);

      if (side === 'erman') {
        setErmanExpr('shocked');
        setErmanBanner(pickOne(MISS_STAMPS));
      } else {
        setHtalksExpr('shocked');
        setHtalksBanner(pickOne(MISS_STAMPS));
      }

      if (s.settings.mode === 'online-2p' && s.mySide === 'erman') {
        onlineRoom.send({ type: 'GUESS_WRONG', side, reason });
      }

      if (s.settings.mode !== 'solo-random') {
        window.setTimeout(() => {
          setBuzzingSide(null);
          setPhase('reveal-clash');
          setErmanExpr('thinking');
          setHtalksExpr('thinking');
        }, 1150);
      }
    },
    [finalizeRound]
  );

  // Wire up Online Room WebRTC / BroadcastChannel messages
  useEffect(() => {
    onlineRoom.onState((state, info) => {
      setConnState(state);
      if (info) setConnNote(info);
    });

    onlineRoom.onMessage((msg: RoomMessage) => {
      const s = stateRef.current;

      if (msg.type === 'GUEST_READY' && s.mySide === 'erman') {
        // Host starts Round 1 immediately when HTalks connects!
        setErmanScore(0);
        setHtalksScore(0);
        setRoundsHistory([]);
        onlineRoom.send({
          type: 'MATCH_START',
          settings: s.settings,
          roundNumber: 1,
        });
        startNewRound(1, 'online-2p', []);
        return;
      }

      if (msg.type === 'MATCH_START' && s.mySide === 'htalks') {
        setSettings({ ...msg.settings, mode: 'online-2p' });
        setErmanScore(0);
        setHtalksScore(0);
        setRoundsHistory([]);
        startNewRound(msg.roundNumber, 'online-2p', []);
        return;
      }

      if (msg.type === 'CLUB_PICK' && s.mySide === 'erman' && msg.side === 'htalks') {
        // Host receives Guest's secret club
        setHtalksClub(msg.club);
        setOpponentLocked(true);
        setHtalksExpr('locked');
        soundEngine.playLock();
        if (s.ermanClub) {
          // Both locked -> synchronize 3-2-1 immediately!
          onlineRoom.send({
            type: 'START_COUNTDOWN',
            ermanClub: s.ermanClub,
            htalksClub: msg.club,
            roundNumber: s.currentRound,
          });
          setPhase('countdown');
        }
        return;
      }

      if (msg.type === 'OPPONENT_LOCKED') {
        setOpponentLocked(true);
        soundEngine.playLock();
        if (msg.side === 'erman') setErmanExpr('locked');
        else setHtalksExpr('locked');
        return;
      }

      if (msg.type === 'START_COUNTDOWN') {
        setErmanClub(msg.ermanClub);
        setHtalksClub(msg.htalksClub);
        setCurrentRound(msg.roundNumber);
        setPhase('countdown');
        return;
      }

      if (msg.type === 'BUZZ_REQUEST' && s.mySide === 'erman') {
        if (s.phase === 'reveal-clash' && !s.buzzingSide) {
          soundEngine.playBuzzer(msg.side);
          setBuzzingSide(msg.side);
          setFeedbackError(null);
          setPhase('buzzer-answer');
          onlineRoom.send({ type: 'BUZZ_GRANTED', side: msg.side });
        }
        return;
      }

      if (msg.type === 'BUZZ_GRANTED') {
        soundEngine.playBuzzer(msg.side);
        setBuzzingSide(msg.side);
        setFeedbackError(null);
        setGuessInput('');
        setPhase('buzzer-answer');
        if (msg.side === s.mySide) {
          window.setTimeout(() => answerInputRef.current?.focus(), 60);
        }
        return;
      }

      if (msg.type === 'BUZZ_CANCEL') {
        setBuzzingSide(null);
        setPhase('reveal-clash');
        return;
      }

      if (msg.type === 'GUESS_SUBMIT' && s.mySide === 'erman') {
        evaluateGuessAsAuthority(msg.side, msg.guess);
        return;
      }

      if (msg.type === 'GUESS_WRONG') {
        soundEngine.playWrong();
        setFeedbackError(msg.reason);
        if (msg.side === 'erman') {
          setErmanExpr('shocked');
          setErmanBanner(pickOne(MISS_STAMPS));
        } else {
          setHtalksExpr('shocked');
          setHtalksBanner(pickOne(MISS_STAMPS));
        }
        window.setTimeout(() => {
          setBuzzingSide(null);
          setPhase('reveal-clash');
          setErmanExpr('thinking');
          setHtalksExpr('thinking');
        }, 1150);
        return;
      }

      if (msg.type === 'PASS_ROUND' && s.mySide === 'erman') {
        finalizeRound('draw');
        return;
      }

      if (msg.type === 'REFEREE_APPROVE' && s.mySide === 'erman') {
        finalizeRound(msg.side, msg.playerName, 'Onaylandı', 'Onaylandı', 'referee');
        return;
      }

      if (msg.type === 'ROUND_RESULT') {
        applyRoundResultLocally(msg.record, msg.ermanScore, msg.htalksScore);
        return;
      }

      if (msg.type === 'NEXT_ROUND') {
        startNewRound(msg.roundNumber, 'online-2p');
        return;
      }

      if (msg.type === 'MATCH_OVER') {
        setPhase('match-over');
        return;
      }

      if (msg.type === 'REMATCH') {
        setSettings({ ...msg.settings, mode: 'online-2p' });
        setErmanScore(0);
        setHtalksScore(0);
        setRoundsHistory([]);
        startNewRound(1, 'online-2p', []);
      }
    });
  }, [applyRoundResultLocally, evaluateGuessAsAuthority, finalizeRound, startNewRound]);

  // Auto-join if URL contains ?oda=XXXX
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('oda');
    if (inviteCode && inviteCode.length >= 4) {
      setSettings((s) => ({ ...s, mode: 'online-2p' }));
      setMySide('htalks');
      setRoomCode(inviteCode);
      setJoinCodeInput(inviteCode);
      setPhase('online-waiting');
      onlineRoom.joinRoom(inviteCode);
    }
  }, []);

  const handleCreateOnlineRoom = async () => {
    setSettings((s) => ({ ...s, mode: 'online-2p' }));
    setMySide('erman');
    setPhase('online-waiting');
    const code = await onlineRoom.createRoom();
    setRoomCode(code);
  };

  const handleJoinOnlineRoom = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = joinCodeInput.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length < 4) return;
    setSettings((s) => ({ ...s, mode: 'online-2p' }));
    setMySide('htalks');
    setRoomCode(cleaned);
    setPhase('online-waiting');
    await onlineRoom.joinRoom(cleaned);
  };

  const handleCopyInviteLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}?oda=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // ignore
    }
  };

  const startLocalMatch = () => {
    onlineRoom.disconnect();
    setErmanScore(0);
    setHtalksScore(0);
    setRoundsHistory([]);
    setUsedPairKeys([]);
    startNewRound(1, settings.mode, []);
  };

  // Online club selection
  const handleOnlineMyClubPick = (club: Club) => {
    soundEngine.playLock();
    if (mySide === 'erman') {
      setErmanClub(club);
      setErmanExpr('locked');
      onlineRoom.send({ type: 'OPPONENT_LOCKED', side: 'erman' });
      if (htalksClub) {
        onlineRoom.send({
          type: 'START_COUNTDOWN',
          ermanClub: club,
          htalksClub,
          roundNumber: currentRound,
        });
        setPhase('countdown');
      }
    } else {
      setHtalksClub(club);
      setHtalksExpr('locked');
      onlineRoom.send({ type: 'CLUB_PICK', side: 'htalks', club });
    }
  };

  // Local same-device secret picks
  const handleErmanSecretPick = (club: Club) => {
    soundEngine.playLock();
    setErmanClub(club);
    setErmanExpr('locked');
    setHtalksExpr('thinking');
    setPhase('pick-htalks');
  };

  const handleHtalksSecretPick = (club: Club) => {
    soundEngine.playLock();
    setHtalksClub(club);
    setHtalksExpr('locked');
    setPhase('ready-countdown');
  };

  // Live studio dual picks
  const handleLiveErmanPick = (club: Club) => {
    soundEngine.playLock();
    setErmanClub(club);
    if (htalksClub) {
      enterClashPhase(club, htalksClub);
    }
  };

  const handleLiveHtalksPick = (club: Club) => {
    soundEngine.playLock();
    setHtalksClub(club);
    if (ermanClub) {
      enterClashPhase(ermanClub, club);
    }
  };

  const handleCountdownDone = useCallback(() => {
    const s = stateRef.current;
    if (s.settings.mode === 'live-studio') {
      setPhase('live-pick-clubs');
      return;
    }
    if (s.ermanClub && s.htalksClub) {
      enterClashPhase(s.ermanClub, s.htalksClub);
    }
  }, [enterClashPhase]);

  const handleBuzz = useCallback((side: PlayerSide) => {
    const s = stateRef.current;
    if (s.settings.mode === 'online-2p') {
      // Only allow buzzing for your own side in online mode
      if (side !== s.mySide) return;
      if (s.mySide === 'erman') {
        soundEngine.playBuzzer('erman');
        setBuzzingSide('erman');
        setFeedbackError(null);
        setGuessInput('');
        setPhase('buzzer-answer');
        onlineRoom.send({ type: 'BUZZ_GRANTED', side: 'erman' });
        window.setTimeout(() => answerInputRef.current?.focus(), 60);
      } else {
        onlineRoom.send({ type: 'BUZZ_REQUEST', side: 'htalks' });
      }
      return;
    }

    soundEngine.playBuzzer(side);
    setBuzzingSide(side);
    setFeedbackError(null);
    setGuessInput('');
    setPhase('buzzer-answer');
    window.setTimeout(() => {
      answerInputRef.current?.focus();
    }, 60);
  }, []);

  // Round countdown timer (host authoritative in online mode)
  useEffect(() => {
    if (
      settings.timerSeconds === 0 ||
      (phase !== 'reveal-clash' && phase !== 'buzzer-answer')
    ) {
      return;
    }

    if (timeLeft <= 0) {
      if (settings.mode !== 'online-2p' || mySide === 'erman') {
        finalizeRound('draw');
      }
      return;
    }

    const id = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);

    return () => window.clearInterval(id);
  }, [phase, timeLeft, settings.timerSeconds, settings.mode, mySide, finalizeRound]);

  // Keyboard shortcuts: A (Erman), L (HTalks), SPACE (your own side in online mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (rejiOpen || phase !== 'reveal-clash') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (settings.mode === 'online-2p' && e.code === 'Space') {
        e.preventDefault();
        handleBuzz(mySide);
        return;
      }
      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handleBuzz('erman');
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        handleBuzz('htalks');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, rejiOpen, settings.mode, mySide, handleBuzz]);

  const handleSubmitGuess = async (e?: React.FormEvent, directName?: string) => {
    if (e) e.preventDefault();
    if (!ermanClub || !htalksClub || !buzzingSide || validating) return;

    const value = (directName ?? guessInput).trim();
    if (value.length < 3) {
      setFeedbackError('En az 3 harf yazmalısın.');
      return;
    }

    if (settings.mode === 'online-2p' && mySide === 'htalks') {
      setValidating(true);
      setLastSubmittedGuess(value);
      onlineRoom.send({ type: 'GUESS_SUBMIT', side: 'htalks', guess: value });
      window.setTimeout(() => setValidating(false), 3500);
      return;
    }

    await evaluateGuessAsAuthority(buzzingSide, value);
  };

  const handleRefereeApprove = () => {
    if (!buzzingSide) return;
    const name = (guessInput.trim() || lastSubmittedGuess || '3. Kişi Onaylı Oyuncu').trim();
    if (settings.mode === 'online-2p' && mySide === 'htalks') {
      onlineRoom.send({ type: 'REFEREE_APPROVE', side: buzzingSide, playerName: name });
      return;
    }
    finalizeRound(buzzingSide, name, 'Hakem Onayı', 'Hakem Onayı', 'referee');
  };

  const handlePassRound = () => {
    if (settings.mode === 'online-2p' && mySide === 'htalks') {
      onlineRoom.send({ type: 'PASS_ROUND' });
      return;
    }
    finalizeRound('draw');
  };

  const handleNextStep = () => {
    if (currentRound >= settings.totalRounds) {
      if (settings.mode === 'online-2p') onlineRoom.send({ type: 'MATCH_OVER' });
      setPhase('match-over');
    } else {
      const nextNum = currentRound + 1;
      if (settings.mode === 'online-2p') {
        onlineRoom.send({ type: 'NEXT_ROUND', roundNumber: nextNum });
      }
      startNewRound(nextNum);
    }
  };

  const handleRematch = () => {
    if (settings.mode === 'online-2p') {
      if (mySide === 'erman') {
        setErmanScore(0);
        setHtalksScore(0);
        setRoundsHistory([]);
        onlineRoom.send({ type: 'REMATCH', settings });
        startNewRound(1, 'online-2p', []);
      }
      return;
    }
    startLocalMatch();
  };

  const clubsRevealed =
    phase === 'reveal-clash' ||
    phase === 'buzzer-answer' ||
    phase === 'round-result' ||
    phase === 'match-over';

  const modeLabel =
    settings.mode === 'online-2p'
      ? 'ONLİNE KAPIŞMA'
      : settings.mode === 'secret-2p'
      ? '2 KİŞİLİK GİZLİ SEÇİM'
      : settings.mode === 'live-studio'
      ? 'CANLI STÜDYO (SESLİ)'
      : 'HIZLI HARMAN TURU';

  const mantraSubtitle = useMemo(() => {
    if (phase === 'lobby') return '3... 2... 1! İki takım, tek ortak futbolcu.';
    if (phase === 'online-waiting') {
      return mySide === 'erman'
        ? `Oda ${roomCode || '...'} açık — linki HTalks'a at!`
        : `Oda ${roomCode} bağlanıyor...`;
    }
    if (phase === 'online-pick') {
      if (mySide === 'erman') {
        return ermanClub
          ? 'Kilitledin! HTalks bekleniyor...'
          : opponentLocked
          ? 'HTalks kilitledi! Sıra sende, takımını seç!'
          : 'İkiniz de kulübünüzü gizlice seçin...';
      }
      return htalksClub
        ? 'Kilitledin! Erman bekleniyor...'
        : opponentLocked
        ? 'Erman kilitledi! Sıra sende, takımını seç!'
        : 'İkiniz de kulübünüzü gizlice seçin...';
    }
    if (phase === 'pick-erman') return 'Erman Yaşar kulübünü seçiyor...';
    if (phase === 'pick-htalks') return 'Erman kilitledi. Şimdi HTalks seçiyor...';
    if (phase === 'ready-countdown') return 'İki takım da hazır! 3-2-1 başlıyor.';
    if (phase === 'live-pick-clubs') return 'Söylediğiniz iki takımı alttaki kutulara girin!';
    if (phase === 'reveal-clash' && ermanClub && htalksClub) {
      return `${ermanClub.name} × ${htalksClub.name}`;
    }
    if (phase === 'buzzer-answer') {
      if (feedbackError) return feedbackError;
      return buzzingSide === 'erman' ? 'Erman Yaşar cevaplıyor...' : 'HTalks cevaplıyor...';
    }
    if (phase === 'round-result' && roundOutcome) {
      if (roundOutcome.winner === 'draw') return 'Ortak oyuncu çıkmadı, pas!';
      return `${roundOutcome.playerName}!`;
    }
    return '';
  }, [
    phase,
    mySide,
    roomCode,
    ermanClub,
    htalksClub,
    opponentLocked,
    buzzingSide,
    feedbackError,
    roundOutcome,
  ]);

  const showDualInputRow =
    phase === 'online-pick' ||
    phase === 'pick-erman' ||
    phase === 'pick-htalks' ||
    phase === 'live-pick-clubs';

  const canITypeAnswer =
    phase === 'buzzer-answer' &&
    (settings.mode !== 'online-2p' || buzzingSide === mySide);

  return (
    <div className="harman-app">
      {/* Compact Broadcast Header */}
      <header className="studio-topbar">
        <div className="topbar-left">
          <div className="harman-brand">
            <span className="brand-main">HARMAN</span>
            <span className="brand-321">3-2-1</span>
          </div>
          {phase !== 'lobby' && (
            <div className="round-pill">
              TUR <strong>{currentRound}</strong> / {settings.totalRounds}
            </div>
          )}
          {settings.mode === 'online-2p' && roomCode && phase !== 'lobby' && (
            <div className={`online-status-pill state-${connState}`}>
              <Wifi size={13} />
              <span>ODA {roomCode}</span>
            </div>
          )}
          {(phase === 'reveal-clash' || phase === 'buzzer-answer') && (
            <div className={`timer-pill ${settings.timerSeconds > 0 && timeLeft <= 7 ? 'danger' : ''}`}>
              <Clock size={14} />
              <strong>{settings.timerSeconds === 0 ? 'SINIRSIZ' : `${timeLeft} sn`}</strong>
            </div>
          )}
        </div>

        <div className="topbar-right">
          <button
            type="button"
            className="btn-reji"
            onClick={() => setRejiOpen(true)}
            title="Erman Yaşar ve HTalks görsel / ses ayarları"
          >
            <Film size={15} />
            <span>Reji</span>
          </button>

          <button
            type="button"
            className="btn-icon-toggle"
            onClick={() =>
              setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))
            }
            title={settings.soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
          >
            {settings.soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>

          {phase !== 'lobby' && (
            <button
              type="button"
              className="btn-ghost-sm"
              onClick={() => {
                onlineRoom.disconnect();
                setRoomCode('');
                resetRoundVisuals();
                setPhase('lobby');
              }}
            >
              <RotateCcw size={14} /> Lobi
            </button>
          )}
        </div>
      </header>

      {/* MAIN HARMAN 118 16:9 STAGE + CLEAN UNDER-FRAME CONSOLE */}
      <main className="harman-main-shell">
        <section className="mantra-video-stage" aria-label="Harman 3-2-1 Stüdyo Kadrajı">
          <div className="mantra-split-grid">
            <StudioCharacterFrame
              side="erman"
              score={ermanScore}
              expression={ermanExpr}
              assets={assets}
              revealedClub={clubsRevealed ? ermanClub : null}
              isLocked={
                phase === 'pick-htalks' ||
                (phase === 'ready-countdown' && Boolean(ermanClub)) ||
                (phase === 'online-pick' &&
                  ((mySide === 'erman' && Boolean(ermanClub)) ||
                    (mySide === 'htalks' && opponentLocked)))
              }
              isActiveTurn={
                phase === 'pick-erman' ||
                (phase === 'online-pick' && mySide === 'erman' && !ermanClub) ||
                buzzingSide === 'erman'
              }
              canBuzz={
                phase === 'reveal-clash' &&
                (settings.mode !== 'online-2p' || mySide === 'erman')
              }
              soundEnabled={settings.soundEnabled}
              muteReactionAudio={htalksExpr === 'celebrate'}
              reactionBanner={ermanBanner}
              badgeTag={settings.mode === 'online-2p' && mySide === 'erman' ? 'SEN' : null}
              onBuzz={() => handleBuzz('erman')}
            />

            <StudioCharacterFrame
              side="htalks"
              score={htalksScore}
              expression={htalksExpr}
              assets={assets}
              revealedClub={clubsRevealed ? htalksClub : null}
              isLocked={
                (phase === 'ready-countdown' && Boolean(htalksClub)) ||
                (phase === 'online-pick' &&
                  ((mySide === 'htalks' && Boolean(htalksClub)) ||
                    (mySide === 'erman' && opponentLocked)))
              }
              isActiveTurn={
                phase === 'pick-htalks' ||
                (phase === 'online-pick' && mySide === 'htalks' && !htalksClub) ||
                buzzingSide === 'htalks'
              }
              canBuzz={
                phase === 'reveal-clash' &&
                (settings.mode !== 'online-2p' || mySide === 'htalks')
              }
              soundEnabled={settings.soundEnabled}
              muteReactionAudio={ermanExpr === 'celebrate' || (ermanExpr === 'shocked' && htalksExpr === 'shocked')}
              reactionBanner={htalksBanner}
              badgeTag={settings.mode === 'online-2p' && mySide === 'htalks' ? 'SEN' : null}
              onBuzz={() => handleBuzz('htalks')}
            />
          </div>

          {/* Iconic Mantra Bold Yellow Subtitle Spanning the Split Gap */}
          {mantraSubtitle && (
            <div className="mantra-subtitle-bar" key={mantraSubtitle}>
              <span>{mantraSubtitle}</span>
            </div>
          )}
        </section>

        {/* SLEEK UNDER-FRAME DUAL CLUB SEARCH ROW (Directly below Erman & HTalks!) */}
        {showDualInputRow && (
          <section className="dual-club-input-row">
            <InlineClubInput
              side="erman"
              label={
                settings.mode === 'online-2p' && mySide === 'erman'
                  ? '🟡 SENİN KULÜBÜN (ERMAN)'
                  : '🟡 ERMAN YAŞAR — KULÜP'
              }
              enableWikidataLive={settings.enableWikidataLive}
              autoFocus={
                phase === 'pick-erman' ||
                (phase === 'online-pick' && mySide === 'erman') ||
                phase === 'live-pick-clubs'
              }
              lockedClub={
                phase === 'online-pick' && mySide === 'htalks'
                  ? opponentLocked
                    ? ({ id: 'hidden', name: 'Kilitli', shortName: '?', country: '', colors: ['#000', '#000'], aliases: [] } as Club)
                    : null
                  : ermanClub
              }
              hideLockedName={phase !== 'live-pick-clubs'}
              disabled={
                (phase === 'online-pick' && mySide !== 'erman') ||
                phase === 'pick-htalks'
              }
              statusNote={
                phase === 'online-pick'
                  ? '⏳ Erman Yaşar takımını seçiyor...'
                  : 'Kilitlendi 🔒'
              }
              onSelect={
                phase === 'online-pick'
                  ? handleOnlineMyClubPick
                  : phase === 'live-pick-clubs'
                  ? handleLiveErmanPick
                  : handleErmanSecretPick
              }
            />

            <InlineClubInput
              side="htalks"
              label={
                settings.mode === 'online-2p' && mySide === 'htalks'
                  ? '🔴 SENİN KULÜBÜN (HTALKS)'
                  : '🔴 HTALKS — KULÜP'
              }
              enableWikidataLive={settings.enableWikidataLive}
              autoFocus={
                phase === 'pick-htalks' ||
                (phase === 'online-pick' && mySide === 'htalks')
              }
              excludedClubId={phase === 'pick-htalks' || phase === 'live-pick-clubs' ? ermanClub?.id : undefined}
              lockedClub={
                phase === 'online-pick' && mySide === 'erman'
                  ? opponentLocked
                    ? ({ id: 'hidden', name: 'Kilitli', shortName: '?', country: '', colors: ['#000', '#000'], aliases: [] } as Club)
                    : null
                  : htalksClub
              }
              hideLockedName={phase !== 'live-pick-clubs'}
              disabled={
                (phase === 'online-pick' && mySide !== 'htalks') ||
                phase === 'pick-erman'
              }
              statusNote={
                phase === 'online-pick'
                  ? '⏳ HTalks takımını seçiyor...'
                  : 'Önce Erman seçiyor...'
              }
              onSelect={
                phase === 'online-pick'
                  ? handleOnlineMyClubPick
                  : phase === 'live-pick-clubs'
                  ? handleLiveHtalksPick
                  : handleHtalksSecretPick
              }
            />
          </section>
        )}

        {/* COMPACT ACTION CONSOLE */}
        <section className="console-dock">
          {phase === 'lobby' && (
            <div className="lobby-card">
              {/* Mode Tabs */}
              <div className="mode-pill-tabs">
                <button
                  type="button"
                  className={`mode-tab ${settings.mode === 'online-2p' ? 'active' : ''}`}
                  onClick={() => setSettings((s) => ({ ...s, mode: 'online-2p' }))}
                >
                  <Wifi size={15} /> Online Kapışma (Linkle 2 Kişi)
                </button>
                <button
                  type="button"
                  className={`mode-tab ${settings.mode === 'secret-2p' ? 'active' : ''}`}
                  onClick={() => setSettings((s) => ({ ...s, mode: 'secret-2p' }))}
                >
                  <Users size={15} /> Aynı Cihaz (Gizli)
                </button>
                <button
                  type="button"
                  className={`mode-tab ${settings.mode === 'live-studio' ? 'active' : ''}`}
                  onClick={() => setSettings((s) => ({ ...s, mode: 'live-studio' }))}
                >
                  <Mic size={15} /> Canlı Stüdyo (Sesli)
                </button>
                <button
                  type="button"
                  className={`mode-tab ${settings.mode === 'solo-random' ? 'active' : ''}`}
                  onClick={() => setSettings((s) => ({ ...s, mode: 'solo-random' }))}
                >
                  <Sparkles size={15} /> Tek Kişilik
                </button>
              </div>

              {/* Action Row based on selected mode */}
              {settings.mode === 'online-2p' ? (
                <div className="online-lobby-grid">
                  <div className="online-create-box">
                    <strong>Yeni Oda Kur (Erman Yaşar Ol)</strong>
                    <span>Linki arkadaşına at — ikiniz de kendi ekranınızdan gizlice takım seçin!</span>
                    <button type="button" className="btn-hero" onClick={handleCreateOnlineRoom}>
                      <Link2 size={19} /> ODA KUR & LİNK AL
                    </button>
                  </div>

                  <form className="online-join-box" onSubmit={handleJoinOnlineRoom}>
                    <strong>Odaya Katıl (HTalks Ol)</strong>
                    <span>Arkadaşının gönderdiği 4 haneli kodu gir:</span>
                    <div className="join-input-row">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={joinCodeInput}
                        onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="Örn: 4829"
                      />
                      <button
                        type="submit"
                        className="btn-primary"
                        disabled={joinCodeInput.length < 4}
                      >
                        Katıl
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="lobby-top-row">
                  <div>
                    <h2 className="lobby-title-sm">
                      {settings.mode === 'secret-2p'
                        ? 'Aynı Cihazda 2 Kişilik Kapışma'
                        : settings.mode === 'live-studio'
                        ? 'Yan Yana Sesli 3-2-1 Stüdyo'
                        : 'Tek Kişilik Hızlı Harman Turu'}
                    </h2>
                    <p className="lobby-desc">
                      {settings.mode === 'secret-2p'
                        ? 'Sol kutudan Erman, sağ kutudan HTalks gizlice takımını seçer — 3-2-1 bitince armalar patlar!'
                        : settings.mode === 'live-studio'
                        ? 'Önce 3-2-1 sayılır, ağızdan söylediğiniz iki takımı alttaki kutulara girip kapışırsınız.'
                        : 'Erman ve HTalks rastgele iki kulüp açar, ortak futbolcuyu süre dolmadan sen bulursun.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-hero lobby-start-btn"
                    onClick={startLocalMatch}
                  >
                    <Play size={19} fill="currentColor" /> YAYINI BAŞLAT
                  </button>
                </div>
              )}

              {/* Compact Bottom Settings Strip */}
              <div className="lobby-compact-bar">
                <div className="chip-row">
                  <span className="setting-label">TUR:</span>
                  {[3, 5, 7].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`chip-btn ${settings.totalRounds === n ? 'active' : ''}`}
                      onClick={() => setSettings((s) => ({ ...s, totalRounds: n }))}
                    >
                      {n}
                    </button>
                  ))}
                </div>

                <div className="chip-row">
                  <span className="setting-label">SÜRE:</span>
                  {[
                    { val: 20, label: '20sn' },
                    { val: 30, label: '30sn' },
                    { val: 0, label: 'Sınırsız' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      className={`chip-btn ${settings.timerSeconds === opt.val ? 'active' : ''}`}
                      onClick={() => setSettings((s) => ({ ...s, timerSeconds: opt.val }))}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <label className="inline-wd-check">
                  <input
                    type="checkbox"
                    checked={settings.enableWikidataLive}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, enableWikidataLive: e.target.checked }))
                    }
                  />
                  <Globe size={14} />
                  <span>Sınırsız Dünya Arşivi (Wikidata)</span>
                </label>
              </div>
            </div>
          )}

          {/* ONLINE WAITING ROOM */}
          {phase === 'online-waiting' && (
            <div className="online-wait-card">
              {mySide === 'erman' ? (
                <>
                  <div className="wait-left">
                    <span className="wait-badge">
                      <Loader2 size={14} className="spin-icon" /> {connNote || 'HTalks bekleniyor...'}
                    </span>
                    <h2>
                      ODA KODU: <span className="room-code-big">{roomCode || '....'}</span>
                    </h2>
                    <p>
                      Davet linkini arkadaşına (WhatsApp / X DM) at — linke tıkladığı an oyun iki
                      ekranda aynı anda başlar!
                    </p>
                  </div>
                  <div className="wait-actions">
                    <button
                      type="button"
                      className="btn-hero"
                      onClick={handleCopyInviteLink}
                      disabled={!roomCode}
                    >
                      {copiedInvite ? <Check size={19} /> : <Copy size={19} />}
                      {copiedInvite ? 'LİNK KOPYALANDI!' : 'DAVET LİNKİNİ KOPYALA'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="wait-left">
                  <span className="wait-badge">
                    <Loader2 size={14} className="spin-icon" /> {connNote || `Oda ${roomCode} bağlantısı kuruluyor...`}
                  </span>
                  <h2>ERMAN YAŞAR'A BAĞLANIYOR...</h2>
                  <p>Bağlantı kurulduğu an 1. Tur otomatik başlayacak.</p>
                </div>
              )}
            </div>
          )}

          {/* READY FOR 3-2-1 */}
          {phase === 'ready-countdown' && (
            <div className="ready-card">
              <div className="ready-text">
                <h2>
                  {settings.mode === 'live-studio'
                    ? '3. KİŞİ HAZIR! TAKIMLARI KAFANDA TUT'
                    : 'İKİ TAKIM DA KİLİTLENDİ 🔒'}
                </h2>
                <p>
                  {settings.mode === 'live-studio'
                    ? '"SÖYLE!" dediğinde ikiniz de takımlarınızı aynı anda sesli söyleyin.'
                    : 'Geri sayım bitince armalar kadrajlara patlayacak — ilk bulan kendi kadrajına veya [A] / [L] tuşuna bassın!'}
                </p>
              </div>
              <button
                type="button"
                className="btn-hero pulse-hero"
                onClick={() => setPhase('countdown')}
              >
                <Flame size={21} /> 3 — 2 — 1 BAŞLAT!
              </button>
            </div>
          )}

          {/* CLASH & BUZZER ANSWER */}
          {(phase === 'reveal-clash' || phase === 'buzzer-answer') && ermanClub && htalksClub && (
            <div className="clash-console">
              <div className="clash-status-bar">
                <div className="clash-matchup-inline">
                  <strong>{ermanClub.name}</strong>
                  <span className="inline-x">×</span>
                  <strong>{htalksClub.name}</strong>
                </div>

                <div className="archive-status-pill">
                  {loadingWdCommon ? (
                    <>
                      <Loader2 size={13} className="spin-icon" />
                      <span>Dünya arşivi taranıyor...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={13} />
                      <span>
                        {allCommonPlayers.length > 0
                          ? `En az ${allCommonPlayers.length} ortak oyuncu bulundu`
                          : 'Canlı doğrulama hazır (Sınır yok)'}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {phase === 'reveal-clash' ? (
                <div className="buzzer-prompt-box">
                  <p>
                    {settings.mode === 'online-2p' ? (
                      <>
                        Ortak futbolcuyu bulduysan <strong>yukarıdaki kendi kadrajına tıkla</strong>{' '}
                        veya <kbd className="key-inline">SPACE</kbd> tuşuna bas!
                      </>
                    ) : (
                      <>
                        İlk bulan <strong>yukarıdaki kendi kadrajına tıklasın</strong> ya da{' '}
                        <kbd className="key-inline">A</kbd> (Erman) /{' '}
                        <kbd className="key-inline">L</kbd> (HTalks) bassın!
                      </>
                    )}
                  </p>
                  {feedbackError && (
                    <div className="answer-error-box">
                      <span>❌ {feedbackError}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={handlePassRound}
                  >
                    <HelpCircle size={15} /> Kimse Bulamadı — Pas Geç & Cevapları Gör
                  </button>
                </div>
              ) : canITypeAnswer ? (
                <div className={`answer-panel active-${buzzingSide}`}>
                  <div className="answer-panel-head">
                    <span className="answer-who-badge">
                      {settings.mode === 'solo-random'
                        ? '⚡ ORTAK FUTBOLCUYU YAZ'
                        : buzzingSide === 'erman'
                        ? '🟡 ERMAN YAŞAR CEVAPLIYOR!'
                        : '🔴 HTALKS CEVAPLIYOR!'}
                    </span>
                    {settings.mode !== 'solo-random' && (
                      <button
                        type="button"
                        className="btn-text-xs"
                        onClick={() => {
                          setBuzzingSide(null);
                          setPhase('reveal-clash');
                          if (settings.mode === 'online-2p') {
                            onlineRoom.send({ type: 'BUZZ_CANCEL', side: mySide });
                          }
                        }}
                      >
                        Vazgeç
                      </button>
                    )}
                  </div>

                  <form className="answer-form" onSubmit={handleSubmitGuess}>
                    <input
                      ref={answerInputRef}
                      type="text"
                      value={guessInput}
                      onChange={(e) => setGuessInput(e.target.value)}
                      placeholder="Futbolcu adı yaz (ör. Sneijder, Drogba, Demba Ba...)"
                      autoFocus
                      disabled={validating}
                    />
                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={validating || guessInput.trim().length < 3}
                    >
                      {validating ? (
                        <>
                          <Loader2 size={16} className="spin-icon" /> Kontrol...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={16} /> Gönder
                        </>
                      )}
                    </button>
                  </form>

                  {autocompleteList.length > 0 && (
                    <div className="autocomplete-row">
                      {autocompleteList.map((name) => (
                        <button
                          key={name}
                          type="button"
                          className="autocomplete-chip"
                          onClick={() => handleSubmitGuess(undefined, name)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}

                  {feedbackError && (
                    <div className="answer-error-box">
                      <span>❌ {feedbackError}</span>
                      <button
                        type="button"
                        className="btn-referee-sm"
                        onClick={handleRefereeApprove}
                      >
                        <ShieldCheck size={14} /> 3. Kişi Onayıyla Kabul Et
                      </button>
                    </div>
                  )}

                  <div className="answer-footer-actions">
                    <button
                      type="button"
                      className="btn-ghost-sm"
                      onClick={handleRefereeApprove}
                      disabled={!guessInput.trim() && !lastSubmittedGuess}
                    >
                      <ShieldCheck size={14} /> 3. Kişi (Hakem) Onayla
                    </button>
                    <button
                      type="button"
                      className="btn-ghost-sm"
                      onClick={handlePassRound}
                    >
                      <SkipForward size={14} /> Pas / Cevapları Gör
                    </button>
                  </div>
                </div>
              ) : (
                <div className="opponent-answering-box">
                  <Loader2 size={18} className="spin-icon" />
                  <span>
                    <strong>{buzzingSide === 'erman' ? 'Erman Yaşar' : 'HTalks'}</strong> buzzer'a
                    bastı ve ortak futbolcuyu yazıyor...
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ROUND RESULT */}
          {phase === 'round-result' && roundOutcome && ermanClub && htalksClub && (
            <div className={`result-card outcome-${roundOutcome.winner}`}>
              <div className="result-top-flex">
                <div className="result-left-meta">
                  <div className="result-badge">
                    <Award size={16} />
                    {roundOutcome.winner === 'erman'
                      ? "PUAN ERMAN YAŞAR'A!"
                      : roundOutcome.winner === 'htalks'
                      ? "PUAN HTALKS'A!"
                      : 'BU TUR PAS GEÇİLDİ'}
                  </div>

                  {roundOutcome.playerName ? (
                    <h2 className="result-player-name">{roundOutcome.playerName}</h2>
                  ) : (
                    <p className="result-draw-text">
                      <strong>{ermanClub.name}</strong> × <strong>{htalksClub.name}</strong>{' '}
                      eşleşmesinde puan çıkmadı.
                    </p>
                  )}

                  {roundOutcome.playerName && (
                    <div className="result-spells-row">
                      <div className="spell-chip">
                        <ClubBadge club={ermanClub} size="sm" loadOfficialCrest />
                        <span>
                          <strong>{ermanClub.name}</strong>
                          {roundOutcome.ermanSpell && <small>{roundOutcome.ermanSpell}</small>}
                        </span>
                      </div>
                      <span className="spell-x">×</span>
                      <div className="spell-chip">
                        <ClubBadge club={htalksClub} size="sm" loadOfficialCrest />
                        <span>
                          <strong>{htalksClub.name}</strong>
                          {roundOutcome.htalksSpell && <small>{roundOutcome.htalksSpell}</small>}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {settings.mode === 'online-2p' && mySide === 'htalks' ? (
                  <div className="guest-wait-next">
                    <Loader2 size={15} className="spin-icon" /> Erman sonraki turu başlatıyor...
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-hero result-next-btn"
                    onClick={handleNextStep}
                  >
                    {currentRound >= settings.totalRounds ? (
                      <>
                        <Flame size={19} /> SKOR KARTINI AÇ
                      </>
                    ) : (
                      <>
                        <Play size={19} fill="currentColor" /> SONRAKİ TUR ({currentRound + 1}/
                        {settings.totalRounds})
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="common-reveal-box">
                <div className="common-reveal-head">
                  BU İKİ TAKIMDA OYNAYAN ORTAK İSİMLER ({allCommonPlayers.length})
                </div>
                {allCommonPlayers.length > 0 ? (
                  <div className="common-chips">
                    {allCommonPlayers.slice(0, 16).map((p) => (
                      <span
                        key={p.id}
                        className={`common-chip ${
                          p.name === roundOutcome.playerName ? 'is-winner-pick' : ''
                        }`}
                      >
                        {p.name}
                      </span>
                    ))}
                    {allCommonPlayers.length > 16 && (
                      <span className="common-chip more-chip">
                        +{allCommonPlayers.length - 16} futbolcu daha
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="no-common-note">
                    Yerel ve Wikidata arşivinde bu iki kulüp için kayıtlı ortak oyuncu bulunamadı — temiz pas!
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* 3-2-1 Full-Screen Harman Edit Overlay */}
      <CountdownOverlay
        visible={phase === 'countdown'}
        modeLabel={modeLabel}
        assets={assets}
        onComplete={handleCountdownDone}
      />

      {/* Reji Media & Framing Modal */}
      <RejiModal
        open={rejiOpen}
        assets={assets}
        onUpdate={handleUpdateAssets}
        onClose={() => setRejiOpen(false)}
      />

      {/* Match Over & Twitter Share Card Modal */}
      <MatchSummaryModal
        open={phase === 'match-over'}
        ermanScore={ermanScore}
        htalksScore={htalksScore}
        rounds={roundsHistory}
        assets={assets}
        onRematch={handleRematch}
        onBackToLobby={() => {
          onlineRoom.disconnect();
          setRoomCode('');
          resetRoundVisuals();
          setPhase('lobby');
        }}
      />
    </div>
  );
}

export default App;
