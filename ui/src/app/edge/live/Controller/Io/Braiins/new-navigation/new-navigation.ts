import { CommonModule } from "@angular/common";
import { ChangeDetectionStrategy, Component, inject, Injector } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { IonicModule } from "@ionic/angular";
import { FormlyModule } from "@ngx-formly/core";
import { LiveDataService } from "src/app/edge/live/livedataservice";
import { ManagedConsumptionChartComponent } from "src/app/shared/components/chart/schedule-chart/managed-consumption-chart";
import { EnergyScheduler } from "src/app/shared/components/edge/config-components/energy/energy";
import { GetSchedule } from "src/app/shared/components/edge/config-components/energy/getSchedule";
import { Converter } from "src/app/shared/components/shared/converter";
import { DataService } from "src/app/shared/components/shared/dataservice";
import { Formatter } from "src/app/shared/components/shared/formatter";
import { Name } from "src/app/shared/components/shared/name";
import { AbstractFormlyComponent, OeFormlyField, OeFormlyView, } from "src/app/shared/components/shared/oe-formly-component";
import { Unit } from "src/app/shared/components/stats/stats";
import { UserService } from "src/app/shared/service/user.service";
import { ChannelAddress, CurrentData, Edge, EdgeConfig } from "src/app/shared/shared";
import { PageGuide } from "src/app/shared/tour/page-guide";
import { TutorialTargetId } from "src/app/shared/tour/tutorial-target-id";
import { AssertionUtils } from "src/app/shared/utils/assertions/assertions.utils";
import { TimeLineChartComponent } from "../../../../../../shared/components/chart/timeline-chart/timeline-chart";
import { ControllerBraiinsShared } from "../shared/shared";
import { ControllerBraiinsModeChartComponent } from "./chart/mode-chart";

@Component({
    selector: "oe-controller-braiins-home",
    templateUrl: "../../../../../../shared/components/formly/formly-field-modal/template.html",
    standalone: true,
    providers: [{ provide: DataService, useClass: LiveDataService }],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [CommonModule, IonicModule, ReactiveFormsModule, FormlyModule],
})
export class ControllerBraiinsHomeComponent extends AbstractFormlyComponent {
    protected override formlyWrapper: "formly-field-modal" | "formly-field-navigation" = "formly-field-navigation";
    private component: EdgeConfig.Component | null = null;
    private readonly userService = inject(UserService);

    protected override async generateView(): Promise<OeFormlyView> {
        const edge = this.service.currentEdge();
        const config = edge.getCurrentConfig();

        AssertionUtils.assertIsDefined(config);
        const component = config.getComponentSafely(this.routeService.getRouteParam("componentId"));
        AssertionUtils.assertIsDefined(component);
        this.component = component;

        const energyScheduler = new EnergyScheduler(config, edge);
        const lines = await this.getLines(component, edge, energyScheduler, this.injector);

        return {
            title: Name.METER_ALIAS_OR_ID(component),
            icon: {
                name: "logo-bitcoin",
                color: "rgb(247, 148, 29)",
                size: "large",
            },
            lines,
            // Without a schedule there are no charts to explain
            guide: lines.length > 0 ? this.getGuide(component) : null,
            component,
            edge,
        };
    }

    protected override async getChannelAddresses(): Promise<ChannelAddress[]> {
        const edge = this.service.currentEdge();
        const config = edge.getCurrentConfig();
        AssertionUtils.assertIsDefined(config);

        const component = this.component ?? config.getComponentSafely(this.routeService.getRouteParam("componentId"));
        AssertionUtils.assertIsDefined(component);

        return [new ChannelAddress(component.id, ControllerBraiinsShared.PROPERTY_MODE)];
    }

    protected override onCurrentData(currentData: CurrentData): void {
        const braiinsComponent = this.component;
        AssertionUtils.assertIsDefined(braiinsComponent);

        this.setFormControlSafelyWithChannel(
            this.form(),
            "mode",
            currentData,
            new ChannelAddress(braiinsComponent.id, ControllerBraiinsShared.PROPERTY_MODE),
        );
    }

    protected override getFormGroup(): FormGroup {
        return new FormGroup({
            mode: new FormControl(null),
        });
    }

