import { CommonModule } from "@angular/common";
import { ChangeDetectionStrategy, Component, inject, signal } from "@angular/core";
import { FormGroup, ReactiveFormsModule } from "@angular/forms";
import { IonicModule } from "@ionic/angular";
import { FormlyModule } from "@ngx-formly/core";
import { LiveDataService } from "src/app/edge/live/livedataservice";
import { ManagedConsumptionChartComponent } from "src/app/shared/components/chart/schedule-chart/managed-consumption-chart";
import { TimeLineChartComponent } from "src/app/shared/components/chart/timeline-chart/timeline-chart";
import { EnergyScheduler } from "src/app/shared/components/edge/config-components/energy/energy";
import { GetSchedule } from "src/app/shared/components/edge/config-components/energy/getSchedule";
import { OeImageComponent } from "src/app/shared/components/oe-img/oe-img";
import { OneTasksComponent } from "src/app/shared/components/schedule/one-tasks/one-tasks";
import { Converter } from "src/app/shared/components/shared/converter";
import { DataService } from "src/app/shared/components/shared/dataservice";
import { AbstractFormlyComponent, OeFormlyField, OeFormlyView, } from "src/app/shared/components/shared/oe-formly-component";
import { UserService } from "src/app/shared/service/user.service";
import { ChannelAddress, ChartConstants, CurrentData, Edge, EdgeConfig } from "src/app/shared/shared";
import { PageGuide } from "src/app/shared/tour/page-guide";
import { TutorialTargetId } from "src/app/shared/tour/tutorial-target-id";
import { EvseChargepoint } from "../shared/evse-chargepoint";
import { ControllerEvseSingleShared } from "../shared/shared";
import { EvseScheduleModeChartComponent } from "./forecast/chart/evse-schedule-mode-chart";
import { SchedulePowerChartComponent } from "./forecast/chart/power.chart";
import { ScheduleChartComponent } from "./forecast/chart/schedule.chart";
import { EvsePayloadFactory } from "./schedule/task/payloads/evse-payloads";
import { EvseStatusHeaderComponent, EvseStatusView } from "./status-header";

/**
 * First level of the EVSE single controller.
 *
 * Follows the shared consumer layout: now (state, context, hint), timeline, power with chart, mode with chart, details.
 */
@Component({
    selector: "oe-controller-evse-single-home",
    templateUrl: "../../../../../shared/components/formly/formly-field-modal/template.html",
    standalone: true,
    providers: [{ provide: DataService, useClass: LiveDataService }],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CommonModule, IonicModule, ReactiveFormsModule, FormlyModule],
})
export class EvseSingleHomeComponent extends AbstractFormlyComponent {
    /** Minimum current in [mA] on a phase to be shown as active */
    private static readonly MIN_PHASE_CURRENT: number = 1000;
    private static readonly LARGE = { name: { fontSize: "large" }, value: { fontSize: "large" } };

    protected override formlyWrapper: "formly-field-modal" | "formly-field-navigation" = "formly-field-navigation";

    private readonly userService = inject(UserService);
    private readonly status = signal<EvseStatusView>({
        label: "-",
        color: "medium",
        context: null,
        hint: null,
        img: null,
    });
    private readonly convertToStateLabel = ControllerEvseSingleShared.CONVERT_TO_STATE_MACHINE_LABEL(this.translate);
    private readonly convertToModeLabel = ControllerEvseSingleShared.CONVERT_TO_ACTUAL_MODE_LABEL(this.translate);
    private component: EdgeConfig.Component | null = null;
    private state: number | null = null;
    private baseMode: ControllerEvseSingleShared.Mode | null = null;
    private chargePoint: EvseChargepoint | null = null;

    private static getStateColor(state: number | null): string {
        switch (state) {
            case ControllerEvseSingleShared.StateMachine.CHARGING:
            case ControllerEvseSingleShared.StateMachine.CHARGE_RESUMING:
                return "success";
            case ControllerEvseSingleShared.StateMachine.CHARGE_PAUSED:
            case ControllerEvseSingleShared.StateMachine.CHARGE_DISABLED:
            case ControllerEvseSingleShared.StateMachine.PHASE_SWITCH_TO_SINGLE_PHASE:
            case ControllerEvseSingleShared.StateMachine.PHASE_SWITCH_TO_THREE_PHASE:
                return "warning";
            case ControllerEvseSingleShared.StateMachine.EV_CONNECTED:
            case ControllerEvseSingleShared.StateMachine.FINISHED_EV_STOP:
            case ControllerEvseSingleShared.StateMachine.FINISHED_ENERGY_SESSION_LIMIT:
                return "primary";
            default:
                return "medium";
        }
    }

