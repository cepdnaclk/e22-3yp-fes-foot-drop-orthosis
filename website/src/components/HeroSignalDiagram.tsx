import React from 'react';

export const HeroSignalDiagram: React.FC = () => {
  return (
    <div className="relative w-full max-w-[580px] mx-auto lg:ml-auto lg:mr-0 select-none">
      <svg
        viewBox="0 0 580 410"
        className="w-full h-auto block overflow-visible"
        role="img"
        aria-label="Animated StrideX closed-loop system: IMU and smart insole feed an ESP32-S3 DevKit, firing a biphasic FES pulse across isolation to lift the foot, with hardware safety feedback and BLE telemetry"
      >
        <defs>
          {/* Soft brushed aluminum gradient for ESP32-S3 RF shield */}
          <linearGradient id="espShieldGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F5F4F0" />
            <stop offset="55%" stopColor="#E6E5DF" />
            <stop offset="100%" stopColor="#D7D5CD" />
          </linearGradient>

          {/* Soft light PCB surface gradient */}
          <linearGradient id="espPcbGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F1F0EA" />
          </linearGradient>

          {/* Animated signal motion paths */}
          <path id="flowImu" d="M 114 84 L 166 84 C 180 84, 184 128, 198 128 L 218 128" />
          <path id="flowInsole" d="M 108 214 L 166 214 C 180 214, 184 176, 198 176 L 218 176" />
          <path id="flowIsoPre" d="M 326 144 L 355 144" />
          <path id="flowToLeg" d="M 468 144 L 498 144" />
          <path id="flowSafetyBack" d="M 520 278 L 520 340 C 520 350, 512 356, 502 356 L 378 356" />
          <path id="flowSafetyMcu" d="M 326 356 L 300 356 C 292 356, 288 350, 288 342 L 288 282" />
          <path id="flowBle" d="M 218 228 L 182 228 C 172 228, 168 234, 168 244 L 168 336 C 168 346, 162 352, 152 352 L 130 352" />
        </defs>

        {/* ===== FLOWING CONNECTING SIGNAL PATHS (NO HEAVY BOXES) ===== */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* IMU -> ESP32-S3 left pins */}
          <path
            d="M 114 84 L 166 84 C 180 84, 184 128, 198 128 L 218 128"
            stroke="#949BA4"
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />
          <polyline points="212,124 218,128 212,132" stroke="#0E9AA0" strokeWidth="1.4" />

          {/* Smart Insole -> ESP32-S3 left pins */}
          <path
            d="M 108 214 L 166 214 C 180 214, 184 176, 198 176 L 218 176"
            stroke="#949BA4"
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />
          <polyline points="212,172 218,176 212,180" stroke="#0E9AA0" strokeWidth="1.4" />

          {/* ESP32-S3 right pins -> Optical Isolation Gap */}
          <path d="M 326 144 L 355 144" stroke="#0E9AA0" strokeOpacity="0.7" strokeWidth="1.6" />

          {/* Subtle Galvanic Isolation Boundary */}
          <line
            x1="364"
            y1="100"
            x2="364"
            y2="188"
            stroke="#0E9AA0"
            strokeOpacity="0.38"
            strokeWidth="1.3"
            strokeDasharray="3.5 4"
          />
          {/* Optical pulse waves jumping isolation gap */}
          <g stroke="#0E9AA0" strokeWidth="1.35" className="arch-opt-wave">
            <path d="M 358 139 A 7 7 0 0 1 358 149" />
            <path d="M 366 137 A 10 10 0 0 1 366 151" />
          </g>

          {/* Biphasic Pulse -> Animated Leg Electrodes */}
          <path d="M 468 144 L 498 144" stroke="#EB4F2B" strokeOpacity="0.72" strokeWidth="1.6" />
          <polyline points="492,140 498,144 492,148" stroke="#EB4F2B" strokeWidth="1.5" />

          {/* Closed-Loop Safety Feedback: Leg -> Shield -> ESP32-S3 */}
          <path
            d="M 520 278 L 520 340 C 520 350, 512 356, 502 356 L 378 356"
            stroke="#C84332"
            strokeOpacity="0.45"
            strokeWidth="1.4"
            strokeDasharray="4 4"
          />
          <path
            d="M 326 356 L 300 356 C 292 356, 288 350, 288 342 L 288 282"
            stroke="#C84332"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <polyline points="284,288 288,282 292,288" stroke="#C84332" strokeWidth="1.5" />

          {/* Wireless BLE Path: ESP32-S3 -> Mobile App */}
          <path
            d="M 218 228 L 182 228 C 172 228, 168 234, 168 244 L 168 336 C 168 346, 162 352, 152 352 L 130 352"
            stroke="#0E9AA0"
            strokeOpacity="0.45"
            strokeWidth="1.4"
            strokeDasharray="3 4"
          />
          <polyline points="136,348 130,352 136,356" stroke="#0E9AA0" strokeWidth="1.4" />
        </g>

        {/* ===== 1. FLOATING ANIMATED IMU GYROSCOPE (TOP-LEFT) ===== */}
        <g transform="translate(76, 84)">
          {/* Outer gimbal ring */}
          <circle cx="0" cy="0" r="30" fill="#FFFFFF" fillOpacity="0.72" stroke="#D2CFC6" strokeWidth="1.25" />
          {/* Tilted 3D gyro ellipse */}
          <ellipse
            cx="0"
            cy="0"
            rx="27"
            ry="10"
            fill="none"
            stroke="#0E9AA0"
            strokeOpacity="0.35"
            strokeWidth="1.2"
            className="arch-gyro-spin"
          />
          {/* Live tilting sagittal pitch bar */}
          <g className="arch-imu-tilt">
            <line x1="-19" y1="0" x2="19" y2="0" stroke="#0E9AA0" strokeWidth="2.3" strokeLinecap="round" />
            <line x1="0" y1="-16" x2="0" y2="16" stroke="#111315" strokeOpacity="0.75" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="0" cy="0" r="3.6" fill="#0E9AA0" />
            <circle cx="19" cy="0" r="2.2" fill="#EB4F2B" />
          </g>
          <text
            x="0"
            y="47"
            textAnchor="middle"
            fill="#4A515B"
            fontSize="10.5"
            fontFamily="DM Mono, monospace"
            letterSpacing="0.06em"
          >
            IMU
          </text>
        </g>

        {/* ===== 2. FLOATING ANIMATED SMART INSOLE (MID-LEFT) ===== */}
        <g transform="translate(52, 168)">
          {/* Sculpted anatomical plantar sole */}
          <path
            d="M 22 4 C 35 2, 46 13, 45 30 C 44 45, 39 58, 38 72 C 37 86, 38 100, 24 102 C 11 104, 7 89, 10 72 C 12 58, 8 46, 7 32 C 6 16, 11 6, 22 4 Z"
            fill="#FFFFFF"
            fillOpacity="0.82"
            stroke="#C9C6BC"
            strokeWidth="1.4"
          />
          {/* Subtle conductive trace lines connecting the 4 pads */}
          <path
            d="M 19 19 L 18 37 L 24 86 M 34 42 L 24 86"
            fill="none"
            stroke="#D6D3C9"
            strokeWidth="1.1"
          />
          {/* Expanding heel-strike & toe-off ripples */}
          <circle cx="24" cy="86" r="9" fill="none" stroke="#0E9AA0" strokeWidth="1.2" className="arch-heel-ripple" />
          <circle cx="19" cy="19" r="8" fill="none" stroke="#EB4F2B" strokeWidth="1.2" className="arch-toe-ripple" />
          {/* 4 Plantar FSR Pads rolling Heel -> Midfoot -> Forefoot -> Hallux */}
          <circle cx="19" cy="19" r="4.8" fill="#EB4F2B" className="arch-fsr-4" />
          <circle cx="18" cy="38" r="5" fill="#0E9AA0" className="arch-fsr-3" />
          <circle cx="34" cy="43" r="4.6" fill="#0E9AA0" className="arch-fsr-2" />
          <circle cx="24" cy="86" r="6" fill="#0E9AA0" className="arch-fsr-1" />

          <text
            x="25"
            y="120"
            textAnchor="middle"
            fill="#4A515B"
            fontSize="10.5"
            fontFamily="DM Mono, monospace"
            letterSpacing="0.06em"
          >
            Insole
          </text>
        </g>

        {/* ===== 3. CENTERPIECE: ILLUSTRATED ESP32-S3 DEVKIT MODULE (LIGHT ARCHITECTURAL STYLE) ===== */}
        <g>
          {/* Soft drop shadow for subtle tactile lift without dark contrast */}
          <rect x="223" y="69" width="102" height="206" rx="10" fill="#111315" fillOpacity="0.045" />

          {/* Main DevKit PCB */}
          <rect
            x="220"
            y="64"
            width="104"
            height="208"
            rx="9"
            fill="url(#espPcbGrad)"
            stroke="#BDBAB0"
            strokeWidth="1.4"
          />

          {/* 4 Corner Mounting Holes */}
          {[
            [228, 72],
            [316, 72],
            [228, 264],
            [316, 264],
          ].map(([hx, hy]) => (
            <circle key={`${hx}-${hy}`} cx={hx} cy={hy} r="2.6" fill="#F7F6F2" stroke="#C49A52" strokeWidth="1.1" />
          ))}

          {/* Top PCB Meander RF Antenna (Warm Copper Trace) */}
          <g fill="none" stroke="#C49A52" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
            <path d="M 244 92 V 76 H 253 V 88 H 262 V 76 H 271 V 88 H 280 V 76 H 289 V 88 H 298 V 76" />
          </g>
          {/* Subtle RF emission arcs above antenna */}
          <g fill="none" stroke="#0E9AA0" strokeWidth="1.25" strokeLinecap="round">
            <path d="M 262 56 A 14 14 0 0 1 282 56" className="hero-rf-1" />
            <path d="M 255 49 A 23 23 0 0 1 289 49" className="hero-rf-2" />
          </g>

          {/* Left & Right Dual Header Pin Rails (14 gold pads each side) */}
          <g>
            {Array.from({ length: 13 }).map((_, idx) => {
              const py = 100 + idx * 12;
              return (
                <React.Fragment key={py}>
                  <circle cx="227" cy={py} r="2.2" fill="#F7F6F2" stroke="#C49A52" strokeWidth="1.25" />
                  <circle cx="317" cy={py} r="2.2" fill="#F7F6F2" stroke="#C49A52" strokeWidth="1.25" />
                </React.Fragment>
              );
            })}
          </g>

          {/* Brushed Silver ESP32-S3 RF Shield Can */}
          <rect
            x="238"
            y="98"
            width="68"
            height="68"
            rx="5"
            fill="url(#espShieldGrad)"
            stroke="#B4B1A8"
            strokeWidth="1.2"
          />
          <text
            x="272"
            y="128"
            textAnchor="middle"
            fill="#2B313A"
            fontSize="10.5"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="700"
            letterSpacing="0.02em"
          >
            ESP32-S3
          </text>

          {/* Animated Dual-Core Activity Indicator Bars etched on shield */}
          <g>
            <rect x="249" y="139" width="46" height="4" rx="2" fill="#D2D0C8" />
            <rect x="249" y="139" width="32" height="4" rx="2" fill="#0E9AA0" className="arch-core-bar1" />
            <rect x="249" y="147" width="46" height="4" rx="2" fill="#D2D0C8" />
            <rect x="249" y="147" width="24" height="4" rx="2" fill="#7A828E" className="arch-core-bar0" />
          </g>

          {/* Subtle internal PCB traces & SMD passives below shield */}
          <g fill="none" stroke="#D4D1C7" strokeWidth="1.1">
            <path d="M 250 166 V 192 H 242" />
            <path d="M 272 166 V 204" />
            <path d="M 294 166 V 190 H 302" />
          </g>
          {/* Small QFN USB-UART bridge chip (light silver-gray) */}
          <rect x="262" y="196" width="20" height="20" rx="3" fill="#E8E7E1" stroke="#B9B6AC" strokeWidth="1" />

          {/* Breathing Status RGB LED on DevKit (shifts teal -> coral on FES fire!) */}
          <g transform="translate(298, 190)">
            <rect x="-5" y="-5" width="10" height="10" rx="2" fill="#FFFFFF" stroke="#C9C6BC" strokeWidth="1" />
            <circle cx="0" cy="0" r="3" fill="#0E9AA0" className="arch-led-state" />
            <circle cx="0" cy="0" r="7" fill="none" stroke="#EB4F2B" strokeWidth="1" className="arch-led-halo" />
          </g>

          {/* Tactile Micro Pushbuttons (RST & BOOT) */}
          <g>
            <rect x="242" y="232" width="14" height="10" rx="2" fill="#E6E5DF" stroke="#B5B2A8" strokeWidth="1" />
            <circle cx="249" cy="237" r="2.2" fill="#9A9890" />
            <rect x="288" y="232" width="14" height="10" rx="2" fill="#E6E5DF" stroke="#B5B2A8" strokeWidth="1" />
            <circle cx="295" cy="237" r="2.2" fill="#9A9890" />
          </g>

          {/* Dual Brushed-Silver USB-C Ports at Bottom Edge */}
          <rect x="242" y="264" width="20" height="14" rx="3" fill="#E4E3DD" stroke="#AAA89F" strokeWidth="1.2" />
          <rect x="282" y="264" width="20" height="14" rx="3" fill="#E4E3DD" stroke="#AAA89F" strokeWidth="1.2" />
        </g>

        {/* ===== 4. FLOATING LIVE BIPHASIC WAVEFORM (NO DARK BOX!) ===== */}
        <g>
          {/* Quiet zero-current axis */}
          <line x1="372" y1="144" x2="468" y2="144" stroke="#CFCDC3" strokeWidth="1.1" strokeDasharray="3 3" />

          {/* Ghost waveform outline */}
          <path
            d="M 374 144 L 392 144 L 392 114 L 416 114 L 416 144 L 423 144 L 423 174 L 447 174 L 447 144 L 468 144"
            fill="none"
            stroke="#EB4F2B"
            strokeOpacity="0.22"
            strokeWidth="2.2"
            strokeLinejoin="miter"
          />

          {/* Live animated firing biphasic pulse */}
          <path
            d="M 374 144 L 392 144 L 392 114 L 416 114 L 416 144 L 423 144 L 423 174 L 447 174 L 447 144 L 468 144"
            fill="none"
            stroke="#EB4F2B"
            strokeWidth="2.4"
            strokeLinecap="square"
            strokeLinejoin="miter"
            className="arch-biphasic-fire"
          />

          <text
            x="420"
            y="196"
            textAnchor="middle"
            fill="#EB4F2B"
            fontSize="10"
            fontFamily="DM Mono, monospace"
            fontWeight="500"
            letterSpacing="0.06em"
          >
            FES Pulse
          </text>
        </g>

        {/* ===== 5. FLOATING ANIMATED LEG / ANKLE DORSIFLEXION + ELECTRODE PULSE ===== */}
        <g transform="translate(500, 96)">
          {/* Clean minimalist lower-leg & calf outline */}
          <path
            d="M 8 0 C 4 28, 3 56, 7 82 C 9 94, 11 106, 11 118 M 34 0 C 41 26, 40 54, 31 82 C 28 94, 27 106, 27 118"
            fill="none"
            stroke="#2B313A"
            strokeOpacity="0.72"
            strokeWidth="1.7"
            strokeLinecap="round"
          />

          {/* Calf Cuff Band + Electrode Pads */}
          <rect x="4" y="26" width="35" height="16" rx="5" fill="#E8F3F4" stroke="#0E9AA0" strokeWidth="1.35" />
          <circle cx="14" cy="54" r="4.5" fill="#FCECE9" stroke="#EB4F2B" strokeWidth="1.3" />
          <circle cx="14" cy="54" r="9.5" fill="none" stroke="#EB4F2B" strokeWidth="1.2" className="arch-pad-ping" />
          <circle cx="16" cy="74" r="4.5" fill="#E8F3F4" stroke="#0E9AA0" strokeWidth="1.3" />
          {/* Nerve activation spark line running down shin to ankle */}
          <path
            d="M 14 54 C 19 66, 20 86, 19 114"
            fill="none"
            stroke="#EB4F2B"
            strokeWidth="1.4"
            strokeDasharray="3 3"
            className="arch-nerve-spark"
          />

          {/* Articulated Foot Pivot that ACTUALLY DORSIFLEXES in sync with FES pulse! */}
          <g transform="translate(19, 122)">
            <circle cx="0" cy="0" r="3" fill="#0E9AA0" />
            <g className="arch-foot-lift">
              <path
                d="M -9 -2 C -12 8, -10 18, 0 18 L 36 18 C 44 18, 46 11, 38 7 L 12 -3 Z"
                fill="#FFFFFF"
                fillOpacity="0.88"
                stroke="#2B313A"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* Subtle ground clearance reference line */}
          <line x1="-2" y1="146" x2="62" y2="146" stroke="#CFCDC3" strokeWidth="1.2" strokeDasharray="3 3" />

          <text
            x="24"
            y="168"
            textAnchor="middle"
            fill="#4A515B"
            fontSize="10.5"
            fontFamily="DM Mono, monospace"
            letterSpacing="0.05em"
          >
            Foot Lift
          </text>
        </g>

        {/* ===== 6. FLOATING HARDWARE SAFETY SHIELD (BOTTOM-CENTER) ===== */}
        <g transform="translate(334, 330)">
          <circle cx="18" cy="24" r="24" fill="none" stroke="#C84332" strokeOpacity="0.22" strokeWidth="1.2" className="arch-shield-ring" />
          <path
            d="M 18 4 L 34 11 V 24 C 34 34, 27 42, 18 46 C 9 42, 2 34, 2 24 V 11 L 18 4 Z"
            fill="#FFFFFF"
            stroke="#C84332"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polyline
            points="11,25 16,30 25,19"
            fill="none"
            stroke="#C84332"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="18"
            y="63"
            textAnchor="middle"
            fill="#C84332"
            fontSize="10"
            fontFamily="DM Mono, monospace"
            fontWeight="500"
            letterSpacing="0.06em"
          >
            Safety
          </text>
        </g>

        {/* ===== 7. FLOATING MINIMAL SMARTPHONE / BLE APP (BOTTOM-LEFT) ===== */}
        <g transform="translate(76, 310)">
          {/* Radiating BLE arcs beside phone */}
          <g transform="translate(52, 22)" fill="none" stroke="#0E9AA0" strokeWidth="1.35" strokeLinecap="round">
            <path d="M 2 -6 A 8 8 0 0 1 2 6" className="hero-rf-1" />
            <path d="M 7 -11 A 14 14 0 0 1 7 11" className="hero-rf-2" />
          </g>
          {/* Minimalist Ceramic Phone Outline */}
          <rect x="0" y="0" width="44" height="72" rx="9" fill="#FFFFFF" stroke="#BDBAB0" strokeWidth="1.5" />
          <line x1="16" y1="7" x2="28" y2="7" stroke="#D4D1C7" strokeWidth="1.5" strokeLinecap="round" />
          {/* Live animated telemetry wave inside light phone screen */}
          <rect x="5" y="14" width="34" height="44" rx="4" fill="#F7F6F2" />
          <path
            d="M 8 38 C 13 38, 15 24, 21 24 C 26 24, 28 46, 33 34 L 36 34"
            fill="none"
            stroke="#0E9AA0"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="arch-phone-wave"
          />
          <circle cx="22" cy="64.5" r="2" fill="#D4D1C7" />
          <text
            x="22"
            y="88"
            textAnchor="middle"
            fill="#4A515B"
            fontSize="10.5"
            fontFamily="DM Mono, monospace"
            letterSpacing="0.06em"
          >
            Telemetry
          </text>
        </g>

        {/* ===== SYNCHRONIZED FLOWING SIGNAL PULSES ===== */}
        <g className="hero-motion-dots">
          <circle r="3" fill="#0E9AA0">
            <animateMotion dur="2.0s" repeatCount="indefinite" begin="0s">
              <mpath href="#flowImu" />
            </animateMotion>
          </circle>
          <circle r="3" fill="#0E9AA0">
            <animateMotion dur="2.0s" repeatCount="indefinite" begin="0.35s">
              <mpath href="#flowInsole" />
            </animateMotion>
          </circle>
          <circle r="3" fill="#0E9AA0">
            <animateMotion dur="2.0s" repeatCount="indefinite" begin="0.85s">
              <mpath href="#flowIsoPre" />
            </animateMotion>
          </circle>
          <circle r="3.2" fill="#EB4F2B">
            <animateMotion dur="2.0s" repeatCount="indefinite" begin="1.15s">
              <mpath href="#flowToLeg" />
            </animateMotion>
          </circle>
          <circle r="2.6" fill="#C84332" fillOpacity="0.85">
            <animateMotion dur="2.8s" repeatCount="indefinite" begin="0.4s">
              <mpath href="#flowSafetyBack" />
            </animateMotion>
          </circle>
          <circle r="2.6" fill="#C84332" fillOpacity="0.85">
            <animateMotion dur="2.8s" repeatCount="indefinite" begin="1.8s">
              <mpath href="#flowSafetyMcu" />
            </animateMotion>
          </circle>
          <circle r="2.6" fill="#0E9AA0" fillOpacity="0.85">
            <animateMotion dur="2.4s" repeatCount="indefinite" begin="0.6s">
              <mpath href="#flowBle" />
            </animateMotion>
          </circle>
        </g>
      </svg>
    </div>
  );
};
