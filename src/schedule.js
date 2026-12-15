export const clinicZone = 'Asia/Kolkata';
export const slotInFuture = ({ date, time }) =>
  Date.parse(`${date}T${time}:00+05:30`) > Date.now();

export function clinicDate(offset = 0) {
  const instant = new Date(Date.now() + offset * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: clinicZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(instant);
}

