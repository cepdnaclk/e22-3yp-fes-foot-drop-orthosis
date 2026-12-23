import { Platform } from "react-native";
import type { BleManager as BlePlxManager, Device } from "react-native-ble-plx";
import {
  base64ToBytes,
  bytesToBase64,
  encodeControlCommandPacket,
  parseTelemetryPacket,
} from "./packetParser";
import type { ActivePrescription, TelemetryPacket } from "../types/models";

export const STRIDEX_SERVICE_UUID = "0000fe50-0000-1000-8000-00805f9b34fb";
export const STRIDEX_TELEMETRY_CHAR_UUID = "0000fe51-0000-1000-8000-00805f9b34fb";
export const STRIDEX_CONTROL_CHAR_UUID = "0000fe52-0000-1000-8000-00805f9b34fb";

export interface ScannedStrideXDevice {
  id: string;
  name: string;
  serial: string;
  rssi: number;
}

export interface BleScanOutcome {
  foundCount: number;
  bluetoothIssue?: string;
}

class StrideXBleService {
  private nativeManager: BlePlxManager | null = null;
  private connectedDevice: Device | null = null;

  private emergencyStop = false;
  private unassistedMode = false;
  private comfortCurrentMa = 22;
  private prescription: ActivePrescription | null = null;

  constructor() {
    if (Platform.OS !== "web") {
      try {
        // Dynamically instantiate react-native-ble-plx when native BLE module is available
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { BleManager } = require("react-native-ble-plx");
        this.nativeManager = new BleManager();
      } catch {
        this.nativeManager = null;
      }
    }
  }

  public applyPrescription(rx: ActivePrescription | null) {
    this.prescription = rx;
    if (rx) {
      this.comfortCurrentMa = Math.max(
        rx.comfortMinMa,
        Math.min(rx.comfortMaxMa, rx.targetCurrentMa)
      );
    }
  }

  /**
   * Scans exclusively for real physical StrideX ESP32-S3 BLE hardware peripherals.
   * Never returns simulated/fake devices when no hardware is present.
   */
  public async scanForAssignedDevice(
    assignedSerial: string,
    onFound: (dev: ScannedStrideXDevice) => void
  ): Promise<BleScanOutcome> {
    if (!this.nativeManager) {
      // Wait briefly to complete scan cycle, then report 0 physical devices found
      await new Promise((resolve) => setTimeout(resolve, 2200));
      return { foundCount: 0 };
    }

    try {
      const btState = await this.nativeManager.state();
      if (btState === "PoweredOff") {
        return {
          foundCount: 0,
          bluetoothIssue:
            "Phone Bluetooth is turned OFF. Turn ON Bluetooth and scan again.",
        };
      }
      if (btState === "Unauthorized") {
        return {
          foundCount: 0,
          bluetoothIssue:
            "Bluetooth permission is disabled. Enable Bluetooth access for StrideX in Settings.",
        };
      }
    } catch {
      // Proceed with scan attempt
    }

    return new Promise<BleScanOutcome>((resolve) => {
      const seenIds = new Set<string>();
      let scanErrorMsg: string | undefined;

      try {
        this.nativeManager?.startDeviceScan(
          null,
          { allowDuplicates: false },
          (error, device) => {
            if (error) {
              scanErrorMsg = error.message;
              return;
            }
            if (!device) return;

            const name = (device.name || device.localName || "").trim();
            const upperName = name.toUpperCase();
            const upperAssigned = assignedSerial.toUpperCase();

            const advertisesStrideXService =
              device.serviceUUIDs?.some(
                (u) => u.toLowerCase() === STRIDEX_SERVICE_UUID
              ) ?? false;

            const isStrideXHardware =
              advertisesStrideXService ||
              upperName.includes("STRIDEX") ||
              (upperAssigned.length > 0 && upperName.includes(upperAssigned));

            if (!isStrideXHardware || seenIds.has(device.id)) return;

            seenIds.add(device.id);
            const extractedSerial = upperName.includes(upperAssigned)
              ? assignedSerial
              : name.replace(/^StrideX[-_]?/i, "") || name;

            onFound({
              id: device.id,
              name: name || `StrideX (${device.id.slice(-6)})`,
              serial: extractedSerial,
              rssi: device.rssi ?? -65,
            });
          }
        );
      } catch (err) {
        resolve({
          foundCount: 0,
          bluetoothIssue:
            err instanceof Error ? err.message : "Unable to start Bluetooth scan.",
        });
        return;
      }

      setTimeout(() => {
        try {
          this.nativeManager?.stopDeviceScan();
        } catch {
          // Ignore stop errors
        }
        resolve({
          foundCount: seenIds.size,
          bluetoothIssue: seenIds.size === 0 ? scanErrorMsg : undefined,
        });
      }, 3500);
    });
  }

