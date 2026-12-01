import { Club, MatchSettings, PlayerSide, RoundRecord } from '../types/game';

export type RoomMessage =
  | { type: 'GUEST_READY' }
  | { type: 'MATCH_START'; settings: MatchSettings; roundNumber: number }
  | { type: 'CLUB_PICK'; side: PlayerSide; club: Club }
  | { type: 'OPPONENT_LOCKED'; side: PlayerSide }
  | { type: 'START_COUNTDOWN'; ermanClub: Club; htalksClub: Club; roundNumber: number }
  | { type: 'BUZZ_REQUEST'; side: PlayerSide }
  | { type: 'BUZZ_GRANTED'; side: PlayerSide }
  | { type: 'BUZZ_CANCEL'; side: PlayerSide }
  | { type: 'GUESS_SUBMIT'; side: PlayerSide; guess: string }
  | { type: 'SPEAK_GUESS'; side: PlayerSide; text: string }
  | { type: 'GUESS_WRONG'; side: PlayerSide; reason: string }
  | { type: 'PASS_ROUND' }
  | { type: 'REFEREE_APPROVE'; side: PlayerSide; playerName: string }
  | {
      type: 'ROUND_RESULT';
      record: RoundRecord;
      ermanScore: number;
      htalksScore: number;
    }
  | { type: 'NEXT_ROUND'; roundNumber: number }
  | { type: 'MATCH_OVER' }
  | { type: 'REMATCH'; settings: MatchSettings };

interface PeerDataConnection {
  open: boolean;
  send: (data: unknown) => void;
  close: () => void;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
}

interface PeerInstance {
  id: string;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
  connect: (id: string, opts?: Record<string, unknown>) => PeerDataConnection;
  destroy: () => void;
}

declare global {
  interface Window {
    Peer?: new (id?: string, options?: Record<string, unknown>) => PeerInstance;
  }
}

export type ConnectionState = 'idle' | 'connecting' | 'waiting' | 'connected' | 'error';

export class OnlineRoomClient {
  private peer: PeerInstance | null = null;
  private conn: PeerDataConnection | null = null;
  private bc: BroadcastChannel | null = null;
  private role: PlayerSide = 'erman';
  private roomCode = '';
  private messageHandler: ((msg: RoomMessage) => void) | null = null;
  private stateHandler: ((state: ConnectionState, info?: string) => void) | null = null;

  public onMessage(cb: (msg: RoomMessage) => void) {
    this.messageHandler = cb;
  }

  public onState(cb: (state: ConnectionState, info?: string) => void) {
    this.stateHandler = cb;
  }

  private emitState(state: ConnectionState, info?: string) {
    this.stateHandler?.(state, info);
  }

