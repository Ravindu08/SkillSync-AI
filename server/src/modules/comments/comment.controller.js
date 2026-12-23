import { z } from 'zod';
import { ApiError, asyncHandler } from '../../middleware/errorHandler.js';
import { Comment } from './comment.model.js';
import { Task } from '../tasks/task.model.js';
import { emitToProject } from '../../sockets/index.js';
import { createNotification } from '../notifications/notification.service.js';

export const addCommentSchema = z.object({
  content: z.string().trim().min(1).max(2000),
  mentions: z.array(z.string()).optional().default([]),
});

export const listComments = asyncHandler(async (req, res) => {
  const comments = await Comment.find({
    organizationId: req.organizationId,
    taskId: req.params.taskId,
  })
    .populate('authorId', 'name email avatarUrl')
    .sort({ createdAt: 1 })
    .lean();

  res.json({ success: true, data: comments });
});

export const addComment = asyncHandler(async (req, res) => {
  if (req.userRole === 'Viewer') {
    throw new ApiError(403, 'Viewers cannot post comments');
  }

  const task = await Task.findOne({
    _id: req.params.taskId,
    organizationId: req.organizationId,
  });
  if (!task) throw new ApiError(404, 'Task not found');

  const comment = await Comment.create({
    organizationId: req.organizationId,
    projectId: task.projectId,
    taskId: task._id,
    authorId: req.user._id,
    content: req.body.content,
    mentions: req.body.mentions || [],
  });

  const populated = await Comment.findById(comment._id)
    .populate('authorId', 'name email avatarUrl')
    .lean();

  emitToProject(task.projectId.toString(), 'comment:added', populated);

  for (const mentionedUserId of req.body.mentions || []) {
    if (mentionedUserId !== req.user._id.toString()) {
      await createNotification({
        organizationId: req.organizationId,
        recipientId: mentionedUserId,
        type: 'COMMENT_MENTION',
        title: 'Mentioned in Task Comment',
        message: `${req.user.name} mentioned you on "${task.title}"`,
        entityType: 'Task',
        entityId: task._id,
      });
    }
  }

  res.status(201).json({ success: true, data: populated });
});
