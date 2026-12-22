import { defineUniqueValues } from "../type/utility";

/**
 * All values of the `data-tutorial-id` attribute that tour steps can highlight.
 *
 * Navigation entries use their navigation tree id as `data-tutorial-id` value, unless a dedicated `tourId` is set.
 */
export const TutorialTargetId = defineUniqueValues({
    // Navigation entries
    LIVE: "live",
    ENERGY_JOURNEY: "energy-journey",
    HISTORY: "history",
    HISTORY_EXPORT: "history-export",
    APP_CENTER: "appcenter",
    FAVORITES: "favorites",
    PROFILE: "profile",
    NAVIGATION_INFO: "navigation-info",

    // Layout
    NAVIGATION: "navigation",

    // Page elements
    ENERGY_MONITOR: "energy-monitor",
    SYSTEM_STATUS: "system-status",
    HISTORY_VIEW: "history-view",
    HISTORY_VIEW_DATE_PICKER: "history-view-date-picker",
    ENERGY_JOURNEY_APP_CENTER: "energy-journey-appcenter",
    PROFILE_ALERTING: "profile-alerting",
    PROFILE_INFO: "profile-info",

    // Consumer pages
    CONSUMER_SCHEDULE: "consumer-schedule",
    EVSE_STATUS: "evse-status",
    EVSE_POWER: "evse-power",
    EVSE_POWER_VALUE: "evse-power-value",
    EVSE_MODE: "evse-mode",
    EVSE_MODE_VALUE: "evse-mode-value",
    EVSE_BASE_MODE: "evse-base-mode",
    EVSE_STORAGE_PRIORITY: "evse-storage-priority",
    EVSE_PHASE_SWITCHING: "evse-phase-switching",
    EVSE_ENERGY_LIMIT: "evse-energy-limit",
    EVSE_ENERGY_LIMIT_VALUE: "evse-energy-limit-value",
    BRAIINS_POWER: "braiins-power",
    BRAIINS_POWER_VALUE: "braiins-power-value",
    BRAIINS_MODE: "braiins-mode",
    BRAIINS_MODE_VALUE: "braiins-mode-value",
    BRAIINS_BASE_MODE: "braiins-base-mode",
});

export type TutorialTargetId = (typeof TutorialTargetId)[keyof typeof TutorialTargetId];
