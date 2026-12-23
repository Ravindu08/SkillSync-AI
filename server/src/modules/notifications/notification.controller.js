import { ApiError, asyncHandler } from '../../middleware/errorHandler.js';
import { Notification } from './notification.model.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const filter = {
    organizationId: req.organizationId,
    recipientId: req.user._id,
  };
  if (req.query.unread === 'true') {
    filter.isRead = false;
  }

  const notifications = await Notification.find(filter)
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const unreadCount = await Notification.countDocuments({
    organizationId: req.organizationId,
    recipientId: req.user._id,
    isRead: false,
  });

  res.json({ success: true, data: { notifications, unreadCount } });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notif = await Notification.findOneAndUpdate(
    {
      _id: req.params.notificationId,
      organizationId: req.organizationId,
      recipientId: req.user._id,
    },
    { $set: { isRead: true } },
    { new: true }
  );

  if (!notif) throw new ApiError(404, 'Notification not found');
  res.json({ success: true, data: notif });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    {
      organizationId: req.organizationId,
      recipientId: req.user._id,
      isRead: false,
    },
    { $set: { isRead: true } }
  );

  res.json({ success: true, message: 'All notifications marked as read' });
});
