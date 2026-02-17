const zxcvbn = require('zxcvbn');

/**
 * Validation middleware using express-validator
 * Centralized validation rules for all API endpoints
 */

const { body, param, query, validationResult } = require('express-validator');
const { PAGINATION, VALIDATION } = require('../config/constants');
const xss = require('xss');

/**
 * Sanitize string - remove common XSS vectors and escape HTML entities
 *
 * Note: This is a lightweight server-side sanitizer for typical input fields;
 * for rich HTML input or stricter requirements use a dedicated library like DOMPurify or the `xss` package.
 */
// Use the `xss` package for robust server-side sanitization. This
// provides a well-tested whitelist-based sanitizer and avoids edge
// cases that lightweight regex-based approaches may miss. For rich
// HTML input consider configuring `xss` options or using a dedicated
// server-side DOMPurify integration.
const plainTextSanitizer = new xss.FilterXSS({
  // Disallow all HTML tags for fields that should contain plain text only.
  whiteList: {},
  // Strip any tags that are not in the whitelist rather than escaping them.
  stripIgnoreTag: true,
  // Remove the content of dangerous tags entirely.
  stripIgnoreTagBody: ['script', 'style', 'iframe', 'object', 'embed'],
});

// Optional: restricted rich-text sanitizer for fields that allow basic formatting.
const richTextSanitizer = new xss.FilterXSS({
  whiteList: {
    a: ['href', 'title', 'target', 'rel'],
    b: [],
    strong: [],
    i: [],
    em: [],
    u: [],
    p: [],
    br: [],
    ul: [],
    ol: [],
    li: [],
    code: [],
    pre: [],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style', 'iframe', 'object', 'embed'],
});

const sanitizeInput = (value, { allowRichText = false } = {}) => {
  if (typeof value !== 'string') return value;

  const sanitizer = allowRichText ? richTextSanitizer : plainTextSanitizer;
  return sanitizer.process(value);
};

/**
 * Middleware to check validation results and return errors
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 'error',
      error: {
        code: 400,
        message: 'Validation failed',
        details: errors.array().map((err) => ({
          field: err.path,
          message: err.msg,
          value: err.value,
        })),
      },
    });
  }
  next();
};

// ============================================
// Auth Validators
// ============================================

const registerValidators = [
  body('username')
    .isString()
    .trim()
    .isLength({
      min: VALIDATION.USERNAME_MIN_LENGTH,
      max: VALIDATION.USERNAME_MAX_LENGTH,
    })
    .withMessage(
      `Username must be ${VALIDATION.USERNAME_MIN_LENGTH}-${VALIDATION.USERNAME_MAX_LENGTH} characters`
    )
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username can only contain letters, numbers, underscores, and hyphens')
    .customSanitizer(sanitizeInput),
  body('email')
    .isEmail()
    .withMessage('Must be a valid email address')
    .isLength({ max: VALIDATION.EMAIL_MAX_LENGTH })
    .withMessage(`Email must be at most ${VALIDATION.EMAIL_MAX_LENGTH} characters`)
    .normalizeEmail(),

  body('password')
    .isStrongPassword({
      minLength: VALIDATION.PASSWORD_MIN_LENGTH,
      maxLength: VALIDATION.PASSWORD_MAX_LENGTH,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1,
    })
    .withMessage(VALIDATION.PASSWORD_MESSAGE)

    .custom((password) => {
      const { score } = zxcvbn(password);

      // 0–4 scale → 3+ is strong enough for most apps
      if (score < VALIDATION.PASSWORD_MIN_STRENGTH) {
        throw new Error('Password is too weak. Avoid common words or patterns.');
      }

      return true;
    }),

  validate,
];

const loginValidators = [
  body('email').isEmail().normalizeEmail().withMessage('Must be a valid email address'),
  body('password').notEmpty().withMessage('Password is required'),
  validate,
];

// ============================================
// Project Validators
// ============================================

const createProjectValidators = [
  body('name')
    .isString()
    .trim()
    .isLength({ min: 1, max: VALIDATION.PROJECT_NAME_MAX_LENGTH })
    .withMessage(`Name must be 1-${VALIDATION.PROJECT_NAME_MAX_LENGTH} characters`)
    .customSanitizer(sanitizeInput),
  body('key')
    .isString()
    .trim()
    .isLength({ min: 2, max: VALIDATION.PROJECT_KEY_MAX_LENGTH })
    .toUpperCase()
    .matches(/^[A-Z0-9]+$/)
    .withMessage(`Key must be 2-${VALIDATION.PROJECT_KEY_MAX_LENGTH} uppercase letters/numbers`),
  body('issueTypes').optional().isArray().withMessage('issueTypes must be an array'),
  body('issueStatuses').optional().isArray().withMessage('issueStatuses must be an array'),
  body('priorities').optional().isArray().withMessage('priorities must be an array'),
  body('projectMembers').optional().isArray().withMessage('projectMembers must be an array'),
  validate,
];

const updateProjectValidators = [
  param('id').isInt({ min: 1 }).withMessage('Invalid project ID'),
  body('name')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: VALIDATION.PROJECT_NAME_MAX_LENGTH })
    .withMessage(`Name must be 1-${VALIDATION.PROJECT_NAME_MAX_LENGTH} characters`)
    .customSanitizer(sanitizeInput),
  body('key')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 2, max: VALIDATION.PROJECT_KEY_MAX_LENGTH })
    .toUpperCase()
    .matches(/^[A-Z0-9]+$/)
    .withMessage(`Key must be 2-${VALIDATION.PROJECT_KEY_MAX_LENGTH} uppercase letters/numbers`),
  validate,
];

const projectIdParamValidator = [
  param('id').isInt({ min: 1 }).withMessage('Invalid project ID'),
  validate,
];

const projectIdInParamsValidator = [
  param('projectId').isInt({ min: 1 }).withMessage('Invalid project ID'),
  validate,
];

// ============================================
// Issue Validators
// ============================================

const createIssueValidators = [
  body('projectId').isInt({ min: 1 }).withMessage('projectId is required'),
  body('title')
    .isString()
    .trim()
    .isLength({ min: 1, max: VALIDATION.ISSUE_TITLE_MAX_LENGTH })
    .withMessage(`Title must be 1-${VALIDATION.ISSUE_TITLE_MAX_LENGTH} characters`)
    .customSanitizer(sanitizeInput),
  body('description')
    .optional()
    .isString()
    .isLength({ max: VALIDATION.ISSUE_DESCRIPTION_MAX_LENGTH })
    .withMessage(
      `Description must be at most ${VALIDATION.ISSUE_DESCRIPTION_MAX_LENGTH} characters`
    )
    .customSanitizer(sanitizeInput),
  body('typeId').isInt({ min: 1 }).withMessage('typeId is required'),
  body('statusId').isInt({ min: 1 }).withMessage('statusId is required'),
  body('priorityId').isInt({ min: 1 }).withMessage('priorityId is required'),
  body('assignee')
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage('Invalid assignee ID'),
  body('tags').optional().isArray().withMessage('tags must be an array'),
  body('tags.*.name')
    .optional()
    .isString()
    .trim()
    .isLength({ max: VALIDATION.TAG_NAME_MAX_LENGTH })
    .withMessage(`Tag name must be at most ${VALIDATION.TAG_NAME_MAX_LENGTH} characters`)
    .customSanitizer(sanitizeInput),
  validate,
];

const updateIssueValidators = [
  param('id').isInt({ min: 1 }).withMessage('Invalid issue ID'),
  body('title')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: VALIDATION.ISSUE_TITLE_MAX_LENGTH })
    .withMessage(`Title must be 1-${VALIDATION.ISSUE_TITLE_MAX_LENGTH} characters`)
    .customSanitizer(sanitizeInput),
  body('description')
    .optional()
    .isString()
    .isLength({ max: VALIDATION.ISSUE_DESCRIPTION_MAX_LENGTH })
    .withMessage(
      `Description must be at most ${VALIDATION.ISSUE_DESCRIPTION_MAX_LENGTH} characters`
    )
    .customSanitizer(sanitizeInput),
  body('typeId').optional().isInt({ min: 1 }).withMessage('Invalid typeId'),
  body('statusId').optional().isInt({ min: 1 }).withMessage('Invalid statusId'),
  body('priorityId').optional().isInt({ min: 1 }).withMessage('Invalid priorityId'),
  body('assignee')
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage('Invalid assignee ID'),
  body('tags').optional().isArray().withMessage('tags must be an array'),
  body('tags.*.name')
    .optional()
    .isString()
    .trim()
    .isLength({ max: VALIDATION.TAG_NAME_MAX_LENGTH })
    .withMessage(`Tag name must be at most ${VALIDATION.TAG_NAME_MAX_LENGTH} characters`)
    .customSanitizer(sanitizeInput),
  validate,
];

const moveIssueValidators = [
  body('issueId').isInt({ min: 1 }).withMessage('issueId is required'),
  body('statusId').isInt({ min: 0 }).withMessage('statusId is required'),
  body('newIndex').isInt({ min: 0 }).withMessage('newIndex must be a non-negative integer'),
  validate,
];

const issueIdParamValidator = [
  param('id').isInt({ min: 1 }).withMessage('Invalid issue ID'),
  param('projectId').isInt({ min: 1 }).withMessage('Invalid project ID'),
  validate,
];

// ============================================
// Pagination Validators
// ============================================

const paginationValidators = [
  query('limit')
    .optional()
    .isInt({ min: 1, max: PAGINATION.MAX_LIMIT })
    .withMessage(`Limit must be between 1 and ${PAGINATION.MAX_LIMIT}`),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be a non-negative integer'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  validate,
];

// ============================================
// Issue Filtering Validators
// ============================================

/**
 * Custom validator for comma-separated integers or array of integers
 */
const validateIntegerList = (value) => {
  if (Array.isArray(value)) {
    // Handle array format (?statusId=1&statusId=2)
    return value.every((v) => Number.isInteger(parseInt(v, 10)) && parseInt(v, 10) > 0);
  }
  if (typeof value === 'string') {
    // Handle comma-separated format (?statusId=1,2,3)
    const parts = value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    return parts.length > 0 && parts.every((v) => !isNaN(v) && parseInt(v, 10) > 0);
  }
  // Handle single integer
  return Number.isInteger(parseInt(value, 10)) && parseInt(value, 10) > 0;
};

const issueFilterValidators = [
  query('statusId')
    .optional()
    .custom(validateIntegerList)
    .withMessage('statusId must be a positive integer or comma-separated list of integers'),
  query('typeId')
    .optional()
    .custom(validateIntegerList)
    .withMessage('typeId must be a positive integer or comma-separated list of integers'),
  query('priorityId')
    .optional()
    .custom(validateIntegerList)
    .withMessage('priorityId must be a positive integer or comma-separated list of integers'),
  query('assigneeId')
    .optional()
    .custom(validateIntegerList)
    .withMessage('assigneeId must be a positive integer or comma-separated list of integers'),
  query('createdBy')
    .optional()
    .custom(validateIntegerList)
    .withMessage('createdBy must be a positive integer or comma-separated list of integers'),
  query('tags')
    .optional()
    .custom((value) => {
      // Allow comma-separated tag IDs or tag names
      if (Array.isArray(value)) {
        return value.length > 0;
      }
      if (typeof value === 'string') {
        const parts = value
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean);
        return parts.length > 0;
      }
      return false;
    })
    .withMessage('tags must be a comma-separated list or array'),
  query('search')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('search must be 1-100 characters')
    .customSanitizer(sanitizeInput),
  validate,
];

