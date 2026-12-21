import { ChangeDetectionStrategy, Component, inject, Injector } from "@angular/core";
import { FormControl, FormGroup } from "@angular/forms";
import { filter, take } from "rxjs";
import { EnergyScheduler } from "src/app/shared/components/edge/config-components/energy/energy";
import { GetSchedule } from "src/app/shared/components/edge/config-components/energy/getSchedule";
import { AbstractModal } from "src/app/shared/components/modal/abstractModal";
import { OeImageComponent } from "src/app/shared/components/oe-img/oe-img";
import { UserService } from "src/app/shared/service/user.service";
import { ChannelAddress, CurrentData, EdgeConfig } from "src/app/shared/shared";
import { AssertionUtils } from "src/app/shared/utils/assertions/assertions.utils";
import { environment } from "src/environments";
import { EvseChargepoint } from "../shared/evse-chargepoint";
import { ControllerEvseSingleShared } from "../shared/shared";
import { EvsePayloadFactory } from "./schedule/task/payloads/evse-payloads";

@Component({
    selector: "oe-controller-evse-single-home",
    templateUrl: "./home.html",
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [
        `
            .oe-modal-buttons-text-size {
                form ion-segment ion-segment-button ion-label {
                    white-space: pre-wrap;
                    font-size: x-small !important;
                }
            }
        `,
    ],
})
export class ModalComponent extends AbstractModal {
    /** Minimum current in [mA] on a phase to be shown as active */
    private static readonly MIN_PHASE_CURRENT: number = 1000;

    protected payloadFactory: EvsePayloadFactory | null = null;
    protected showNewFooter: boolean = true;
    protected label: string | null = null;
    protected chargePointComponent: EdgeConfig.Component | null = null;

    protected img: OeImageComponent["img"] | null = null;
    protected stateLabel: string = "-";
    protected stateColor: string = "medium";
    /** Context line below the state, e.g. "3 Phasen · 156 Wh" */
    protected contextLine: string | null = null;
    protected hint: string | null = null;
    protected readonly assistant = environment.icons.ASSISTANT;
    protected readonly HEADER_STYLE = { name: { fontSize: "large" }, value: { fontSize: "large" } };
    /** Schedule for the shared mode timeline; null shows the legacy schedule chart instead */
    protected modeSchedule: GetSchedule.Response | null = null;

    protected readonly CONVERT_TO_MODE_LABEL = ControllerEvseSingleShared.CONVERT_TO_MODE_LABEL(this.translate);
    protected readonly CONVERT_TO_STATE_MACHINE_LABEL = ControllerEvseSingleShared.CONVERT_TO_STATE_MACHINE_LABEL(
        this.translate,
    );
    protected readonly CONVERT_TO_ACTUAL_MODE_LABEL = ControllerEvseSingleShared.CONVERT_TO_ACTUAL_MODE_LABEL(
        this.translate,
    );
    protected readonly CONVERT_TO_PHASE_SWITCH_LABEL = ControllerEvseSingleShared.CONVERT_TO_PHASE_SWITCH_LABEL(
        this.translate,
    );
    protected readonly CONVERT_TO_ENERGY_LIMIT_LABEL = ControllerEvseSingleShared.CONVERT_TO_ENERGY_LIMIT_LABEL();
    protected oneTasks: OneTaskVM[] = [];
    private readonly injector = inject(Injector);
    private evseChargepoint: EvseChargepoint | null = null;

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

    public override async updateComponent(config: EdgeConfig) {
        return new Promise<void>((res) => {
            this.route.params
                .pipe(
                    filter((params) => params != null),
                    take(1),
                )
                .subscribe((params) => {
                    this.component = config.getComponent(params.componentId);
                    res();
                });
        });
    }

    protected override onIsInitialized(): void {
        AssertionUtils.assertIsDefined(this.component);

        this.chargePointComponent = this.config.getComponentFromOtherComponentsProperty(
            this.component.id,
            "chargePoint.id",
        );

        void this.loadModeSchedule(this.component.id);

        this.evseChargepoint = EvseChargepoint.getEvseChargepoint(this.chargePointComponent);
        if (this.evseChargepoint == null || this.chargePointComponent == null) {
            return;
        }

        this.img = this.getStatusIcon(false, 0) ?? this.evseChargepoint.img;
        const userService = this.injector.get(UserService);

        this.payloadFactory = new EvsePayloadFactory(this.edge, userService);
    }

