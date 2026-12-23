import crypto from 'crypto';
import { z } from 'zod';
import { ApiError, asyncHandler } from '../../middleware/errorHandler.js';
import { Organization } from './organization.model.js';
import { Membership, ORG_ROLES, AVAILABILITY_STATUSES } from './membership.model.js';
import { Invitation } from './invitation.model.js';
import { SkillProfile } from '../skills/skillProfile.model.js';
import { Task } from '../tasks/task.model.js';
import { User } from '../auth/user.model.js';

export const createOrgSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().default(''),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  role: z.enum(['Admin', 'ProjectManager', 'Member', 'Viewer']).default('Member'),
});

export const updateMemberSchema = z.object({
  role: z.enum(ORG_ROLES).optional(),
  title: z.string().trim().max(80).optional(),
  teams: z.array(z.string().trim().max(40)).optional(),
  weeklyCapacityHours: z.number().min(1).max(80).optional(),
  availabilityStatus: z.enum(AVAILABILITY_STATUSES).optional(),
});

function slugify(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `${base || 'org'}-${crypto.randomBytes(3).toString('hex')}`;
}

export const createOrganization = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  const org = await Organization.create({
    name,
    slug: slugify(name),
    description,
    ownerId: req.user._id,
  });

  const membership = await Membership.create({
    organizationId: org._id,
    userId: req.user._id,
    role: 'Owner',
    title: 'Organization Owner',
  });

  await SkillProfile.create({
    organizationId: org._id,
    userId: req.user._id,
    skills: [],
  });

  res.status(201).json({
    success: true,
    data: { organization: org, membership },
  });
});

export const getCurrentOrganization = asyncHandler(async (req, res) => {
  const org = await Organization.findById(req.organizationId).lean();
  if (!org) throw new ApiError(404, 'Organization not found');

  res.json({ success: true, data: { organization: org, membership: req.membership } });
});

export const listMembers = asyncHandler(async (req, res) => {
  const members = await Membership.find({ organizationId: req.organizationId })
    .populate('userId', 'name email avatarUrl')
    .sort({ joinedAt: 1 })
    .lean();

  // Compute active task hours per member for workload visibility
  const activeTasks = await Task.aggregate([
    {
      $match: {
        organizationId: req.membership.organizationId,
        assigneeId: { $ne: null },
        status: { $in: ['To Do', 'In Progress', 'In Review'] },
      },
    },
    {
      $group: {
        _id: '$assigneeId',
        activeHours: { $sum: { $ifNull: ['$estimatedHours', 4] } },
        activeTaskCount: { $sum: 1 },
      },
    },
  ]);

  const workloadMap = new Map(
    activeTasks.map((t) => [t._id.toString(), t])
  );

  const enriched = members.map((m) => {
    const uid = m.userId?._id?.toString();
    const wl = workloadMap.get(uid) || { activeHours: 0, activeTaskCount: 0 };
    const utilizationPct = Math.round(
      (wl.activeHours / (m.weeklyCapacityHours || 40)) * 100
    );
    return {
      ...m,
      workload: {
        activeHours: wl.activeHours,
        activeTaskCount: wl.activeTaskCount,
        utilizationPct,
      },
    };
  });

  res.json({ success: true, data: enriched });
});

export const inviteMember = asyncHandler(async (req, res) => {
  const { email, role } = req.body;

  // Check if user already in org
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    const existingMembership = await Membership.findOne({
      organizationId: req.organizationId,
      userId: existingUser._id,
    });
    if (existingMembership) {
      throw new ApiError(409, 'User is already a member of this organization');
    }
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const invitation = await Invitation.create({
    organizationId: req.organizationId,
    email,
    role,
    tokenHash,
    invitedBy: req.user._id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  res.status(201).json({
    success: true,
    data: {
      invitation: {
        id: invitation._id,
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
      },
      // Returned for MVP / dev testing so invite flow works without SMTP
      inviteToken: rawToken,
    },
  });
});

export const acceptInvitation = asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (!token) throw new ApiError(400, 'Invitation token is required');

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const invitation = await Invitation.findOne({
    tokenHash,
    status: 'Pending',
    expiresAt: { $gt: new Date() },
  });

  if (!invitation) {
    throw new ApiError(400, 'Invalid or expired invitation token');
  }

  if (invitation.email !== req.user.email.toLowerCase()) {
    throw new ApiError(403, 'This invitation was issued to a different email address');
  }

  const existing = await Membership.findOne({
    organizationId: invitation.organizationId,
    userId: req.user._id,
  });

  if (!existing) {
    await Membership.create({
      organizationId: invitation.organizationId,
      userId: req.user._id,
      role: invitation.role,
    });

    await SkillProfile.findOneAndUpdate(
      { organizationId: invitation.organizationId, userId: req.user._id },
      { $setOnInsert: { organizationId: invitation.organizationId, userId: req.user._id, skills: [] } },
      { upsert: true }
    );
  }

  invitation.status = 'Accepted';
  await invitation.save();

  const org = await Organization.findById(invitation.organizationId).lean();
  res.json({ success: true, data: { organization: org } });
});

export const updateMember = asyncHandler(async (req, res) => {
  const { memberId } = req.params;
  const updates = req.body;

  const membership = await Membership.findOne({
    _id: memberId,
    organizationId: req.organizationId,
  });

  if (!membership) {
    throw new ApiError(404, 'Member not found in this organization');
  }

  if (updates.role && membership.role === 'Owner' && updates.role !== 'Owner') {
    throw new ApiError(400, 'Cannot demote the organization Owner');
  }

  if (updates.role === 'Owner' && req.userRole !== 'Owner') {
    throw new ApiError(403, 'Only the Owner can assign Owner role');
  }

  // Only Owner/Admin can change roles; members can update their own availability/capacity
  const isSelf = membership.userId.toString() === req.user._id.toString();
  const isAdmin = ['Owner', 'Admin'].includes(req.userRole);

  if (!isAdmin && !isSelf) {
    throw new ApiError(403, 'Insufficient permissions to update this member');
  }

  if (!isAdmin && (updates.role || updates.teams)) {
    throw new ApiError(403, 'Only Admins or Owners can modify roles or teams');
  }

  Object.assign(membership, updates);
  await membership.save();

  res.json({ success: true, data: membership });
});

export const removeMember = asyncHandler(async (req, res) => {
  const { memberId } = req.params;
  const membership = await Membership.findOne({
    _id: memberId,
    organizationId: req.organizationId,
  });

  if (!membership) throw new ApiError(404, 'Member not found');
  if (membership.role === 'Owner') {
    throw new ApiError(400, 'Cannot remove the organization Owner');
  }

  // Unassign open tasks belonging to the removed member
  await Task.updateMany(
    {
      organizationId: req.organizationId,
      assigneeId: membership.userId,
      status: { $ne: 'Done' },
    },
    { $set: { assigneeId: null } }
  );

  await membership.deleteOne();
  res.json({ success: true, message: 'Member removed and open tasks unassigned' });
});
