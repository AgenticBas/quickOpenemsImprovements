import { TourStep } from "./tour-step";

export interface PageGuideStep extends TourStep {
    /** Highlights the navigation entries of all sub pages instead of {@link TourStep.targets}. */
    highlightSubPages?: boolean;
}

/** Guide explaining a single page and its sub pages, e.g. of a consumer. */
export interface PageGuide {
    /**
     * Identifies the guide in the user settings.
     *
     * Use one id per type of page and not per component, so that a second charge point does not start the guide again.
     */
    readonly id: string;

    /**
     * End of the explained page's URL, e.g. `/evse/ctrlEvseSingle0`; the guide starts and ends here.
     *
     * The same page can be opened below different parents, e.g. live, consumption or favorites, and the guide stays
     * there.
     */
    readonly path: string;

    /**
     * The ordered steps; the `route` of a step is the end of a sub page's URL, e.g. `/schedule`. Steps of sub pages the
     * navigation does not offer are left out. The side menu entry of the sub page is highlighted as well.
     */
    readonly steps: PageGuideStep[];
}
