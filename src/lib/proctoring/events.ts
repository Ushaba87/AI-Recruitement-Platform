import { prisma } from '@/lib/db/prisma';

export const proctoringEventTypes = [
  'FACE_NOT_DETECTED',
  'MULTIPLE_FACES',
  'LOOKING_AWAY',
  'TAB_SWITCH',
  'CAMERA_INTERRUPTED',
  'MIC_DISCONNECTED',
  'NETWORK_DISCONNECTED',
] as const;

export type ProctoringEventType = (typeof proctoringEventTypes)[number];

export function isProctoringEventType(value: unknown): value is ProctoringEventType {
  return typeof value === 'string' && proctoringEventTypes.includes(value as ProctoringEventType);
}

export async function recordProctoringEvent(interviewId: string, eventType: ProctoringEventType) {
  const now = new Date();
  const cooldownMs = eventType === 'TAB_SWITCH' ? 2500 : eventType === 'LOOKING_AWAY' ? 60000 : 30000;
  const recent = await prisma.proctoringEvent.findFirst({
    where: {
      interview_id: interviewId,
      event_type: eventType,
      timestamp: { gte: new Date(now.getTime() - cooldownMs) },
    },
    orderBy: { timestamp: 'desc' },
  });
  if (recent) return recent;

  const warningNumber = await prisma.proctoringEvent.count({ where: { interview_id: interviewId } });
  return prisma.proctoringEvent.create({
    data: { interview_id: interviewId, event_type: eventType, warning_number: warningNumber + 1 },
  });
}
