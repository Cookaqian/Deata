const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: { 
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = 3000;

app.use(express.static(path.join(__dirname)));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

const rooms = new Map();

function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on('connection', (socket) => {
  console.log('玩家连接:', socket.id);

  socket.on('create-room', (callback) => {
    const roomId = generateRoomId();
    socket.join(roomId);
    rooms.set(roomId, {
      players: [{ 
        id: socket.id, 
        playerIndex: 0,
        characterSelected: null,
        ready: false
      }],
      gameStarted: false,
      gameState: null
    });
    callback({ success: true, roomId, playerIndex: 0 });
    console.log('房间创建:', roomId, '创建者:', socket.id);
  });

  socket.on('join-room', (roomId, callback) => {
    const room = rooms.get(roomId);
    
    if (!room) {
      callback({ success: false, message: '房间不存在' });
      return;
    }

    if (room.players.length >= 2) {
      callback({ success: false, message: '房间已满' });
      return;
    }

    socket.join(roomId);
    const playerIndex = room.players.length;
    room.players.push({ 
      id: socket.id, 
      playerIndex,
      characterSelected: null,
      ready: false
    });

    callback({ success: true, playerIndex });
    io.to(roomId).emit('player-joined', room.players);
    
    console.log('玩家加入房间:', roomId, '玩家索引:', playerIndex);
  });

  socket.on('select-character', (roomId, characterName) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const player = room.players.find(p => p.id === socket.id);
    if (player) {
      player.characterSelected = characterName;
      io.to(roomId).emit('character-selected', room.players);
    }
  });

  socket.on('player-ready', (roomId) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const player = room.players.find(p => p.id === socket.id);
    if (player) {
      player.ready = true;
      io.to(roomId).emit('player-ready', room.players);

      if (room.players.every(p => p.ready && p.characterSelected)) {
        room.gameStarted = true;
        io.to(roomId).emit('start-game', room.players);
        console.log('游戏开始:', roomId);
      }
    }
  });

  socket.on('send-input', (roomId, inputData) => {
    socket.to(roomId).emit('receive-input', inputData);
  });

  socket.on('sync-game-state', (roomId, gameState) => {
    socket.to(roomId).emit('game-state-synced', gameState);
  });

  socket.on('disconnect', () => {
    console.log('玩家断开连接:', socket.id);
    
    for (const [roomId, room] of rooms.entries()) {
      const playerIndex = room.players.findIndex(p => p.id === socket.id);
      if (playerIndex !== -1) {
        room.players.splice(playerIndex, 1);
        io.to(roomId).emit('player-left', socket.id);
        
        if (room.players.length === 0) {
          rooms.delete(roomId);
          console.log('房间删除:', roomId);
        }
        break;
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  console.log(`本地网络访问: http://127.0.0.1:${PORT}`);
});
