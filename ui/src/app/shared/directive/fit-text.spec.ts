import { Component, provideZonelessChangeDetection, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { PlatFormService } from "src/app/platform.service";
import { FitTextDirective } from "./fit-text";

@Component({
    imports: [FitTextDirective],
    template: `
        <div style="width: 100px; font-size: 20px">
            <span id="title" oeFitText>{{ title() }}</span>
        </div>
        <div id="bar" oeFitText="p" style="display: flex; width: 100px; font-size: 20px">
            <p style="width: 50px; overflow: hidden">A</p>
            <p style="width: 50px; overflow: hidden">Favourites</p>
        </div>
    `,
})
class HostComponent {
    public readonly title = signal("Live");
}

describe("FitTextDirective", () => {
    let fixture: ComponentFixture<HostComponent>;
    let fontScale: number;

    beforeEach(() => {
        fontScale = 1;
        TestBed.configureTestingModule({
            imports: [HostComponent],
            providers: [
                provideZonelessChangeDetection(),
                { provide: PlatFormService, useValue: { getDevice: () => ({ getFontScale: () => fontScale }) } },
            ],
        });
    });

    async function render(title: string): Promise<HTMLElement> {
        fixture ??= TestBed.createComponent(HostComponent);
        fixture.componentInstance.title.set(title);
        await fixture.whenStable();
        // ResizeObserver and MutationObserver report asynchronously
        await new Promise((resolve) => setTimeout(resolve, 100));
        return fixture.nativeElement.querySelector("#title");
    }

    afterEach(() => {
        fixture.destroy();
        fixture = null!;
    });

    it("keeps the font size of a text that fits", async () => {
        expect((await render("Live")).style.fontSize).toBe("");
    });

    it("shrinks a too long word relative to the inherited font size and resets it for a short one", async () => {
        const title = await render("Systemeinstellungen");
        expect(title.style.fontSize).toMatch(/^\d+%$/);
        expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);

        expect((await render("Live")).style.fontSize).toBe("");
    });

    it("uses one common font size for all selected texts", async () => {
        await render("Live");
        const labels: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll("#bar p"));
        expect(labels[0].style.fontSize).toMatch(/^\d+%$/);
        expect(labels[0].style.fontSize).toBe(labels[1].style.fontSize);
    });

    it("limits the enlargement by the operating system", async () => {
        fontScale = 2;
        expect((await render("Live")).style.fontSize).toBe("62%");
    });
});
