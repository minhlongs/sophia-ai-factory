/**
 * ROI Tracker — barrel export
 * Layer: tree (domain-specific reusable)
 */

export {
  recordROI,
  getWorkspaceROI,
  getTopROIChannels,
  computeRoiPercent,
  sanitizeCents,
} from './tracker';
export type { ROIRecord, ROIRecordInput, ROIAggregate } from './tracker';