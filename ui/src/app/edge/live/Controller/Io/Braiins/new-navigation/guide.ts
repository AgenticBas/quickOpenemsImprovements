import { TranslateService } from "@ngx-translate/core";
import { Name } from "src/app/shared/components/shared/name";
import { EdgeConfig } from "src/app/shared/shared";
import { PageGuide } from "src/app/shared/tour/page-guide";
import { TutorialTargetId } from "src/app/shared/tour/tutorial-target-id";

/**
 * Explains the page of a miner and the sub pages that change how it runs.
 *
 * @param translate The translate service
 * @param component The Braiins controller
 * @returns The guide
 */
export function getBraiinsGuide(translate: TranslateService, component: EdgeConfig.Component): PageGuide {
    return {
        id: "braiins",
        path: "/" + component.id,
        steps: [
            {
                id: "welcome",
                version: "2027.1.0",
                title: Name.METER_ALIAS_OR_ID(component),
                text: translate.instant("BRAIINS_SINGLE.GUIDE.WELCOME"),
                position: "center",
            },
            {
                id: "power",
                version: "2027.1.0",
                title: translate.instant("GENERAL.POWER"),
                text: translate.instant("BRAIINS_SINGLE.GUIDE.POWER"),
                targets: [
                    { id: TutorialTargetId.BRAIINS_POWER },
                    { id: TutorialTargetId.BRAIINS_POWER_VALUE, mergeWithPrevious: true },
                ],
            },
            {
                id: "mode",
                version: "2027.1.0",
                title: translate.instant("BRAIINS_SINGLE.MODE.ACTIVE_MODE"),
                text: translate.instant("BRAIINS_SINGLE.GUIDE.MODE"),
                targets: [
                    { id: TutorialTargetId.BRAIINS_MODE },
                    { id: TutorialTargetId.BRAIINS_MODE_VALUE, mergeWithPrevious: true },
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
                title: translate.instant("BRAIINS_SINGLE.MODE.LABEL"),
                text: translate.instant("BRAIINS_SINGLE.GUIDE.BASE_MODE"),
                targets: [{ id: TutorialTargetId.BRAIINS_BASE_MODE }],
                route: "/mode",
            },
            {
                id: "schedule",
                version: "2027.1.0",
                title: translate.instant("HEAT.SCHEDULE.SCHEDULE"),
                text: translate.instant("BRAIINS_SINGLE.GUIDE.SCHEDULE"),
                targets: [{ id: TutorialTargetId.CONSUMER_SCHEDULE }],
                route: "/schedule",
            },
        ],
    };
}
