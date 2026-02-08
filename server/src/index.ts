import "reflect-metadata";
import http from "http";
import express from "express";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { FlappyRoom } from "./rooms/FlappyRoom.js";

const PORT = Number(process.env.PORT ?? 2567);

const app = express();
app.get("/", (_req, res) => res.send("Colyseus server is running"));

const server = http.createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({ server })
});

gameServer.define("flappy", FlappyRoom).enableRealtimeListing();

server.listen(PORT, () => {
  console.log(`✅ Server listening on http://localhost:${PORT}`);
  console.log(`Room name: "flappy"`);
});
