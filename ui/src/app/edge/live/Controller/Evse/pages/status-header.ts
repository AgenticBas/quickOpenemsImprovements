import { ChangeDetectionStrategy, Component, input, Signal } from "@angular/core";
import { IonicModule } from "@ionic/angular";
import { OeImageComponent } from "src/app/shared/components/oe-img/oe-img";
import { environment } from "src/environments";

export type EvseStatusView = {
    label: string;
    color: string;
    context: string | null;
    hint: string | null;
    img: OeImageComponent["img"] | null;
};

@Component({
    selector: "oe-evse-status-header",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IonicModule, OeImageComponent],
    templateUrl: "./status-header.html",
})
export class EvseStatusHeaderComponent {
    /** Passed as signal, because formly component lines only receive their inputs once */
    public readonly status = input.required<Signal<EvseStatusView>>();
    protected readonly assistant = environment.icons.ASSISTANT;
}
