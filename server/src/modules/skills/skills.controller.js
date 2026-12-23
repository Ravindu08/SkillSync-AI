import { z } from 'zod';
import { ApiError, asyncHandler } from '../../middleware/errorHandler.js';
import { SkillProfile } from './skillProfile.model.js';
import { Membership } from '../organizations/membership.model.js';

const skillItemInput = z.object({
  name: z.string().trim().min(1).max(60),
  category: z.string().trim().max(40).optional().default('Technical'),
  proficiency: z.number().int().min(1).max(5),
  yearsExperience: z.number().min(0).max(50).optional().default(1),
});

export const upsertSkillProfileSchema = z.object({
  bio: z.string().trim().max(300).optional(),
  skills: z.array(skillItemInput).max(50),
});

export const listOrgSkills = asyncHandler(async (req, res) => {
  const profiles = await SkillProfile.find({ organizationId: req.organizationId })
    .populate('userId', 'name email avatarUrl')
    .lean();

  res.json({ success: true, data: profiles });
});

export const getMemberSkillProfile = asyncHandler(async (req, res) => {
  const userId = req.params.userId === 'me' ? req.user._id : req.params.userId;

  const membership = await Membership.findOne({
    organizationId: req.organizationId,
    userId,
  });
  if (!membership) {
    throw new ApiError(404, 'Member not found in this organization');
  }

  let profile = await SkillProfile.findOne({
    organizationId: req.organizationId,
    userId,
  })
    .populate('userId', 'name email avatarUrl')
    .lean();

  if (!profile) {
    profile = await SkillProfile.create({
      organizationId: req.organizationId,
      userId,
      skills: [],
    });
  }

  res.json({ success: true, data: profile });
});

export const updateMySkillProfile = asyncHandler(async (req, res) => {
  if (req.userRole === 'Viewer') {
    throw new ApiError(403, 'Viewers cannot edit skill profiles');
  }

  const { bio, skills } = req.body;

  // Preserve existing verification badges for unchanged skills
  const existing = await SkillProfile.findOne({
    organizationId: req.organizationId,
    userId: req.user._id,
  });

  const existingMap = new Map(
    (existing?.skills || []).map((s) => [s.normalizedName, s])
  );

  const normalizedSkills = skills.map((s) => {
    const normalizedName = s.name.trim().toLowerCase();
    const prev = existingMap.get(normalizedName);
    return {
      name: s.name.trim(),
      normalizedName,
      category: s.category || 'Technical',
      proficiency: s.proficiency,
      yearsExperience: s.yearsExperience ?? 1,
      verifiedBy: prev?.verifiedBy || null,
      verifiedAt: prev?.verifiedAt || null,
    };
  });

  const profile = await SkillProfile.findOneAndUpdate(
    { organizationId: req.organizationId, userId: req.user._id },
    {
      $set: {
        ...(bio !== undefined ? { bio } : {}),
        skills: normalizedSkills,
      },
    },
    { new: true, upsert: true }
  ).populate('userId', 'name email avatarUrl');

  res.json({ success: true, data: profile });
});

export const verifyMemberSkill = asyncHandler(async (req, res) => {
  const { userId, skillId } = req.params;
  const profile = await SkillProfile.findOne({
    organizationId: req.organizationId,
    userId,
  });

  if (!profile) throw new ApiError(404, 'Skill profile not found');

  const skill = profile.skills.id(skillId);
  if (!skill) throw new ApiError(404, 'Skill not found');

  if (skill.verifiedBy) {
    skill.verifiedBy = null;
    skill.verifiedAt = null;
  } else {
    skill.verifiedBy = req.user._id;
    skill.verifiedAt = new Date();
  }

  await profile.save();
  res.json({ success: true, data: profile });
});
