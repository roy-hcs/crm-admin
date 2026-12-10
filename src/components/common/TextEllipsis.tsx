import { ToolTip } from '@/components/common/ToolTip';
import { cn } from '@/lib/utils';

type TextEllipsisProps = {
  /** 展示内容；为空或空白时用 fallback 兜底 */
  value?: string | null;
  /** 无内容时的占位符，默认 '-' */
  fallback?: string;
  /** 超长截断宽度（Tailwind 类），默认对齐旧版 w80（85px） */
  maxWidthClassName?: string;
  className?: string;
};

/**
 * 单行超长省略 + 悬浮显示完整内容。
 *
 * 对齐旧版 system/user/user.html、system/crmUser/crmUser.html 的
 * `.role-ellipsis`（overflow hidden / text-overflow ellipsis / nowrap）+ 容器 title 行为：
 * 文本超宽显示省略号，鼠标悬浮通过 ToolTip 展示完整内容。
 */
export const TextEllipsis = ({
  value,
  fallback = '-',
  maxWidthClassName = 'max-w-[85px]',
  className,
}: TextEllipsisProps) => {
  const text = value?.trim() ? value : fallback;
  const isFallback = text === fallback;

  return (
    <ToolTip
      content={<div className="break-all">{text}</div>}
      disabled={isFallback}
      maxWidth="500px"
    >
      <span className={cn('inline-block truncate align-middle', maxWidthClassName, className)}>
        {text}
      </span>
    </ToolTip>
  );
};
