
import "server-only";

export const DEFAULT_ATTENDANCE_POLICY = Object.freeze({
  defaultOfficeStartTime: "09:00",
  defaultOfficeEndTime: "18:00",

  latestCheckIn: "11:00",
  gracePeriodMinutes: 30,

  requiredWorkingMinutes: 480,
  lateArrivalRequiredMinutes: 510,

  officeLatitude: null,
  officeLongitude: null,

  officeRadiusMeters: 100,
  wfhRadiusMeters: 100,

  requireGpsForOffice: true,
  requireGpsForWfh: true,

  lateArrivalApprovalRequired: true,
  afterCutoffHalfDay: true,

  staticQrEnabled: true,
});
