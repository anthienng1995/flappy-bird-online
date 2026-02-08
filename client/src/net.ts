import { Client, Room } from "colyseus.js";

export type NetState = {
  players: Map<string, { x:number; y:number; vy:number; alive:boolean; score:number; started?: boolean }>;
  pipes: Map<string, { x:number; gapY:number }>;
};

export class Net {
  client: Client;
  room: Room | null = null;

  state: NetState = { players: new Map(), pipes: new Map() };

  constructor(public endpoint: string) {
    this.client = new Client(endpoint);
  }

  async join() {
    if (this.room) return this.room;

    this.room = await this.client.joinOrCreate("flappy");
    const room = this.room;

    // helper: sync schema map -> local map (update-in-place)
    const syncPlayers = () => {
      const seen = new Set<string>();
      // @ts-ignore
      room.state.players?.forEach((p: any, id: string) => {
        seen.add(id);
        const cur = this.state.players.get(id);
        if (cur) {
          cur.x = p.x; cur.y = p.y; cur.vy = p.vy;
          cur.alive = p.alive; cur.score = p.score;
          if (p.started !== undefined) cur.started = p.started;
        } else {
          this.state.players.set(id, {
            x: p.x, y: p.y, vy: p.vy, alive: p.alive, score: p.score, started: p.started
          });
        }
      });

      // remove players not in state anymore
      for (const id of Array.from(this.state.players.keys())) {
        if (!seen.has(id)) this.state.players.delete(id);
      }
    };

    const syncPipes = () => {
      const seen = new Set<string>();
      // @ts-ignore
      room.state.pipes?.forEach((pipe: any, id: string) => {
        seen.add(id);
        const cur = this.state.pipes.get(id);
        if (cur) {
          cur.x = pipe.x; cur.gapY = pipe.gapY;
        } else {
          this.state.pipes.set(id, { x: pipe.x, gapY: pipe.gapY });
        }
      });

      // remove old pipes
      for (const id of Array.from(this.state.pipes.keys())) {
        if (!seen.has(id)) this.state.pipes.delete(id);
      }
    };

    // wait first state then sync
    await new Promise<void>((resolve) => room.onStateChange.once(() => resolve()));
    syncPlayers();
    syncPipes();

    // ✅ keep syncing on every patch (this is the most compatible way)
    room.onStateChange(() => {
      syncPlayers();
      syncPipes();
    });

    return room;
  }

  flap() {
    this.room?.send("msg", { type: "FLAP" });
  }

  reset() {
    this.room?.send("msg", { type: "RESET" });
  }

  get myId(): string | null {
    return this.room?.sessionId ?? null;
  }
}
