import { z } from 'zod';
import { ApiError, asyncHandler } from '../../middleware/errorHandler.js';
import { generateStructuredJSON } from './gemini.service.js';
import { RiskAnalysis } from './riskAnalysis.model.js';
import { Project } from '../projects/project.model.js';
import { Milestone } from '../projects/milestone.model.js';
import { Task } from '../tasks/task.model.js';
import { Membership } from '../organizations/membership.model.js';
import { SkillProfile } from '../skills/skillProfile.model.js';
import { createNotification } from '../notifications/notification.service.js';

export const planProjectSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(3000),
  targetWeeks: z.number().int().min(1).max(104).optional().default(8),
  teamSize: z.number().int().min(1).max(50).optional().default(4),
  constraints: z.string().trim().max(1000).optional().default(''),
});

export const breakdownTasksSchema = z.object({
  projectId: z.string().min(1),
  milestoneId: z.string().optional().nullable(),
  goalText: z.string().trim().min(5).max(2000),
  maxTasks: z.number().int().min(2).max(15).optional().default(6),
});

export const recommendAssigneesSchema = z.object({
  projectId: z.string().min(1),
  taskId: z.string().optional(),
  title: z.string().trim().min(2),
  requiredSkills: z
    .array(z.object({ name: z.string(), minProficiency: z.number().min(1).max(5).optional() }))
    .optional()
    .default([]),
  estimatedHours: z.number().min(0.5).max(500).optional().default(4),
});

export const analyzeRisksSchema = z.object({
  projectId: z.string().min(1),
});

export const updateRiskItemSchema = z.object({
  status: z.enum(['Open', 'Acknowledged', 'Mitigated', 'Dismissed']),
});

// Module 5: AI Project Planning (Returns Draft Plan - No Auto-Commit)
export const generateProjectPlan = asyncHandler(async (req, res) => {
  const { title, description, targetWeeks, teamSize, constraints } = req.body;

  const prompt = `You are a Senior Technical Project Manager. Create a realistic project plan in JSON for:
Title: ${title}
Description: ${description}
Target Duration: ${targetWeeks} weeks
Team Size: ${teamSize} members
Constraints: ${constraints || 'None specified'}

Return JSON matching this exact structure:
{
  "executiveSummary": "2-3 sentence refined scope summary",
  "recommendedDomains": ["string"],
  "milestones": [
    {
      "title": "string",
      "description": "string",
      "targetWeek": number,
      "order": number
    }
  ],
  "assumptions": ["string"],
  "initialRisks": ["string"]
}`;

  const aiResult = await generateStructuredJSON({
    organizationId: req.organizationId,
    userId: req.user._id,
    feature: 'planning',
    prompt,
  });

  const plan = aiResult?.milestones?.length
    ? aiResult
    : {
        executiveSummary: `Structured ${targetWeeks}-week delivery plan for "${title}" with a team of ${teamSize}, prioritizing core architecture, iterative feature delivery, and verification.`,
        recommendedDomains: ['Frontend', 'Backend API', 'Database', 'QA & Testing'],
        milestones: [
          {
            title: 'Phase 1: Discovery & Architecture',
            description: 'Finalize requirements, data models, and core system scaffolding.',
            targetWeek: Math.max(1, Math.round(targetWeeks * 0.2)),
            order: 1,
          },
          {
            title: 'Phase 2: Core Feature Implementation',
            description: 'Build primary user workflows, API endpoints, and UI views.',
            targetWeek: Math.max(2, Math.round(targetWeeks * 0.65)),
            order: 2,
          },
          {
            title: 'Phase 3: Integration, QA & Launch Readiness',
            description: 'End-to-end testing, performance tuning, and production deployment.',
            targetWeek: targetWeeks,
            order: 3,
          },
        ],
        assumptions: [
          `Team of ${teamSize} is available at standard weekly capacity.`,
          'Core requirements remain stable during active milestone sprints.',
        ],
        initialRisks: [
          'Scope expansion during Phase 2 without corresponding timeline adjustment.',
        ],
      };

  res.json({
    success: true,
    data: {
      isDraft: true,
      usedFallback: !aiResult?.milestones?.length,
      plan,
    },
  });
});

