const express = require("express");
const {
  getIssueTypes,
  getIssueStatuses,
  getIssuePriorities,
} = require("../controllers/metaController");

const router = express.Router();

router.get("/types", getIssueTypes);
router.get("/statuses", getIssueStatuses);
router.get("/priorities", getIssuePriorities);

module.exports = router;
