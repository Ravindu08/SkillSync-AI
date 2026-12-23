import mongoose from 'mongoose';

export const MILESTONE_STATUSES = ['Planned', 'In Progress', 'Completed'];

const milestoneSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: MILESTONE_STATUSES,
      default: 'Planned',
    },
    order: {
      type: Number,
      default: 0,
    },
    aiGenerated: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

milestoneSchema.index({ organizationId: 1, projectId: 1, order: 1 });

export const Milestone = mongoose.model('Milestone', milestoneSchema);
