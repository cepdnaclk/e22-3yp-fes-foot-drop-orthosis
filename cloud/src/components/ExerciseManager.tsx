"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Dumbbell,
  Info,
  Pencil,
  PlusCircle,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { PRESET_EXERCISES } from "@/lib/constants";

export interface ExerciseItem {
  id: string;
  presetKey: string;
  title: string;
  instructions: string;
  targetSets: number;
  targetReps: number;
  deviceMode: "WEAR_STRIDEX" | "WITHOUT_DEVICE";
  isActive: boolean;
  completedCount: number;
  lastCompletedAt: string | null;
  createdAt: string;
}

interface ExerciseManagerProps {
  patientId: string;
  exercises: ExerciseItem[];
  onUpdated: () => Promise<void>;
}

interface EditDraft {
  presetKey: string;
  title: string;
  instructions: string;
  targetSets: number;
  targetReps: number;
  deviceMode: "WEAR_STRIDEX" | "WITHOUT_DEVICE";
}

export function ExerciseManager({
  patientId,
  exercises,
  onUpdated,
}: ExerciseManagerProps) {
  const [presetKey, setPresetKey] = useState(PRESET_EXERCISES[0].presetKey);
  const [title, setTitle] = useState(PRESET_EXERCISES[0].title);
  const [instructions, setInstructions] = useState(
    PRESET_EXERCISES[0].defaultInstructions
  );
  const [targetSets, setTargetSets] = useState(PRESET_EXERCISES[0].defaultSets);
  const [targetReps, setTargetReps] = useState(PRESET_EXERCISES[0].defaultReps);
  const [deviceMode, setDeviceMode] = useState<"WEAR_STRIDEX" | "WITHOUT_DEVICE">(
    PRESET_EXERCISES[0].recommendedMode
  );
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const activeExercises = exercises.filter((e) => e.isActive);

  function handlePresetChange(key: string) {
    setPresetKey(key);
    if (key === "CUSTOM") {
      setTitle("");
      setInstructions("");
      setTargetSets(3);
      setTargetReps(12);
      return;
    }
    const found = PRESET_EXERCISES.find((p) => p.presetKey === key);
    if (found) {
      setTitle(found.title);
      setInstructions(found.defaultInstructions);
      setTargetSets(found.defaultSets);
      setTargetReps(found.defaultReps);
      setDeviceMode(found.recommendedMode);
    }
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/patients/${patientId}/exercises`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          presetKey,
          title,
          instructions,
          targetSets,
          targetReps,
          deviceMode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Failed to assign exercise.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Assigned "${title}" to the patient's mobile plan.`,
      });
      await onUpdated();
    } catch {
      setFeedback({ type: "err", text: "Network error assigning exercise." });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(ex: ExerciseItem) {
    setBusyId(ex.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/patients/${patientId}/exercises`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exerciseId: ex.id, isActive: !ex.isActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Failed to update exercise status.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: ex.isActive
          ? `Paused "${ex.title}".`
          : `Reactivated "${ex.title}" on the patient's mobile plan.`,
      });
      await onUpdated();
    } catch {
      setFeedback({
        type: "err",
        text: "Network error updating exercise status.",
      });
    } finally {
      setBusyId(null);
    }
  }

  function startEditing(ex: ExerciseItem) {
    setConfirmDeleteId(null);
    setEditingId(ex.id);
    setEditDraft({
      presetKey: ex.presetKey,
      title: ex.title,
      instructions: ex.instructions,
      targetSets: ex.targetSets,
      targetReps: ex.targetReps,
      deviceMode: ex.deviceMode,
    });
  }

  function cancelEditing() {
    setEditingId(null);
    setEditDraft(null);
  }

  async function handleSaveEdit(e: React.FormEvent, exerciseId: string) {
    e.preventDefault();
    if (!editDraft) return;
    setBusyId(exerciseId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/patients/${patientId}/exercises`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseId,
          ...editDraft,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Failed to save exercise changes.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Updated "${editDraft.title}" successfully.`,
      });
      setEditingId(null);
      setEditDraft(null);
      await onUpdated();
    } catch {
      setFeedback({
        type: "err",
        text: "Network error saving exercise changes.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(ex: ExerciseItem) {
    setBusyId(ex.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/patients/${patientId}/exercises`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exerciseId: ex.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Failed to remove exercise.",
        });
        return;
      }
      setConfirmDeleteId(null);
      if (editingId === ex.id) {
        cancelEditing();
      }
      setFeedback({
        type: "ok",
        text: `Removed "${ex.title}" from the patient's plan.`,
      });
      await onUpdated();
    } catch {
      setFeedback({ type: "err", text: "Network error removing exercise." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* Left: Assign Exercise Form */}
      <form
        onSubmit={handleAssign}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-5"
      >
        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
            <Dumbbell className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Assign Physiotherapy Exercise
            </h3>
            <p className="text-xs text-slate-500">
              Preset keys map directly to animated figures in the Mobile App
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Preset Foot-Drop Exercise (or Custom)
            </label>
            <select
              value={presetKey}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
            >
              {PRESET_EXERCISES.map((p) => (
                <option key={p.presetKey} value={p.presetKey}>
                  {p.title} ({p.animationLabel})
                </option>
              ))}
              <option value="CUSTOM">Custom Exercise Instruction...</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Exercise Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter exercise name"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Target Sets
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={targetSets}
                onChange={(e) => setTargetSets(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Target Reps
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={targetReps}
                onChange={(e) => setTargetReps(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Device Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeviceMode("WEAR_STRIDEX")}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  deviceMode === "WEAR_STRIDEX"
                    ? "border-teal-600 bg-teal-50 text-teal-800"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                Wear StrideX (FES On)
              </button>
              <button
                type="button"
                onClick={() => setDeviceMode("WITHOUT_DEVICE")}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  deviceMode === "WITHOUT_DEVICE"
                    ? "border-slate-700 bg-slate-100 text-slate-800"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                Without Device (Unassisted)
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Patient Instructions
            </label>
            <textarea
              rows={3}
              required
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" />
            <span>{saving ? "Syncing..." : "Assign to Patient Mobile Plan"}</span>
          </button>
        </div>
      </form>

      {/* Right: Assigned Exercise Plan */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Active &amp; Historical Rehabilitation Exercises
              </h3>
              <p className="text-xs text-slate-500">
                Edit instructions/sets, pause/reactivate, or remove exercises assigned to this patient
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              <Smartphone className="h-3.5 w-3.5" />
              {activeExercises.length} Active
            </span>
          </div>

          {feedback && (
            <div
              className={`mb-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                feedback.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {feedback.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {activeExercises.length === 0 && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <span className="font-bold">
                  0 active clinician-assigned exercises:
                </span>{" "}
                The Mobile App will show no exercises for this patient until you
                assign or reactivate at least one exercise here.
              </div>
            </div>
          )}

          <div className="space-y-3">
            {exercises.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                No exercises assigned yet. Choose a preset or custom exercise on
                the left to add it to this patient&rsquo;s plan.
              </div>
            ) : (
              exercises.map((ex) => {
                const isEditing = editingId === ex.id && editDraft !== null;
                const isConfirmingDelete = confirmDeleteId === ex.id;
                const isBusy = busyId === ex.id;

                if (isEditing && editDraft) {
                  return (
                    <form
                      key={ex.id}
                      onSubmit={(e) => handleSaveEdit(e, ex.id)}
                      className="rounded-xl border-2 border-teal-500 bg-teal-50/20 p-4 shadow-sm"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-bold text-teal-800">
                          Editing Exercise Solution
                        </span>
                        <button
                          type="button"
                          onClick={cancelEditing}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200/70"
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      </div>

                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Title
                            </label>
                            <input
                              type="text"
                              required
                              value={editDraft.title}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  title: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-teal-600"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Animation Preset Key
                            </label>
                            <select
                              value={editDraft.presetKey}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  presetKey: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-teal-600"
                            >
                              {PRESET_EXERCISES.map((p) => (
                                <option key={p.presetKey} value={p.presetKey}>
                                  {p.presetKey}
                                </option>
                              ))}
                              <option value="CUSTOM">CUSTOM</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Sets
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={editDraft.targetSets}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  targetSets: Number(e.target.value),
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Reps
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={editDraft.targetReps}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  targetReps: Number(e.target.value),
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Device Mode
                            </label>
                            <select
                              value={editDraft.deviceMode}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  deviceMode: e.target.value as
                                    | "WEAR_STRIDEX"
                                    | "WITHOUT_DEVICE",
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-teal-600"
                            >
                              <option value="WEAR_STRIDEX">
                                Wear StrideX (FES On)
                              </option>
                              <option value="WITHOUT_DEVICE">
                                Without Device
                              </option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                            Patient Instructions
                          </label>
                          <textarea
                            rows={3}
                            required
                            value={editDraft.instructions}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                instructions: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-teal-600"
                          />
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={cancelEditing}
                            disabled={isBusy}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{isBusy ? "Saving..." : "Save Changes"}</span>
                          </button>
                        </div>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={ex.id}
                    className={`rounded-xl border p-4 transition ${
                      ex.isActive
                        ? "border-slate-200 bg-slate-50/50"
                        : "border-slate-200/80 bg-slate-50/30 opacity-75"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {ex.title}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              ex.isActive
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {ex.isActive ? "Active" : "Paused"}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              ex.deviceMode === "WEAR_STRIDEX"
                                ? "bg-teal-100 text-teal-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {ex.deviceMode === "WEAR_STRIDEX"
                              ? "Wear StrideX"
                              : "Without Device"}
                          </span>
                          <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                            {ex.presetKey}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-600">
                          {ex.instructions}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEditing(ex)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggle(ex)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          {ex.isActive ? "Pause" : "Reactivate"}
                        </button>
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(ex)}
                              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {isBusy ? "Removing..." : "Confirm"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(ex.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-200/60 pt-2.5 text-[11px] text-slate-600">
                      <span className="font-mono font-semibold">
                        Target: {ex.targetSets} sets × {ex.targetReps} reps
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completed {ex.completedCount}× on Mobile App
                      </span>
                      {ex.lastCompletedAt && (
                        <span className="text-slate-400">
                          Last: {new Date(ex.lastCompletedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
      </div>
    </div>
  );
}
