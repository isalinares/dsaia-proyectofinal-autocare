import { addDaysUtc, toUtcDateString } from './dates.ts';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatIcsDateCompact(yyyyMmDd: string): string {
  return toUtcDateString(yyyyMmDd).replace(/-/g, '');
}

function formatIcsTimestamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Generates an RFC 5545 compliant iCalendar (.ics) document for a maintenance plan.
 */
export function generatePlanIcs(input: {
  planId: string;
  planTitle: string;
  vehicleAlias: string;
  vehicleMake: string;
  vehicleModel: string;
  dueDate: string;
  nextDueKm: number | null;
  status: string;
  now?: Date;
}): string {
  const dueDateNormalized = toUtcDateString(input.dueDate);
  const dtStart = formatIcsDateCompact(dueDateNormalized);
  const dtEnd = formatIcsDateCompact(addDaysUtc(dueDateNormalized, 1));
  const dtStamp = formatIcsTimestamp(input.now ?? new Date());

  const summary = `AutoCare: ${input.planTitle} (${input.vehicleAlias})`;
  const descriptionParts = [
    `Vehículo: ${input.vehicleAlias} - ${input.vehicleMake} ${input.vehicleModel}`,
    `Servicio: ${input.planTitle}`,
    `Estado actual: ${input.status}`,
  ];
  if (input.nextDueKm !== null) {
    descriptionParts.push(`Próximo kilometraje: ${input.nextDueKm} km`);
  }
  descriptionParts.push(`Fecha estimada/programada: ${dueDateNormalized}`);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AutoCare Preventivo//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:autocare-plan-${input.planId}-${dtStart}@autocare.local`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}
