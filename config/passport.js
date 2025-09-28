const { Strategy: JwtStrategy, ExtractJwt } = require("passport-jwt");
const passport = require("passport");
const User = require("../models/users");
require("dotenv").config();

const opts = {
  // Extract token from Authorization: Bearer <token>
  jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
  secretOrKey: process.env.JWT_SECRET,
};

passport.use(
  new JwtStrategy(opts, async (jwt_payload, done) => {
    try {
      // Find the user by ID from payload
      const user = await User.findByPk(jwt_payload.id);

      if (user) {
        return done(null, user); // attaches user to req.user
      } else {
        console.log("No user found with this ID");

        return done(null, false); // no user found
      }
    } catch (err) {
      return done(err, false); // error occurred
    }
  })
);
