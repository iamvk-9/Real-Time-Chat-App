const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Link to User model
  text: { type: String, required: true },
  room: { type: String, default: 'general' }, // For creating different chat groups
}, { timestamps: true });

module.exports = mongoose.model('Message', MessageSchema);