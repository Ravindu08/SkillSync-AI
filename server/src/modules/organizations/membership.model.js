import mongoose from 'mongoose';

export const ORG_ROLES = ['Owner', 'Admin', 'ProjectManager', 'Member', 'Viewer'];
export const AVAILABILITY_STATUSES = ['Available', 'Busy', 'On Leave'];

const membershipSchema = new mongoose.Schema(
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
    role: {
      type: String,
      enum: ORG_ROLES,
      default: 'Member',
    },
    title: {
      type: String,
      default: 'Team Member',
      trim: true,
      maxlength: 80,
    },
    teams: {
      type: [String],
      default: [],
    },
    weeklyCapacityHours: {
      type: Number,
      default: 40,
      min: 1,
      max: 80,
    },
    availabilityStatus: {
      type: String,
      enum: AVAILABILITY_STATUSES,
      default: 'Available',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

membershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

export const Membership = mongoose.model('Membership', membershipSchema);