    private static getSwitchingToPhases(state: number | null): 1 | 3 | null {
        switch (state) {
            case ControllerEvseSingleShared.StateMachine.PHASE_SWITCH_TO_SINGLE_PHASE:
                return 1;
            case ControllerEvseSingleShared.StateMachine.PHASE_SWITCH_TO_THREE_PHASE:
                return 3;
            default:
                return null;
        }
    }

    protected override async generateView(): Promise<OeFormlyView> {
        const edge = this.getEdge();
        const config = this.getConfig();
        const component = this.getComponent();
        this.component = component;
        this.chargePoint = this.getChargePoint(component);
        this.status.update((status) => ({ ...status, img: this.getImage(false, 0, null) }));

        const schedule = await this.loadSchedule(edge, config);

        return {
            title: component.alias,
            lines: this.getLines(component, edge, schedule),
            guide: this.getGuide(component, edge),
            component,
            edge,
        };
    }

    protected override async getChannelAddresses(): Promise<ChannelAddress[]> {
        const component = this.component ?? this.getComponent();
        const chargePoint = this.chargePoint ?? this.getChargePoint(component);
        const channelAddresses: ChannelAddress[] = [
            new ChannelAddress(component.id, "StateMachine"),
            new ChannelAddress(component.id, "SessionEnergy"),
            new ChannelAddress(component.id, "ActualMode"),
            new ChannelAddress(component.id, "_PropertyMode"),
        ];
        if (chargePoint !== null) {
            channelAddresses.push(
                new ChannelAddress(chargePoint.component.id, "CurrentL1"),
                new ChannelAddress(chargePoint.component.id, "CurrentL2"),
                new ChannelAddress(chargePoint.component.id, "CurrentL3"),
            );
        }
        return channelAddresses;
    }

    protected override onCurrentData(currentData: CurrentData): void {
        const component = this.component;
        if (component === null) {
            return;
        }
        const values = currentData.allComponents;
        const state: number | null = values[component.id + "/StateMachine"] ?? null;
        const color = EvseSingleHomeComponent.getStateColor(state);
        const isConnected: boolean = state !== null && state >= ControllerEvseSingleShared.StateMachine.EV_CONNECTED;
        this.state = state;
        this.baseMode = values[component.id + "/_PropertyMode"] ?? null;
        const chargePointId = this.chargePoint?.component.id ?? null;
        const activePhases = ["CurrentL1", "CurrentL2", "CurrentL3"].filter(
            (channelId) => (values[chargePointId + "/" + channelId] ?? 0) > EvseSingleHomeComponent.MIN_PHASE_CURRENT,
        ).length as 0 | 1 | 2 | 3;

        this.status.set({
            label: this.convertToStateLabel(state),
            color: color,
            context: this.getContext(isConnected, activePhases, values[component.id + "/SessionEnergy"] ?? null),
            hint: ControllerEvseSingleShared.getHint(
                this.translate,
                state,
                values[component.id + "/ActualMode"] ?? null,
                this.baseMode,
            ),
            img: this.getImage(isConnected, activePhases, EvseSingleHomeComponent.getSwitchingToPhases(state)),
        });
    }

    protected override getFormGroup(): FormGroup {
        return new FormGroup({});
    }

