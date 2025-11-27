import { WebSocketServer } from "ws";

const wss = new WebSocketServer({ port: 8546 });

console.log("Mock Ethereum WebSocket Server running at ws://localhost:8546");

wss.on("connection", (ws) => {
  console.log("Client connected");

  ws.on("message", (msg) => {
    console.log("Received:", msg.toString());

    const parsed = JSON.parse(msg.toString());
    
    // Client subscribes to logs
    if (parsed.method === "eth_subscribe") {
      ws.subscriptionId = "sub_123";
      ws.send(JSON.stringify({
        jsonrpc: "2.0",
        id: parsed.id,
        result: ws.subscriptionId
      }));
    }

    // Health check
    if (parsed.method === "net_listening") {
      ws.send(JSON.stringify({
        jsonrpc: "2.0",
        id: parsed.id,
        result: true
      }));
    }
  });

  ws.on("close", () => {
    console.log("Client disconnected");
  });
});

// Broadcast a fake TestEvent every 10 seconds
setInterval(() => {
  const log = {
    address: "0x000000000000000000000000000000000000dead",
    topics: [
      "0x9e971724a427d5583f10ed6ece8d3d99a8b7e9fb27b683800000000000000000", // fake event signature
      "0x0000000000000000000000001111111111111111111111111111111111111111"
    ],
    data: "0x0000000000000000000000000000000000000000000000000123456789abcdef"
  };

  wss.clients.forEach((client) => {
    if (client.subscriptionId) {
      client.send(JSON.stringify({
        jsonrpc: "2.0",
        method: "eth_subscription",
        params: {
          subscription: client.subscriptionId,
          result: log
        }
      }));
    }
  });
}, 10000);