// Module 6: AI Task Breakdown (Returns Candidate Tasks - No Auto-Commit)
export const generateTaskBreakdown = asyncHandler(async (req, res) => {
  const { projectId, milestoneId, goalText, maxTasks } = req.body;

  const project = await Project.findOne({
    _id: projectId,
    organizationId: req.organizationId,
  }).lean();
  if (!project) throw new ApiError(404, 'Project not found');

  let milestoneTitle = '';
  if (milestoneId) {
    const ms = await Milestone.findOne({
      _id: milestoneId,
      projectId,
      organizationId: req.organizationId,
    }).lean();
    if (ms) milestoneTitle = ms.title;
  }

  const prompt = `You are a Senior Software Architect. Break down the following goal into ${maxTasks} concrete, actionable engineering/delivery tasks in JSON.
Project: ${project.name}
${milestoneTitle ? `Milestone: ${milestoneTitle}` : ''}
Goal/Scope: ${goalText}

Return JSON matching:
{
  "tasks": [
    {
      "title": "concise imperative title",
      "description": "clear implementation details",
      "acceptanceCriteria": "verifiable done criteria",
      "priority": "Low" | "Medium" | "High" | "Critical",
      "estimatedHours": number (between 2 and 40),
      "requiredSkills": [{ "name": "string", "minProficiency": 1-5 }]
    }
  ]
}`;

  const aiResult = await generateStructuredJSON({
    organizationId: req.organizationId,
    userId: req.user._id,
    feature: 'breakdown',
    prompt,
  });

  const tasks = aiResult?.tasks?.length
    ? aiResult.tasks.slice(0, maxTasks)
    : [
        {
          title: `Design schema & API contract for ${milestoneTitle || project.name}`,
          description: `Define data models, validation rules, and REST endpoints for: ${goalText.slice(0, 120)}`,
          acceptanceCriteria: 'Schema reviewed and endpoints documented.',
          priority: 'High',
          estimatedHours: 6,
          requiredSkills: [{ name: 'Node.js', minProficiency: 3 }, { name: 'MongoDB', minProficiency: 3 }],
        },
        {
          title: 'Implement backend service & route handlers',
          description: 'Build business logic, tenant isolation checks, and error handling.',
          acceptanceCriteria: 'All endpoints return expected responses and pass validation.',
          priority: 'High',
          estimatedHours: 10,
          requiredSkills: [{ name: 'Express.js', minProficiency: 3 }],
        },
        {
          title: 'Build responsive frontend UI components',
          description: 'Implement React components with Tailwind CSS and integrate API state.',
          acceptanceCriteria: 'UI renders cleanly on desktop and mobile with loading/error states.',
          priority: 'Medium',
          estimatedHours: 12,
          requiredSkills: [{ name: 'React', minProficiency: 3 }, { name: 'Tailwind CSS', minProficiency: 2 }],
        },
        {
          title: 'Write integration tests & verify edge cases',
          description: 'Test permissions, error states, and end-to-end user flow.',
          acceptanceCriteria: 'All critical paths verified with zero regressions.',
          priority: 'Medium',
          estimatedHours: 6,
          requiredSkills: [{ name: 'Testing', minProficiency: 2 }],
        },
      ];

  res.json({
    success: true,
    data: {
      isDraft: true,
      usedFallback: !aiResult?.tasks?.length,
      milestoneId: milestoneId || null,
      tasks,
    },
  });
});