  private setupBroadcastChannel(code: string) {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.bc?.close();
      const bc = new BroadcastChannel(`harman321_room_${code}`);
      bc.onmessage = (ev) => {
        const payload = ev.data as { sender?: PlayerSide; msg?: RoomMessage };
        if (!payload || payload.sender === this.role || !payload.msg) return;
        if (payload.msg.type === 'GUEST_READY' && this.role === 'erman') {
          this.emitState('connected', 'Rakip bağlandı!');
        }
        this.messageHandler?.(payload.msg);
      };
      this.bc = bc;
    } catch {
      // ignore
    }
  }

  private async waitForPeerScript(): Promise<boolean> {
    for (let i = 0; i < 20; i++) {
      if (typeof window !== 'undefined' && window.Peer) return true;
      await new Promise((r) => setTimeout(r, 150));
    }
    return false;
  }

  public async createRoom(): Promise<string> {
    this.disconnect();
    this.role = 'erman';
    const code = String(Math.floor(1000 + Math.random() * 9000));
    this.roomCode = code;
    this.emitState('connecting', 'Oda kuruluyor...');

    // Also open BroadcastChannel for instant 2-tab local testing
    this.setupBroadcastChannel(code);

    const hasPeer = await this.waitForPeerScript();
    if (!hasPeer || !window.Peer) {
      this.emitState('waiting', `Oda ${code} hazır (yerel/sekme modu)`);
      return code;
    }

    return new Promise((resolve) => {
      const peerId = `harman321-room-${code}`;
      const peer = new window.Peer!(peerId, {
        debug: 0,
      });
      this.peer = peer;

      const fallbackTimer = window.setTimeout(() => {
        this.emitState('waiting', `Oda ${code} hazır — linki arkadaşına at!`);
        resolve(code);
      }, 3500);

      peer.on('open', () => {
        window.clearTimeout(fallbackTimer);
        this.emitState('waiting', `Oda ${code} açık — HTalks bekleniyor...`);
        resolve(code);
      });

      peer.on('connection', (incoming: unknown) => {
        const dataConn = incoming as PeerDataConnection;
        this.conn = dataConn;
        dataConn.on('open', () => {
          this.emitState('connected', 'HTalks bağlandı!');
        });
        dataConn.on('data', (raw: unknown) => {
          this.messageHandler?.(raw as RoomMessage);
        });
        dataConn.on('close', () => {
          this.emitState('waiting', 'HTalks ayrıldı, yeniden bağlanması bekleniyor...');
        });
      });

      peer.on('error', () => {
        window.clearTimeout(fallbackTimer);
        // Keep BroadcastChannel alive even if cloud signaling fails
        this.emitState('waiting', `Oda ${code} hazır (yerel mod)`);
        resolve(code);
      });
    });
  }

  public async joinRoom(rawCode: string): Promise<boolean> {
    this.disconnect();
    this.role = 'htalks';
    const code = rawCode.replace(/\D/g, '').slice(0, 6);
    if (code.length < 4) {
      this.emitState('error', '4 haneli oda kodunu gir.');
      return false;
    }
    this.roomCode = code;
    this.emitState('connecting', `Oda ${code} aranıyor...`);

    // Enable same-browser instant tab join via BroadcastChannel
    this.setupBroadcastChannel(code);
    if (this.bc) {
      this.bc.postMessage({ sender: this.role, msg: { type: 'GUEST_READY' } });
    }

    const hasPeer = await this.waitForPeerScript();
    if (!hasPeer || !window.Peer) {
      this.emitState('connected', `Oda ${code} (yerel mod)`);
      return true;
    }

    return new Promise((resolve) => {
      const peer = new window.Peer!(undefined, { debug: 0 });
      this.peer = peer;
      let settled = false;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.emitState('connected', `Oda ${code} bağlandı`);
          resolve(true);
        }
      }, 4500);

      peer.on('open', () => {
        const targetId = `harman321-room-${code}`;
        const conn = peer.connect(targetId, { reliable: true });
        this.conn = conn;

        conn.on('open', () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            this.emitState('connected', 'Erman Yaşar ile bağlantı kuruldu!');
            conn.send({ type: 'GUEST_READY' } satisfies RoomMessage);
            resolve(true);
          }
        });

        conn.on('data', (raw: unknown) => {
          this.messageHandler?.(raw as RoomMessage);
        });

        conn.on('close', () => {
          this.emitState('error', 'Oda bağlantısı koptu.');
        });
      });

      peer.on('error', () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          // Fallback to BroadcastChannel if testing locally
          this.emitState('connected', `Oda ${code} (yerel mod)`);
          resolve(true);
        }
      });
    });
  }

  public send(msg: RoomMessage) {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(msg);
        return;
      } catch {
        // fall through to BroadcastChannel
      }
    }
    if (this.bc) {
      try {
        this.bc.postMessage({ sender: this.role, msg });
      } catch {
        // ignore
      }
    }
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public disconnect() {
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    try {
      this.bc?.close();
    } catch {
      // ignore
    }
    this.conn = null;
    this.peer = null;
    this.bc = null;
  }
}

export const onlineRoom = new OnlineRoomClient();
