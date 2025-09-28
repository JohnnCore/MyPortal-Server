const express = require("express");
const authRoutes = require("./auth");
const issuesRoutes = require("./issues");
const metaRoutes = require("./meta");

const passport = require("passport");
const authMiddleware = passport.authenticate("jwt", { session: false });
// const authMiddleware = require("../middleware/auth");

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/issues", issuesRoutes);
router.use("/meta", metaRoutes);

// Protected route example
router.get("/profile", authMiddleware, (req, res) => {
  res.json({ message: "This is a protected route", user: req.user });
});

module.exports = router;
