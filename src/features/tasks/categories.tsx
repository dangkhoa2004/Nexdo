import {
  Briefcase,
  GraduationCap,
  HeartPulse,
  House,
  Shapes,
  ShoppingCart,
  Plane,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { TaskCategory } from "@/domain/types";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { cn } from "@/lib/cn";

/** Icon and tint for each category. The tints are readable on the dark and light surfaces. */
export const CATEGORY_STYLE: Readonly<Record<TaskCategory, { icon: LucideIcon; color: string }>> = {
  work: { icon: Briefcase, color: "#9cc8f0" },
  study: { icon: GraduationCap, color: "#b58cf2" },
  finance: { icon: Wallet, color: "#e8c77a" },
  health: { icon: HeartPulse, color: "#e98b99" },
  home: { icon: House, color: "#8fd6bc" },
  shopping: { icon: ShoppingCart, color: "#f2a37a" },
  social: { icon: Users, color: "#e8a2c4" },
  travel: { icon: Plane, color: "#6cc3d9" },
  other: { icon: Shapes, color: "#a3a1b5" },
};

export const categoryMessages = defineMessages({
  en: {
    work: "Work",
    study: "Study",
    finance: "Finance",
    health: "Health",
    home: "Home",
    shopping: "Shopping",
    social: "Social",
    travel: "Travel",
    other: "Other",
  } satisfies Record<TaskCategory, string>,
  vi: {
    work: "Làm việc",
    study: "Học tập",
    finance: "Tài chính",
    health: "Sức khỏe",
    home: "Nhà cửa",
    shopping: "Mua sắm",
    social: "Gặp gỡ",
    travel: "Di chuyển",
    other: "Khác",
  },
  zh: {
    work: "工作",
    study: "学习",
    finance: "财务",
    health: "健康",
    home: "家务",
    shopping: "购物",
    social: "社交",
    travel: "出行",
    other: "其他",
  },
});

/** The category's icon in its tint, with the category name for screen readers and on hover. */
export function CategoryIcon({
  category,
  size = 14,
  className,
  tinted = true,
}: {
  category: TaskCategory;
  size?: number;
  className?: string;
  /** False on colored backgrounds, where the icon takes the text color instead of its tint. */
  tinted?: boolean;
}) {
  const label = useMessages(categoryMessages)[category];
  const { icon: Icon, color } = CATEGORY_STYLE[category];
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn("inline-flex shrink-0 items-center", className)}
      style={tinted ? { color } : undefined}
    >
      <Icon size={size} aria-hidden="true" />
    </span>
  );
}
