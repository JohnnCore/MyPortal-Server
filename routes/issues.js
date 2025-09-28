const express = require("express");
const { getIssues, createIssue } = require("../controllers/issuesController");
const auth = require("../middleware/auth");

const router = express.Router();

router.get("/", getIssues);
router.post("/create", createIssue);
// router.post("/create", auth, createIssue);

module.exports = router;
