import {
  GeofenceConfig,
  EmployeeAttendanceHistory,
  EmployeeAttendanceDay,
  AttendanceStatus,
} from "../types/attendance";

// Default branch geofence (Riviera Maya / Cancún hub)
export const DEFAULT_GEOFENCE: GeofenceConfig = {
  latitude: 20.6296,
  longitude: -87.0739,
  radiusMeters: 150,
  branchName: "Oficina Central Riviera Maya",
  address: "Av. Constituyentes #120, Gonzalo Guerrero, Playa del Carmen, Q.R.",
};

// Haversine distance calculator in meters between two GPS coordinates
export function calculateDistanceInMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) *
      Math.cos(phi2) *
      Math.sin(deltaLambda / 2) *
      Math.sin(deltaLambda / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

/**
 * Calculates punctuality rate (0-100) from on-time vs late check-ins.
 * Returns 0 when nobody has checked in (e.g., 0 present + absences).
 */
export function calculatePunctualityRate(onTimeCount: number, lateCount: number): number {
  const attended = onTimeCount + lateCount;
  if (attended <= 0) return 0;
  return Math.round((onTimeCount / attended) * 100);
}

// Generate monthly dossier/history for an individual employee
export function getIndividualAttendanceHistory(
  employeeId: string,
  employeeName: string,
  month = new Date().getMonth() + 1,
  year = new Date().getFullYear()
): EmployeeAttendanceHistory {
  const monthNames = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];

  const daysInMonth = new Date(year, month, 0).getDate();
  const dayNamesShort = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

  const days: EmployeeAttendanceDay[] = [];
  const daysPresent = 0;
  const daysLate = 0;
  const daysAbsent = 0;
  const daysJustified = 0;
  const totalEffectiveHours = 0;
  const totalOvertimeHours = 0;

  const currentDayNumber = new Date().getDate();

  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(year, month - 1, d);
    const dayOfWeekIndex = dateObj.getDay();
    const dayOfWeek = dayNamesShort[dayOfWeekIndex];
    const isSunday = dayOfWeekIndex === 0;
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

    if (isSunday) {
      days.push({
        date: dateStr,
        dayOfWeek,
        dayNumber: d,
        status: "descanso",
        checkInTime: null,
        checkOutTime: null,
        effectiveHours: 0,
        delayMinutes: 0,
        overtimeHours: 0,
        notes: "Día de descanso semanal",
      });
      continue;
    }

    // Past and future days without database check-ins default cleanly to unrecorded/rest
    days.push({
      date: dateStr,
      dayOfWeek,
      dayNumber: d,
      status: "descanso",
      checkInTime: null,
      checkOutTime: null,
      effectiveHours: 0,
      delayMinutes: 0,
      overtimeHours: 0,
    });
  }

  const individualPunctualityRate = calculatePunctualityRate(daysPresent, daysLate);

  return {
    employeeId,
    employeeName,
    jobTitle: "Colaborador K'anPro",
    department: "Operaciones",
    month,
    year,
    monthName: monthNames[month - 1],
    totalWorkDays: daysInMonth - Math.floor(daysInMonth / 7),
    daysPresent,
    daysLate,
    daysAbsent,
    daysJustified,
    totalEffectiveHours,
    totalOvertimeHours,
    individualPunctualityRate,
    days,
  };
}