  public async bondAndSubscribe50Hz(params: {
    device: ScannedStrideXDevice;
    assignedSerial: string;
    passkey6Digit: string;
    onPacket: (packet: TelemetryPacket) => void;
    onDisconnect: (bufferedOnEsp32: boolean) => void;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!this.nativeManager) {
      return {
        ok: false,
        error: "Device not found. No physical StrideX BLE hardware unit is reachable.",
      };
    }

    if (
      params.device.serial.toUpperCase() !== params.assignedSerial.toUpperCase()
    ) {
      return {
        ok: false,
        error: `Hardware serial mismatch! Expected ${params.assignedSerial}, found ${params.device.serial}.`,
      };
    }

    if (!/^\d{6}$/.test(params.passkey6Digit.trim())) {
      return {
        ok: false,
        error: "Enter the 6-digit BLE pairing passkey printed on your StrideX cuff card.",
      };
    }

    try {
      const dev = await this.nativeManager.connectToDevice(params.device.id, {
        autoConnect: false,
        timeout: 8000,
      });
      await dev.discoverAllServicesAndCharacteristics();
      this.connectedDevice = dev;

      dev.onDisconnected(() => {
        this.connectedDevice = null;
        params.onDisconnect(true);
      });

      dev.monitorCharacteristicForService(
        STRIDEX_SERVICE_UUID,
        STRIDEX_TELEMETRY_CHAR_UUID,
        (err, characteristic) => {
          if (err || !characteristic?.value) return;
          const rawBytes = base64ToBytes(characteristic.value);
          const parsed = parseTelemetryPacket(rawBytes);
          if (parsed) params.onPacket(parsed);
        }
      );

      await this.pushControlPacketToHardware();
      return { ok: true };
    } catch (err) {
      this.connectedDevice = null;
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Device not found or failed to connect over Bluetooth Low Energy.",
      };
    }
  }

  public async setEmergencyStop(stopped: boolean): Promise<void> {
    this.emergencyStop = stopped;
    await this.pushControlPacketToHardware();
  }

  public async setUnassistedAssessmentMode(enabled: boolean): Promise<void> {
    this.unassistedMode = enabled;
    await this.pushControlPacketToHardware();
  }

  public async setBoundedComfortCurrent(targetMa: number): Promise<number> {
    const min = this.prescription?.comfortMinMa ?? 10;
    const max = this.prescription?.comfortMaxMa ?? 60;
    this.comfortCurrentMa = Math.max(min, Math.min(max, Math.round(targetMa)));
    await this.pushControlPacketToHardware();
    return this.comfortCurrentMa;
  }

  public async disconnect(): Promise<void> {
    if (this.connectedDevice) {
      try {
        await this.connectedDevice.cancelConnection();
      } catch {
        // Ignore
      }
      this.connectedDevice = null;
    }
  }

  private async pushControlPacketToHardware(): Promise<void> {
    if (!this.connectedDevice) return;
    const cmdBytes = encodeControlCommandPacket({
      emergencyStop: this.emergencyStop,
      unassistedAssessmentMode: this.unassistedMode,
      comfortCurrentMa: this.comfortCurrentMa,
      comfortMinMa: this.prescription?.comfortMinMa ?? 10,
      comfortMaxMa: this.prescription?.comfortMaxMa ?? 60,
      pulseWidthUs: this.prescription?.pulseWidthUs ?? 180,
      frequencyHz: this.prescription?.frequencyHz ?? 30,
    });

    try {
      await this.connectedDevice.writeCharacteristicWithResponseForService(
        STRIDEX_SERVICE_UUID,
        STRIDEX_CONTROL_CHAR_UUID,
        bytesToBase64(cmdBytes)
      );
    } catch {
      // Ignore write failures when disconnected
    }
  }
}

export const bleService = new StrideXBleService();
