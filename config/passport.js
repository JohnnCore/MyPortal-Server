const { Strategy: JwtStrategy } = require('passport-jwt');
const passport = require('passport');
const { User } = require('../models');
const { logger } = require('../lib/logger');
require('dotenv').config();

const cookieExtractor = (req) => {
  if (req && req.cookies) {
    return req.cookies['accessToken'];
  }
  return null;
};

const opts = {
  jwtFromRequest: cookieExtractor,
  secretOrKey: process.env.JWT_SECRET,
};

passport.use(
  new JwtStrategy(opts, async (jwt_payload, done) => {
    try {
      // Find the user by ID from payload
      const user = await User.findByPk(jwt_payload.id);

      if (user) {
        return done(null, user);
      } else {
        logger.warn('JWT authentication failed: no user found', {
          userId: jwt_payload.id,
        });
        return done(null, false);
      }
    } catch (err) {
      logger.error('JWT authentication error', { error: err.message });
      return done(err, false);
    }
  })
);
