import mongoose from "mongoose";

// Immutable slug used by D2CProduct.collection. Never touch the rental Category model.
const schema = new mongoose.Schema({
  _id: { type: String, required: true, maxlength: 60, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  label: { type: String, trim: true, required: true, maxlength: 80 },
  description: { type: String, default: "", maxlength: 500 },
  image: { type: String, default: "", maxlength: 300 },
  visible: { type: Boolean, required: true },
  rank: { type: Number, min: 0, max: 9999, validate: Number.isInteger, required: true },
  revision: { type: Number, required: true, min: 1 }
}, { timestamps: true });
export default mongoose.models.D2CCollection || mongoose.model("D2CCollection", schema);
