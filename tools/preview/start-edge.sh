#!/usr/bin/env bash
# Starts an OpenEMS Edge simulator for the "UI Preview" workflow.
# Uses the Gitpod simulator config plus two simulated EVSE charge points and one component per app.
# Requires build/openems-edge.jar (./gradlew buildEdge -x test).
set -euo pipefail
cd "$(dirname "$0")/../.."

CONFIG_DIR="${PREVIEW_DIR:-/tmp/openems-preview}/config.d"
DATA_DIR="${PREVIEW_DIR:-/tmp/openems-preview}/data"
rm -rf "$CONFIG_DIR" && mkdir -p "$CONFIG_DIR" "$DATA_DIR"
cp -r tools/gitpod/openems-edge/config.d/. "$CONFIG_DIR"
rm -rf "$CONFIG_DIR/Controller/Api/Backend"

# writeConfig <factoryPid> <name> <key=value>...
writeConfig() {
	local factoryPid="$1" name="$2"; shift 2
	local dir="$CONFIG_DIR/${factoryPid//.//}"
	mkdir -p "$dir"
	{
		echo "service.factoryPid=\"$factoryPid\""
		echo "service.pid=\"$factoryPid.$name\""
		echo 'enabled=B"true"'
		printf '%s\n' "$@"
	} > "$dir/$name.config"
}

writeConfig Simulator.Evse.ChargePoint evse0 'id="evseChargePoint0"' 'alias="Wallbox Carport"' \
	'vehicleConnected=B"true"' 'wiring="THREE_PHASE"' 'readOnly=B"false"'
writeConfig Simulator.Evse.ChargePoint evse1 'id="evseChargePoint1"' 'alias="Wallbox Garage"' \
	'vehicleConnected=B"false"' 'wiring="SINGLE_PHASE"' 'readOnly=B"false"'
writeConfig Evse.ElectricVehicle.Generic ev0 'id="evseElectricVehicle0"' 'alias="E-Auto"'
writeConfig Evse.Controller.Single ctrl0 'id="ctrlEvseSingle0"' 'alias="Wallbox Carport"' \
	'mode="FORCE"' 'chargePoint.id="evseChargePoint0"' 'electricVehicle.id="evseElectricVehicle0"'
writeConfig Evse.Controller.Single ctrl1 'id="ctrlEvseSingle1"' 'alias="Wallbox Garage"' \
	'mode="SURPLUS"' 'chargePoint.id="evseChargePoint1"' 'electricVehicle.id="evseElectricVehicle0"'
writeConfig Evse.Controller.Cluster cluster0 'id="ctrlEvseCluster0"' \
	'ctrl.ids=["ctrlEvseSingle0","ctrlEvseSingle1"]'

# One component per app, so that pages.mjs can show its page. Those that control the battery are passive.
writeConfig Simulator.IO.DigitalInputOutput io1 'id="io1"' 'numberOfOutputs=I"8"'
writeConfig Simulator.Thermometer temp0 'id="temp0"' 'temperature=I"210"'
writeConfig Simulator.Modbus modbus0 'id="modbus0"'
writeConfig Simulator.Evcs evcs0 'id="evcs0"' 'alias="Ladestation"'
writeConfig Controller.Evcs ctrl0 'id="ctrlEvcs0"' 'evcs.id="evcs0"'
writeConfig Weather.OpenMeteo weather0 'id="weather0"' 'alias="Wetter"'
writeConfig Heat.MyPv heat0 'id="heat0"' 'alias="Warmwasser"' 'modbus.id="modbus0"' 'effectiveStorageVolume="300"'
writeConfig Controller.Io.HeatPump.SgReady ctrl0 'id="ctrlIoHeatPump0"' 'alias="Wärmepumpe"' \
	'outputChannel1="io1/InputOutput0"' 'outputChannel2="io1/InputOutput1"'
writeConfig Controller.IO.Heating.Room ctrl0 'id="ctrlHeatingRoom0"' 'alias="Raumheizung"' \
	'floorThermometer.id="temp0"' 'ambientThermometer.id="temp0"' \
	'floorRelays=["io1/InputOutput2"]' 'infraredRelays=["io1/InputOutput3"]' \
	'lowFloorTemperature=I"200"' 'lowAmbientTemperature=I"180"' \
	'highFloorTemperature=I"240"' 'highAmbientTemperature=I"210"' 'floorPower=I"1000"' 'infraredPower=I"500"'
writeConfig Controller.Io.FixDigitalOutput ctrl0 'id="ctrlIoFixDigitalOutput0"' 'alias="Relais"' \
	'outputChannelAddress="io1/InputOutput4"'
writeConfig Controller.ChannelThreshold ctrl0 'id="ctrlChannelThreshold0"' 'alias="Schwellwert"' \
	'inputChannelAddress="_sum/EssSoc"' 'outputChannelAddress="io1/InputOutput5"' \
	'lowThreshold=I"20"' 'highThreshold=I"80"' 'hysteresis=I"5"'
writeConfig Controller.Api.ModbusTcp.ReadWrite ctrl0 'id="ctrlApiModbusTcp1"' 'alias="Modbus Schreibzugriff"' \
	'port=I"1502"' 'writeChannels=[]'
writeConfig Controller.Ess.GridOptimizedCharge ctrl0 'id="ctrlGridOptimizedCharge0"' \
	'alias="Netzdienliche Beladung"' 'mode="OFF"'
writeConfig Controller.Ess.Time-Of-Use-Tariff ctrl0 'id="ctrlEssTimeOfUseTariff0"' 'alias="Dynamischer Stromtarif"' \
	'mode="OFF"'
writeConfig Controller.Ess.FixActivePower ctrl0 'id="ctrlFixActivePower0"' 'alias="Wirkleistung"' \
	'mode="MANUAL_OFF"' 'ess.id="ess0"' 'power=I"0"'
writeConfig Controller.Symmetric.FixReactivePower ctrl0 'id="ctrlFixReactivePower0"' 'alias="Blindleistung"' \
	'mode="MANUAL_OFF"' 'ess.id="ess0"' 'power=I"0"'
# Sorted after ctrlBalancing0, which therefore has priority
writeConfig Controller.Symmetric.PeakShaving ctrl0 'id="ctrlPeakShaving0"' 'alias="Lastspitzenkappung"' \
	'ess.id="ess0"' 'meter.id="meter0"' 'peakShavingPower=I"20000"' 'rechargePower=I"10000"'
writeConfig Controller.Asymmetric.PeakShaving ctrl0 'id="ctrlPeakShaving1"' 'alias="Lastspitzenkappung je Phase"'
writeConfig Controller.TimeslotPeakshaving ctrl0 'id="ctrlTimeslotPeakshaving0"' \
	'alias="Lastspitzenkappung im Zeitfenster"' 'ess="ess0"' 'meter.id="meter0"' \
	'startDate="01.01.2020"' 'endDate="31.12.2020"' 'startTime="08:00"' 'endTime="10:00"' \
	'peakShavingPower=I"20000"' 'rechargePower=I"10000"' 'slowChargeStartTime="06:00"' \
	'slowChargePower=I"-1000"' 'hysteresisSoc=I"90"'

exec java \
	-Dfelix.cm.dir="$CONFIG_DIR" \
	-Dopenems.data.dir="$DATA_DIR" \
	-jar build/openems-edge.jar
