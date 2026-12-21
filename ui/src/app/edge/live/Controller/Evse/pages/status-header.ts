import { ChangeDetectionStrategy, Component, input, Signal } from "@angular/core";
import { IonicModule } from "@ionic/angular";
import { OeImageComponent } from "src/app/shared/components/oe-img/oe-img";
import { environment } from "src/environments";

export type EvseStatusView = {
    /** Translated state, e.g. "Charging" */
    label: string;
    /** Ionic color of the state */
    color: string;
    /** Short context below the state, e.g. "3 phases · 156 Wh" */
    context: string | null;
    /** Explains why the current state differs from what the user may expect */
    hint: string | null;
    /** Product picture or theme status icon; optional */
    img: OeImageComponent["img"] | null;
};

/**
 * "Now" block of the EVSE first level: optional image, colored state, context and hint.
 *
 * The status is passed as signal, because formly component lines only receive their inputs once.
 */
@Component({
    selector: "oe-evse-status-header",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IonicModule, OeImageComponent],
    template: `
        @let view = status()();
        <ion-grid class="ion-no-padding">
            <ion-row class="ion-align-items-center ion-padding-vertical">
                @if (view.img !== null) {
                    <ion-col size="4" size-md="2" class="ion-text-center">
                        <oe-img [img]="view.img"></oe-img>
                    </ion-col>
                }
                <ion-col [class.ion-padding-start]="view.img !== null">
                    <ion-text [color]="view.color">
                        <h2 class="ion-no-margin">{{ view.label }}</h2>
                    </ion-text>
                    @if (view.context !== null) {
                        <ion-text color="medium">
                            <p class="ion-no-margin ion-padding-top">{{ view.context }}</p>
                        </ion-text>
                    }
                </ion-col>
            </ion-row>
        </ion-grid>
        @if (view.hint !== null) {
            <ion-item lines="none">
                @if (assistant !== null) {
                    <ion-icon slot="start" [src]="assistant.ICON" color="primary"></ion-icon>
                } @else {
                    <ion-icon slot="start" name="information-circle-outline" color="medium"></ion-icon>
                }
                <ion-label class="ion-text-wrap">
                    @if (assistant !== null) {
                        <ion-text color="primary">
                            <h3>{{ assistant.NAME }}</h3>
                        </ion-text>
                    }
                    <p>{{ view.hint }}</p>
                </ion-label>
            </ion-item>
        }
    `,
})
export class EvseStatusHeaderComponent {
    public readonly status = input.required<Signal<EvseStatusView>>();
    protected readonly assistant = environment.icons.ASSISTANT;
}
