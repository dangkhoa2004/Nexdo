import type { TaskPriority, TaskStatus } from "@/domain/types";
import { activeLanguage, defineMessages, messagesFor, type Language } from "./core";

/** Text shared across screens: labels for domain values, common actions, dates. */
export const common = defineMessages({
  en: {
    appName: "Nexdo",
    status: {
      todo: "Todo",
      in_progress: "In Progress",
      in_review: "In Review",
      testing: "Testing",
      completed: "Done",
      cancelled: "Cancelled",
    } satisfies Record<TaskStatus, string>,
    priority: {
      none: "No priority",
      low: "Low",
      medium: "Medium",
      high: "High",
      urgent: "Urgent",
    } satisfies Record<TaskPriority, string>,
    actions: {
      save: "Save",
      saving: "Saving…",
      cancel: "Cancel",
      delete: "Delete",
      close: "Close",
      edit: "Edit",
      add: "Add",
      ok: "OK",
      tryAgain: "Try again",
      confirm: "Confirm",
      duplicate: "Duplicate",
    },
    days: {
      today: "Today",
      tomorrow: "Tomorrow",
      yesterday: "Yesterday",
    },
    /** Short weekday names, index 0 = Sunday. */
    weekdaysShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    /** Weekday names for calendar column headers, index 0 = Sunday. */
    weekdaysHeader: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"],
    duration: {
      minutes: (m: number) => `${String(m)} min`,
      hours: (h: number) => `${String(h)} h`,
      hoursMinutes: (h: number, m: number) => `${String(h)} h ${String(m)} min`,
    },
    greeting: {
      night: "Good night",
      morning: "Good morning",
      afternoon: "Good afternoon",
      evening: "Good evening",
    },
    taskCount: (n: number) => `${String(n)} task${n === 1 ? "" : "s"}`,
    overdue: "Overdue",
    noDate: "No date",
    inbox: "Inbox",
    loading: "Loading…",
    somethingWrong: "Something went wrong.",
  },
  vi: {
    appName: "Nexdo",
    status: {
      todo: "Cần làm",
      in_progress: "Đang làm",
      in_review: "Đang review",
      testing: "Đang kiểm thử",
      completed: "Hoàn thành",
      cancelled: "Đã hủy",
    },
    priority: {
      none: "Không ưu tiên",
      low: "Thấp",
      medium: "Trung bình",
      high: "Cao",
      urgent: "Khẩn cấp",
    },
    actions: {
      save: "Lưu",
      saving: "Đang lưu…",
      cancel: "Hủy",
      delete: "Xóa",
      close: "Đóng",
      edit: "Sửa",
      add: "Thêm",
      ok: "OK",
      tryAgain: "Thử lại",
      confirm: "Xác nhận",
      duplicate: "Nhân bản",
    },
    days: {
      today: "Hôm nay",
      tomorrow: "Ngày mai",
      yesterday: "Hôm qua",
    },
    weekdaysShort: ["CN", "T2", "T3", "T4", "T5", "T6", "T7"],
    weekdaysHeader: ["CN", "THỨ 2", "THỨ 3", "THỨ 4", "THỨ 5", "THỨ 6", "THỨ 7"],
    duration: {
      minutes: (m: number) => `${String(m)} phút`,
      hours: (h: number) => `${String(h)} giờ`,
      hoursMinutes: (h: number, m: number) => `${String(h)} giờ ${String(m)} phút`,
    },
    greeting: {
      night: "Chúc ngủ ngon",
      morning: "Chào buổi sáng",
      afternoon: "Chào buổi chiều",
      evening: "Chào buổi tối",
    },
    taskCount: (n: number) => `${String(n)} công việc`,
    overdue: "Quá hạn",
    noDate: "Không có ngày",
    inbox: "Hộp thư",
    loading: "Đang tải…",
    somethingWrong: "Đã có lỗi xảy ra.",
  },
  zh: {
    appName: "Nexdo",
    status: {
      todo: "待办",
      in_progress: "进行中",
      in_review: "审核中",
      testing: "测试中",
      completed: "已完成",
      cancelled: "已取消",
    },
    priority: {
      none: "无优先级",
      low: "低",
      medium: "中",
      high: "高",
      urgent: "紧急",
    },
    actions: {
      save: "保存",
      saving: "正在保存…",
      cancel: "取消",
      delete: "删除",
      close: "关闭",
      edit: "编辑",
      add: "添加",
      ok: "确定",
      tryAgain: "重试",
      confirm: "确认",
      duplicate: "复制",
    },
    days: {
      today: "今天",
      tomorrow: "明天",
      yesterday: "昨天",
    },
    weekdaysShort: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
    weekdaysHeader: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
    duration: {
      minutes: (m: number) => `${String(m)} 分钟`,
      hours: (h: number) => `${String(h)} 小时`,
      hoursMinutes: (h: number, m: number) => `${String(h)} 小时 ${String(m)} 分钟`,
    },
    greeting: {
      night: "晚安",
      morning: "早上好",
      afternoon: "下午好",
      evening: "晚上好",
    },
    taskCount: (n: number) => `${String(n)} 个任务`,
    overdue: "已逾期",
    noDate: "无日期",
    inbox: "收件箱",
    loading: "正在加载…",
    somethingWrong: "出了点问题。",
  },
});

