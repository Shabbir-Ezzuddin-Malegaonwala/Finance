import { z } from 'zod';
import { NOTIFICATION_TYPES } from './notification.model.js';

const commaList = <Item extends z.ZodTypeAny>(itemSchema: Item) =>
  z
    .string()
    .transform((list) =>
      list
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    )
    .pipe(z.array(itemSchema).min(1));

export const notificationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  unread: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  type: commaList(z.enum(NOTIFICATION_TYPES)).optional(),
});

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;

export const notificationIdParamsSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id') });

export type NotificationIdParams = z.infer<typeof notificationIdParamsSchema>;
