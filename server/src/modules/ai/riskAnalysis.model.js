import mongoose from 'mongoose';

const riskItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Schedule', 'Resource Overload', 'Skill Gap', 'Dependency Bottleneck', 'Scope Creep'],
      default: 'Schedule',
    },
    severity: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium',
    },
    likelihood: {
      type: String,
      enum: ['Low', 'Medium', 'High'],
      default: 'Medium',
    },
    evidence: { type: String, default: '' },
    mitigation: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Open', 'Acknowledged', 'Mitigated', 'Dismissed'],
      default: 'Open',
    },
  },
  { _id: true }
);

const riskAnalysisSchema = new mongoose.Schema(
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
    generatedBy: {
      type: String,
      enum: ['User', 'Scheduled'],
      default: 'User',
    },
    triggeredByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    summary: { type: String, default: '' },
    risks: { type: [riskItemSchema], default: [] },
    usedFallback: { type: Boolean, default: false },
  },
  { timestamps: true }
);

riskAnalysisSchema.index({ organizationId: 1, projectId: 1, createdAt: -1 });

export const RiskAnalysis = mongoose.model('RiskAnalysis', riskAnalysisSchema);