// Module 7: Intelligent Task Assignment Recommendations (Hybrid Scoring + Gemini Rationale)
export const recommendAssignees = asyncHandler(async (req, res) => {
  const { projectId, title, requiredSkills, estimatedHours } = req.body;

  const project = await Project.findOne({
    _id: projectId,
    organizationId: req.organizationId,
  }).lean();
  if (!project) throw new ApiError(404, 'Project not found');

  const memberships = await Membership.find({
    organizationId: req.organizationId,
    role: { $ne: 'Viewer' },
  })
    .populate('userId', 'name avatarUrl')
    .lean();

  const profiles = await SkillProfile.find({
    organizationId: req.organizationId,
  }).lean();
  const profileMap = new Map(profiles.map((p) => [p.userId.toString(), p.skills || []]));

  const activeTasks = await Task.aggregate([
    {
      $match: {
        organizationId: project.organizationId,
        assigneeId: { $ne: null },
        status: { $in: ['To Do', 'In Progress', 'In Review'] },
      },
    },
    {
      $group: {
        _id: '$assigneeId',
        activeHours: { $sum: { $ifNull: ['$estimatedHours', 4] } },
      },
    },
  ]);
  const workloadMap = new Map(activeTasks.map((t) => [t._id.toString(), t.activeHours]));

  const reqSkillList = requiredSkills.map((s) => ({
    normalizedName: s.name.trim().toLowerCase(),
    name: s.name.trim(),
    minProficiency: s.minProficiency || 2,
  }));

  // Step 1: Deterministic scoring
  const scoredCandidates = memberships.map((m) => {
    const uid = m.userId._id.toString();
    const memberSkills = profileMap.get(uid) || [];
    const skillMap = new Map(memberSkills.map((s) => [s.normalizedName, s]));

    let skillScore = 0;
    const matchedSkills = [];
    const missingSkills = [];

    if (reqSkillList.length === 0) {
      skillScore = 75; // Neutral baseline when task has no specific skill tags
    } else {
      let totalPoints = 0;
      for (const reqS of reqSkillList) {
        const found = skillMap.get(reqS.normalizedName);
        if (found) {
          const ratio = Math.min(1.2, found.proficiency / reqS.minProficiency);
          totalPoints += ratio * 100;
          matchedSkills.push(`${found.name} (L${found.proficiency}${found.verifiedBy ? ' ✓' : ''})`);
        } else {
          missingSkills.push(reqS.name);
        }
      }
      skillScore = Math.min(100, Math.round(totalPoints / reqSkillList.length));
    }

    const activeHours = workloadMap.get(uid) || 0;
    const capacity = m.weeklyCapacityHours || 40;
    const currentUtilization = Math.round((activeHours / capacity) * 100);
    const projectedUtilization = Math.round(((activeHours + estimatedHours) / capacity) * 100);

    // Availability & capacity factor
    let capacityScore = Math.max(0, 100 - currentUtilization);
    if (m.availabilityStatus === 'On Leave') capacityScore = 0;
    else if (m.availabilityStatus === 'Busy') capacityScore = Math.round(capacityScore * 0.5);

    const compositeScore = Math.round(skillScore * 0.65 + capacityScore * 0.35);

    return {
      userId: uid,
      name: m.userId.name,
      role: m.role,
      availabilityStatus: m.availabilityStatus,
      currentUtilizationPct: currentUtilization,
      projectedUtilizationPct: projectedUtilization,
      skillMatchPct: skillScore,
      compositeScore,
      matchedSkills,
      missingSkills,
    };
  });

  scoredCandidates.sort((a, b) => b.compositeScore - a.compositeScore);
  const topCandidates = scoredCandidates.slice(0, 3);

  // Step 2: Optional Gemini rationale (anonymized IDs)
  let aiRationales = null;
  if (topCandidates.length > 0) {
    const anonymized = topCandidates.map((c, idx) => ({
      candidateKey: `C${idx + 1}`,
      skillMatchPct: c.skillMatchPct,
      currentUtilizationPct: c.currentUtilizationPct,
      projectedUtilizationPct: c.projectedUtilizationPct,
      availabilityStatus: c.availabilityStatus,
      matchedSkills: c.matchedSkills,
      missingSkills: c.missingSkills,
    }));

    const prompt = `You are an engineering resource allocation advisor. Given task "${title}" (${estimatedHours}h) and top 3 scored candidates, write a concise 1-sentence rationale and optional overload warning for each candidate.
Candidates: ${JSON.stringify(anonymized)}
Return JSON: { "rationales": { "C1": { "rationale": "string", "warning": "string or null" } } }`;

    const aiRes = await generateStructuredJSON({
      organizationId: req.organizationId,
      userId: req.user._id,
      feature: 'assignment',
      prompt,
    });
    aiRationales = aiRes?.rationales || null;
  }

  const recommendations = topCandidates.map((c, idx) => {
    const key = `C${idx + 1}`;
    const aiInfo = aiRationales?.[key];
    const fallbackRationale =
      c.matchedSkills.length > 0
        ? `${c.skillMatchPct}% skill match (${c.matchedSkills.join(', ')}) at ${c.currentUtilizationPct}% current workload.`
        : `Available at ${c.currentUtilizationPct}% workload (${c.availabilityStatus}).`;

    const fallbackWarning =
      c.projectedUtilizationPct > 100
        ? `Assigning this task projects ${c.projectedUtilizationPct}% capacity utilization.`
        : c.availabilityStatus === 'On Leave'
        ? 'Member is currently marked On Leave.'
        : null;

    return {
      ...c,
      rationale: aiInfo?.rationale || fallbackRationale,
      warning: aiInfo?.warning || fallbackWarning,
    };
  });

  res.json({
    success: true,
    data: {
      advisoryOnly: true,
      recommendations,
    },
  });
});

