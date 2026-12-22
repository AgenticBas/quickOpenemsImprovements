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
            "takes priority over the charge mode",
        );
    });

    it("explains a phase switch only while charging with surplus", () => {
        expect(ControllerEvseSingleShared.getHint(translate, State.PHASE_SWITCH_TO_THREE_PHASE, 2, Mode.SURPLUS)).toBe(
            en.EVSE_SINGLE.HOME.HINT.PHASE_SWITCH_TO_THREE_PHASE,
        );
        expect(ControllerEvseSingleShared.getHint(translate, State.PHASE_SWITCH_TO_SINGLE_PHASE, 2, Mode.SURPLUS)).toBe(
            en.EVSE_SINGLE.HOME.HINT.PHASE_SWITCH_TO_SINGLE_PHASE,
        );
        expect(
            ControllerEvseSingleShared.getHint(translate, State.PHASE_SWITCH_TO_THREE_PHASE, 3, Mode.FORCE),
        ).toBeNull();
    });

    it("explains a finished session due to the energy limit", () => {
        expect(ControllerEvseSingleShared.getHint(translate, State.FINISHED_ENERGY_SESSION_LIMIT, 0, Mode.FORCE)).toBe(
            en.EVSE_SINGLE.HOME.HINT.ENERGY_LIMIT_REACHED,
        );
    });

    it("explains that the car stopped charging", () => {
        expect(ControllerEvseSingleShared.getHint(translate, State.FINISHED_EV_STOP, 2, Mode.SURPLUS)).toBe(
            en.EVSE_SINGLE.HOME.HINT.EV_STOP,
        );
    });

    it("shows no hint when the state tells everything", () => {
        expect(ControllerEvseSingleShared.getHint(translate, State.CHARGING, 2, Mode.SURPLUS)).toBeNull();
        expect(ControllerEvseSingleShared.getHint(translate, State.EV_NOT_CONNECTED, 0, Mode.SURPLUS)).toBeNull();
        expect(ControllerEvseSingleShared.getHint(translate, null, null, null)).toBeNull();
    });
});

describe("ControllerEvseSingleShared#getShownMode", () => {
    const Mode = ControllerEvseSingleShared.Mode;

    it("shows the applied mode while a vehicle is connected", () => {
        expect(ControllerEvseSingleShared.getShownMode(true, 3, Mode.SURPLUS)).toBe(3);
    });

    it("shows the base mode without a vehicle", () => {
        expect(ControllerEvseSingleShared.getShownMode(false, 0, Mode.SURPLUS)).toBe(2);
        expect(ControllerEvseSingleShared.getShownMode(false, 0, null)).toBe(0);
    });
});
