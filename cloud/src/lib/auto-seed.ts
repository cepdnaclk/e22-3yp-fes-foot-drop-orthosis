import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { encryptField, signPrescriptionPayload } from "./crypto";
import { ensureExerciseCatalogSeeded } from "./exercise-catalog";

let seedPromise: Promise<void> | null = null;
let seededInProcess = false;

/**
 * Automatically initializes demo Doctors, Clinic Operator, Patients,
 * Prescriptions, Immutable Audit Logs, Exercises, Gait Sessions, and Fault Logs
 * on first backend access if the database is empty.
 */
export async function ensureDatabaseSeeded(): Promise<void> {
  if (seededInProcess) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const catalogMap = await ensureExerciseCatalogSeeded();
      const existingUsers = await prisma.user.count();
      if (existingUsers > 0) {
        seededInProcess = true;
        return;
      }

      const [docPass, opPass, patPass] = await Promise.all([
        bcrypt.hash("Doctor@123", 10),
        bcrypt.hash("Operator@123", 10),
        bcrypt.hash("Patient@123", 10),
      ]);

      // 1. Clinic Operator
      const operatorUser = await prisma.user.create({
        data: {
          username: "operator1",
          email: "operator@stridex.med",
          passwordHash: opPass,
          role: "OPERATOR",
          fullName: "Sarah Jenkins (Clinic Operator)",
        },
      });

      // 2. Registered Doctors (alphabetical A-Z list)
      const doctorsInput = [
        {
          username: "dr.anil",
          email: "anil.kumar@stridex.med",
          fullName: "Dr. Anil Kumar",
          doctorCode: "DOC-001",
          specialty: "Neurorehabilitation & Physical Medicine",
          licenseNumber: "MED-NR-44102",
          hospitalClinic: "StrideX Neurorehabilitation Center",
        },
        {
          username: "dr.bijit",
          email: "bijit.basumatary@stridex.med",
          fullName: "Dr. Bijit Basumatary",
          doctorCode: "DOC-002",
          specialty: "Biomedical FES & Gait Recovery",
          licenseNumber: "MED-BM-77219",
          hospitalClinic: "IIT Ropar & DMCH Gait Lab",
        },
        {
          username: "dr.elena",
          email: "elena.rostova@stridex.med",
          fullName: "Dr. Elena Rostova",
          doctorCode: "DOC-003",
          specialty: "Post-Stroke Motor Recovery",
          licenseNumber: "MED-SR-55931",
          hospitalClinic: "Metro Stroke Rehab Unit",
        },
        {
          username: "dr.marcus",
          email: "marcus.vance@stridex.med",
          fullName: "Dr. Marcus Vance",
          doctorCode: "DOC-004",
          specialty: "Peripheral Neuropathy & Orthotics",
          licenseNumber: "MED-PN-61048",
          hospitalClinic: "StrideX Neurorehabilitation Center",
        },
        {
          username: "dr.priya",
          email: "priya.nair@stridex.med",
          fullName: "Dr. Priya Nair",
          doctorCode: "DOC-005",
          specialty: "Clinical Neurology & EMG",
          licenseNumber: "MED-NE-88310",
          hospitalClinic: "Central Neurosciences Institute",
        },
      ];

      const createdDoctors: Array<{ id: string; userId: string; fullName: string }> = [];
      for (const d of doctorsInput) {
        const u = await prisma.user.create({
          data: {
            username: d.username,
            email: d.email,
            passwordHash: docPass,
            role: "DOCTOR",
            fullName: d.fullName,
          },
        });
        const doc = await prisma.doctor.create({
          data: {
            doctorCode: d.doctorCode,
            userId: u.id,
            specialty: d.specialty,
            licenseNumber: d.licenseNumber,
            hospitalClinic: d.hospitalClinic,
          },
        });
        createdDoctors.push({ id: doc.id, userId: u.id, fullName: u.fullName });
      }

      const drAnil = createdDoctors[0];
      const drBijit = createdDoctors[1];
      const drElena = createdDoctors[2];

      // 3. Seed Patients with realistic 6-week gait recovery & BLE telemetry
      const patientsSeed = [
        {
          username: "patient.arjun",
          email: "arjun.mehta@stridex.med",
          patientCode: "SX-PT-1001",
          fullName: "Arjun Mehta",
          age: 54,
          affectedLeg: "RIGHT" as const,
          deviceSerial: "SX-ESP32-1042",
          bleMacAddress: "A4:CF:12:89:4B:10",
          diagnosisNotes: "Post-ischemic stroke peroneal neuropathy; responding well to 180 µs / 30 Hz biphasic stimulation.",
          doctor: drAnil,
          initialParams: { targetCurrentMa: 28, pulseWidthUs: 160, frequencyHz: 28, comfortMinMa: 20, comfortMaxMa: 34 },
          updatedParams: { targetCurrentMa: 22, pulseWidthUs: 185, frequencyHz: 30, comfortMinMa: 16, comfortMaxMa: 30 },
          weeklyTrajectory: [
            { week: 1, df: 4.2, cadence: 64, sym: 62.5, cur: 28, pw: 160, freq: 28, heel: 18, mid: 34, met: 30, toe: 18, h2t: false, baseline: false, fatigue: 8.4, imp: 2180 },
            { week: 2, df: 6.8, cadence: 71, sym: 68.0, cur: 26, pw: 170, freq: 28, heel: 24, mid: 30, met: 28, toe: 18, h2t: false, baseline: false, fatigue: 6.2, imp: 2050 },
            { week: 3, df: 9.5, cadence: 78, sym: 74.2, cur: 25, pw: 175, freq: 30, heel: 31, mid: 24, met: 27, toe: 18, h2t: true, baseline: false, fatigue: 4.8, imp: 1990 },
            { week: 4, df: 11.4, cadence: 84, sym: 79.5, cur: 24, pw: 180, freq: 30, heel: 35, mid: 21, met: 26, toe: 18, h2t: true, baseline: true, fatigue: 3.1, imp: 1960 },
            { week: 5, df: 13.8, cadence: 90, sym: 85.4, cur: 23, pw: 185, freq: 30, heel: 37, mid: 19, met: 26, toe: 18, h2t: true, baseline: false, fatigue: 2.5, imp: 1940 },
            { week: 6, df: 15.6, cadence: 96, sym: 89.2, cur: 22, pw: 185, freq: 30, heel: 39, mid: 18, met: 25, toe: 18, h2t: true, baseline: true, fatigue: 1.9, imp: 1920 },
          ],
          faults: [
            {
              faultType: "HIGH_IMPEDANCE" as const,
              severity: "WARNING",
              impedanceOhm: 4850,
              message: "Skin-electrode impedance exceeded 4.5 kΩ threshold; gel pad re-moistening advised.",
              daysAgo: 18,
              resolved: true,
            },
            {
              faultType: "LOOSE_STRAP" as const,
              severity: "WARNING",
              impedanceOhm: 3900,
              message: "Shank IMU variance & intermittent contact detected during swing phase.",
              daysAgo: 6,
              resolved: true,
            },
          ],
        },
        {
          username: "patient.claire",
          email: "claire.holloway@stridex.med",
          patientCode: "SX-PT-1002",
          fullName: "Claire Holloway",
          age: 41,
          affectedLeg: "LEFT" as const,
          deviceSerial: "SX-ESP32-1089",
          bleMacAddress: "A4:CF:12:89:7E:22",
          diagnosisNotes: "Common fibular nerve compression recovery; requires mild dorsiflexion assist at 26 mA.",
          doctor: drAnil,
          initialParams: { targetCurrentMa: 30, pulseWidthUs: 190, frequencyHz: 32, comfortMinMa: 22, comfortMaxMa: 38 },
          updatedParams: { targetCurrentMa: 26, pulseWidthUs: 200, frequencyHz: 30, comfortMinMa: 18, comfortMaxMa: 34 },
          weeklyTrajectory: [
            { week: 1, df: 5.0, cadence: 68, sym: 66.0, cur: 30, pw: 190, freq: 32, heel: 22, mid: 32, met: 29, toe: 17, h2t: false, baseline: false, fatigue: 7.1, imp: 2120 },
            { week: 2, df: 8.1, cadence: 75, sym: 72.8, cur: 28, pw: 195, freq: 30, heel: 29, mid: 26, met: 27, toe: 18, h2t: true, baseline: false, fatigue: 5.5, imp: 2010 },
            { week: 3, df: 10.9, cadence: 83, sym: 79.1, cur: 27, pw: 200, freq: 30, heel: 34, mid: 22, met: 26, toe: 18, h2t: true, baseline: true, fatigue: 4.0, imp: 1980 },
            { week: 4, df: 13.2, cadence: 89, sym: 84.6, cur: 26, pw: 200, freq: 30, heel: 38, mid: 19, met: 25, toe: 18, h2t: true, baseline: false, fatigue: 2.8, imp: 1950 },
          ],
          faults: [
            {
              faultType: "MUSCLE_FATIGUE" as const,
              severity: "WARNING",
              impedanceOhm: 2040,
              message: "Tibialis anterior dorsiflexion angle dropped 12% after 22 minutes of continuous FES.",
              daysAgo: 4,
              resolved: false,
            },
          ],
        },
        {
          username: "patient.rajesh",
          email: "rajesh.sharma@stridex.med",
          patientCode: "SX-PT-1003",
          fullName: "Rajesh Sharma",
          age: 62,
          affectedLeg: "RIGHT" as const,
          deviceSerial: "SX-ESP32-1105",
          bleMacAddress: "A4:CF:12:91:04:C1",
          diagnosisNotes: "Chronic post-stroke foot drop; monitoring carryover during 5-min unassisted baseline trials.",
          doctor: drBijit,
          initialParams: { targetCurrentMa: 34, pulseWidthUs: 210, frequencyHz: 34, comfortMinMa: 26, comfortMaxMa: 42 },
          updatedParams: null,
          weeklyTrajectory: [
            { week: 1, df: 3.1, cadence: 58, sym: 57.5, cur: 34, pw: 210, freq: 34, heel: 16, mid: 36, met: 32, toe: 16, h2t: false, baseline: false, fatigue: 9.8, imp: 2300 },
            { week: 2, df: 5.4, cadence: 63, sym: 63.1, cur: 34, pw: 210, freq: 34, heel: 21, mid: 32, met: 30, toe: 17, h2t: false, baseline: true, fatigue: 7.9, imp: 2190 },
            { week: 3, df: 7.9, cadence: 69, sym: 69.4, cur: 34, pw: 210, freq: 34, heel: 28, mid: 27, met: 27, toe: 18, h2t: true, baseline: false, fatigue: 6.4, imp: 2090 },
          ],
          faults: [
            {
              faultType: "BLE_DISCONNECT" as const,
              severity: "INFO",
              impedanceOhm: 2090,
              message: "BLE GATT link temporarily dropped; ESP32 continued autonomous TFLite inference.",
              daysAgo: 2,
              resolved: true,
            },
          ],
        },
        {
          username: "patient.maya",
          email: "maya.lin@stridex.med",
          patientCode: "SX-PT-1004",
          fullName: "Maya Lin",
          age: 35,
          affectedLeg: "BILATERAL" as const,
          deviceSerial: "SX-ESP32-1178",
          bleMacAddress: "A4:CF:12:94:3D:09",
          diagnosisNotes: "Incomplete spinal cord injury spastic gait; smooth CNN triggering verified <1ms latency.",
          doctor: drElena,
          initialParams: { targetCurrentMa: 25, pulseWidthUs: 150, frequencyHz: 26, comfortMinMa: 18, comfortMaxMa: 32 },
          updatedParams: { targetCurrentMa: 24, pulseWidthUs: 165, frequencyHz: 28, comfortMinMa: 18, comfortMaxMa: 30 },
          weeklyTrajectory: [
            { week: 1, df: 6.4, cadence: 72, sym: 70.0, cur: 25, pw: 150, freq: 26, heel: 26, mid: 28, met: 28, toe: 18, h2t: true, baseline: false, fatigue: 5.0, imp: 1990 },
            { week: 2, df: 9.8, cadence: 80, sym: 78.4, cur: 24, pw: 165, freq: 28, heel: 33, mid: 22, met: 27, toe: 18, h2t: true, baseline: true, fatigue: 3.4, imp: 1950 },
          ],
          faults: [],
        },
      ];

      for (const p of patientsSeed) {
        const pUser = await prisma.user.create({
          data: {
            username: p.username,
            email: p.email,
            passwordHash: patPass,
            role: "PATIENT",
            fullName: p.fullName,
            mustChangePassword: false,
          },
        });

        const patient = await prisma.patient.create({
          data: {
            patientCode: p.patientCode,
            userId: pUser.id,
            doctorId: p.doctor.id,
            age: p.age,
            affectedLeg: p.affectedLeg,
            deviceSerial: p.deviceSerial,
            bleMacAddress: encryptField(p.bleMacAddress),
            diagnosisNotes: encryptField(p.diagnosisNotes),
            onboardedById: operatorUser.id,
          },
        });

        // Initial OPERATOR_INITIAL prescription
        const initSig = signPrescriptionPayload({
          patientId: patient.id,
          prescribedByDoctorId: p.doctor.id,
          createdByRole: "OPERATOR_INITIAL",
          version: 1,
          ...p.initialParams,
        });

        const initPrescription = await prisma.prescription.create({
          data: {
            patientId: patient.id,
            prescribedByDoctorId: p.doctor.id,
            createdByRole: "OPERATOR_INITIAL",
            version: 1,
            isActive: !p.updatedParams,
            ...p.initialParams,
            clinicalNote: encryptField(
              "Initial doctor-ordered starting pulse entered at clinic onboarding."
            ),
            signature: initSig,
            syncedToMobile: true,
            syncedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
          },
        });

        await prisma.prescriptionAuditLog.create({
          data: {
            patientId: patient.id,
            prescriptionId: initPrescription.id,
            actorUserId: operatorUser.id,
            actorRole: "OPERATOR_INITIAL",
            action: "INITIAL_PROVISION",
            newValues: { ...p.initialParams, prescribedByDoctorId: p.doctor.id },
            clampedFields: [],
            signature: initSig,
            createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
          },
        });

        if (p.updatedParams) {
          const updSig = signPrescriptionPayload({
            patientId: patient.id,
            prescribedByDoctorId: p.doctor.id,
            createdByRole: "DOCTOR",
            version: 2,
            ...p.updatedParams,
          });

          const updPrescription = await prisma.prescription.create({
            data: {
              patientId: patient.id,
              prescribedByDoctorId: p.doctor.id,
              createdByRole: "DOCTOR",
              version: 2,
              isActive: true,
              ...p.updatedParams,
              clinicalNote: encryptField(
                "Adjusted after gait review: smooth dorsiflexion response within 120-220 µs / 25-35 Hz band."
              ),
              signature: updSig,
              syncedToMobile: true,
              syncedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3),
            },
          });

          await prisma.prescriptionAuditLog.create({
            data: {
              patientId: patient.id,
              prescriptionId: updPrescription.id,
              actorUserId: p.doctor.userId,
              actorRole: "DOCTOR",
              action: "PARAMETER_UPDATE",
              previousValues: p.initialParams,
              newValues: p.updatedParams,
              clampedFields: [],
              signature: updSig,
              createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3),
            },
          });
        }

        // Normalized Patient_Exercises (stores only exerciseCatalogId FK)
        const seatedCat = catalogMap.get("ANKLE_DORSIFLEXION_SEATED");
        const unassistedCat = catalogMap.get("UNASSISTED_TOE_CLEARANCE");
        if (seatedCat && unassistedCat) {
          await prisma.patientExercise.createMany({
            data: [
              {
                patientId: patient.id,
                exerciseCatalogId: seatedCat.id,
                assignedByDoctorId: p.doctor.id,
                targetSets: 3,
                targetReps: 15,
                deviceMode: "WEAR_STRIDEX",
                completedCount: 12,
                lastCompletedAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
              },
              {
                patientId: patient.id,
                exerciseCatalogId: unassistedCat.id,
                assignedByDoctorId: p.doctor.id,
                targetSets: 1,
                targetReps: 1,
                deviceMode: "WITHOUT_DEVICE",
                completedCount: 4,
                lastCompletedAt: new Date(Date.now() - 1000 * 60 * 60 * 48),
              },
            ],
          });
        }

        // Gait sessions
        for (let idx = 0; idx < p.weeklyTrajectory.length; idx++) {
          const w = p.weeklyTrajectory[idx];
          const daysAgo = (p.weeklyTrajectory.length - idx) * 7;
          const session = await prisma.gaitSession.create({
            data: {
              patientId: patient.id,
              sessionNumber: idx + 1,
              weekNumber: w.week,
              recordedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * daysAgo),
              durationSeconds: w.baseline ? 300 : 1200,
              isBaselineUnassisted: w.baseline,
              peakDorsiflexionDeg: w.df,
              stepCadenceSpm: w.cadence,
              strideSymmetryPct: w.sym,
              totalSteps: w.baseline ? 380 : 1420 + idx * 85,
              aiFootLiftAccuracy: 92.8 + idx * 0.5,
              aiLatencyUs: 929 + (idx % 9),
              fsrHeelPct: w.heel,
              fsrMidfootPct: w.mid,
              fsrMetatarsalPct: w.met,
              fsrToePct: w.toe,
              heelToToeVerified: w.h2t,
              deliveredCurrentMa: w.baseline ? 0 : w.cur,
              deliveredPulseWidthUs: w.baseline ? 0 : w.pw,
              deliveredFrequencyHz: w.baseline ? 0 : w.freq,
              muscleFatigueDropPct: w.fatigue,
              avgSkinImpedanceOhm: w.imp,
            },
          });

          if (idx === p.weeklyTrajectory.length - 1 && p.faults.length > 0) {
            for (const f of p.faults) {
              await prisma.stimulationFaultLog.create({
                data: {
                  patientId: patient.id,
                  gaitSessionId: session.id,
                  faultType: f.faultType,
                  severity: f.severity,
                  impedanceOhm: f.impedanceOhm,
                  message: f.message,
                  occurredAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * f.daysAgo),
                  resolved: f.resolved,
                },
              });
            }
          }
        }
      }

      seededInProcess = true;
    } catch (err) {
      seedPromise = null;
      throw err;
    }
  })();

  return seedPromise;
}
