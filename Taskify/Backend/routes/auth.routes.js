const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();
const SECRET = process.env.JWT_SECRET || 'fallback_secret';

// Signup
router.post('/signup', async (req, res) => {
    try {
        console.log("\n--- NEW SIGNUP ATTEMPT ---");
        const { name, email, password } = req.body;
        const safeEmail = email.toLowerCase().trim();
        console.log("Email trying to sign up:", safeEmail);

        let user = await User.findOne({ email: safeEmail });
        if (user) {
            console.log("❌ Result: User already exists in database");
            return res.status(400).json({ message: "User already exists" });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        user = new User({ name, email: safeEmail, password: hashedPassword });
        await user.save();
        console.log("✅ Result: User saved to database successfully!");

        const token = jwt.sign({ id: user._id, name: user.name }, SECRET, { expiresIn: '7d' });
        res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email } });
    } catch (err) {
        console.log("🚨 SIGNUP ERROR:", err.message); 
        res.status(500).json({ message: "Backend Error: " + err.message }); 
    }
});

// Login
router.post('/login', async (req, res) => {
    try {
        console.log("\n--- NEW LOGIN ATTEMPT ---");
        const { email, password } = req.body;
        const safeEmail = email.toLowerCase().trim();
        console.log("Trying to login with email:", safeEmail);
        
        const user = await User.findOne({ email: safeEmail });
        if (!user) {
            console.log("❌ Result: User NOT FOUND in database!");
            return res.status(400).json({ message: "Invalid email or password" });
        }
        console.log("User found in database. Checking password...");

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            console.log("❌ Result: Password DOES NOT MATCH!");
            return res.status(400).json({ message: "Invalid email or password" });
        }
        console.log("✅ Result: Password matched! Logging in...");

        const token = jwt.sign({ id: user._id, name: user.name }, SECRET, { expiresIn: '7d' });
        res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
    } catch (err) {
        console.log("🚨 LOGIN ERROR:", err.message);
        res.status(500).json({ message: "Backend Error: " + err.message });
    }
});

module.exports = router;