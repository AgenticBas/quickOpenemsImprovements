import { Component, ChangeDetectionStrategy } from "@angular/core";
import { AbstractFlatWidget } from "src/app/shared/components/flat/abstract-flat-widget";
import { Modal } from "src/app/shared/components/flat/flat";
import { EvseSingleHomeComponent } from "../pages/home";

@Component({
    selector: "oe-controller-evse-single",
    templateUrl: "./flat.html",
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false,
})
export class FlatComponent extends AbstractFlatWidget {
    protected readonly modalComponent: Modal = {
        component: EvseSingleHomeComponent,
        componentProps: {
            component: this.component,
        },
    };

    async presentModal() {
        const modal = await this.modalController.create({
            component: EvseSingleHomeComponent,
            componentProps: {
                component: this.component,
            },
        });
        return await modal.present();
    }
}