// ---- error messages ---------------------------------------------------------------------------

/**
 * Domain and storage errors are raised in English. The UI translates them here: exact messages
 * by lookup, messages with values by pattern. Unknown messages are shown as they are.
 */
const exactErrors: Readonly<Record<string, Readonly<Record<Exclude<Language, "en">, string>>>> = {
  "Enter a valid date (YYYY-MM-DD).": {
    vi: "Nhập ngày hợp lệ (YYYY-MM-DD).",
    zh: "请输入有效日期（YYYY-MM-DD）。",
  },
  "Enter a valid time (HH:mm).": {
    vi: "Nhập giờ hợp lệ (HH:mm).",
    zh: "请输入有效时间（HH:mm）。",
  },
  "Interval must be at least 1.": { vi: "Khoảng lặp phải từ 1 trở lên.", zh: "间隔至少为 1。" },
  "Title is required.": { vi: "Cần nhập tiêu đề.", zh: "请输入标题。" },
  "Set a due date before a due time.": {
    vi: "Hãy chọn ngày đến hạn trước khi chọn giờ.",
    zh: "请先设置截止日期，再设置时间。",
  },
  "Enter a title for the detail.": {
    vi: "Hãy nhập tiêu đề cho mục chi tiết.",
    zh: "请输入详情的标题。",
  },
  "The detail title is too long (max 200 characters).": {
    vi: "Tiêu đề quá dài (tối đa 200 ký tự).",
    zh: "标题过长（最多 200 个字符）。",
  },
  "The detail text is too long (max 5000 characters).": {
    vi: "Nội dung quá dài (tối đa 5000 ký tự).",
    zh: "内容过长（最多 5000 个字符）。",
  },
  "The file is larger than 50 MB.": {
    vi: "Tệp lớn hơn 50 MB.",
    zh: "文件超过 50 MB。",
  },
  "Enter a web address (https://…) or a full path such as D:\\Documents\\file.pdf.": {
    vi: "Hãy nhập địa chỉ web (https://…) hoặc đường dẫn đầy đủ, ví dụ D:\\Tài liệu\\file.pdf.",
    zh: "请输入网址（https://…）或完整路径，例如 D:\\文档\\file.pdf。",
  },
  "The linked file or folder was not found.": {
    vi: "Không tìm thấy tệp hoặc thư mục của đường dẫn này.",
    zh: "找不到链接的文件或文件夹。",
  },
  "The link is not valid.": {
    vi: "Đường dẫn không hợp lệ.",
    zh: "链接无效。",
  },
  "The attached file is missing.": {
    vi: "Không tìm thấy tệp đính kèm.",
    zh: "找不到附件文件。",
  },
  "Set a start time before an end time.": {
    vi: "Hãy chọn giờ bắt đầu trước khi chọn giờ kết thúc.",
    zh: "请先设置开始时间，再设置结束时间。",
  },
  "The end time must be after the start time.": {
    vi: "Giờ kết thúc phải sau giờ bắt đầu.",
    zh: "结束时间必须晚于开始时间。",
  },
  "A reminder needs a due date.": {
    vi: "Nhắc nhở cần có ngày đến hạn.",
    zh: "提醒需要截止日期。",
  },
  "A recurring task needs a due date to anchor its schedule.": {
    vi: "Công việc lặp lại cần có ngày đến hạn để bắt đầu lịch lặp.",
    zh: "重复任务需要截止日期作为起点。",
  },
  "Start date cannot be after the due date.": {
    vi: "Ngày bắt đầu không được sau ngày đến hạn.",
    zh: "开始日期不能晚于截止日期。",
  },
  "The recurrence end date cannot be before the first due date.": {
    vi: "Ngày kết thúc lặp không được trước ngày đến hạn đầu tiên.",
    zh: "重复结束日期不能早于首次截止日期。",
  },
  "The task is not valid.": { vi: "Công việc chưa hợp lệ.", zh: "任务无效。" },
  "A project needs a name.": { vi: "Dự án cần có tên.", zh: "项目需要名称。" },
  "Choose a valid project color.": { vi: "Chọn màu dự án hợp lệ.", zh: "请选择有效的项目颜色。" },
  "Choose a valid project icon.": {
    vi: "Chọn biểu tượng dự án hợp lệ.",
    zh: "请选择有效的项目图标。",
  },
  "A subtask needs a title.": { vi: "Công việc con cần có tiêu đề.", zh: "子任务需要标题。" },
  "Enter your name.": { vi: "Hãy nhập tên của bạn.", zh: "请输入你的名字。" },
  "Choose a valid date of birth.": { vi: "Chọn ngày sinh hợp lệ.", zh: "请选择有效的出生日期。" },
  "Your date of birth cannot be in the future.": {
    vi: "Ngày sinh không được ở tương lai.",
    zh: "出生日期不能晚于今天。",
  },
  "The data file is not valid JSON.": {
    vi: "File dữ liệu không phải JSON hợp lệ.",
    zh: "数据文件不是有效的 JSON。",
  },
  "The data file does not contain a Nexdo document.": {
    vi: "File dữ liệu không chứa dữ liệu Nexdo.",
    zh: "数据文件中没有 Nexdo 数据。",
  },
};

