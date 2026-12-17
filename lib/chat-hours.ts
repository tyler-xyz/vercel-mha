// When the chat line is staffed, in Eastern time. The page uses this to show the
// Start chat button or the closed note. The Studio flow (check_tod) is still the
// backstop that decides whether a chat reaches an agent, so keep the two in step.
export const CHAT_HOURS = {
  days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  from: 14, // 2 PM
  to: 22, // 10 PM
  label: "Monday to Friday, 2 PM to 10 PM Eastern",
};

export function isChatOpen(now: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hour = Number(get("hour"));
  return CHAT_HOURS.days.includes(get("weekday")) && hour >= CHAT_HOURS.from && hour < CHAT_HOURS.to;
}
