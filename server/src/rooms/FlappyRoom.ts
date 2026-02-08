import { Room, Client } from "@colyseus/core";
import { Schema, type, MapSchema } from "@colyseus/schema";

class PlayerState extends Schema {
  @type("number") x = 120;
  @type("number") y = 240;
  @type("number") vy = 0;
  @type("boolean") alive = true;
  @type("number") score = 0;

  @type("boolean") started = false;
}

class PipeState extends Schema {
  @type("string") id = "";
  @type("number") x = 800;
  @type("number") gapY = 240;
  @type("boolean") scored = false; // scored for each player? (MVP uses global scoring)
}

class State extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: PipeState }) pipes = new MapSchema<PipeState>();
  @type("number") tick = 0;
}

type ClientMsg =
  | { type: "FLAP" }
  | { type: "RESET" };

export class FlappyRoom extends Room<State> {
  maxClients = 5;

  // Game constants (server-authoritative)
  private readonly GRAVITY = 1200;       // px/s^2
  private readonly FLAP_V = -380;        // px/s
  private readonly GROUND_Y = 460;       // floor line
  private readonly CEIL_Y = 20;

  private readonly PIPE_SPEED = 220;     // px/s
  private readonly PIPE_GAP = 150;       // gap height
  private readonly PIPE_W = 70;          // for collision bounds
  private readonly BIRD_R = 14;          // for collision bounds
  private readonly PIPE_INTERVAL = 1200; // ms
  private readonly PIPE_START_X = 820;

  private nextPipeInMs = 500;
  private pipeSeq = 0;

  onCreate() {
    this.setState(new State());

    this.onMessage("msg", (client, msg: ClientMsg) => {
      if (msg?.type === "FLAP") this.handleFlap(client);
      if (msg?.type === "RESET") this.handleReset(client);
    });

    // 30 FPS server simulation
    this.setSimulationInterval((dtMs) => this.update(dtMs), 1000 / 30);
  }

  onJoin(client: Client) {
    const p = new PlayerState();
    // Spawn slightly spaced in Y (so you can see multiple birds)
    p.y = 200 + (this.state.players.size * 30);
    this.state.players.set(client.sessionId, p);
  }

  onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
  }

  private handleFlap(client: Client) {
    const p = this.state.players.get(client.sessionId);
    if (!p || !p.alive) return;

    p.started = true;
    p.vy = this.FLAP_V;
  }

  private handleReset(client: Client) {
    const p = this.state.players.get(client.sessionId);
    if (!p) return;
    p.x = 120;
    p.y = 240;
    p.vy = 0;
    p.alive = true;
    p.score = 0;
    p.started = false;
  }

  private update(dtMs: number) {
    const dt = dtMs / 1000;
    this.state.tick++;

    // Spawn pipes (always)
    this.nextPipeInMs -= dtMs;
    if (this.nextPipeInMs <= 0) {
      this.spawnPipe();
      this.nextPipeInMs = this.PIPE_INTERVAL;
    }

    // Move pipes & cleanup
    for (const [id, pipe] of this.state.pipes.entries()) {
      pipe.x -= this.PIPE_SPEED * dt;
      if (pipe.x < -200) this.state.pipes.delete(id);
    }

    // Update players physics + collision
    for (const p of this.state.players.values()) {
      if (!p.alive) continue;

      // not started yet => no physics/collision/score
      if (!p.started) continue;

      // Physics
      p.vy += this.GRAVITY * dt;
      p.y += p.vy * dt;

      // Bounds
      if (p.y > this.GROUND_Y) { p.y = this.GROUND_Y; p.alive = false; }
      if (p.y < this.CEIL_Y) { p.y = this.CEIL_Y; p.vy = 0; }

      // Collision with pipes
      for (const pipe of this.state.pipes.values()) {
        if (this.hitPipe(p.x, p.y, pipe.x, pipe.gapY)) {
          p.alive = false;
          break;
        }
      }

      // Scoring (MVP: global pipe.scored - sẽ sửa per-player sau)
      for (const pipe of this.state.pipes.values()) {
        if (!pipe.scored && pipe.x + this.PIPE_W < p.x - this.BIRD_R) {
          pipe.scored = true;
          p.score += 1;
        }
      }
    }
  }


  private spawnPipe() {
    const id = `p${this.pipeSeq++}`;
    const pipe = new PipeState();
    pipe.id = id;
    pipe.x = this.PIPE_START_X;

    // Random gap center
    const minY = 120;
    const maxY = 360;
    pipe.gapY = Math.floor(minY + Math.random() * (maxY - minY));

    this.state.pipes.set(id, pipe);

    console.log("SPAWN", id, "pipes now:", this.state.pipes.size);
  }

  private hitPipe(bx: number, by: number, px: number, gapY: number): boolean {
    // Simple AABB-ish collision using bird circle radius and pipe rectangles

    const pipeLeft = px;
    const pipeRight = px + this.PIPE_W;

    const birdLeft = bx - this.BIRD_R;
    const birdRight = bx + this.BIRD_R;

    // Not overlapping in X
    if (birdRight < pipeLeft || birdLeft > pipeRight) return false;

    const gapTop = gapY - this.PIPE_GAP / 2;
    const gapBottom = gapY + this.PIPE_GAP / 2;

    const birdTop = by - this.BIRD_R;
    const birdBottom = by + this.BIRD_R;

    // Collision happens if bird overlaps pipe X-range and is NOT inside gap
    const insideGap = birdTop > gapTop && birdBottom < gapBottom;
    return !insideGap;
  }
}
