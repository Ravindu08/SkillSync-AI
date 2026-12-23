import { z } from 'zod';
import { ApiError, asyncHandler } from '../../middleware/errorHandler.js';
import { Task, TASK_STATUSES, TASK_PRIORITIES } from './task.model.js';
import { Project } from '../projects/project.model.js';
import { emitToProject } from '../../sockets/index.js';
import { createNotification } from '../notifications/notification.service.js';

const requiredSkillInput = z.object({
  name: z.string().trim().min(1),
  minProficiency: z.number().int().min(1).max(5).optional().default(2),
});

export const createTaskSchema = z.object({
  projectId: z.string().min(1),
  milestoneId: z.string().nullable().optional(),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(4000).optional().default(''),
  acceptanceCriteria: z.string().trim().max(2000).optional().default(''),
  status: z.enum(TASK_STATUSES).optional().default('To Do'),
  priority: z.enum(TASK_PRIORITIES).optional().default('Medium'),
  assigneeId: z.string().nullable().optional(),
  requiredSkills: z.array(requiredSkillInput).optional().default([]),
  estimatedHours: z.number().min(0.5).max(500).optional().default(4),
  dueDate: z.string().nullable().optional(),
  subtasks: z
    .array(z.object({ title: z.string().trim().min(1), completed: z.boolean().optional() }))
    .optional()
    .default([]),
  aiGenerated: z.boolean().optional().default(false),
});

export const updateTaskSchema = createTaskSchema.omit({ projectId: true }).partial().extend({
  actualHours: z.number().min(0).optional(),
});

export const moveTaskSchema = z.object({
  status: z.enum(TASK_STATUSES),
  order: z.number(),
  version: z.number().optional(),
});

export const batchCreateTasksSchema = z.object({
  projectId: z.string().min(1),
  tasks: z.array(createTaskSchema.omit({ projectId: true })).min(1).max(50),
});

function normalizeRequiredSkills(skills = []) {
  return skills.map((s) => ({
    name: s.name.trim(),
    normalizedName: s.name.trim().toLowerCase(),
    minProficiency: s.minProficiency ?? 2,
  }));
}

export const listTasks = asyncHandler(async (req, res) => {
  const { projectId, status, priority, assigneeId, milestoneId, search } = req.query;
  const filter = { organizationId: req.organizationId };

  if (projectId) filter.projectId = projectId;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assigneeId) filter.assigneeId = assigneeId === 'unassigned' ? null : assigneeId;
  if (milestoneId) filter.milestoneId = milestoneId;
  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }

  const tasks = await Task.find(filter)
    .populate('assigneeId', 'name email avatarUrl')
    .populate('milestoneId', 'title dueDate')
    .sort({ order: 1, createdAt: -1 })
    .lean();

  res.json({ success: true, data: tasks });
});

export const createTask = asyncHandler(async (req, res) => {
  if (req.userRole === 'Viewer') {
    throw new ApiError(403, 'Viewers cannot create tasks');
  }

  const project = await Project.findOne({
    _id: req.body.projectId,
    organizationId: req.organizationId,
  });
  if (!project) throw new ApiError(404, 'Project not found');

  const countInCol = await Task.countDocuments({
    organizationId: req.organizationId,
    projectId: project._id,
    status: req.body.status || 'To Do',
  });

  const task = await Task.create({
    ...req.body,
    requiredSkills: normalizeRequiredSkills(req.body.requiredSkills),
    organizationId: req.organizationId,
    order: countInCol * 1000,
    createdBy: req.user._id,
  });

  const populated = await Task.findById(task._id)
    .populate('assigneeId', 'name email avatarUrl')
    .populate('milestoneId', 'title dueDate')
    .lean();

  emitToProject(project._id.toString(), 'task:created', populated);

  if (task.assigneeId && task.assigneeId.toString() !== req.user._id.toString()) {
    await createNotification({
      organizationId: req.organizationId,
      recipientId: task.assigneeId,
      type: 'TASK_ASSIGNED',
      title: 'New Task Assigned',
      message: `${req.user.name} assigned you to "${task.title}"`,
      entityType: 'Task',
      entityId: task._id,
    });
  }

  res.status(201).json({ success: true, data: populated });
});

