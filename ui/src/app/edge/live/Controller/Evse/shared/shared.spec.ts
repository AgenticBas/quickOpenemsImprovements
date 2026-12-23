import { TranslateService } from "@ngx-translate/core";
import { TestingUtils } from "src/app/shared/components/shared/testing/utils.spec";
import en from "./i18n/en.json";
import { ControllerEvseSingleShared } from "./shared";

describe("ControllerEvseSingleShared", () => {
    const { Mode, StateMachine: State, getHint, getShownMode, isVehicleConnected } = ControllerEvseSingleShared;
    const HINT = en.EVSE_SINGLE.HOME.HINT;
    // Actual modes as sent by the Edge, which reports ZERO whenever no power flows
    const NO_POWER = 0;
    const SURPLUS = 2;
    const FORCE = 3;
    let translate: TranslateService;

    beforeEach(async () => {
        translate = (await TestingUtils.sharedSetup()).translate;
        translate.setTranslation("en", en, true);
        translate.use("en");
    });

    it("#getHint() explains pauses and phase switches only while charging with surplus", () => {
        expect(getHint(translate, State.CHARGE_PAUSED, SURPLUS, Mode.SURPLUS)).toBe(HINT.PAUSED_SURPLUS);
        expect(getHint(translate, State.PHASE_SWITCH_TO_THREE_PHASE, SURPLUS, Mode.SURPLUS)).toBe(
            HINT.PHASE_SWITCH_TO_THREE_PHASE,
        );
        expect(getHint(translate, State.PHASE_SWITCH_TO_SINGLE_PHASE, SURPLUS, Mode.SURPLUS)).toBe(
            HINT.PHASE_SWITCH_TO_SINGLE_PHASE,
        );
        expect(getHint(translate, State.CHARGE_PAUSED, SURPLUS, Mode.FORCE)).toBe(HINT.PAUSED_SURPLUS);
        expect(getHint(translate, State.PHASE_SWITCH_TO_THREE_PHASE, FORCE, Mode.FORCE)).toBeNull();
    });

    it("#getHint() explains a schedule override, but not a charge that is just starting", () => {
        expect(getHint(translate, State.CHARGING, FORCE, Mode.SURPLUS)).toContain("takes priority");
        expect(getHint(translate, State.CHARGING, SURPLUS, Mode.SURPLUS)).toBeNull();
        expect(getHint(translate, State.CHARGE_RESUMING, SURPLUS, Mode.SURPLUS)).toBeNull();
    });

    it("#getShownMode() replaces the ZERO of a charge point without power by the base mode", () => {
        expect(getShownMode(State.CHARGING, FORCE, Mode.SURPLUS)).toBe(FORCE);
        expect(getShownMode(State.CHARGE_PAUSED, NO_POWER, Mode.SURPLUS)).toBe(SURPLUS);
        expect(getShownMode(State.EV_NOT_CONNECTED, NO_POWER, Mode.SURPLUS)).toBe(SURPLUS);
        expect(getShownMode(State.CHARGE_DISABLED, NO_POWER, Mode.SURPLUS)).toBe(0);
    });

    it("#isVehicleConnected() is false only without a vehicle or a known state", () => {
        expect(isVehicleConnected(State.EV_NOT_CONNECTED)).toBeFalse();
        expect(isVehicleConnected(State.UNDEFINED)).toBeFalse();
        expect(isVehicleConnected(null)).toBeFalse();
        expect(isVehicleConnected(State.NOT_READY)).toBeTrue();
        expect(isVehicleConnected(State.CHARGING)).toBeTrue();
        expect(isVehicleConnected(State.PHASE_SWITCH_TO_SINGLE_PHASE)).toBeTrue();
    });
});
