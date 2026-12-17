import { useState, type SyntheticEvent } from "react";
import { getDaysInMonth } from "date-fns";
import { Button, Field, Input, Select } from "@/components/ui/primitives";
import {
  MAX_PROFILE_NAME,
  MIN_BIRTH_YEAR,
  ProfileValidationError,
  type ProfileField,
  type UserProfile,
} from "@/domain/profile";
import { useSaveProfile } from "@/hooks/use-profile";
import { defineMessages } from "@/i18n/core";
import { common, translateError } from "@/i18n/common";
import { useLanguage, useLocale, useMessages } from "@/i18n/react";

const messages = defineMessages({
  en: {
    name: "Your name",
    namePlaceholder: "e.g. Khoa",
    birthDate: "Date of birth",
    day: "Day",
    month: "Month",
    year: "Year",
    notSaved: "Your details could not be saved.",
  },
  vi: {
    name: "Tên của bạn",
    namePlaceholder: "Ví dụ: Khoa",
    birthDate: "Ngày sinh",
    day: "Ngày",
    month: "Tháng",
    year: "Năm",
    notSaved: "Không lưu được thông tin của bạn.",
  },
  zh: {
    name: "你的名字",
    namePlaceholder: "例如：小明",
    birthDate: "出生日期",
    day: "日",
    month: "月",
    year: "年",
    notSaved: "无法保存你的信息。",
  },
});

function splitDate(date: string | undefined) {
  const [year = "", month = "", day = ""] = date?.split("-") ?? [];
  return { year, month, day };
}

/**
 * Name and date of birth. Used for first-run setup and in Settings. Validation runs in the
 * repository (the same rules apply however the profile is saved); its messages show per field.
 */
export function ProfileForm({
  initial,
  submitLabel,
  onSaved,
  autoFocus,
}: {
  initial?: UserProfile | null;
  submitLabel: string;
  onSaved?: (profile: UserProfile) => void;
  autoFocus?: boolean;
}) {
  const save = useSaveProfile();
  const t = useMessages(messages);
  const savingLabel = useMessages(common).actions.saving;
  const language = useLanguage();
  const locale = useLocale();
  const monthNames = Array.from({ length: 12 }, (_, i) =>
    new Date(2000, i, 1).toLocaleDateString(locale, { month: "long" }),
  );
  const start = splitDate(initial?.birthDate);
  const [name, setName] = useState(initial?.name ?? "");
  const [year, setYear] = useState(start.year);
  const [month, setMonth] = useState(start.month);
  const [day, setDay] = useState(start.day);
  const [errors, setErrors] = useState<Partial<Record<ProfileField, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);

  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = currentYear; y >= MIN_BIRTH_YEAR; y -= 1) years.push(y);
  const dayCount = year && month ? getDaysInMonth(new Date(Number(year), Number(month) - 1)) : 31;

  // Keep the day valid when the month or year changes (31 March -> February becomes the 28th/29th).
  const clampDay = (nextYear: string, nextMonth: string) => {
    if (!day || !nextYear || !nextMonth) return;
    const max = getDaysInMonth(new Date(Number(nextYear), Number(nextMonth) - 1));
    if (Number(day) > max) setDay(String(max).padStart(2, "0"));
  };

  const onSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure(null);
    const birthDate = year && month && day ? `${year}-${month}-${day}` : "";
    try {
      const saved = await save.mutateAsync({ name, birthDate });
      setErrors({});
      onSaved?.(saved);
    } catch (error) {
      if (error instanceof ProfileValidationError) setErrors(error.issues);
      else setFailure(error instanceof Error ? translateError(error.message) : t.notSaved);
    }
  };

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => void onSubmit(e)} noValidate>
      <Field label={t.name} error={errors.name ? translateError(errors.name) : undefined}>
        <Input
          value={name}
          maxLength={MAX_PROFILE_NAME}
          autoComplete="name"
          placeholder={t.namePlaceholder}
          autoFocus={autoFocus}
          aria-invalid={errors.name ? true : undefined}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </Field>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-text-secondary">{t.birthDate}</span>
        <div
          className={
            language === "zh"
              ? "grid grid-cols-[1.2fr_1.6fr_1fr] gap-2 *:min-w-0"
              : "grid grid-cols-[1fr_1.6fr_1.2fr] gap-2 *:min-w-0"
          }
        >
          {(language === "zh"
            ? (["year", "month", "day"] as const)
            : (["day", "month", "year"] as const)
          ).map((part) => {
            if (part === "day") {
              return (
                <Select
                  key="day"
                  aria-label={t.day}
                  value={day}
                  aria-invalid={errors.birthDate ? true : undefined}
                  onChange={(e) => {
                    setDay(e.target.value);
                  }}
                >
                  <option value="">{t.day}</option>
                  {Array.from({ length: dayCount }, (_, i) => {
                    const v = String(i + 1).padStart(2, "0");
                    return (
                      <option key={v} value={v}>
                        {i + 1}
                      </option>
                    );
                  })}
                </Select>
              );
            }
            if (part === "month") {
              return (
                <Select
                  key="month"
                  aria-label={t.month}
                  value={month}
                  aria-invalid={errors.birthDate ? true : undefined}
                  onChange={(e) => {
                    setMonth(e.target.value);
                    clampDay(year, e.target.value);
                  }}
                >
                  <option value="">{t.month}</option>
                  {monthNames.map((label, i) => {
                    const v = String(i + 1).padStart(2, "0");
                    return (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    );
                  })}
                </Select>
              );
            }
            return (
              <Select
                key="year"
                aria-label={t.year}
                value={year}
                aria-invalid={errors.birthDate ? true : undefined}
                onChange={(e) => {
                  setYear(e.target.value);
                  clampDay(e.target.value, month);
                }}
              >
                <option value="">{t.year}</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </Select>
            );
          })}
        </div>
        {errors.birthDate ? (
          <span role="alert" className="text-xs text-danger">
            {translateError(errors.birthDate)}
          </span>
        ) : null}
      </div>

      {failure ? (
        <p role="alert" className="text-xs text-danger">
          {failure}
        </p>
      ) : null}

      <Button type="submit" variant="primary" disabled={save.isPending} className="self-end">
        {save.isPending ? savingLabel : submitLabel}
      </Button>
    </form>
  );
}