    protected override getChannelAddresses(): ChannelAddress[] {
        if (this.component == null) {
            return [];
        }
        const channelAddresses: ChannelAddress[] = [
            new ChannelAddress(this.component.id, "StateMachine"),
            new ChannelAddress(this.component.id, "SessionEnergy"),
            new ChannelAddress(this.component.id, "ActualMode"),
            new ChannelAddress(this.component.id, "_PropertyMode"),
        ];
        const chargePoint: EdgeConfig.Component | null = this.config.getComponentFromOtherComponentsProperty(
            this.component.id,
            "chargePoint.id",
        );
        if (chargePoint != null) {
            channelAddresses.push(
                new ChannelAddress(chargePoint.id, "CurrentL1"),
                new ChannelAddress(chargePoint.id, "CurrentL2"),
                new ChannelAddress(chargePoint.id, "CurrentL3"),
            );
        }
        return channelAddresses;
    }

    protected override onCurrentData(currentData: CurrentData): void {
        if (this.component == null) {
            return;
        }
        const state: number | null = currentData.allComponents[this.component.id + "/StateMachine"] ?? null;
        this.stateLabel = this.CONVERT_TO_STATE_MACHINE_LABEL(state);
        this.stateColor = ModalComponent.getStateColor(state);
        this.hint = ControllerEvseSingleShared.getHint(
            this.translate,
            state,
            currentData.allComponents[this.component.id + "/ActualMode"] ?? null,
            currentData.allComponents[this.component.id + "/_PropertyMode"] ?? null,
        );

        const chargePoint: EvseChargepoint | null = this.evseChargepoint;
        if (chargePoint == null) {
            return;
        }

        const isConnected: boolean = state != null && state >= ControllerEvseSingleShared.StateMachine.EV_CONNECTED;
        const activePhases = ["CurrentL1", "CurrentL2", "CurrentL3"].filter(
            (channelId) =>
                (currentData.allComponents[chargePoint.component.id + "/" + channelId] ?? 0) >
                ModalComponent.MIN_PHASE_CURRENT,
        ).length as 0 | 1 | 2 | 3;
        this.contextLine = this.getContextLine(
            isConnected,
            activePhases,
            currentData.allComponents[this.component.id + "/SessionEnergy"] ?? null,
        );

        const statusIcon: OeImageComponent["img"] = this.getStatusIcon(isConnected, activePhases);
        if (statusIcon === null) {
            return;
        }
        if (this.img?.url !== statusIcon.url || this.img?.color !== statusIcon.color) {
            this.img = statusIcon;
        }
    }

    protected override getFormGroup(): FormGroup {
        AssertionUtils.assertIsDefined(this.component);
        return this.formBuilder.group({
            mode: new FormControl(this.component.properties.mode),
        });
    }

    protected hideFooter() {
        this.showNewFooter = !this.showNewFooter;
    }

    private async loadModeSchedule(componentId: string): Promise<void> {
        if (this.edge === null) {
            return;
        }
        const energyScheduler = new EnergyScheduler(this.config, this.edge);
        await energyScheduler.updateSchedule(this.edge, this.websocket, this.injector);
        const schedule: GetSchedule.Response = energyScheduler.schedule;
        this.modeSchedule = schedule.hasModeForEsh(componentId) ? schedule : null;
        this.ref.markForCheck();
    }

    private getContextLine(
        isConnected: boolean,
        activePhases: 0 | 1 | 2 | 3,
        sessionEnergy: number | null,
    ): string | null {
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
                    this.Converter.TO_WATT_HOURS(sessionEnergy),
            );
        }
        return parts.length > 0 ? parts.join(" · ") : null;
    }

    private getStatusIcon(isConnected: boolean, activePhases: 0 | 1 | 2 | 3): OeImageComponent["img"] {
        if (this.evseChargepoint == null || this.evseChargepoint.img.url != null) {
            // Prefer the product picture, if one exists
            return null;
        }
        const url: string | null = this.evseChargepoint.getStatusIconUrl(isConnected, activePhases);
        if (url === null) {
            return null;
        }
        return {
            url: url,
            width: 70,
            color: "var(--ion-color-" + this.stateColor + ")",
        };
    }
}

export interface OneTaskVM {
    start: string;
    end: string;
    mode: string;
}