// Module 11: AI Project Risk Analysis
export const analyzeProjectRisks = asyncHandler(async (req, res) => {
  const { projectId } = req.body;

  const project = await Project.findOne({
    _id: projectId,
    organizationId: req.organizationId,
  }).lean();
  if (!project) throw new ApiError(404, 'Project not found');

  const tasks = await Task.find({
    organizationId: req.organizationId,
    projectId,
  }).lean();

  const milestones = await Milestone.find({
    organizationId: req.organizationId,
    projectId,
  }).lean();

  const now = new Date();
  const overdueTasks = tasks.filter(
    (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== 'Done'
  );
  const unassignedHigh = tasks.filter(
    (t) => !t.assigneeId && ['High', 'Critical'].includes(t.priority) && t.status !== 'Done'
  );

  // Aggregate workload per assignee (anonymized)
  const assigneeLoad = {};
  for (const t of tasks) {
    if (t.assigneeId && t.status !== 'Done') {
      const k = t.assigneeId.toString();
      assigneeLoad[k] = (assigneeLoad[k] || 0) + (t.estimatedHours || 4);
    }
  }
  const overloadedCount = Object.values(assigneeLoad).filter((h) => h > 40).length;

  const telemetry = {
    projectName: project.name,
    projectStatus: project.status,
    targetEndDate: project.targetEndDate,
    totalTasks: tasks.length,
    doneTasks: tasks.filter((t) => t.status === 'Done').length,
    inProgressTasks: tasks.filter((t) => t.status === 'In Progress').length,
    overdueTaskTitles: overdueTasks.map((t) => t.title).slice(0, 8),
    unassignedHighPriorityCount: unassignedHigh.length,
    overloadedMembersCount: overloadedCount,
    milestoneCount: milestones.length,
    overdueMilestones: milestones
      .filter((m) => m.dueDate && new Date(m.dueDate) < now && m.status !== 'Completed')
      .map((m) => m.title),
  };

  const prompt = `You are a Senior Delivery Risk Analyst. Analyze this project telemetry and identify concrete risks in JSON.
Telemetry: ${JSON.stringify(telemetry)}
Return JSON:
{
  "summary": "2-sentence overall risk posture",
  "risks": [
    {
      "title": "string",
      "category": "Schedule" | "Resource Overload" | "Skill Gap" | "Dependency Bottleneck" | "Scope Creep",
      "severity": "Low" | "Medium" | "High" | "Critical",
      "likelihood": "Low" | "Medium" | "High",
      "evidence": "specific metric or task observation",
      "mitigation": "actionable recommendation"
    }
  ]
}`;

  const aiResult = await generateStructuredJSON({
    organizationId: req.organizationId,
    userId: req.user._id,
    feature: 'risk',
    prompt,
  });

  let risks = aiResult?.risks || [];
  let summary = aiResult?.summary || '';
  const usedFallback = !aiResult?.risks?.length;

  if (usedFallback) {
    summary = `Analyzed ${tasks.length} tasks across ${milestones.length} milestones. ${overdueTasks.length} overdue tasks and ${unassignedHigh.length} unassigned high-priority items detected.`;
    if (overdueTasks.length > 0) {
      risks.push({
        title: `${overdueTasks.length} Overdue Active Task(s)`,
        category: 'Schedule',
        severity: overdueTasks.length >= 3 ? 'High' : 'Medium',
        likelihood: 'High',
        evidence: `Overdue: ${overdueTasks.map((t) => t.title).slice(0, 3).join(', ')}`,
        mitigation: 'Re-prioritize overdue items or adjust target milestone dates with stakeholders.',
      });
    }
    if (unassignedHigh.length > 0) {
      risks.push({
        title: `${unassignedHigh.length} Unassigned High/Critical Task(s)`,
        category: 'Dependency Bottleneck',
        severity: 'High',
        likelihood: 'High',
        evidence: 'Critical/High priority tasks currently have no owner.',
        mitigation: 'Use AI Assignee Recommendations to allocate owners immediately.',
      });
    }
    if (overloadedCount > 0) {
      risks.push({
        title: `${overloadedCount} Team Member(s) Exceeding 40h Active Load`,
        category: 'Resource Overload',
        severity: 'Medium',
        likelihood: 'Medium',
        evidence: 'Active estimated task hours exceed standard weekly capacity.',
        mitigation: 'Rebalance tasks to members with available capacity.',
      });
    }
    if (risks.length === 0) {
      risks.push({
        title: 'No Major Delivery Bottlenecks Detected',
        category: 'Schedule',
        severity: 'Low',
        likelihood: 'Low',
        evidence: `${telemetry.doneTasks}/${telemetry.totalTasks} tasks completed with no overdue items.`,
        mitigation: 'Continue monitoring WIP limits and upcoming milestone deadlines.',
      });
    }
  }

  const saved = await RiskAnalysis.create({
    organizationId: req.organizationId,
    projectId,
    generatedBy: 'User',
    triggeredByUserId: req.user._id,
    summary,
    risks,
    usedFallback,
  });

  // Notify project lead if High/Critical risk found
  const hasSevere = saved.risks.some((r) => ['High', 'Critical'].includes(r.severity));
  if (hasSevere && project.leadId) {
    await createNotification({
      organizationId: req.organizationId,
      recipientId: project.leadId,
      type: 'RISK_ALERT',
      title: `High Risk Detected: ${project.name}`,
      message: saved.summary,
      entityType: 'RiskAnalysis',
      entityId: saved._id,
    });
  }

  res.status(201).json({ success: true, data: saved });
});

export const getProjectRisks = asyncHandler(async (req, res) => {
  const analyses = await RiskAnalysis.find({
    organizationId: req.organizationId,
    projectId: req.params.projectId,
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  res.json({ success: true, data: analyses });
});

export const updateRiskItemStatus = asyncHandler(async (req, res) => {
  const { analysisId, riskItemId } = req.params;
  const analysis = await RiskAnalysis.findOne({
    _id: analysisId,
    organizationId: req.organizationId,
  });
  if (!analysis) throw new ApiError(404, 'Risk analysis not found');

  const item = analysis.risks.id(riskItemId);
  if (!item) throw new ApiError(404, 'Risk item not found');

  item.status = req.body.status;
  await analysis.save();

  res.json({ success: true, data: analysis });
});