export const batchCreateTasks = asyncHandler(async (req, res) => {
  const { projectId, tasks } = req.body;

  const project = await Project.findOne({
    _id: projectId,
    organizationId: req.organizationId,
  });
  if (!project) throw new ApiError(404, 'Project not found');

  const docs = tasks.map((t, idx) => ({
    ...t,
    requiredSkills: normalizeRequiredSkills(t.requiredSkills),
    organizationId: req.organizationId,
    projectId: project._id,
    order: (idx + 1) * 1000,
    createdBy: req.user._id,
  }));

  const created = await Task.insertMany(docs);
  const ids = created.map((c) => c._id);
  const populated = await Task.find({ _id: { $in: ids } })
    .populate('assigneeId', 'name email avatarUrl')
    .populate('milestoneId', 'title dueDate')
    .lean();

  for (const t of populated) {
    emitToProject(project._id.toString(), 'task:created', t);
  }

  res.status(201).json({ success: true, data: populated });
});

export const updateTask = asyncHandler(async (req, res) => {
  if (req.userRole === 'Viewer') {
    throw new ApiError(403, 'Viewers cannot edit tasks');
  }

  const task = await Task.findOne({
    _id: req.params.taskId,
    organizationId: req.organizationId,
  });
  if (!task) throw new ApiError(404, 'Task not found');

  const prevAssignee = task.assigneeId?.toString();
  const prevStatus = task.status;

  if (req.body.requiredSkills) {
    req.body.requiredSkills = normalizeRequiredSkills(req.body.requiredSkills);
  }

  Object.assign(task, req.body);
  task.version += 1;
  await task.save();

  const populated = await Task.findById(task._id)
    .populate('assigneeId', 'name email avatarUrl')
    .populate('milestoneId', 'title dueDate')
    .lean();

  emitToProject(task.projectId.toString(), 'task:updated', populated);

  const newAssignee = task.assigneeId?.toString();
  if (newAssignee && newAssignee !== prevAssignee && newAssignee !== req.user._id.toString()) {
    await createNotification({
      organizationId: req.organizationId,
      recipientId: newAssignee,
      type: 'TASK_ASSIGNED',
      title: 'Task Assigned to You',
      message: `${req.user.name} assigned you to "${task.title}"`,
      entityType: 'Task',
      entityId: task._id,
    });
  } else if (
    task.status !== prevStatus &&
    task.assigneeId &&
    task.assigneeId.toString() !== req.user._id.toString()
  ) {
    await createNotification({
      organizationId: req.organizationId,
      recipientId: task.assigneeId,
      type: 'TASK_UPDATED',
      title: 'Task Status Updated',
      message: `"${task.title}" moved to ${task.status}`,
      entityType: 'Task',
      entityId: task._id,
    });
  }

  res.json({ success: true, data: populated });
});

export const moveTask = asyncHandler(async (req, res) => {
  if (req.userRole === 'Viewer') {
    throw new ApiError(403, 'Viewers cannot move tasks');
  }

  const { status, order, version } = req.body;
  const task = await Task.findOne({
    _id: req.params.taskId,
    organizationId: req.organizationId,
  });
  if (!task) throw new ApiError(404, 'Task not found');

  if (version !== undefined && task.version !== version) {
    throw new ApiError(409, 'Task was updated by another user. Refreshing board.');
  }

  task.status = status;
  task.order = order;
  task.version += 1;
  await task.save();

  const populated = await Task.findById(task._id)
    .populate('assigneeId', 'name email avatarUrl')
    .populate('milestoneId', 'title dueDate')
    .lean();

  emitToProject(task.projectId.toString(), 'task:moved', populated);

  res.json({ success: true, data: populated });
});

export const deleteTask = asyncHandler(async (req, res) => {
  if (req.userRole === 'Viewer') {
    throw new ApiError(403, 'Viewers cannot delete tasks');
  }

  const task = await Task.findOneAndDelete({
    _id: req.params.taskId,
    organizationId: req.organizationId,
  });
  if (!task) throw new ApiError(404, 'Task not found');

  emitToProject(task.projectId.toString(), 'task:deleted', {
    _id: task._id,
    projectId: task.projectId,
  });

  res.json({ success: true, message: 'Task deleted' });
});
