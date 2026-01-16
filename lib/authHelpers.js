const jwt = require('jsonwebtoken');
const { logger } = require('./logger');
const { blacklistToken } = require('./tokenBlacklist');

/**
 * Verify refresh token, ensure user exists, issue new access token
 * AND rotate the refresh token (issue new one, blacklist old one).
 * Returns the new access token on success or null on failure.
 *
 * SECURITY: Refresh token rotation prevents stolen refresh tokens
 * from being reused indefinitely. Each refresh token can only be
 * used once - after use, a new one is issued and the old is invalidated.
 */
async function refreshAndSetAccessToken(
  req,
  res,
  refreshToken,
  refreshSecret,
  authService,
  User,
  AUTH
) {
  if (!refreshToken) {
    logger.debug('No refresh token provided');
    return null;
  }

  try {
    logger.debug('Attempting to verify refresh token');
    const payload = jwt.verify(refreshToken, refreshSecret);
    logger.debug('Refresh token verified', { userId: payload.id });

    // Ensure the user still exists
    const user = await User.findByPk(payload.id);
    if (!user) {
      logger.debug('User not found for refresh token', { userId: payload.id });
      return null;
    }

    // Issue new access token
    const newAccessToken = authService.generateToken(user);

    // ROTATION: Issue a NEW refresh token and blacklist the old one
    const newRefreshToken = authService.generateRefreshToken(user);

    // Blacklist the old refresh token to prevent reuse
    // This is fire-and-forget with a timeout to not block the response
    blacklistToken(refreshToken).catch((err) => {
      logger.warn('Failed to blacklist old refresh token', { error: err.message });
    });

    // Set new access token cookie
    res.cookie('accessToken', newAccessToken, {
      httpOnly: true,
      maxAge: AUTH.COOKIE_MAX_AGE_MS,
      sameSite: 'Strict',
      secure: process.env.NODE_ENV === 'production',
    });

    // Set new refresh token cookie (rotation)
    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      maxAge: AUTH.REFRESH_COOKIE_MAX_AGE_MS,
      sameSite: 'Strict',
      secure: process.env.NODE_ENV === 'production',
    });

    logger.debug('Token rotation completed', { userId: user.id });

    // Also update the request cookies so Passport's cookie extractor
    // can see the newly issued token in this same request.
    req.cookies = req.cookies || {};
    req.cookies['accessToken'] = newAccessToken;
    req.cookies['refreshToken'] = newRefreshToken;

    return newAccessToken;
  } catch (err) {
    logger.warn('Refresh token invalid', { error: err.message });
    return null;
  }
}

module.exports = { refreshAndSetAccessToken };
