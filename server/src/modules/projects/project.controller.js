import { z } from 'zod';
import { ApiError, asyncHandler } from '../../middleware/errorHandler.js';
import { Project, PROJECT_STATUSES, PROJECT_PRIORITIES } from './project.model.js';
import { Milestone, MILESTONE_STATUSES } from './milestone.model.js';
import { Task } from '../tasks/task.model.js';
import { Membership } from '../organizations/membership.model.js';

export const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().default(''),
  goals: z.string().trim().max(2000).optional().default(''),
  status: z.enum(PROJECT_STATUSES).optional().default('Planning'),
  priority: z.enum(PROJECT_PRIORITIES).optional().default('Medium'),
  startDate: z.string().datetime().optional().or(z.string().optional()),
  targetEndDate: z.string().nullable().optional(),
  leadId: z.string().optional(),
  memberIds: z.array(z.string()).optional().default([]),
});

export const updateProjectSchema = createProjectSchema.partial();

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1000).optional().default(''),
  dueDate: z.string().nullable().optional(),
  status: z.enum(MILESTONE_STATUSES).optional().default('Planned'),
  order: z.number().optional().default(0),
});

export const updateMilestoneSchema = createMilestoneSchema.partial();

export const listProjects = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = { organizationId: req.organizationId };
  if (status) filter.status = status;

  // Members see projects they belong to; Owners/Admins/PMs/Viewers see org projects
  if (req.userRole === 'Member') {
    filter.$or = [{ memberIds: req.user._id }, { leadId: req.user._id }];
  }

  const projects = await Project.find(filter)
    .populate('leadId', 'name email avatarUrl')
    .populate('memberIds', 'name email avatarUrl')
    .sort({ updatedAt: -1 })
    .lean();

  // Attach quick task counts per project
  const projectIds = projects.map((p) => p._id);
  const taskCounts = await Task.aggregate([
    { $match: { organizationId: req.membership.organizationId, projectId: { $in: projectIds } } },
    {
      $group: {
        _id: { projectId: '$projectId', status: '$status' },
        count: { $sum: 1 },
      },
    },
  ]);

  const countMap = {};
  for (const row of taskCounts) {
    const pid = row._id.projectId.toString();
    if (!countMap[pid]) countMap[pid] = { total: 0, done: 0 };
    countMap[pid].total += row.count;
    if (row._id.status === 'Done') countMap[pid].done += row.count;
  }

  const enriched = projects.map((p) => ({
    ...p,
    stats: countMap[p._id.toString()] || { total: 0, done: 0 },
  }));

  res.json({ success: true, data: enriched });
});

export const createProject = asyncHandler(async (req, res) => {
  const { memberIds, leadId, ...rest } = req.body;
  const effectiveLeadId = leadId || req.user._id.toString();

  // Ensure lead and members belong to this organization
  const uniqueMembers = Array.from(new Set([...(memberIds || []), effectiveLeadId, req.user._id.toString()]));
  const validMemberships = await Membership.find({
    organizationId: req.organizationId,
    userId: { $in: uniqueMembers },
  }).lean();

  const validUserIds = validMemberships.map((m) => m.userId.toString());
  if (!validUserIds.includes(effectiveLeadId)) {
    throw new ApiError(400, 'Project lead must be a member of this organization');
  }

  const project = await Project.create({
    ...rest,
    organizationId: req.organizationId,
    leadId: effectiveLeadId,
    memberIds: validUserIds,
    createdBy: req.user._id,
  });

  const populated = await Project.findById(project._id)
    .populate('leadId', 'name email avatarUrl')
    .populate('memberIds', 'name email avatarUrl')
    .lean();

  res.status(201).json({ success: true, data: populated });
});

export const getProjectById = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    organizationId: req.organizationId,
  })
    .populate('leadId', 'name email avatarUrl')
    .populate('memberIds', 'name email avatarUrl')
    .lean();

  if (!project) throw new ApiError(404, 'Project not found');

  const milestones = await Milestone.find({
    organizationId: req.organizationId,
    projectId: project._id,
  })
    .sort({ order: 1, dueDate: 1 })
    .lean();

  res.json({ success: true, data: { ...project, milestones } });
});

export const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    organizationId: req.organizationId,
  });

  if (!project) throw new ApiError(404, 'Project not found');

  if (req.body.memberIds) {
    const valid = await Membership.find({
      organizationId: req.organizationId,
      userId: { $in: req.body.memberIds },
    }).lean();
    req.body.memberIds = valid.map((m) => m.userId);
  }

  Object.assign(project, req.body);
  await project.save();

  const populated = await Project.findById(project._id)
    .populate('leadId', 'name email avatarUrl')
    .populate('memberIds', 'name email avatarUrl')
    .lean();

  res.json({ success: true, data: populated });
});

export const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    organizationId: req.organizationId,
  });

  if (!project) throw new ApiError(404, 'Project not found');

  await Task.deleteMany({ organizationId: req.organizationId, projectId: project._id });
  await Milestone.deleteMany({ organizationId: req.organizationId, projectId: project._id });
  await project.deleteOne();

  res.json({ success: true, message: 'Project and related milestones/tasks deleted' });
});

// Milestones
export const createMilestone = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    organizationId: req.organizationId,
  });
  if (!project) throw new ApiError(404, 'Project not found');

  const milestone = await Milestone.create({
    ...req.body,
    organizationId: req.organizationId,
    projectId: project._id,
  });

  res.status(201).json({ success: true, data: milestone });
});

export const updateMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findOneAndUpdate(
    {
      _id: req.params.milestoneId,
      projectId: req.params.projectId,
      organizationId: req.organizationId,
    },
    { $set: req.body },
    { new: true }
  );

  if (!milestone) throw new ApiError(404, 'Milestone not found');
  res.json({ success: true, data: milestone });
});

export const deleteMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findOneAndDelete({
    _id: req.params.milestoneId,
    projectId: req.params.projectId,
    organizationId: req.organizationId,
  });

  if (!milestone) throw new ApiError(404, 'Milestone not found');

  await Task.updateMany(
    { organizationId: req.organizationId, milestoneId: milestone._id },
    { $set: { milestoneId: null } }
  );

  res.json({ success: true, message: 'Milestone deleted' });
});
