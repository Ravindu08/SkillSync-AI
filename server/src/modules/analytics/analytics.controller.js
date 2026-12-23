import mongoose from 'mongoose';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { Project } from '../projects/project.model.js';
import { Milestone } from '../projects/milestone.model.js';
import { Task } from '../tasks/task.model.js';
import { Membership } from '../organizations/membership.model.js';
import { SkillProfile } from '../skills/skillProfile.model.js';

export const getOrgOverviewAnalytics = asyncHandler(async (req, res) => {
  const orgObjectId = new mongoose.Types.ObjectId(req.organizationId);
  const { projectId } = req.query;

  const taskMatch = { organizationId: orgObjectId };
  if (projectId) taskMatch.projectId = new mongoose.Types.ObjectId(projectId);

  const [
    projectsCount,
    tasksByStatus,
    tasksByPriority,
    overdueCount,
    memberWorkloads,
    skillProfiles,
  ] = await Promise.all([
    Project.countDocuments({ organizationId: orgObjectId, status: { $ne: 'Archived' } }),
    Task.aggregate([
      { $match: taskMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: taskMatch },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Task.countDocuments({
      ...taskMatch,
      dueDate: { $lt: new Date() },
      status: { $ne: 'Done' },
    }),
    Task.aggregate([
      {
        $match: {
          ...taskMatch,
          assigneeId: { $ne: null },
          status: { $in: ['To Do', 'In Progress', 'In Review'] },
        },
      },
      {
        $group: {
          _id: '$assigneeId',
          activeHours: { $sum: { $ifNull: ['$estimatedHours', 4] } },
          taskCount: { $sum: 1 },
        },
      },
    ]),
    SkillProfile.find({ organizationId: orgObjectId }).lean(),
  ]);

  const memberships = await Membership.find({ organizationId: orgObjectId })
    .populate('userId', 'name')
    .lean();

  const wlMap = new Map(memberWorkloads.map((w) => [w._id.toString(), w]));
  const teamUtilization = memberships
    .filter((m) => m.role !== 'Viewer')
    .map((m) => {
      const uid = m.userId?._id?.toString();
      const wl = wlMap.get(uid) || { activeHours: 0, taskCount: 0 };
      const capacity = m.weeklyCapacityHours || 40;
      return {
        name: m.userId?.name || 'Unknown',
        activeHours: wl.activeHours,
        capacity,
        utilizationPct: Math.round((wl.activeHours / capacity) * 100),
        taskCount: wl.taskCount,
      };
    });

  // Aggregate top skills across organization
  const skillCounts = {};
  for (const profile of skillProfiles) {
    for (const s of profile.skills || []) {
      if (!skillCounts[s.name]) {
        skillCounts[s.name] = { name: s.name, count: 0, avgProficiency: 0, totalProf: 0 };
      }
      skillCounts[s.name].count += 1;
      skillCounts[s.name].totalProf += s.proficiency;
    }
  }

  const topSkills = Object.values(skillCounts)
    .map((s) => ({
      name: s.name,
      members: s.count,
      avgProficiency: Number((s.totalProf / s.count).toFixed(1)),
    }))
    .sort((a, b) => b.members - a.members)
    .slice(0, 10);

  let milestonesSummary = [];
  if (projectId) {
    const milestones = await Milestone.find({
      organizationId: orgObjectId,
      projectId: new mongoose.Types.ObjectId(projectId),
    })
      .sort({ order: 1 })
      .lean();
    milestonesSummary = milestones;
  }

  res.json({
    success: true,
    data: {
      projectsCount,
      overdueCount,
      tasksByStatus: tasksByStatus.map((r) => ({ status: r._id, count: r.count })),
      tasksByPriority: tasksByPriority.map((r) => ({ priority: r._id, count: r.count })),
      teamUtilization,
      topSkills,
      milestones: milestonesSummary,
    },
  });
});
