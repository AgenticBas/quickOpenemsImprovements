import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { ReactiveFormsModule } from "@angular/forms";
import { IonicModule } from "@ionic/angular";
import { TooltipItem } from "chart.js";
import { BaseChartDirective } from "ng2-charts";
import { NgxSpinnerModule } from "ngx-spinner";
import { HistoryDataErrorModule } from "src/app/shared/components/history-data-error/history-data-error.module";
import { Converter } from "src/app/shared/components/shared/converter";
import { NumberUtils } from "src/app/shared/utils/number/number-utils";
import { ChartConstants } from "../chart.constants";
import { ChartComponentsModule } from "../chart.module";
import { ScheduleChartComponent } from "./schedule-chart";

/** Power of one energy scheduled consumer (e.g. miner, EVSE) for the last 4 h and the next 20 h. */
@Component({
    selector: "oe-managed-consumption-chart",
    templateUrl: "../../../../edge/history/abstracthistorychart.html",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        BaseChartDirective,
        ReactiveFormsModule,
        IonicModule,
        ChartComponentsModule,
        HistoryDataErrorModule,
        NgxSpinnerModule,
    ],
})
export class ManagedConsumptionChartComponent extends ScheduleChartComponent {
    public readonly componentId = input.required<string>();
    public readonly color = input<string>(ChartConstants.Colors.ORANGE);

    protected override buildDatasets(): ScheduleChartComponent.Dataset[] {
        const lastHistoryIndex = this.data.data24hLastHistoryIndex;
        const historyData: (number | null)[] = [];
        const predictionData: (number | null)[] = [];

        for (const [index, entry] of this.data.data24h.entries()) {
            const managedConsumption =
                entry.eshs.find((esh) => esh.id === this.componentId())?.managedConsumption ?? null;
            const valueInKw = NumberUtils.divideSafely(managedConsumption, 1000);

            historyData.push(index <= lastHistoryIndex ? valueInKw : null);
            predictionData.push(index >= lastHistoryIndex ? valueInKw : null);
        }

        return [
            {
                color: this.color(),
                data: historyData,
            },
            {
                color: this.color(),
                data: predictionData,
                borderDash: ScheduleChartComponent.BORDER_DASHED,
                opacity: ScheduleChartComponent.OPACITY_TRANSPARENT,
            },
        ];
    }

    /** Managed consumption is never negative: avoids a -1 to 1 axis while the consumer is off */
    protected override getLeftAxisBounds(): Partial<{ min: number; max: number }> {
        return { min: 0 };
    }

    protected override getTooltipLabelCallback(): (item: TooltipItem<"line">) => string {
        return (item) => Converter.IF_NUMBER(item.parsed.y, (value) => Converter.POWER_IN_KILO_WATT_AS_KW(value));
    }
}
