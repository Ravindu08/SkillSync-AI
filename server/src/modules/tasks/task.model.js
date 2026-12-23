import mongoose from 'mongoose';

export const TASK_STATUSES = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done'];
export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

const taskSchema = new mongoose.Schema(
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
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Milestone',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: 180,
    },
    description: {
      type: String,
      default: '',
      maxlength: 4000,
    },
    acceptanceCriteria: {
      type: String,
      default: '',
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'To Do',
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'Medium',
    },
    order: {
      type: Number,
      default: 0,
    },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    requiredSkills: {
      type: [
        {
          name: { type: String, required: true, trim: true },
          normalizedName: { type: String, required: true, lowercase: true, trim: true },
          minProficiency: { type: Number, default: 2, min: 1, max: 5 },
        },
      ],
      default: [],
    },
    estimatedHours: {
      type: Number,
      default: 4,
      min: 0.5,
      max: 500,
    },
    actualHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    subtasks: {
      type: [
        {
          title: { type: String, required: true, trim: true },
          completed: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    aiGenerated: {
      type: Boolean,
      default: false,
    },
    version: {
      type: Number,
      default: 1,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

taskSchema.index({ organizationId: 1, projectId: 1, status: 1, order: 1 });
taskSchema.index({ organizationId: 1, assigneeId: 1, status: 1 });

export const Task = mongoose.model('Task', taskSchema);
