import { useTranslation } from 'react-i18next';
import { RrhDialog } from '@/components/common/RrhDialog';
import type { SpreadLinkItem } from '@/api/hooks/setting/spreadLinkTypes';
import { PersonalLinkForm } from './PersonalLinkForm';

export type SpreadLinkFormMode = 'add' | 'edit';
/** '1' 平台直客 / '2' 平台代理 / '3' 个人链接（旧页 add?linkType= 与 belongType 组合） */
export type SpreadLinkFormLinkType = '1' | '2' | '3';

/**
 * 新增/编辑推广链接弹窗（P3c 批 4）。
 * - linkType '3'（个人链接）：PersonalLinkForm 全量实现（批 4a）；
 * - linkType '1'/'2'（平台直客/代理）：批 4b（多语言名称 tabs/可见范围四态/返佣组向导），
 *   本轮如实渲染 TODO 面板，不冒充可用。
 */
export function SpreadLinkFormDialog({
  open,
  setOpen,
  mode,
  linkType,
  item,
  onSuccess,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  mode: SpreadLinkFormMode;
  linkType: SpreadLinkFormLinkType;
  /** 编辑态主体回显（REQ-3 detail 端点落地前用列表行兜底） */
  item?: SpreadLinkItem;
  onSuccess: () => void;
}) {
  const { t } = useTranslation();

  if (linkType === '3') {
    return (
      <PersonalLinkForm
        open={open}
        setOpen={setOpen}
        mode={mode}
        item={item}
        onSuccess={onSuccess}
      />
    );
  }

  return (
    <RrhDialog
      title={
        mode === 'add'
          ? `${t('spreadLinkPage.other.background.form.add')} ${t('spreadLinkPage.plateform.link')}`
          : t('spreadLinkPage.other.front.edit')
      }
      open={open}
      onOpenChange={setOpen}
      onCancel={() => setOpen(false)}
      footerShow={false}
      variant="middle"
      type="submit"
    >
      {/* TODO(P3c 批 4b)：平台直客/代理表单——多语言名称 tabs、可见范围四态（角色/用户/
          用户-下级）、账号范围、返佣层级与 linkRebates 三组模板、服务器-账号类型-杠杆联动。
          语义已钉死（addDirect/addAgent submitHandler），待下批实现。 */}
      <div
        data-testid="spread-link-platform-form-placeholder"
        className="text-muted-foreground py-8 text-center text-sm"
      >
        {t('spreadLinkPage.platformFormTodo')}
      </div>
    </RrhDialog>
  );
}
