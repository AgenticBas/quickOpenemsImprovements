import { afterNextRender, DestroyRef, Directive, ElementRef, inject, input } from "@angular/core";
import { PlatFormService } from "src/app/platform.service";

/**
 * Text wraps between words only. If a single word is still wider than its element (e.g. "Systemeinstellungen" in the
 * wide CI font, or any title with a large system font on a smartphone), the font size is reduced until that word fits,
 * instead of cutting it off or breaking it in the middle.
 *
 * @example
 *     <span oeFitText>Title</span>
 *     <!-- Several labels that keep one common font size -->
 *     <ion-tab-bar oeFitText="ion-label">...</ion-tab-bar>
 */
@Directive({
    selector: "[oeFitText]",
    host: {
        "[style.display]": "oeFitText() === '' ? 'block' : null",
        style: "white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: manual",
    },
})
export class FitTextDirective {
    /** Titles are large already, so they follow a large system font only up to this factor */
    private static readonly MAX_FONT_SCALE = 1.25;

    /** CSS selector of the texts inside of the host; empty for the host itself */
    public readonly oeFitText = input<string>("");

    private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly platformService = inject(PlatFormService);

    constructor() {
        const destroyRef = inject(DestroyRef);
        afterNextRender(() => {
            let lastWidth: number | null = null;
            const resizeObserver = new ResizeObserver(([entry]) => {
                // Shrinking the font or wrapping changes the height only, which must not trigger another fit
                if (entry == null || entry.contentRect.width === lastWidth) {
                    return;
                }
                lastWidth = entry.contentRect.width;
                this.fit();
            });
            resizeObserver.observe(this.host);

            // Text changed, or its class, e.g. bold for the selected tab
            const mutationObserver = new MutationObserver(() => this.fit());
            mutationObserver.observe(this.host, {
                childList: true,
                characterData: true,
                subtree: true,
                attributeFilter: ["class"],
            });

            // A web font may load after the first measurement and be wider than the fallback font
            void document.fonts?.ready.then(() => this.fit());

            destroyRef.onDestroy(() => {
                resizeObserver.disconnect();
                mutationObserver.disconnect();
            });
        });
    }

    private fit(): void {
        const selector = this.oeFitText();
        const elements = selector === "" ? [this.host] : Array.from(this.host.querySelectorAll<HTMLElement>(selector));

        // Relative, because Android multiplies absolute sizes with the font size of the system once more
        const setFontSize = (ratio: number) =>
            elements.forEach((element) => (element.style.fontSize = ratio < 1 ? `${Math.floor(ratio * 100)}%` : ""));

        let ratio = Math.min(1, FitTextDirective.MAX_FONT_SCALE / this.platformService.getDevice().getFontScale());
        setFontSize(ratio);

        // An inherited letter spacing does not shrink with the font size, so one step may not be enough
        for (let step = 0; step < 3; step++) {
            const tooWide = elements.filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth);
            if (tooWide.length === 0) {
                return;
            }
            // Both widths are rounded
            ratio *= Math.min(...tooWide.map((el) => (el.clientWidth - 1) / el.scrollWidth));
            setFontSize(ratio);
        }
    }
}
