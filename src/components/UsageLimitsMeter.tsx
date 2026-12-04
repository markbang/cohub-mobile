import { currentUsagePercent, type UsageLimits, type UsageWindow } from "@neta-art/cohub";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "@/src/i18n";
import { AppIcon } from "@/src/ui";

const DAY_MS = 24 * 60 * 60 * 1000;

function formatDurationUnit(value: number, unit: "minute" | "hour" | "day", locale: string): string {
  const tag = locale === "zh" ? "zh-CN" : "en-US";
  try {
    return new Intl.NumberFormat(tag, { style: "unit", unit, unitDisplay: "narrow" }).format(value);
  } catch {
    const suffix = unit === "day" ? "d" : unit === "hour" ? "h" : "m";
    return `${value}${suffix}`;
  }
}

export function formatUsageWindowSpan(window: UsageWindow, locale: string): string {
  const minutes = window.minutes;
  const length = !minutes
    ? null
    : minutes % 1440 === 0
      ? formatDurationUnit(minutes / 1440, "day", locale)
      : minutes % 60 === 0
        ? formatDurationUnit(minutes / 60, "hour", locale)
        : formatDurationUnit(minutes, "minute", locale);
  return [length, window.label].filter(Boolean).join(" ") || window.id;
}

/** When a usage limit resets: time today, or month/day and time further out. */
export function formatUsageResetTime(iso: string, locale: string, now = Date.now()): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return iso;
  const tag = locale === "zh" ? "zh-CN" : "en-US";
  const options: Intl.DateTimeFormatOptions = at.getTime() - now < DAY_MS
    ? { hour: "2-digit", minute: "2-digit" }
    : { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" };
  try {
    return at.toLocaleString(tag, options);
  } catch {
    return at.toISOString();
  }
}

/** One-line summary of subscription usage windows for compact menus (e.g. iOS UIMenu detail). */
export function usageLimitsSummary(limits: readonly UsageLimits[], locale: string, now = Date.now()): string | null {
  const parts: string[] = [];
  for (const account of limits) {
    for (const window of account.windows) {
      const used = Math.round(currentUsagePercent(window, now));
      parts.push(`${formatUsageWindowSpan(window, locale)} ${used}%`);
    }
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Subscription usage windows with progress bars and reset times (shared by Harness picker and BYOK settings). */
export function UsageLimitsMeter({ limits }: { limits: readonly UsageLimits[] }) {
  const { t, locale } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const nonEmpty = limits.filter((account) => account.windows.length > 0);
  if (nonEmpty.length === 0) return null;

  return (
    <View accessibilityLabel={t("usage.limits")} className="gap-1.5">
      {nonEmpty.map((account) => (
        <View key={account.provider} className="gap-1.5">
          {nonEmpty.length > 1 ? (
            <Text numberOfLines={1} className="text-micro font-semibold text-fg-faint">
              {account.provider}
            </Text>
          ) : null}
          {account.windows.map((window) => {
            const used = Math.round(currentUsagePercent(window, now));
            const widthPercent = Math.max(0, Math.min(used, 100));
            const resets = window.resetsAt && used > 0 ? formatUsageResetTime(window.resetsAt, locale, now) : null;
            const barClass = used >= 100 ? "bg-danger" : used >= 80 ? "bg-warning" : "bg-fg-muted";
            const valueClass = used >= 100 ? "text-danger" : "text-fg-secondary";
            const label = formatUsageWindowSpan(window, locale);
            return (
              <View
                key={window.id}
                accessible
                accessibilityLabel={[label, `${used}%`, resets ? t("usage.limitResets", { time: resets }) : null].filter(Boolean).join(", ")}
                className="flex-row items-center gap-2"
              >
                <Text numberOfLines={1} className="text-micro text-fg-muted tabular-nums min-w-10">
                  {label}
                </Text>
                <View className="flex-1 h-1 overflow-hidden rounded-full bg-border">
                  <View className={`h-full rounded-full ${barClass}`} style={{ width: `${widthPercent}%` }} />
                </View>
                <Text className={`text-micro font-semibold tabular-nums text-right min-w-8 ${valueClass}`}>
                  {used}%
                </Text>
                {resets ? (
                  <View className="flex-row items-center gap-1 shrink-0">
                    <AppIcon name="refresh" size={11} tone="faint" />
                    <Text numberOfLines={1} className="text-micro text-fg-faint tabular-nums">
                      {resets}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
