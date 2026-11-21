/** Splits an absolute server deadline into display units without using the shopper's timezone. */
export function offerCountdown(deadline:string|null|undefined, now:number) {
  if (!deadline) return null;
  const remaining = Date.parse(deadline)-now;
  if (!Number.isFinite(remaining) || remaining <= 0) return null;
  const seconds = Math.ceil(remaining/1000);
  const pad = (value:number) => String(value).padStart(2,'0');
  return {days:pad(Math.floor(seconds/86400)),hours:pad(Math.floor(seconds/3600)%24),minutes:pad(Math.floor(seconds/60)%60),seconds:pad(seconds%60)};
}
