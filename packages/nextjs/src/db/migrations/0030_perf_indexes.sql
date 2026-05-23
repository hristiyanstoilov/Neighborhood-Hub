-- Feed events actor lookup — improves feed filtering by actor
CREATE INDEX CONCURRENTLY IF NOT EXISTS feed_events_actor_id_idx ON feed_events (actor_id);
