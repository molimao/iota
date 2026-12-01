export const ALERT_REASONS = [
  "iota_not_found",
  "iota_idle",
  "provider_offline",
  "iota_registration_expired",
  "iota_registration_failed",
  "iota_reset_loop",
  "iota_api_unreachable",
  "iota_worker_crashed",
  "iota_agent_offline",
  "iota_worker_stopped",
  "iota_queue_stalled",
  "iota_online_no_rewards",
  "iota_training_blocked",
] as const;

export type AlertReason = (typeof ALERT_REASONS)[number];
