// modular webrtc networking layer for pong'o (peerjs signaling behind swappable interface)
(function () {
  const PROTOCOL_VERSION = 4;
  const ROOM_PREFIX = "pongo-v1-";
  const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const FAST_CHANNEL_ID = 3;
  const ICE_SERVERS = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  function generateRoomCode() {
    let out = "";
    for (let i = 0; i < 4; i += 1) {
      out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return out;
  }

  function normalizeRoomCode(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 4);
  }

  class PongoNetClient {
    constructor(handlers = {}) {
      this.handlers = handlers;
      this.mode = "offline"; // offline | host | guest
      this.roomCode = "";
      this.peer = null;
      this.peers = new Map(); // peerId -> { conn, fast, slotId, rttMs, ready }
      this.hostEntry = null;
      this.mySlotId = null;
      this.simLatencyMs = 0;
      this.pingTimer = null;
      this.rxFastCount = 0;
      this.txFastCount = 0;
      this._seq = 1;
    }

    setSimulatedLatency(ms) {
      this.simLatencyMs = Math.max(0, Math.min(300, Number(ms) || 0));
    }

    _deliverWithLatency(fn) {
      if (this.simLatencyMs > 0) {
        setTimeout(fn, this.simLatencyMs);
      } else {
        fn();
      }
    }

    _emitStatus(text, isError = false) {
      this.handlers.onStatus?.(text, isError);
    }

    _ensurePeerJS() {
      if (typeof window === "undefined" || !window.Peer) {
        this._emitStatus("PeerJS CDN failed to load. Check internet connection.", true);
        return false;
      }
      return true;
    }

    _attachFastChannel(entry, label = "fast") {
      const pc = entry.conn?.peerConnection;
      if (!pc || typeof pc.createDataChannel !== "function") return;
      try {
        const dc = pc.createDataChannel(label, {
          negotiated: true,
          id: FAST_CHANNEL_ID,
          ordered: false,
          maxRetransmits: 0,
        });
        entry.fast = dc;
        dc.onmessage = (ev) => {
          let msg;
          try {
            msg = JSON.parse(ev.data);
          } catch {
            return;
          }
          this._deliverWithLatency(() => {
            this.rxFastCount += 1;
            if (this.mode === "host") {
              this.handlers.onGuestFast?.(entry, msg);
            } else if (this.mode === "guest") {
              this.handlers.onHostFast?.(msg);
            }
          });
        };
        dc.onerror = () => {};
      } catch {
        // fallback cleanly to reliable channel if browser rejects negotiated dc
        entry.fast = null;
      }
    }

    _sendOn(channel, obj, reliableFallbackConn) {
      const raw = typeof obj === "string" ? obj : JSON.stringify(obj);
      const sendNow = () => {
        if (channel && channel.readyState === "open") {
          try {
            channel.send(raw);
            this.txFastCount += 1;
            return true;
          } catch {
            return false;
          }
        }
        if (reliableFallbackConn && reliableFallbackConn.open) {
          try {
            reliableFallbackConn.send(raw);
            this.txFastCount += 1;
            return true;
          } catch {
            return false;
          }
        }
        return false;
      };
      if (this.simLatencyMs > 0) {
        setTimeout(sendNow, this.simLatencyMs);
      } else {
        sendNow();
      }
    }

    _sendReliableOn(entry, obj) {
      if (!entry || !entry.conn || !entry.conn.open) return;
      const raw = typeof obj === "string" ? obj : JSON.stringify(obj);
      try {
        entry.conn.send(raw);
      } catch {}
    }

    hostRoom() {
      if (!this._ensurePeerJS()) return;
      this.leaveRoom(true);
      this.mode = "host";
      this.mySlotId = "p1";
      const code = generateRoomCode();
      this.roomCode = code;
      this._emitStatus(`Creating room ${code}...`);

      const peer = new window.Peer(ROOM_PREFIX + code, {
        config: { iceServers: ICE_SERVERS },
      });
      this.peer = peer;

      peer.on("open", () => {
        this._emitStatus(`Hosting room ${code} (waiting for friends)`);
        this.handlers.onHostOpen?.(code);
        this._startPingLoop();
      });

      peer.on("connection", (conn) => {
        const entry = {
          peerId: conn.peer,
          conn,
          fast: null,
          slotId: null,
          rttMs: 0,
          ready: false,
        };
        this.peers.set(conn.peer, entry);

        conn.on("open", () => {
          this._attachFastChannel(entry, "fast");
        });

        conn.on("data", (data) => {
          let msg = data;
          if (typeof data === "string") {
            try {
              msg = JSON.parse(data);
            } catch {
              return;
            }
          }
          if (!msg || typeof msg !== "object") return;

          if (msg.t === "hello") {
            if (msg.v !== PROTOCOL_VERSION) {
              this._sendReliableOn(entry, {
                t: "reject",
                reason: `Version mismatch (host v${PROTOCOL_VERSION}, you v${msg.v || "?"}). Hard-refresh with Ctrl+F5.`,
              });
              setTimeout(() => conn.close(), 120);
              return;
            }
            const assigned = this.handlers.onGuestJoined?.(entry);
            if (!assigned) {
              this._sendReliableOn(entry, { t: "reject", reason: "Room is full (max 4 players)." });
              setTimeout(() => conn.close(), 120);
              return;
            }
            entry.slotId = assigned;
            entry.ready = true;
            this._sendReliableOn(entry, { t: "welcome", v: PROTOCOL_VERSION, slotId: assigned, roomCode: this.roomCode });
            this.handlers.onPeerListChanged?.(this.getConnectedSlots());
            this._emitStatus(`Room ${this.roomCode} · ${this.peers.size + 1}/4 connected`);
            return;
          }

          if (msg.t === "pong") {
            entry.rttMs = Math.max(0, Math.round(performance.now() - msg.ts));
            this.handlers.onRttUpdate?.(entry.slotId, entry.rttMs);
            const rttMap = {};
            this.peers.forEach((p) => { if (p.slotId) rttMap[p.slotId] = p.rttMs || 0; });
            this.broadcastReliable({ t: "rtts", map: rttMap });
            return;
          }

          if (!entry.ready) return;
          if (msg.t === "in") {
            this.rxFastCount += 1;
            this.handlers.onGuestFast?.(entry, msg);
            return;
          }
          this.handlers.onGuestReliable?.(entry, msg);
        });

        const cleanup = () => {
          const hadSlot = entry.slotId;
          this.peers.delete(conn.peer);
          if (entry.fast) {
            try { entry.fast.close(); } catch {}
          }
          if (hadSlot) {
            this.handlers.onGuestLeft?.(hadSlot);
            this.handlers.onPeerListChanged?.(this.getConnectedSlots());
          }
          if (this.mode === "host") {
            this._emitStatus(`Room ${this.roomCode} · ${this.peers.size + 1}/4 connected`);
          }
        };
        conn.on("close", cleanup);
        conn.on("error", cleanup);
      });

      peer.on("error", (err) => {
        if (err && err.type === "unavailable-id") {
          // collision: retry with fresh 4-char code
          this.hostRoom();
          return;
        }
        this._emitStatus(`Network error: ${err?.type || err?.message || "unknown"}`, true);
      });
    }

    joinRoom(rawCode) {
      if (!this._ensurePeerJS()) return;
      const code = normalizeRoomCode(rawCode);
      if (code.length !== 4) {
        this._emitStatus("Enter a 4-character room code.", true);
        return;
      }
      this.leaveRoom(true);
      this.mode = "guest";
      this.roomCode = code;
      this._emitStatus(`Connecting to room ${code}...`);

      const peer = new window.Peer(undefined, {
        config: { iceServers: ICE_SERVERS },
      });
      this.peer = peer;

      peer.on("open", () => {
        const conn = peer.connect(ROOM_PREFIX + code, { reliable: true });
        const entry = { peerId: conn.peer, conn, fast: null, slotId: "p1", rttMs: 0, ready: false };
        this.hostEntry = entry;

        conn.on("open", () => {
          this._attachFastChannel(entry, "fast");
          this._sendReliableOn(entry, { t: "hello", v: PROTOCOL_VERSION });
        });

        conn.on("data", (data) => {
          let msg = data;
          if (typeof data === "string") {
            try {
              msg = JSON.parse(data);
            } catch {
              return;
            }
          }
          if (!msg || typeof msg !== "object") return;

          if (msg.t === "reject") {
            this._emitStatus(msg.reason || "Connection rejected by host.", true);
            this.leaveRoom(true);
            this.handlers.onDisconnected?.(msg.reason);
            return;
          }
          if (msg.t === "welcome") {
            entry.ready = true;
            this.mySlotId = msg.slotId;
            this._emitStatus(`Joined ${code} as ${msg.slotId.toUpperCase()}`);
            this.handlers.onJoinedRoom?.(msg.slotId, code);
            return;
          }
          if (msg.t === "ping") {
            this._sendReliableOn(entry, { t: "pong", ts: msg.ts });
            return;
          }
          if (!entry.ready) return;
          if (msg.t === "s") {
            this.rxFastCount += 1;
            this.handlers.onHostFast?.(msg);
            return;
          }
          this.handlers.onHostReliable?.(msg);
        });

        const onLost = () => {
          if (this.mode !== "guest") return;
          this._emitStatus("Disconnected from host.", true);
          this.leaveRoom(true);
          this.handlers.onDisconnected?.("Host disconnected.");
        };
        conn.on("close", onLost);
        conn.on("error", onLost);
      });

      peer.on("error", (err) => {
        const msg =
          err?.type === "peer-unavailable"
            ? `Room ${code} not found. Check code or host status.`
            : `Connection error: ${err?.type || err?.message || "unknown"}`;
        this._emitStatus(msg, true);
        this.leaveRoom(true);
        this.handlers.onDisconnected?.(msg);
      });
    }

    _startPingLoop() {
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (this.mode !== "host") return;
        const ts = performance.now();
        this.peers.forEach((entry) => {
          if (entry.ready) this._sendReliableOn(entry, { t: "ping", ts });
        });
      }, 1500);
    }

    getConnectedSlots() {
      const map = { p1: this.mode === "host" ? "host" : null };
      this.peers.forEach((entry) => {
        if (entry.slotId) map[entry.slotId] = entry.rttMs || 0;
      });
      return map;
    }

    broadcastFast(obj) {
      if (this.mode !== "host" || this.peers.size === 0) return;
      const raw = JSON.stringify(obj);
      this.peers.forEach((entry) => {
        if (entry.ready) this._sendOn(entry.fast, raw, entry.conn);
      });
    }

    broadcastReliable(obj) {
      if (this.mode !== "host" || this.peers.size === 0) return;
      const raw = JSON.stringify(obj);
      this.peers.forEach((entry) => {
        if (entry.ready && entry.conn?.open) {
          try { entry.conn.send(raw); } catch {}
        }
      });
    }

    sendToHostFast(obj) {
      if (this.mode !== "guest" || !this.hostEntry?.ready) return;
      this._sendOn(this.hostEntry.fast, obj, this.hostEntry.conn);
    }

    sendToHostReliable(obj) {
      if (this.mode !== "guest" || !this.hostEntry?.ready) return;
      this._sendReliableOn(this.hostEntry, obj);
    }

    leaveRoom(silent = false) {
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      this.peers.forEach((entry) => {
        try { entry.fast?.close(); } catch {}
        try { entry.conn?.close(); } catch {}
      });
      this.peers.clear();
      if (this.hostEntry) {
        try { this.hostEntry.fast?.close(); } catch {}
        try { this.hostEntry.conn?.close(); } catch {}
        this.hostEntry = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch {}
        this.peer = null;
      }
      this.mode = "offline";
      this.roomCode = "";
      this.mySlotId = null;
      if (!silent) {
        this._emitStatus("Offline (local play)");
        this.handlers.onDisconnected?.();
      }
    }
  }

  window.PongoNet = {
    PROTOCOL_VERSION,
    PongoNetClient,
    normalizeRoomCode,
    generateRoomCode,
  };
})();
