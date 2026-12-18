// Position uses tenths of a percent between stable landmarks, independent of screen size.
// The last 5% belongs to the member's explicit confirmation, separate from reading.
export type Exercises = Partial<Record<"demo" | "review" | "review:practice" | "level" | "catalogue:area" | "catalogue:selected", string>>;
export type SetupState = { step: number; checks: boolean[] };
export type SetupRecord = { module: number; setup: SetupState };
export type SetupUpdate = SetupRecord & { touched: number };

export function checkedSteps(records: SetupRecord[]) {
  return records.reduce((count, row) => count + row.setup.checks.filter(Boolean).length, 0);
}

export type TeamRecord = {
  module: number;
  position: number;
  reached: number;
  completed: boolean;
  exercises: Exercises;
};
export type TeamUpdate = Omit<TeamRecord, "completed"> & { completed?: boolean; touched: number };

export function modulePercentage(record?: TeamRecord) {
  return record?.completed ? 100 : record?.reached ?? 0;
}

export function coursePercentage(records: TeamRecord[]) {
  const sum = records.reduce((total, row) => total + modulePercentage(row), 0);
  return Math.round(sum / 3);
}

export function initialModule(module: number): TeamRecord {
  return { module, position: 0, reached: 0, completed: false, exercises: {} };
}

// The single presentation has a bookmark independent of the original exercises.
export type PresentationProgress = { position: number; completed: boolean };
export type PresentationUpdate = { presentation: PresentationProgress; touched: number };
