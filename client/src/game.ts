import Phaser from "phaser";
import { Net } from "./net";

export function createGame(net: Net) {
  const W = 800, H = 480;
  const PIPE_W = 70;
  const GAP = 150;
  const GROUND_Y = 460;

  class MainScene extends Phaser.Scene {
    birds = new Map<string, Phaser.GameObjects.Arc>();
    pipeGfx!: Phaser.GameObjects.Graphics;
    scoreText!: Phaser.GameObjects.Text;
    statusText!: Phaser.GameObjects.Text;

    constructor() { super("main"); }

    create() {
      // background + ground
      this.add.rectangle(W / 2, H / 2, W, H, 0x1a1a1a).setDepth(-10);
      this.add.line(0, 0, 0, GROUND_Y, W, GROUND_Y, 0x444444).setOrigin(0, 0);

      // UI
      this.scoreText = this.add.text(12, 440, "", { fontSize: "14px" });
      this.statusText = this.add.text(12, 420, "", { fontSize: "14px" });

      // Pipes graphics (draw every frame)
      this.pipeGfx = this.add.graphics();

      // Input
      this.input.keyboard?.on("keydown-SPACE", () => net.flap());
      this.input.on("pointerdown", () => net.flap());
    }

    update() {
      // ===== Birds =====
      for (const [id, p] of net.state.players.entries()) {
        if (!this.birds.has(id)) {
          const color = (id === net.myId) ? 0x00ff99 : 0x66aaff;
          const arc = this.add.circle(p.x, p.y, 14, color) as Phaser.GameObjects.Arc;
          this.birds.set(id, arc);
        }
        const arc = this.birds.get(id)!;
        arc.setPosition(p.x, p.y);
        arc.setAlpha(p.alive ? 1 : 0.25);
      }

      // remove birds that left
      for (const id of Array.from(this.birds.keys())) {
        if (!net.state.players.has(id)) {
          this.birds.get(id)!.destroy();
          this.birds.delete(id);
        }
      }

      // ===== Pipes (Graphics) =====
      this.pipeGfx.clear();
      this.pipeGfx.fillStyle(0x33dd77, 1);

      for (const pipe of net.state.pipes.values()) {
        const x = pipe.x;

        const gapTop = pipe.gapY - GAP / 2;
        const gapBottom = pipe.gapY + GAP / 2;

        // top pipe
        if (gapTop > 0) {
          this.pipeGfx.fillRect(x, 0, PIPE_W, gapTop);
        }

        // bottom pipe
        const bottomH = GROUND_Y - gapBottom;
        if (bottomH > 0) {
          this.pipeGfx.fillRect(x, gapBottom, PIPE_W, bottomH);
        }
      }

      // ===== UI =====
      const me = net.myId ? net.state.players.get(net.myId) : null;
      this.scoreText.setText(me ? `Your score: ${me.score} | Alive: ${me.alive}` : "Not joined");
      this.statusText.setText(`Players: ${net.state.players.size} | Pipes: ${net.state.pipes.size}`);
    }
  }

  return new Phaser.Game({
    type: Phaser.AUTO,
    width: W,
    height: H,
    parent: "game",
    scene: [MainScene]
  });
}
