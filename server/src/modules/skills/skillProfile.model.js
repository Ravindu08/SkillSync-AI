import mongoose from 'mongoose';

const skillItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    normalizedName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      default: 'Technical',
      trim: true,
      maxlength: 40,
    },
    proficiency: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    yearsExperience: {
      type: Number,
      default: 1,
      min: 0,
      max: 50,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const skillProfileSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    bio: {
      type: String,
      default: '',
      maxlength: 300,
    },
    skills: {
      type: [skillItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

skillProfileSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
skillProfileSchema.index({ organizationId: 1, 'skills.normalizedName': 1 });

export const SkillProfile = mongoose.model('SkillProfile', skillProfileSchema);
