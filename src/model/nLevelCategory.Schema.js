const mongoose = require("mongoose");
const timestamps = require("mongoose-timestamp");

const NlevelCategorySchema = mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  parent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "NlevelCategory",
    default: null,
  },
  subCategoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "SubCategory",
    required: true,
  },
  image: {
    type: String,
    default: "",
  },
  status: {
    type: Boolean,
    default: true,
  },
});

NlevelCategorySchema.plugin(timestamps);

module.exports = mongoose.model("NlevelCategory", NlevelCategorySchema);
