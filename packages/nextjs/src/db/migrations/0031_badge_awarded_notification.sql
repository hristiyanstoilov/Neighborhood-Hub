-- Add 'badge_awarded' to notifications.type CHECK constraint
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'request_accepted', 'request_rejected', 'new_request', 'request_cancelled', 'request_completed',
    'reservation_approved', 'reservation_rejected', 'reservation_new', 'reservation_cancelled', 'reservation_returned',
    'event_new_rsvp', 'event_cancelled', 'event_rsvp_cancelled',
    'drive_new_pledge', 'drive_pledge_fulfilled', 'drive_pledge_cancelled', 'drive_completed', 'drive_cancelled', 'drive_deleted',
    'food_reservation_new', 'food_reservation_approved', 'food_reservation_rejected', 'food_reservation_cancelled', 'food_reservation_picked_up', 'food_share_deleted',
    'badge_awarded'
  ));
