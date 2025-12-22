const router = require('express').Router();
const User = require('../models/User');

// GET all users (id, username, email)
router.get('/', async (req, res) => {
  try {
    const users = await User.find({}, 'username email _id'); // Select specific fields
    res.status(200).json(users);
  } catch (err) {
    res.status(500).json(err);
  }
});

module.exports = router;