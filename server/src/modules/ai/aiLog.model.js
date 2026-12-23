import mongoose from 'mongoose';

const aiLogSchema = new mongoose.Schema(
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
    },
    feature: {
      type: String,
      enum: ['planning', 'breakdown', 'assignment', 'risk'],
      required: true,
    },
    model: {
      type: String,
      required: true,
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['success', 'fallback', 'error'],
      required: true,
    },
  },
  { timestamps: true }
);

aiLogSchema.index({ organizationId: 1, createdAt: -1 });

export const AiLog = mongoose.model('AiLog', aiLogSchema);
