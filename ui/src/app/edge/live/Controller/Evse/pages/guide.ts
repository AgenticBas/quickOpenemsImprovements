import { TranslateService } from "@ngx-translate/core";
import { EdgeConfig } from "src/app/shared/shared";
import { PageGuide } from "src/app/shared/tour/page-guide";
import { TutorialTargetId } from "src/app/shared/tour/tutorial-target-id";

/**
 * Explains the page of a charge point and the sub pages that change how the vehicle is charged.
 *
 * @param translate The translate service
 * @param component The EVSE single controller
 * @param areSmartEventsSupported Whether the schedule offers smart events
 * @returns The guide
 */
export function getEvseGuide(
    translate: TranslateService,
    component: EdgeConfig.Component,
    areSmartEventsSupported: boolean,
): PageGuide {
    return {
        id: "evse",
        path: "/evse/" + component.id,
        steps: [
            {
                id: "welcome",
                version: "2027.1.0",
                title: component.alias,
                text: translate.instant("EVSE_SINGLE.GUIDE.WELCOME"),
                position: "center",
            },
            {
                id: "status",
                version: "2027.1.0",
                title: translate.instant("GENERAL.STATUS"),
                text: translate.instant("EVSE_SINGLE.GUIDE.STATUS"),
                targets: [{ id: TutorialTargetId.EVSE_STATUS }],
            },
            {
                id: "power",
                version: "2027.1.0",
                title: translate.instant("GENERAL.POWER"),
                text: translate.instant("EVSE_SINGLE.GUIDE.POWER"),
                targets: [
                    { id: TutorialTargetId.EVSE_POWER },
                    { id: TutorialTargetId.EVSE_POWER_VALUE, mergeWithPrevious: true },
                ],
                // The chart is missing without energy scheduler data
                optional: true,
            },
            {
                id: "mode",
                version: "2027.1.0",
                title: translate.instant("GENERAL.MODE"),
                text: translate.instant("EVSE_SINGLE.GUIDE.MODE"),
                targets: [
                    { id: TutorialTargetId.EVSE_MODE },
                    { id: TutorialTargetId.EVSE_MODE_VALUE, mergeWithPrevious: true },
                ],
            },
            {
                id: "sub-pages",
                version: "2027.1.0",
                title: translate.instant("TOUR.SUB_PAGES.TITLE"),
                text: translate.instant("TOUR.SUB_PAGES.TEXT"),
                highlightSubPages: true,
                optional: true,
            },
            {
                id: "base-mode",
                version: "2027.1.0",
                title: translate.instant("EDGE.INDEX.WIDGETS.EVSE.CHARGE_MODE"),
                text: translate.instant("EVSE_SINGLE.GUIDE.BASE_MODE"),
                targets: [{ id: TutorialTargetId.EVSE_BASE_MODE }],
                route: "/charge-mode",
            },
            {
                id: "storage-priority",
                version: "2027.1.0",
                title: translate.instant("EVSE_SINGLE.SETTINGS.STORAGE_PRIORITY"),
                text: translate.instant("EVSE_SINGLE.GUIDE.STORAGE_PRIORITY"),
                targets: [{ id: TutorialTargetId.EVSE_STORAGE_PRIORITY }],
                route: "/charge-mode",
                optional: true,
            },
            {
                id: "schedule",
                version: "2027.1.0",
                title: translate.instant("EDGE.INDEX.WIDGETS.EVSE.SCHEDULE.SCHEDULE"),
                contentBlocks: [
                    { text: translate.instant("EVSE_SINGLE.GUIDE.SCHEDULE") },
                    {
                        heading: translate.instant("EVSE_SINGLE.SCHEDULE.MANUAL_EVENTS.TITLE"),
                        text: translate.instant("EVSE_SINGLE.GUIDE.SCHEDULE_MANUAL"),
                    },
                    ...(areSmartEventsSupported
                        ? [
                              {
                                  heading: translate.instant("EVSE_SINGLE.SCHEDULE.SMART_EVENTS.TITLE"),
                                  text: translate.instant("EVSE_SINGLE.GUIDE.SCHEDULE_SMART"),
                              },
                          ]
                        : []),
                ],
                targets: [{ id: TutorialTargetId.CONSUMER_SCHEDULE }],
                route: "/schedule",
            },
            {
                id: "energy-limit",
                version: "2027.1.0",
                title: translate.instant("GENERAL.ENERGY_LIMIT"),
                text: translate.instant("EVSE_SINGLE.GUIDE.ENERGY_LIMIT"),
                targets: [
                    { id: TutorialTargetId.EVSE_ENERGY_LIMIT },
                    { id: TutorialTargetId.EVSE_ENERGY_LIMIT_VALUE, mergeWithPrevious: true },
                ],
                route: "/energy-limit",
            },
            {
                id: "phase-switching",
                version: "2027.1.0",
                title: translate.instant("EDGE.INDEX.WIDGETS.EVCS.PHASE_SWITCHING"),
                text: translate.instant("EVSE_SINGLE.GUIDE.PHASE_SWITCHING"),
                targets: [{ id: TutorialTargetId.EVSE_PHASE_SWITCHING }],
                route: "/phase-switching",
            },
            {
                id: "vehicles",
                version: "2027.1.0",
                title: translate.instant("EVSE_SINGLE.HOME.VEHICLES"),
                text: translate.instant("EVSE_SINGLE.GUIDE.VEHICLES"),
                targets: [{ id: `${component.id}-car` }],
                optional: true,
            },
        ],
    };
}
