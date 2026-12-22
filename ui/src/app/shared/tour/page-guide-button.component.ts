import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from "@angular/core";
import { IonicModule } from "@ionic/angular";
import { TranslatePipe } from "@ngx-translate/core";
import { UserService } from "../service/user.service";
import { PageGuide } from "./page-guide";
import { TourService } from "./tour.service";

/** Starts the guide of the current page on request and, if the theme wants it, when the page is opened first. */
@Component({
    selector: "oe-page-guide-button",
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [IonicModule, TranslatePipe],
    template: `
        @if (tourService.canStartPageGuide()) {
            <ion-button
                fill="clear"
                size="small"
                [attr.aria-label]="'TOUR.EXPLAIN_PAGE' | translate"
                (click)="tourService.startPageGuide(guide())"
            >
                <ion-icon slot="icon-only" size="large" color="primary" name="help-circle-outline"></ion-icon>
            </ion-button>
        }
    `,
})
export class PageGuideButtonComponent {
    public readonly guide = input.required<PageGuide>();

    private readonly tourService = inject(TourService);
    private readonly userService = inject(UserService);

    constructor() {
        effect(() => {
            const guide = this.guide();
            if (this.tourService.canStartPageGuide() && this.userService.currentUser() != null) {
                untracked(() => this.tourService.startPageGuideIfNeeded(guide));
            }
        });
    }
}
