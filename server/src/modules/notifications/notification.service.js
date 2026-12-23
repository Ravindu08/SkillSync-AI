import { Notification } from './notification.model.js';
import { emitToUser } from '../../sockets/index.js';

export async function createNotification({
  organizationId,
  recipientId,
  type,
  title,
  message,
  entityType = 'Task',
  entityId = null,
}) {
  if (!recipientId) return null;

  const notification = await Notification.create({
    organizationId,
    recipientId,
    type,
    title,
    message,
    entityType,
    entityId,
  });

  emitToUser(recipientId.toString(), 'notification:new', notification);
  return notification;
}
