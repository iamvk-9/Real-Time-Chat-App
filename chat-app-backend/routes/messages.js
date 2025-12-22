const router = require('express').Router();
const Message = require('../models/Message');

// GET all messages for a specific room
router.get('/:room', async (req, res) => {
  try {
    const messages = await Message.find({
      room: req.params.room
    })
    // .populate('field_to_populate', 'fields_to_select')
    .populate('sender', 'username email') 
    .sort({ createdAt: 1 }); // 1 = ascending order (oldest to newest)

    res.status(200).json(messages);
  } catch (err) {
    res.status(500).json(err);
  }
});

module.exports = router;