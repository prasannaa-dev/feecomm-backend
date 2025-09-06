// src/routes/index.route.js
const app = require('express')();

require("./login/login.route")(app);
require("./fee-form/fee-form.route")(app);
require("./allocate-form/allocate-form.route")(app);
require("./pdf/pdf.route")(app); // Make sure this is called before module.exports

module.exports = app;