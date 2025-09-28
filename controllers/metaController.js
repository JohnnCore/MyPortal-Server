const IssueType = require("../models/issue/issueType");
const IssueStatus = require("../models/issue/issueStatus");
const IssuePriority = require("../models/issue/issuePriority");

console.log("asd");

exports.getIssueTypes = async (req, res, next) => {
  try {
    const types = await IssueType.findAll({ order: [["id", "ASC"]] });

    res.json({ data: types });
  } catch (err) {
    next(err);
  }
};

exports.getIssueStatuses = async (req, res, next) => {
  try {
    const statuses = await IssueStatus.findAll({ order: [["id", "ASC"]] });
    console.log(statuses);

    res.json({ data: statuses });
  } catch (err) {
    next(err);
  }
};

exports.getIssuePriorities = async (req, res, next) => {
  try {
    const priorities = await IssuePriority.findAll({ order: [["id", "ASC"]] });
    res.json({ data: priorities });
  } catch (err) {
    next(err);
  }
};
