"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import io from "socket.io-client";
import axios from "axios";

// --- ICONS (Inline SVGs for no extra dependencies) ---
const HashIcon = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
  </svg>
);
const UserIcon = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);
const PlusIcon = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
  </svg>
);
const SendIcon = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
  </svg>
);
const LogoutIcon = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
  </svg>
);
const LockIcon = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);

// --- HELPER: Generate Initials ---
const getInitials = (name) => {
  return name ? name.substring(0, 2).toUpperCase() : "??";
};

// --- HELPER: Random Avatar Color ---
const getAvatarColor = (name) => {
  const colors = ["bg-red-500", "bg-green-500", "bg-blue-500", "bg-yellow-500", "bg-purple-500", "bg-pink-500", "bg-indigo-500"];
  const index = name ? name.length % colors.length : 0;
  return colors[index];
};

export default function Chat() {
  const router = useRouter();
  const SERVER_URL = "http://192.168.0.6:5000"; // Change if needed

  // State
  const [user, setUser] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [newRoomName, setNewRoomName] = useState("");
  const [room, setRoom] = useState("general");
  const [message, setMessage] = useState("");
  const [messageList, setMessageList] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);

  // Refs
  const scrollRef = useRef(null);
  const socketRef = useRef(null);

  // --- 1. INITIALIZATION ---
  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (!userData) {
      router.push("/login");
      return;
    }
    const parsedUser = JSON.parse(userData);
    setUser(parsedUser);

    // Fetch Initial Data
    const fetchData = async () => {
      try {
        const [usersRes, roomsRes] = await Promise.all([
          axios.get(`${SERVER_URL}/api/users`),
          axios.get(`${SERVER_URL}/api/rooms`),
        ]);
        setAllUsers(usersRes.data);
        setRooms(roomsRes.data);
      } catch (err) {
        console.error("Error fetching data:", err);
      }
    };
    fetchData();

    // Socket Setup
    socketRef.current = io(SERVER_URL);
    socketRef.current.emit("register_user", parsedUser._id);
    socketRef.current.on("update_online_users", (onlineIds) => {
      setOnlineUsers(onlineIds);
    });
    socketRef.current.emit("join_room", "general");

    return () => {
      socketRef.current.disconnect();
    };
  }, [router]);

  // --- 2. FETCH MESSAGES ---
  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const res = await axios.get(`${SERVER_URL}/api/messages/${room}`);
        setMessageList(res.data);
      } catch (err) {
        console.error("Error fetching messages:", err);
      }
    };
    if (room) fetchMessages();
  }, [room]);

  // --- 3. LISTEN FOR NEW MESSAGES ---
  useEffect(() => {
    if (!socketRef.current) return;
    const handleReceiveMessage = (data) => {
      setMessageList((prev) => [...prev, data]);
    };
    socketRef.current.on("receive_message", handleReceiveMessage);
    return () => {
      socketRef.current.off("receive_message", handleReceiveMessage);
    };
  }, []);

  // --- 4. AUTO SCROLL ---
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messageList]);

  // --- ACTIONS ---
  const joinRoom = (roomName) => {
    if (room !== roomName) {
      socketRef.current.emit("leave_room", room);
      setMessageList([]);
      setRoom(roomName);
      socketRef.current.emit("join_room", roomName);
    }
  };

  const startPrivateChat = (otherUser) => {
    const sortedIds = [user._id, otherUser._id].sort().join("_");
    const privateRoomName = `private_${sortedIds}`;
    joinRoom(privateRoomName);
  };

  const createRoom = async (e) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    try {
      const res = await axios.post(`${SERVER_URL}/api/rooms`, { name: newRoomName });
      setRooms([...rooms, res.data]);
      setNewRoomName("");
    } catch (err) {
      console.error("Error creating room:", err);
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (message.trim() === "") return;
    const messageData = { room, senderId: user._id, text: message };
    await socketRef.current.emit("send_message", messageData);
    setMessage("");
  };

  const logout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    router.push("/login");
  };

  // Loading State
  if (!user) return <div className="flex items-center justify-center h-screen bg-gray-900 text-white">Loading App...</div>;

  return (
    <div className="flex h-screen bg-white overflow-hidden font-sans">
      
      {/* --- SIDEBAR (Dark Theme) --- */}
      <div className="w-80 bg-slate-900 flex flex-col text-slate-300">
        
        {/* App Header */}
        <div className="h-16 flex items-center px-6 bg-slate-950 border-b border-slate-800 shadow-md">
          <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center mr-3">
             <span className="text-white font-bold text-lg">C</span>
          </div>
          <h1 className="text-white font-bold text-lg tracking-wide">ChatApp</h1>
        </div>

        {/* Scrollable List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-8">
          
          {/* Section: Public Channels */}
          <div>
            <div className="flex items-center justify-between px-2 mb-2 group">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Public Channels</h2>
            </div>
            
            <div className="space-y-1">
              {rooms.map((r) => (
                <button
                  key={r._id}
                  onClick={() => joinRoom(r.name)}
                  className={`w-full flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 ${
                    room === r.name ? "bg-indigo-600/20 text-indigo-400" : "hover:bg-slate-800 text-slate-400"
                  }`}
                >
                  <HashIcon className="w-4 h-4 mr-2 opacity-70" />
                  {r.name}
                </button>
              ))}
            </div>

            {/* Create Room Input */}
            <form onSubmit={createRoom} className="mt-3 px-2">
               <div className="relative">
                 <input
                  type="text"
                  placeholder="New Channel..."
                  className="w-full bg-slate-950 text-xs text-white px-3 py-2 rounded-md border border-slate-800 focus:border-indigo-500 focus:outline-none placeholder-slate-600"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                 />
                 <button type="submit" className="absolute right-2 top-2 text-slate-500 hover:text-white">
                   <PlusIcon className="w-3 h-3" />
                 </button>
               </div>
            </form>
          </div>

          {/* Section: Direct Messages */}
          <div>
            <h2 className="px-2 mb-2 text-xs font-bold text-slate-500 uppercase tracking-wider">Direct Messages</h2>
            <div className="space-y-1">
              {allUsers.filter((u) => u._id !== user._id).map((u) => {
                const isOnline = onlineUsers.includes(u._id);
                const isActive = room.includes(u._id);
                
                return (
                  <button
                    key={u._id}
                    onClick={() => startPrivateChat(u)}
                    className={`w-full flex items-center px-3 py-2 rounded-md text-sm font-medium transition-all ${
                       isActive ? "bg-indigo-600/20 text-indigo-400" : "hover:bg-slate-800 text-slate-400"
                    }`}
                  >
                    <div className="relative mr-3">
                       {/* Avatar */}
                       <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] text-white font-bold ${getAvatarColor(u.username)}`}>
                         {getInitials(u.username)}
                       </div>
                       {/* Status Dot */}
                       <div className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-900 ${isOnline ? "bg-green-500" : "bg-slate-500"}`}></div>
                    </div>
                    <span className="truncate">{u.username}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* User Profile Footer */}
        <div className="h-16 bg-slate-950 px-4 flex items-center justify-between border-t border-slate-800">
           <div className="flex items-center">
             <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs text-white font-bold mr-3 ${getAvatarColor(user.username)}`}>
               {getInitials(user.username)}
             </div>
             <div className="flex flex-col">
               <span className="text-sm font-bold text-white leading-none">{user.username}</span>
               <span className="text-[10px] text-green-400 mt-1">● Online</span>
             </div>
           </div>
           <button onClick={logout} className="text-slate-500 hover:text-red-400 transition">
             <LogoutIcon className="w-5 h-5" />
           </button>
        </div>
      </div>

      {/* --- MAIN CHAT AREA (Light Theme) --- */}
      <div className="flex-1 flex flex-col bg-gray-50 min-w-0">
        
        {/* Chat Header */}
        <div className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between shadow-sm z-10">
          <div className="flex items-center">
            {room.startsWith("private_") ? (
               <LockIcon className="w-5 h-5 text-gray-400 mr-2" />
            ) : (
               <HashIcon className="w-6 h-6 text-gray-400 mr-2" />
            )}
            <h2 className="text-xl font-bold text-gray-800 truncate">
              {room.startsWith("private_") ? "Private Chat" : room}
            </h2>
          </div>
          {/* Placeholder for Room Info / Search */}
          <div className="hidden md:flex items-center text-sm text-gray-500">
             <span className="mr-2">Users connected: {onlineUsers.length}</span>
          </div>
        </div>

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messageList.map((msg, index) => {
            const sender = msg.sender;
            const senderId = typeof sender === 'object' ? sender?._id : sender;
            const senderName = typeof sender === 'object' ? sender?.username : 'User';
            const isMe = senderId === user._id;
            
            // Check if previous message was from same user to group them visually
            const isSequence = index > 0 && 
              (typeof messageList[index-1].sender === 'object' ? messageList[index-1].sender._id : messageList[index-1].sender) === senderId;

            return (
              <div key={index} className={`flex ${isMe ? "justify-end" : "justify-start"} group`}>
                
                {/* Avatar (Left side for others) */}
                {!isMe && !isSequence && (
                  <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs text-white font-bold mr-2 mt-1 ${getAvatarColor(senderName)}`}>
                    {getInitials(senderName)}
                  </div>
                )}
                {!isMe && isSequence && <div className="w-8 mr-2" />} {/* Spacer for alignment */}

                <div className={`flex flex-col max-w-[70%] md:max-w-[60%] ${isMe ? "items-end" : "items-start"}`}>
                  
                  {/* Sender Name (only if not sequence and not me) */}
                  {!isMe && !isSequence && (
                    <span className="text-xs text-gray-500 font-semibold mb-1 ml-1">{senderName}</span>
                  )}

                  {/* Bubble */}
                  <div className={`px-4 py-2 shadow-sm relative text-sm leading-relaxed ${
                    isMe 
                      ? "bg-indigo-600 text-white rounded-2xl rounded-tr-sm" 
                      : "bg-white text-gray-800 border border-gray-100 rounded-2xl rounded-tl-sm"
                  }`}>
                    {msg.text}
                  </div>
                  
                  {/* Timestamp (Shows on hover) */}
                  <span className="text-[10px] text-gray-400 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  </span>
                </div>

                {/* Avatar (Right side for me - optional, usually 'me' doesn't show avatar) */}
              </div>
            );
          })}
          <div ref={scrollRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white border-t border-gray-200">
           <form onSubmit={sendMessage} className="relative flex items-center max-w-4xl mx-auto">
             <input
               type="text"
               placeholder={`Message #${room.startsWith("private_") ? "private" : room}...`}
               className="w-full bg-gray-100 text-gray-800 border-0 rounded-xl px-5 py-3 pr-12 focus:bg-white focus:ring-2 focus:ring-indigo-500 transition-all shadow-inner"
               value={message}
               onChange={(e) => setMessage(e.target.value)}
             />
             <button 
               type="submit" 
               className="absolute right-2 p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition shadow-md disabled:opacity-50"
               disabled={!message.trim()}
             >
               <SendIcon className="w-4 h-4" />
             </button>
           </form>
           <p className="text-center text-[10px] text-gray-400 mt-2">
             Press Enter to send
           </p>
        </div>
      </div>
    </div>
  );
}