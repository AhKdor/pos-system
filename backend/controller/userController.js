//userController.js
const User = require("../model/User");

const serializeUser = (user) => ({
  _id: user._id,
  username: user.username,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

//find all users
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.status(200).json({
      status: 'success',
      data: { users },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

const findUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }
    res.status(200).json({ status: 'success', data: { user } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

const createUser = async (req, res) => {
  try {
    const { username, email, password, role } = req.body;
    if (!username?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please provide username, email, and password',
      });
    }

    const user = await User.create({
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: role || 'cashier',
    });

    return res.status(201).json({
      status: 'success',
      data: { user: serializeUser(user) },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        status: 'fail',
        message: 'An account with this email already exists',
      });
    }
    return res.status(400).json({ status: 'fail', message: err.message });
  }
};

const updateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    const { username, email, password, role } = req.body;
    if (username !== undefined) user.username = username.trim();
    if (email !== undefined) user.email = email.trim().toLowerCase();
    if (password) user.password = password;
    if (role !== undefined) user.role = role;

    await user.save();

    return res.status(200).json({
      status: 'success',
      message: 'User updated successfully',
      data: { user: serializeUser(user) },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        status: 'fail',
        message: 'An account with this email already exists',
      });
    }
    return res.status(400).json({ status: 'fail', message: err.message });
  }
};


module.exports = { getAllUsers, findUserById, createUser, updateUser };
