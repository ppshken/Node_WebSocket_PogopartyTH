require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const PORT = process.env.PORT || 3001;
const SECRET_KEY = process.env.SOCKET_SECRET || "MY_SECRET_KEY";

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ status: "WebSocket Server Running" });
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

/* ==============================
   SOCKET CONNECTION
============================== */
io.on("connection", (socket) => {
  console.log("🔌 Connected:", socket.id);

  // เข้าห้องบอส
  socket.on("joinRoom", ({ roomId, userId }) => {
    if (!roomId || !userId) return;

    const roomName = `room_${roomId}`;
    socket.join(roomName);

    console.log(`👤 User ${userId} joined ${roomName}`);
  });

  // ออกห้องบอส
  socket.on("leaveRoom", ({ roomId }) => {
    const roomName = `room_${roomId}`;
    socket.leave(roomName);
    console.log(`🚪 Left ${roomName}`);
  });

  // เข้าห้องแชทเพื่อน
  socket.on("joinChatFriend", ({ friendshipId, userId }) => {
    if (!friendshipId || !userId) return;

    const chatfriend = `chatfriend_${friendshipId}`;
    socket.join(chatfriend);

    console.log(`👤 User ${userId} joinedChatFriend ${chatfriend}`);
  });

  // ออกห้องแชทเพื่อน
  socket.on("leaveChatFriend", ({ friendshipId }) => {
    const chatfriend = `chatfriend_${friendshipId}`;
    socket.leave(chatfriend);
    console.log(`🚪 Left ${chatfriend}`);
  });

  socket.on("disconnect", () => {
    console.log("❌ Disconnected:", socket.id);
  });
});

/* ==============================
   REST EMIT FROM PHP
============================== */
app.post("/emit", (req, res) => {
  try {
    const secret = req.headers["x-secret"];
    if (secret !== SECRET_KEY) return res.status(403).json({ error: "Forbidden" });

    const { event, data } = req.body;
    
    // ดึง ID ออกมาไม่ว่าจะใช้ชื่อคีย์อะไร
    const targetId = data.friendshipId || data.friendship_id || data.roomId || data.room_id;

    if (!event || !targetId) {
      return res.status(400).json({ error: "Invalid payload: ID is missing" });
    }

    // สร้างชื่อห้องให้ตรงกับที่ Socket เข้าร่วมไว้
    let roomName = "";
    if (event === "message_friend" || event === "message_friend_read") {
      roomName = `chatfriend_${targetId}`;
    } else {
      roomName = `room_${targetId}`;
    }

    io.to(roomName).emit(event, data);
    console.log(`📢 Emit ${event} -> ${roomName}`);
    
    return res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

server.listen(PORT, () => {
  console.log(`🚀 Socket Server running on port ${PORT}`);
});