// ============================================
// Invite Validators
// ============================================

const createInviteValidators = [
  body('projectId').isInt({ min: 1 }).withMessage('projectId is required'),
  validate,
];

const useInviteValidators = [
  body('token').isString().trim().notEmpty().withMessage('Invite token is required'),
  validate,
];

// ============================================
// Tag Validators
// ============================================

const createTagValidators = [
  body('name')
    .isString()
    .trim()
    .isLength({ min: 1, max: VALIDATION.TAG_NAME_MAX_LENGTH })
    .withMessage(`Tag name must be 1-${VALIDATION.TAG_NAME_MAX_LENGTH} characters`)
    .customSanitizer(sanitizeInput),
  body('projectId').isInt({ min: 1 }).withMessage('projectId is required'),
  validate,
];

// ============================================
// Comment Validators
// ============================================

const createCommentValidators = [
  body('issueId').isInt({ min: 1 }).withMessage('issueId is required'),
  body('content')
    .isString()
    .trim()
    .isLength({ min: 1, max: VALIDATION.COMMENT_MAX_LENGTH })
    .withMessage(`Comment must be 1-${VALIDATION.COMMENT_MAX_LENGTH} characters`)
    .customSanitizer(sanitizeInput),
  validate,
];

const reorderStatusValidators = [
  body('statusId').isInt({ min: 1 }).withMessage('statusId is required'),
  body('newIndex').isInt({ min: 0 }).withMessage('newIndex must be a non-negative integer'),
  validate,
];

module.exports = {
  validate,
  // Auth
  registerValidators,
  loginValidators,
  // Project
  createProjectValidators,
  updateProjectValidators,
  projectIdParamValidator,
  projectIdInParamsValidator,
  // Issue
  createIssueValidators,
  updateIssueValidators,
  moveIssueValidators,
  issueIdParamValidator,
  issueFilterValidators,
  // Pagination
  paginationValidators,
  // Invite
  createInviteValidators,
  useInviteValidators,
  // Tag
  createTagValidators,
  // Comment
  createCommentValidators,
  // Meta
  reorderStatusValidators,
};
