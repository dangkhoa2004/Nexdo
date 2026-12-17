/** A Vietnamese public holiday shown on the calendar. Dates use local YYYY-MM-DD values. */
export interface VietnamHoliday {
  date: string;
  name: { vi: string; en: string; zh: string };
}

const fixedHoliday = (date: string, vi: string, en: string, zh: string): VietnamHoliday => ({
  date,
  name: { vi, en, zh },
});

const TET_NEW_YEAR: Record<number, string> = {
  2025: "2025-01-29",
  2026: "2026-02-17",
  2027: "2027-02-06",
  2028: "2028-01-26",
  2029: "2029-02-13",
  2030: "2030-02-02",
  2031: "2031-01-23",
};

const HUNG_KINGS: Record<number, string> = {
  2025: "2025-04-07",
  2026: "2026-04-26",
  2027: "2027-04-16",
  2028: "2028-04-04",
  2029: "2029-04-23",
  2030: "2030-04-12",
  2031: "2031-04-01",
};

// The statutory Tet break is five days; the eve is included as a customary observance.
const TET_BREAK_DAYS = 5;

const NATIONAL_DAY_ADDITIONAL: Record<string, string> = {
  "2025-09-01": "Quốc khánh (ngày nghỉ bổ sung)",
  "2026-08-31": "Quốc khánh (ngày nghỉ bổ sung)",
  "2026-09-01": "Quốc khánh (ngày nghỉ bổ sung)",
  "2027-09-03": "Quốc khánh (ngày nghỉ bổ sung)",
  "2028-09-04": "Quốc khánh (ngày nghỉ bù)",
  "2029-09-03": "Quốc khánh (ngày nghỉ bù)",
};

const yearOf = (date: string) => Number(date.slice(0, 4));

const lunarNewYearEve = (year: number) => {
  const firstDay = TET_NEW_YEAR[year];
  if (!firstDay) return null;
  const [y, m, d] = firstDay.split("-").map(Number) as [number, number, number];
  const eve = new Date(Date.UTC(y, m - 1, d - 1));
  return `${eve.getUTCFullYear()}-${String(eve.getUTCMonth() + 1).padStart(2, "0")}-${String(eve.getUTCDate()).padStart(2, "0")}`;
};

const offsetDate = (date: string, days: number) => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const value = new Date(Date.UTC(y, m - 1, d + days));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
};

/** Returns Vietnamese statutory holidays for a local date. */
export function vietnamHoliday(date: string): VietnamHoliday | null {
  const year = yearOf(date);
  const fixed: Record<string, [string, string, string]> = {
    [`${year}-01-01`]: ["Tết Dương lịch", "New Year's Day", "元旦"],
    [`${year}-04-30`]: ["Ngày Giải phóng miền Nam", "Reunification Day", "南方解放日"],
    [`${year}-05-01`]: ["Ngày Quốc tế Lao động", "International Labour Day", "国际劳动节"],
    [`${year}-09-02`]: ["Quốc khánh", "National Day", "国庆节"],
    [`${year}-12-24`]: ["Đêm Giáng sinh", "Christmas Eve", "平安夜"],
    [`${year}-12-25`]: ["Giáng sinh", "Christmas Day", "圣诞节"],
    [`${year}-12-31`]: ["Đêm giao thừa dương lịch", "New Year's Eve", "除夕夜"],
  };
  const fixedItem = fixed[date];
  if (fixedItem) return fixedHoliday(date, ...fixedItem);
  const additionalNationalDay = NATIONAL_DAY_ADDITIONAL[date];
  if (additionalNationalDay) {
    return fixedHoliday(
      date,
      additionalNationalDay,
      "National Day (additional day off)",
      "国庆节（补休）",
    );
  }
  if (lunarNewYearEve(year) === date) {
    return fixedHoliday(date, "Đêm giao thừa âm lịch", "Lunar New Year's Eve", "农历除夕");
  }
  const tetFirstDay = TET_NEW_YEAR[year];
  const isTetBreak =
    tetFirstDay &&
    Array.from({ length: TET_BREAK_DAYS }, (_, index) => offsetDate(tetFirstDay, index)).includes(
      date,
    );
  const lunar = isTetBreak
    ? fixedHoliday(date, "Tết Nguyên Đán", "Tết (Lunar New Year)", "越南农历新年")
    : HUNG_KINGS[year] === date
      ? fixedHoliday(date, "Giỗ Tổ Hùng Vương", "Hùng Kings' Commemoration Day", "雄王祭祖日")
      : date.endsWith("-07-27")
        ? fixedHoliday(
            date,
            "Ngày Thương binh - Liệt sĩ",
            "War Invalids and Martyrs' Day",
            "伤残军人和烈士日",
          )
        : null;
  if (lunar) return lunar;
  return null;
}