    /** Explains this page and the sub pages that change how the miner runs */
    private getGuide(component: EdgeConfig.Component): PageGuide {
        return {
            id: "braiins",
            path: "/" + component.id,
            steps: [
                {
                    id: "welcome",
                    version: "2027.1.0",
                    title: Name.METER_ALIAS_OR_ID(component),
                    text: this.translate.instant("BRAIINS_SINGLE.GUIDE.WELCOME"),
                    position: "center",
                },
                {
                    id: "power",
                    version: "2027.1.0",
                    title: this.translate.instant("GENERAL.POWER"),
                    text: this.translate.instant("BRAIINS_SINGLE.GUIDE.POWER"),
                    targets: [
                        { id: TutorialTargetId.BRAIINS_POWER },
                        { id: TutorialTargetId.BRAIINS_POWER_VALUE, mergeWithPrevious: true },
                    ],
                },
                {
                    id: "mode",
                    version: "2027.1.0",
                    title: this.translate.instant("BRAIINS_SINGLE.MODE.ACTIVE_MODE"),
                    text: this.translate.instant("BRAIINS_SINGLE.GUIDE.MODE"),
                    targets: [
                        { id: TutorialTargetId.BRAIINS_MODE },
                        { id: TutorialTargetId.BRAIINS_MODE_VALUE, mergeWithPrevious: true },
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
                    title: this.translate.instant("BRAIINS_SINGLE.MODE.LABEL"),
                    text: this.translate.instant("BRAIINS_SINGLE.GUIDE.BASE_MODE"),
                    targets: [{ id: TutorialTargetId.BRAIINS_BASE_MODE }],
                    route: "/mode",
                },
                {
                    id: "schedule",
                    version: "2027.1.0",
                    title: this.translate.instant("HEAT.SCHEDULE.SCHEDULE"),
                    text: this.translate.instant("BRAIINS_SINGLE.GUIDE.SCHEDULE"),
                    targets: [{ id: TutorialTargetId.CONSUMER_SCHEDULE }],
                    route: "/schedule",
                },
            ],
        };
    }

    private async getLines(
        component: EdgeConfig.Component,
        edge: Edge,
        energyScheduler: EnergyScheduler,
        injector: Injector,
    ): Promise<OeFormlyField[]> {
        await energyScheduler?.updateSchedule(edge, this.service.websocket, injector);
        const user = this.userService.currentUser();
        const lines: OeFormlyField[] = [];

        if (energyScheduler.schedule !== GetSchedule.Response.empty) {
            lines.push(
                {
                    type: "component-line",
                    component: TimeLineChartComponent,
                    inputs: {
                        data: energyScheduler.schedule,
                    },
                },
                {
                    type: "horizontal-line",
                },
                {
                    type: "channel-line",
                    tourId: TutorialTargetId.BRAIINS_POWER_VALUE,
                    name: this.translate.instant("GENERAL.POWER"),
                    channel: new ChannelAddress(component.id, ControllerBraiinsShared.ACTIVE_POWER).toString(),
                    converter: Converter.POWER_IN_KILO_WATT,
                    style: {
                        name: { fontSize: "large" },
                        value: { fontSize: "large" },
                    },
                    cssClass: "ion-padding-top",
                },
                {
                    type: "component-line",
                    component: ManagedConsumptionChartComponent,
                    tourId: TutorialTargetId.BRAIINS_POWER,
                    inputs: {
                        edge,
                        refresh: false,
                        data: energyScheduler.schedule,
                        componentId: component.id,
                    },
                },
                {
                    type: "channel-line",
                    tourId: TutorialTargetId.BRAIINS_MODE_VALUE,
                    name: this.translate.instant("BRAIINS_SINGLE.MODE.ACTIVE_MODE"),
                    channel: new ChannelAddress(component.id, ControllerBraiinsShared.EFFECTIVE_MODE).toString(),
                    converter: ControllerBraiinsShared.CONVERT_TO_MODE_LABEL(this.translate),
                    style: {
                        name: { fontSize: "large" },
                        value: { fontSize: "large" },
                    },
                    cssClass: "ion-padding-top",
                },
                {
                    type: "component-line",
                    component: ControllerBraiinsModeChartComponent,
                    tourId: TutorialTargetId.BRAIINS_MODE,
                    inputs: {
                        edge,
                        refresh: false,
                        data: energyScheduler.schedule,
                        componentId: component.id,
                    },
                },
            );

            // TODO INTERSOLAR
            if (user?.id == "intersolar@fenecon.de" || edge.id == "fems888" || edge.id == "fems4") {
                const energyToday = energyScheduler.schedule.calculateEnergyFromPower("today", {
                    eshsId: component.id,
                });
                const energyTomorrow = energyScheduler.schedule.calculateEnergyFromPower("tomorrow", {
                    eshsId: component.id,
                });
                lines.push({
                    type: "stats-line",
                    stats: [
                        {
                            name: this.translate.instant("GENERAL.TODAY"),
                            value: energyToday.history,
                            unit: Unit.KILO_WATT_HOURS,
                            badgeLabel: Formatter.formatSignedValue(energyToday.prediction, {
                                unit: Unit.KILO_WATT_HOURS,
                                locale: this.translate.getCurrentLang() ?? "en",
                                label: this.translate.instant("GENERAL.STILL_EXPECTED"),
                            }),
                            badgeValue: energyToday.prediction,
                            valueLabel: this.translate.instant("GENERAL.SO_FAR"),
                        },
                        {
                            name: this.translate.instant("GENERAL.TOMORROW"),
                            value: energyTomorrow.prediction,
                            unit: Unit.KILO_WATT_HOURS,
                            valueLabel: this.translate.instant("GENERAL.FORECAST"),
                        },
                    ],
                });
            }
        }

        return lines;
    }
}
