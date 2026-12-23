# StrideX Patient Mobile Application (React Native / Expo TypeScript)

BLE GATT Telemetry Gateway, Real-Time Safety Alerts & Guided Rehabilitation Companion connected directly to the shared **StrideX Next.js + PostgreSQL** backend (`https://web-application-3yp.vercel.app`).

## Core Features Implemented

1. **Operator-Provisioned Login & Mandatory First-Time Password Popup**
   - Sign in with the initial `username` and `temporary_password` issued by the Clinic Operator on the Web App (`POST /api/mobile/login`).
   - On first login (`mustChangePassword: true`), a mandatory popup requires setting a strong personal password and optionally customizing the `username` and `recoveryEmail` (`POST /api/mobile/account`), updating the shared PostgreSQL database directly.

2. **Two-Step Masked-Email Forgot Password Recovery**
   - Matches the Web App flow: looks up `username` → displays half-starred `maskedEmail` confirmation popup → sends 6-digit email verification code → verifies the 6-digit code **first** → opens the **Set New Password** form.

3. **Placement Guide, Serial Verification & 6-Digit BLE Bonding**
   - Visual upper-shank cuff and shoe forefoot pod placement guide.
   - BLE scanning (`react-native-ble-plx` on native builds + built-in 50 Hz ESP32-S3 hardware twin for Expo Go / Web testing), hardware serial verification against the patient's assigned `deviceSerial`, and 6-digit passkey pairing (default demo passkey: `482910`).

4. **50 Hz Binary Packet Unpacking, Live Waveforms & Safety Alerts**
   - Unpacks 20-byte Core 0 packets (`0xAA` sync header + XOR checksum) into live Foot Dorsiflexion Angle (°) waveforms, 4-zone FSR strike bars (`Heel`, `Midfoot`, `Metatarsal`, `Toe-Off`), 1D-CNN AI Safety State (`Active Walking` vs `Safe State`), oversized IEC 62366 **Emergency Stop**, bounded comfort intensity controls (`comfortMinMa`–`comfortMaxMa`), **5-Minute Unassisted Assessment Mode**, loose-strap (`> 2.5 kΩ`) vibration alerts, BLE disconnect offline-buffering banners, foot-pod cable alerts, and `<20%` battery alerts.

5. **Guided Rehabilitation Exercises & Offline Resilience**
   - Fetches doctor-assigned exercises (`Wear StrideX` vs `Without Device`) with offline looping vector ankle animations, built-in 45s set timer, and daily set checkboxes.
   - Encrypted token storage (`expo-secure-store`) and automatic 10-second offline queue sync (`POST /api/mobile/sessions`).

## Running the Mobile App

```powershell
cd "c:\Users\Hp\OneDrive\Desktop\3yp\Mobile App"
npx expo start
```

- Press **`w`** to preview immediately in your browser, or scan the QR code with **Expo Go** on Android/iOS!
- If testing against your local Next.js dev server (`http://localhost:3000` or your PC's LAN IP `http://192.168.x.x:3000`) instead of `https://web-application-3yp.vercel.app`, tap **Cloud Server Settings** on the login screen and enter that URL.