    private getLines(component: EdgeConfig.Component, edge: Edge, schedule: GetSchedule.Response): OeFormlyField[] {
        const lines: OeFormlyField[] = [
            {
                type: "component-line",
                component: EvseStatusHeaderComponent,
                tourId: TutorialTargetId.EVSE_STATUS,
                inputs: { status: this.status.asReadonly() },
            },
        ];
        const hasSchedule = schedule.data24h.some((entry) => entry.eshs.some((esh) => esh.id === component.id));

        if (hasSchedule) {
            lines.push({
                type: "component-line",
                component: TimeLineChartComponent,
                inputs: { data: schedule },
            });
        }
        lines.push({ type: "horizontal-line" });

        if (this.chargePoint !== null) {
            lines.push({
                type: "channel-line",
                tourId: TutorialTargetId.EVSE_POWER_VALUE,
                name: this.translate.instant("EVSE_SINGLE.HOME.POWER"),
                channel: new ChannelAddress(this.chargePoint.component.id, "ActivePower").toString(),
                converter: Converter.POWER_IN_KILO_WATT,
                style: EvseSingleHomeComponent.LARGE,
                cssClass: "ion-padding-top",
            });
        }
        const powerChart: OeFormlyField = hasSchedule
            ? {
                  type: "component-line",
                  component: ManagedConsumptionChartComponent,
                  inputs: {
                      edge,
                      refresh: false,
                      data: schedule,
                      componentId: component.id,
                      color: ChartConstants.Colors.YELLOW,
                  },
              }
            : {
                  // Without energy scheduler data, keep the previous chart
                  type: "component-line",
                  component: SchedulePowerChartComponent,
                  inputs: { edge, refresh: true, component, showOnlyChargePower: true },
              };
        const modeChart: OeFormlyField = schedule.hasModeForEsh(component.id)
            ? {
                  type: "component-line",
                  component: EvseScheduleModeChartComponent,
                  inputs: { edge, refresh: false, data: schedule, componentId: component.id },
              }
            : {
                  type: "component-line",
                  component: ScheduleChartComponent,
                  inputs: { edge, refresh: true, component },
              };
        lines.push(
            { ...powerChart, tourId: TutorialTargetId.EVSE_POWER },
            {
                type: "channel-line",
                tourId: TutorialTargetId.EVSE_MODE_VALUE,
                name: this.translate.instant("GENERAL.MODE"),
                channel: new ChannelAddress(component.id, "ActualMode").toString(),
                converter: (actualMode: number | null) =>
                    this.convertToModeLabel(
                        ControllerEvseSingleShared.getShownMode(this.state, actualMode, this.baseMode),
                    ),
                style: EvseSingleHomeComponent.LARGE,
                cssClass: "ion-padding-top",
            },
            { ...modeChart, tourId: TutorialTargetId.EVSE_MODE },
            {
                type: "component-line",
                component: OneTasksComponent,
                inputs: { payloadFactory: new EvsePayloadFactory(edge, this.userService) },
            },
        );
        return lines;
    }

