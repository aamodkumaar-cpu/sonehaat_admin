const mongoose = require("mongoose");
const timestamps = require("mongoose-timestamp");

const operationalCitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    status: { type: Boolean, default: true },
    rate: {type: Number},
  },
);

operationalCitySchema.plugin(timestamps);

module.exports = mongoose.model("OperationalCity", operationalCitySchema);
