-- A coupon request may trigger each notification type only once.
-- The edge handler reserves the notification row before attempting SMS.
CREATE UNIQUE INDEX IF NOT EXISTS account_notifications_request_type_uidx
ON public.account_notifications (request_id, notification_type)
WHERE request_id IS NOT NULL;
