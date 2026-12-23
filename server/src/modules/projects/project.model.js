import mongoose from 'mongoose';

export const PROJECT_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Archived'];
export const PROJECT_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

const projectSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    description: {
      type: String,
      default: '',
      maxlength: 2000,
    },
    goals: {
      type: String,
      default: '',
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'Planning',
    },
    priority: {
      type: String,
      enum: PROJECT_PRIORITIES,
      default: 'Medium',
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    targetEndDate: {
      type: Date,
      default: null,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    memberIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

projectSchema.index({ organizationId: 1, status: 1 });

export const Project = mongoose.model('Project', projectSchema);
