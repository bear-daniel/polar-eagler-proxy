
const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 10000;

const TARGET_HOST = "free-sg-1.kingsnetwork.uk";
const TARGET_PORT = 25966;

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, {
      "Content-Type": "text/plain"
    });
    return res.end("Polar Eagler Proxy is running.");
  }

  res.writeHead(200, {
    "Content-Type": "text/plain"
  });
  res.end("Polar SMP WebSocket Proxy");
});

const wss = new WebSocket.Server({
  noServer: true,
  perMessageDeflate: false
});

server.on("upgrade", (req, socket, head) => {
  wss.handleUpgrade(req, socket, head, (client) => {
    wss.emit("connection", client, req);
  });
});

wss.on("connection", (client, req) => {
  console.log("New Eaglercraft connection");

  const protocols = req.headers["sec-websocket-protocol"];

  const upstream = new WebSocket(
    `ws://${TARGET_HOST}:${TARGET_PORT}${req.url}`,
    protocols ? protocols.split(",").map(p => p.trim()) : [],
    {
      headers: {
        Origin: req.headers.origin || "",
        "X-Real-IP": req.headers["x-forwarded-for"] || ""
      },
      perMessageDeflate: false
    }
  );

  upstream.on("open", () => {
    console.log("Connected to King's Domain");
  });

  client.on("message", (data, binary) => {
    if (upstream.readyState === WebSocket.OPEN) {
      upstream.send(data, { binary });
    }
  });

  upstream.on("message", (data, binary) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data, { binary });
    }
  });

  client.on("ping", data => {
    if (upstream.readyState === WebSocket.OPEN) {
      upstream.ping(data);
    }
  });

  upstream.on("ping", data => {
    if (client.readyState === WebSocket.OPEN) {
      client.ping(data);
    }
  });

  client.on("close", () => {
    if (upstream.readyState === WebSocket.OPEN) {
      upstream.close();
    }
  });

  upstream.on("close", () => {
    if (client.readyState === WebSocket.OPEN) {
      client.close();
    }
  });

  client.on("error", () => upstream.close());
  upstream.on("error", err => {
    console.error("Upstream error:", err.message);
    client.close(1011, "Backend connection failed");
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Polar proxy listening on ${PORT}`);
});
