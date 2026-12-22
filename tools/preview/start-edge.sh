#!/usr/bin/env bash
# Starts an OpenEMS Edge simulator for UI previews (Codespaces and the "UI Preview" workflow).
# Uses the Gitpod simulator config plus two simulated EVSE charge points and a miner.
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
	'supportsPhaseSwitching=B"true"' 'vehicleConnected=B"true"' 'wiring="THREE_PHASE"' 'readOnly=B"false"'
writeConfig Simulator.Evse.ChargePoint evse1 'id="evseChargePoint1"' 'alias="Wallbox Garage"' \
	'vehicleConnected=B"false"' 'wiring="SINGLE_PHASE"' 'readOnly=B"false"'
writeConfig Evse.ElectricVehicle.Generic ev0 'id="evseElectricVehicle0"' 'alias="E-Auto"'
writeConfig Evse.Controller.Single ctrl0 'id="ctrlEvseSingle0"' 'alias="Wallbox Carport"' \
	'mode="FORCE"' 'chargePoint.id="evseChargePoint0"' 'electricVehicle.id="evseElectricVehicle0"'
writeConfig Evse.Controller.Single ctrl1 'id="ctrlEvseSingle1"' 'alias="Wallbox Garage"' \
	'mode="SURPLUS"' 'chargePoint.id="evseChargePoint1"' 'electricVehicle.id="evseElectricVehicle0"'
writeConfig Evse.Controller.Cluster cluster0 'id="ctrlEvseCluster0"' \
	'ctrl.ids=["ctrlEvseSingle0","ctrlEvseSingle1"]'
writeConfig Controller.BraiinsOS.Single miner0 'id="ctrlBraiinsSingle0"' 'alias="Bitcoin Miner"' \
	'mode="ON"' 'ip="127.0.0.1"' 'readOnly=B"false"'

exec java \
	-Dfelix.cm.dir="$CONFIG_DIR" \
	-Dopenems.data.dir="$DATA_DIR" \
	-jar build/openems-edge.jar
