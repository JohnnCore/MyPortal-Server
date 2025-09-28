const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const routes = require("./routes");
const limiter = require("./middleware/rateLimit");
const errorHandler = require("./middleware/errorHandler");
const passport = require("passport");
require("./config/passport"); // Initialize passport strategies

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(limiter);
app.use(passport.initialize());

app.use("/api", routes);

app.use(errorHandler);

module.exports = app;
