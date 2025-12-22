require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const Message = require('./models/Message');
const userRoute = require('./routes/users');
const onlineUsers = new Map();

// Route Imports
const authRoute = require('./routes/auth');
const messageRoute = require('./routes/messages');

const app = express();
const server = http.createServer(app);

// Middleware
app.use(express.json());
app.use(cors());

// Database Connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch((err) => console.error('❌ MongoDB Connection Error:', err));

// Use Routes
app.use('/api/auth', authRoute);
app.use('/api/messages', messageRoute);
app.use('/api/users', userRoute);
app.use('/api/rooms', require('./routes/rooms'));

// Socket.IO Setup
const io = new Server(server, {
  cors: {
    origin:"*", // Allow connection from your Frontend
    methods: ["GET", "POST"]
  }
});

// Store active users: Map<socketId, userId>


io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // 1. Handle User Login (Track who is online)
  socket.on('register_user', (userId) => {
    onlineUsers.set(socket.id, userId);
    
    // Convert Map values to a Set (to remove duplicates) then to Array
    const uniqueOnlineUsers = Array.from(new Set(onlineUsers.values()));
    
    // Broadcast the list to EVERYONE
    io.emit('update_online_users', uniqueOnlineUsers);
  });

  // 2. Join a specific room
  socket.on('join_room', (room) => {
    socket.join(room);
  });

  // 3. Leave a specific room
  socket.on('leave_room', (room) => {
    socket.leave(room);
  });

  // 4. Handle sending messages
  socket.on('send_message', async (data) => {
    try {
      const newMessage = new Message({
        sender: data.senderId,
        text: data.text,
        room: data.room
      });
      await newMessage.save();
      await newMessage.populate('sender', 'username email');
      
      io.to(data.room).emit('receive_message', newMessage);
    } catch (err) {
      console.error("Error saving message:", err);
    }
  });

  // 5. Handle Disconnect (Remove user from list)
  socket.on('disconnect', () => {
    console.log('User Disconnected', socket.id);
    
    // Remove this specific socket from the map
    onlineUsers.delete(socket.id);
    
    // Broadcast the updated list
    const uniqueOnlineUsers = Array.from(new Set(onlineUsers.values()));
    io.emit('update_online_users', uniqueOnlineUsers);
  });
});


const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});