
export const ROLES = Object.freeze({
  ADMIN: "admin",
  HR: "hr",
  MANAGER: "manager",
  EMPLOYEE: "employee",
});

export const ROLE_LIST = Object.values(ROLES);

export const DEFAULT_LEAVE_POLICY = {
  annualAllocation: 12,
  allocationType: "yearly",
  leaveType: "combined",
};

export const ATTENDANCE_DEFAULTS = {
  latestCheckIn: "11:00",
  gracePeriodMinutes: 30,
  lateArrivalRequiredMinutes: 510,
  officeRadiusMeters: 100,
};