    /** Explains this page and the sub pages that change how the vehicle is charged */
    private getGuide(component: EdgeConfig.Component, edge: Edge): PageGuide {
        const areSmartEventsSupported = new EvsePayloadFactory(edge, this.userService).areSmartEventsSupported();

        return {
            id: "evse",
            path: "/evse/" + component.id,
            steps: [
                {
                    id: "welcome",
                    version: "2027.1.0",
                    title: component.alias,
                    text: this.translate.instant("EVSE_SINGLE.GUIDE.WELCOME"),
                    position: "center",
                },
                {
                    id: "status",
                    version: "2027.1.0",
                    title: this.translate.instant("GENERAL.STATUS"),
                    text: this.translate.instant("EVSE_SINGLE.GUIDE.STATUS"),
                    targets: [{ id: TutorialTargetId.EVSE_STATUS }],
                },
                {
                    id: "power",
                    version: "2027.1.0",
                    title: this.translate.instant("GENERAL.POWER"),
                    text: this.translate.instant("EVSE_SINGLE.GUIDE.POWER"),
                    targets: [
                        { id: TutorialTargetId.EVSE_POWER },
                        { id: TutorialTargetId.EVSE_POWER_VALUE, mergeWithPrevious: true },
                    ],
                },
                {
                    id: "mode",
                    version: "2027.1.0",
                    title: this.translate.instant("GENERAL.MODE"),
                    text: this.translate.instant("EVSE_SINGLE.GUIDE.MODE"),
                    targets: [
                        { id: TutorialTargetId.EVSE_MODE },
                        { id: TutorialTargetId.EVSE_MODE_VALUE, mergeWithPrevious: true },
                    ],
                },
                {
                    id: "sub-pages",
                    version: "2027.1.0",
                    title: this.translate.instant("TOUR.SUB_PAGES.TITLE"),
                    text: this.translate.instant("TOUR.SUB_PAGES.TEXT"),
                    highlightSubPages: true,
                    optional: true,
                },
                {
                    id: "base-mode",
                    version: "2027.1.0",
                    title: this.translate.instant("EDGE.INDEX.WIDGETS.EVSE.CHARGE_MODE"),
                    text: this.translate.instant("EVSE_SINGLE.GUIDE.BASE_MODE"),
                    targets: [{ id: TutorialTargetId.EVSE_BASE_MODE }],
                    route: "/charge-mode",
                },
                {
                    id: "storage-priority",
                    version: "2027.1.0",
                    title: this.translate.instant("EVSE_SINGLE.SETTINGS.STORAGE_PRIORITY"),
                    text: this.translate.instant("EVSE_SINGLE.GUIDE.STORAGE_PRIORITY"),
                    targets: [{ id: TutorialTargetId.EVSE_STORAGE_PRIORITY }],
                    route: "/charge-mode",
                    optional: true,
                },
                {
                    id: "schedule",
                    version: "2027.1.0",
                    title: this.translate.instant("EDGE.INDEX.WIDGETS.EVSE.SCHEDULE.SCHEDULE"),
                    contentBlocks: [
                        { text: this.translate.instant("EVSE_SINGLE.GUIDE.SCHEDULE") },
                        {
                            heading: this.translate.instant("EVSE_SINGLE.SCHEDULE.MANUAL_EVENTS.TITLE"),
                            text: this.translate.instant("EVSE_SINGLE.GUIDE.SCHEDULE_MANUAL"),
                        },
                        ...(areSmartEventsSupported
                            ? [
                                  {
                                      heading: this.translate.instant("EVSE_SINGLE.SCHEDULE.SMART_EVENTS.TITLE"),
                                      text: this.translate.instant("EVSE_SINGLE.GUIDE.SCHEDULE_SMART"),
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
                    title: this.translate.instant("GENERAL.ENERGY_LIMIT"),
                    text: this.translate.instant("EVSE_SINGLE.GUIDE.ENERGY_LIMIT"),
                    targets: [
                        { id: TutorialTargetId.EVSE_ENERGY_LIMIT },
                        { id: TutorialTargetId.EVSE_ENERGY_LIMIT_VALUE, mergeWithPrevious: true },
                    ],
                    route: "/energy-limit",
                },
                {
                    id: "phase-switching",
                    version: "2027.1.0",
                    title: this.translate.instant("EDGE.INDEX.WIDGETS.EVCS.PHASE_SWITCHING"),
                    text: this.translate.instant("EVSE_SINGLE.GUIDE.PHASE_SWITCHING"),
                    targets: [{ id: TutorialTargetId.EVSE_PHASE_SWITCHING }],
                    route: "/phase-switching",
                },
                {
                    id: "vehicles",
                    version: "2027.1.0",
                    title: this.translate.instant("EVSE_SINGLE.HOME.VEHICLES"),
                    text: this.translate.instant("EVSE_SINGLE.GUIDE.VEHICLES"),
                    targets: [{ id: `${component.id}-car` }],
                    optional: true,
                },
            ],
        };
    }

    private getChargePoint(component: EdgeConfig.Component): EvseChargepoint | null {
        return EvseChargepoint.getEvseChargepoint(
            this.getConfig().getComponentFromOtherComponentsProperty(component.id, "chargePoint.id"),
        );
    }

    /** Loads the 4 h history and 20 h forecast; an unavailable schedule only hides the related charts */
    private async loadSchedule(edge: Edge, config: EdgeConfig): Promise<GetSchedule.Response> {
        const energyScheduler = new EnergyScheduler(config, edge);
        return energyScheduler
            .updateSchedule(edge, this.service.websocket, this.injector)
            .then(() => energyScheduler.schedule)
            .catch(() => GetSchedule.Response.empty);
    }

    private getContext(isConnected: boolean, activePhases: 0 | 1 | 2 | 3, sessionEnergy: number | null): string | null {
        if (isConnected === false) {
            return null;
        }
        const parts: string[] = [];
        if (activePhases > 0) {
            parts.push(
                activePhases +
                    " " +
                    (activePhases === 1
                        ? this.translate.instant("GENERAL.PHASE")
                        : this.translate.instant("GENERAL.PHASES")),
            );
        }
        if (sessionEnergy !== null) {
            parts.push(
                this.translate.instant("EVSE_SINGLE.HOME.ENERGY_SINCE_START") +
                    " " +
                    Converter.TO_WATT_HOURS(sessionEnergy),
            );
        }
        return parts.length > 0 ? parts.join(" · ") : null;
    }

    /** Product picture if one exists, else the theme status icon; null if neither exists */
    private getImage(
        isConnected: boolean,
        activePhases: 0 | 1 | 2 | 3,
        switchingToPhases: 1 | 3 | null,
    ): OeImageComponent["img"] | null {
        const chargePoint = this.chargePoint;
        if (chargePoint === null) {
            return null;
        }
        if (chargePoint.img !== null && chargePoint.img.url !== null) {
            return chargePoint.img;
        }
        const url: string | null = chargePoint.getStatusIconUrl(isConnected, activePhases, switchingToPhases);
        if (url === null) {
            return null;
        }
        // One neutral icon color: state colors would clash with the chart colors
        return { url: url, width: 70, color: isConnected ? "var(--ion-color-primary)" : "var(--ion-color-medium)" };
    }
}
