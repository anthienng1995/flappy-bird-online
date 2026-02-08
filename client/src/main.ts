import { Net } from "./net";
import { createGame } from "./game";

const statusEl = document.getElementById("status")!;
const joinBtn = document.getElementById("join") as HTMLButtonElement;
const resetBtn = document.getElementById("reset") as HTMLButtonElement;

// Colyseus server endpoint
const net = new Net("ws://localhost:2567");

createGame(net);

joinBtn.onclick = async () => {
  try {
    joinBtn.disabled = true;   // ✅ không join lại
    statusEl.textContent = "Joining...";
    const room = await net.join();
    statusEl.textContent = `Joined room ✅ (sessionId=${room.sessionId})`;
  } catch (e: any) {
    joinBtn.disabled = false;
    statusEl.textContent = `Join failed: ${e?.message ?? e}`;
  }
};

resetBtn.onclick = () => net.reset();