type Pattern = readonly [
  RegExp,
  (m: RegExpMatchArray) => Readonly<Record<Exclude<Language, "en">, string>>,
];

const patternErrors: readonly Pattern[] = [
  [
    /^Title must be (\d+) characters or fewer\.$/,
    (m) => ({ vi: `Tiêu đề tối đa ${m[1] ?? ""} ký tự.`, zh: `标题最多 ${m[1] ?? ""} 个字符。` }),
  ],
  [
    /^Description must be (\d+) characters or fewer\.$/,
    (m) => ({ vi: `Mô tả tối đa ${m[1] ?? ""} ký tự.`, zh: `描述最多 ${m[1] ?? ""} 个字符。` }),
  ],
  [
    /^A task can have at most (\d+) tags\.$/,
    (m) => ({
      vi: `Mỗi công việc có tối đa ${m[1] ?? ""} thẻ.`,
      zh: `每个任务最多 ${m[1] ?? ""} 个标签。`,
    }),
  ],
  [
    /^Project names must be (\d+) characters or fewer\.$/,
    (m) => ({
      vi: `Tên dự án tối đa ${m[1] ?? ""} ký tự.`,
      zh: `项目名称最多 ${m[1] ?? ""} 个字符。`,
    }),
  ],
  [
    /^Project descriptions must be (\d+) characters or fewer\.$/,
    (m) => ({
      vi: `Mô tả dự án tối đa ${m[1] ?? ""} ký tự.`,
      zh: `项目描述最多 ${m[1] ?? ""} 个字符。`,
    }),
  ],
  [
    /^A subtask title must be (\d+) characters or fewer\.$/,
    (m) => ({
      vi: `Tiêu đề công việc con tối đa ${m[1] ?? ""} ký tự.`,
      zh: `子任务标题最多 ${m[1] ?? ""} 个字符。`,
    }),
  ],
  [
    /^Names must be (\d+) characters or fewer\.$/,
    (m) => ({ vi: `Tên tối đa ${m[1] ?? ""} ký tự.`, zh: `名字最多 ${m[1] ?? ""} 个字符。` }),
  ],
  [
    /^Choose a year from (\d+) onwards\.$/,
    (m) => ({
      vi: `Chọn năm từ ${m[1] ?? ""} trở đi.`,
      zh: `请选择 ${m[1] ?? ""} 年及以后的年份。`,
    }),
  ],
  [
    /^Cannot change a task from "(\w+)" to "(\w+)"\.$/,
    (m) => {
      const vi = messagesFor(common, "vi").status;
      const zh = messagesFor(common, "zh").status;
      const from = (m[1] ?? "todo") as TaskStatus;
      const to = (m[2] ?? "todo") as TaskStatus;
      return {
        vi: `Không thể chuyển công việc từ "${vi[from]}" sang "${vi[to]}".`,
        zh: `无法将任务从“${zh[from]}”改为“${zh[to]}”。`,
      };
    },
  ],
  [
    /^Could not save your data: (.*)$/s,
    (m) => ({
      vi: `Không thể lưu dữ liệu: ${m[1] ?? ""}`,
      zh: `无法保存数据：${m[1] ?? ""}`,
    }),
  ],
  [
    /^The data file is damaged \(problem at "(.*)"\)\.$/,
    (m) => ({
      vi: `File dữ liệu bị hỏng (lỗi tại "${m[1] ?? ""}").`,
      zh: `数据文件已损坏（问题位于“${m[1] ?? ""}”）。`,
    }),
  ],
  [
    /^Your data file was saved by a newer version of Nexdo \(format (\d+)\)\. Update Nexdo to open it\.$/,
    (m) => ({
      vi: `File dữ liệu được lưu bởi phiên bản Nexdo mới hơn (định dạng ${m[1] ?? ""}). Hãy cập nhật Nexdo để mở.`,
      zh: `数据文件由较新版本的 Nexdo 保存（格式 ${m[1] ?? ""}）。请更新 Nexdo 后再打开。`,
    }),
  ],
];

export function translateError(message: string, language: Language = activeLanguage()): string {
  if (language === "en") return message;
  const exact = exactErrors[message];
  if (exact) return exact[language];
  for (const [pattern, build] of patternErrors) {
    const match = message.match(pattern);
    if (match) return build(match)[language];
  }
  // Composite messages ("<problem> No usable backup was found...") translate sentence by sentence.
  const backupNote = " No usable backup was found. Your data file was not changed.";
  if (message.endsWith(backupNote)) {
    const head = translateError(message.slice(0, -backupNote.length), language);
    return language === "vi"
      ? `${head} Không tìm thấy bản sao lưu dùng được. File dữ liệu của bạn không bị thay đổi.`
      : `${head} 没有找到可用的备份。你的数据文件未被修改。`;
  }
  return message;
}

/** Message of an unknown thrown value, translated. */
export function errorText(error: unknown, fallback?: string): string {
  if (error instanceof Error) return translateError(error.message);
  return fallback ?? messagesFor(common).somethingWrong;
}
