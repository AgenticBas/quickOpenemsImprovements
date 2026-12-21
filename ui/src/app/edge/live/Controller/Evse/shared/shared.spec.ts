import { TranslateService } from "@ngx-translate/core";
import { TestingUtils } from "src/app/shared/components/shared/testing/utils.spec";
import { Mode } from "../pages/chargemode/chargemode";
import en from "./i18n/en.json";
import { ControllerEvseSingleShared } from "./shared";

describe("ControllerEvseSingleShared#getHint", () => {
    let translate: TranslateService;
    const State = ControllerEvseSingleShared.StateMachine;

    beforeEach(async () => {
        const testContext = await TestingUtils.sharedSetup();
        translate = testContext.translate;
        translate.setTranslation("en", en, true);
        translate.use("en");
    });

    it("explains a pause while charging with surplus", () => {
        expect(ControllerEvseSingleShared.getHint(translate, State.CHARGE_PAUSED, 0, Mode.SURPLUS)).toBe(
            en.EVSE_SINGLE.HOME.HINT.PAUSED_SURPLUS,
        );
    });

    it("explains a schedule that overrides the base mode", () => {
        expect(ControllerEvseSingleShared.getHint(translate, State.CHARGING, 3, Mode.SURPLUS)).toContain(
            "overrides the charge mode",
        );
    });

    it("shows no hint when the state tells everything", () => {
        expect(ControllerEvseSingleShared.getHint(translate, State.CHARGING, 2, Mode.SURPLUS)).toBeNull();
        expect(ControllerEvseSingleShared.getHint(translate, State.EV_NOT_CONNECTED, 0, Mode.SURPLUS)).toBeNull();
        expect(ControllerEvseSingleShared.getHint(translate, null, null, null)).toBeNull();
    });
});
