import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { User } from './modules/auth/user.model.js';
import { Organization } from './modules/organizations/organization.model.js';
import { Membership } from './modules/organizations/membership.model.js';
import { SkillProfile } from './modules/skills/skillProfile.model.js';
import { Project } from './modules/projects/project.model.js';
import { Milestone } from './modules/projects/milestone.model.js';
import { Task } from './modules/tasks/task.model.js';
import { Comment } from './modules/comments/comment.model.js';

async function runSeed() {
  await connectDB();

  // 1. Find existing user/org or create a primary demo owner
  let primaryUser = await User.findOne({ email: 'tharushagimhan01@gmail.com' });
  if (!primaryUser) {
    primaryUser = await User.findOne();
  }

  if (!primaryUser) {
    const passwordHash = await User.hashPassword('Demo@2026');
    primaryUser = await User.create({
      name: 'Ravindu Tharusha',
      email: 'tharushagimhan01@gmail.com',
      passwordHash,
    });
    console.log('Created primary user: tharushagimhan01@gmail.com / Demo@2026');
  }

  let orgMembership = await Membership.findOne({ userId: primaryUser._id });
  let org;
  if (orgMembership) {
    org = await Organization.findById(orgMembership.organizationId);
  } else {
    org = await Organization.create({
      name: 'Maga Engineering',
      slug: `maga-eng-${Date.now().toString(36)}`,
      description: 'Core product & AI delivery workspace',
      ownerId: primaryUser._id,
    });
    orgMembership = await Membership.create({
      organizationId: org._id,
      userId: primaryUser._id,
      role: 'Owner',
      title: 'Engineering Lead',
      weeklyCapacityHours: 40,
      availabilityStatus: 'Available',
    });
  }

  console.log(`Seeding demo data into organization: ${org.name} (${org._id})`);

  // 2. Create demo teammates
  const teammates = [
    {
      name: 'Nethmi Perera',
      email: 'nethmi.demo@skillsync.dev',
      role: 'ProjectManager',
      title: 'Senior Frontend Engineer',
      weeklyCapacityHours: 40,
      availabilityStatus: 'Available',
      bio: 'React, Tailwind CSS, and dnd-kit specialist.',
      skills: [
        { name: 'React', category: 'Technical', proficiency: 5, yearsExperience: 4 },
        { name: 'Tailwind CSS', category: 'Design', proficiency: 5, yearsExperience: 3 },
        { name: 'TypeScript', category: 'Technical', proficiency: 4, yearsExperience: 3 },
      ],
    },
    {
      name: 'Kasun Silva',
      email: 'kasun.demo@skillsync.dev',
      role: 'Member',
      title: 'Backend & AI Engineer',
      weeklyCapacityHours: 40,
      availabilityStatus: 'Available',
      bio: 'Node.js, MongoDB Atlas, Socket.IO, and Gemini integrations.',
      skills: [
        { name: 'Node.js', category: 'Technical', proficiency: 5, yearsExperience: 4 },
        { name: 'MongoDB', category: 'Technical', proficiency: 4, yearsExperience: 3 },
        { name: 'Socket.IO', category: 'Technical', proficiency: 4, yearsExperience: 2 },
      ],
    },
    {
      name: 'Dilshan Fernando',
      email: 'dilshan.demo@skillsync.dev',
      role: 'Member',
      title: 'QA & DevOps Engineer',
      weeklyCapacityHours: 35,
      availabilityStatus: 'Busy',
      bio: 'Automated testing, CI/CD, and performance monitoring.',
      skills: [
        { name: 'Testing', category: 'QA', proficiency: 5, yearsExperience: 4 },
        { name: 'Docker', category: 'DevOps', proficiency: 4, yearsExperience: 3 },
        { name: 'Node.js', category: 'Technical', proficiency: 3, yearsExperience: 2 },
      ],
    },
  ];

  const defaultPasswordHash = await User.hashPassword('Demo@2026');
  const memberUsers = [primaryUser];

  // Ensure primary user has rich skills too
  await SkillProfile.findOneAndUpdate(
    { organizationId: org._id, userId: primaryUser._id },
    {
      $set: {
        bio: 'Full-Stack Architect & Technical Lead',
        skills: [
          {
            name: 'React',
            normalizedName: 'react',
            category: 'Technical',
            proficiency: 5,
            yearsExperience: 4,
            verifiedBy: primaryUser._id,
            verifiedAt: new Date(),
          },
          {
            name: 'Node.js',
            normalizedName: 'node.js',
            category: 'Technical',
            proficiency: 5,
            yearsExperience: 4,
            verifiedBy: primaryUser._id,
            verifiedAt: new Date(),
          },
          {
            name: 'MongoDB',
            normalizedName: 'mongodb',
            category: 'Technical',
            proficiency: 4,
            yearsExperience: 3,
            verifiedBy: primaryUser._id,
            verifiedAt: new Date(),
          },
        ],
      },
    },
    { upsert: true }
  );

  for (const tm of teammates) {
    let u = await User.findOne({ email: tm.email });
    if (!u) {
      u = await User.create({
        name: tm.name,
        email: tm.email,
        passwordHash: defaultPasswordHash,
      });
    }
    memberUsers.push(u);

    await Membership.findOneAndUpdate(
      { organizationId: org._id, userId: u._id },
      {
        $setOnInsert: {
          organizationId: org._id,
          userId: u._id,
          role: tm.role,
          title: tm.title,
          weeklyCapacityHours: tm.weeklyCapacityHours,
          availabilityStatus: tm.availabilityStatus,
        },
      },
      { upsert: true }
    );

    await SkillProfile.findOneAndUpdate(
      { organizationId: org._id, userId: u._id },
      {
        $set: {
          bio: tm.bio,
          skills: tm.skills.map((s) => ({
            ...s,
            normalizedName: s.name.toLowerCase(),
            verifiedBy: primaryUser._id,
            verifiedAt: new Date(),
          })),
        },
      },
      { upsert: true }
    );
  }

  const [owner, nethmi, kasun, dilshan] = memberUsers;

  // 3. Create Demo Project (skip if already seeded)
  let project = await Project.findOne({
    organizationId: org._id,
    name: 'SkillSync Enterprise Portal v2',
  });

  if (!project) {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const in5Days = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

    project = await Project.create({
      organizationId: org._id,
      name: 'SkillSync Enterprise Portal v2',
      description:
        'Next-generation real-time analytics, AI risk forecasting, and skill-matched sprint execution portal.',
      goals: 'Launch real-time Kanban collaboration, AI risk alerts, and executive reporting.',
      status: 'Active',
      priority: 'High',
      startDate: now,
      targetEndDate: in30Days,
      leadId: owner._id,
      memberIds: memberUsers.map((u) => u._id),
      createdBy: owner._id,
    });

    const [m1, m2, m3] = await Milestone.insertMany([
      {
        organizationId: org._id,
        projectId: project._id,
        title: 'Phase 1: Core API & Auth',
        description: 'Multi-tenant RBAC, JWT rotation, and MongoDB indexes.',
        dueDate: in5Days,
        status: 'Completed',
        order: 1,
      },
      {
        organizationId: org._id,
        projectId: project._id,
        title: 'Phase 2: Real-Time Kanban & AI',
        description: 'Socket.IO sync, dnd-kit board, and Gemini recommendations.',
        dueDate: in5Days,
        status: 'In Progress',
        order: 2,
      },
      {
        organizationId: org._id,
        projectId: project._id,
        title: 'Phase 3: QA & Production Launch',
        description: 'Load testing, security audit, and deployment.',
        dueDate: in30Days,
        status: 'Planned',
        order: 3,
      },
    ]);

    const demoTasks = [
      {
        title: 'Configure MongoDB Atlas multi-tenant indexes',
        description: 'Ensure all tenant collections enforce organizationId indexing.',
        status: 'Done',
        priority: 'High',
        assigneeId: kasun._id,
        milestoneId: m1._id,
        estimatedHours: 6,
        requiredSkills: [{ name: 'MongoDB', normalizedName: 'mongodb', minProficiency: 3 }],
      },
      {
        title: 'Implement JWT refresh token rotation',
        description: 'HttpOnly secure cookie rotation and logout revocation.',
        status: 'Done',
        priority: 'Critical',
        assigneeId: owner._id,
        milestoneId: m1._id,
        estimatedHours: 8,
        requiredSkills: [{ name: 'Node.js', normalizedName: 'node.js', minProficiency: 4 }],
      },
      {
        title: 'Build drag-and-drop Kanban board with dnd-kit',
        description: 'Support optimistic column moves and keyboard accessibility.',
        status: 'In Review',
        priority: 'High',
        assigneeId: nethmi._id,
        milestoneId: m2._id,
        estimatedHours: 12,
        requiredSkills: [
          { name: 'React', normalizedName: 'react', minProficiency: 4 },
          { name: 'Tailwind CSS', normalizedName: 'tailwind css', minProficiency: 3 },
        ],
      },
      {
        title: 'Add Socket.IO live presence & board sync',
        description: 'Broadcast task:moved and comment:added events to project rooms.',
        status: 'In Progress',
        priority: 'High',
        assigneeId: kasun._id,
        milestoneId: m2._id,
        estimatedHours: 10,
        dueDate: yesterday, // intentionally overdue for AI Risk Analysis demo
        requiredSkills: [{ name: 'Socket.IO', normalizedName: 'socket.io', minProficiency: 3 }],
      },
      {
        title: 'Design Recharts team utilization dashboard',
        description: 'Visualize active hours vs weekly capacity across members.',
        status: 'In Progress',
        priority: 'Medium',
        assigneeId: nethmi._id,
        milestoneId: m2._id,
        estimatedHours: 8,
        requiredSkills: [{ name: 'React', normalizedName: 'react', minProficiency: 3 }],
      },
      {
        title: 'Write E2E integration tests for RBAC & tenant isolation',
        description: 'Verify cross-org requests return 403 Forbidden.',
        status: 'To Do',
        priority: 'Critical',
        assigneeId: null, // unassigned for AI Suggest Assignees demo!
        milestoneId: m3._id,
        estimatedHours: 10,
        dueDate: in5Days,
        requiredSkills: [
          { name: 'Testing', normalizedName: 'testing', minProficiency: 4 },
          { name: 'Node.js', normalizedName: 'node.js', minProficiency: 3 },
        ],
      },
      {
        title: 'Optimize Gemini prompt JSON schema validation',
        description: 'Ensure deterministic fallback triggers cleanly on timeout.',
        status: 'To Do',
        priority: 'High',
        assigneeId: null, // unassigned for AI Suggest Assignees demo!
        milestoneId: m2._id,
        estimatedHours: 6,
        requiredSkills: [{ name: 'Node.js', normalizedName: 'node.js', minProficiency: 4 }],
      },
      {
        title: 'Set up Docker production build & healthchecks',
        description: 'Multi-stage Dockerfile for client and server.',
        status: 'Backlog',
        priority: 'Medium',
        assigneeId: dilshan._id,
        milestoneId: m3._id,
        estimatedHours: 8,
        requiredSkills: [{ name: 'Docker', normalizedName: 'docker', minProficiency: 3 }],
      },
    ];

    const createdTasks = await Task.insertMany(
      demoTasks.map((t, idx) => ({
        ...t,
        organizationId: org._id,
        projectId: project._id,
        order: (idx + 1) * 1000,
        createdBy: owner._id,
      }))
    );

    await Comment.create({
      organizationId: org._id,
      projectId: project._id,
      taskId: createdTasks[3]._id,
      authorId: nethmi._id,
      content: 'Kanban optimistic drag-and-drop is ready — testing Socket.IO room sync next!',
    });

    console.log(`Seeded project "${project.name}" with 3 milestones and ${createdTasks.length} tasks.`);
  } else {
    console.log(`Demo project "${project.name}" already exists — skipping duplicate creation.`);
  }

  await mongoose.disconnect();
  console.log('✅ Demo seed completed!');
}

runSeed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
