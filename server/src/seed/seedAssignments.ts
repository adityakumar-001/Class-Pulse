import type { AutoAllocateAssignmentResult } from "@classpulse/shared";
import { TEACHING_LOAD, getAcademicYear } from "@classpulse/shared";
import { User } from "../models/User.js";
import {
  autoAllocateAssignments,
  getAssignmentWorkspace,
} from "../modules/assignments/assignment.service.js";

export interface AssignmentSeedResult {
  academicYear: string;
  totalAssignments: number;
  coverageRate: number;
  gaps: number;
  mainCovered: number;
  mainRequired: number;
  extraCovered: number;
  extraRequired: number;
  minLoad: number;
  maxLoad: number;
  applied: boolean;
}

function summarize(
  academicYear: string,
  result: AutoAllocateAssignmentResult,
  applied: boolean,
): AssignmentSeedResult {
  const loads = result.loads.map((item) => item.assignedPeriods);
  return {
    academicYear,
    totalAssignments: result.coverage.covered,
    coverageRate: result.coverage.coverageRate,
    gaps: result.coverage.gaps,
    mainCovered: result.coverage.mainCovered,
    mainRequired: result.coverage.mainRequired,
    extraCovered: result.coverage.extraCovered,
    extraRequired: result.coverage.extraRequired,
    minLoad: loads.length > 0 ? Math.min(...loads) : 0,
    maxLoad: loads.length > 0 ? Math.max(...loads) : 0,
    applied,
  };
}

export async function seedAssignments(): Promise<AssignmentSeedResult> {
  const academicYear = getAcademicYear();
  const admin = await User.findOne({ role: "admin", status: "active" })
    .sort({ createdAt: 1 })
    .select("_id")
    .lean();
  if (!admin) throw new Error("Admin account is missing. Run the admin seed first.");

  const workspace = await getAssignmentWorkspace(academicYear);
  if (workspace.coverage.required === 0) {
    throw new Error("Curriculum rules are missing. Run the master data seed first.");
  }

  const complete =
    workspace.coverage.covered === workspace.coverage.required &&
    workspace.assignments.length > 0;
  const balanced =
    workspace.teachers.length > 0 &&
    workspace.teachers.every(
      (teacher) => teacher.assignedPeriods === TEACHING_LOAD.targetPeriodsPerWeek,
    );

  if (complete && balanced) {
    const loads = workspace.teachers.map((teacher) => teacher.assignedPeriods);
    return {
      academicYear,
      totalAssignments: workspace.coverage.covered,
      coverageRate: workspace.coverage.coverageRate,
      gaps: workspace.coverage.gaps,
      mainCovered: workspace.coverage.mainCovered,
      mainRequired: workspace.coverage.mainRequired,
      extraCovered: workspace.coverage.extraCovered,
      extraRequired: workspace.coverage.extraRequired,
      minLoad: loads.length > 0 ? Math.min(...loads) : 0,
      maxLoad: loads.length > 0 ? Math.max(...loads) : 0,
      applied: false,
    };
  }

  // A full-coverage plan with uneven loads still needs a rebuild so every teacher
  // lands on the 6-period day. Fill gaps only when the existing plan is already balanced.
  const strategy = workspace.assignments.length === 0 || !balanced ? "replace" : "fill_gaps";
  const result = await autoAllocateAssignments(
    admin._id.toString(),
    { scope: "all", strategy, apply: true },
    academicYear,
  );
  return summarize(academicYear, result, true);
}
