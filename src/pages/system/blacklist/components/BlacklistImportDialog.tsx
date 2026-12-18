import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhButton } from '@/components/common/RrhButton';
import { Input } from '@/components/ui/input';
import {
  getBlacklistImportErrorDownloadUrl,
  useClearImportResult,
  useImportBlacklist,
} from '@/api/hooks/system/blacklist';
import type { BlacklistImportResult } from '@/api/hooks/system/blacklist';

type ImportStep = 'select' | 'importing' | 'done';

const MAX_FILE_SIZE = 20 * 1024 * 1024;

/**
 * 批量导入黑名单弹窗（列表页「批量导入」与新增弹窗「Excel 批量导入」共用）。
 * 流程对齐旧页 batch_import_dialog.html：选文件 → 导入中 → 结果（成功/失败条数 + 下载失败明细）。
 */
export function BlacklistImportDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<ImportStep>('select');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<BlacklistImportResult | null>(null);
  const { mutateAsync: importBlacklist, isPending } = useImportBlacklist();
  const { mutateAsync: clearImportResult } = useClearImportResult();

  const lang = i18n.language?.startsWith('zh') ? 'zh' : 'en';
  const templateUrl = `https://xbroker.oss-cn-hongkong.aliyuncs.com/files/blacklist_import_template_${lang}.xls`;

  useEffect(() => {
    if (!open) return;
    setStep('select');
    setFile(null);
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [open]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    const suffix = selected.name.substring(selected.name.lastIndexOf('.') + 1).toLowerCase();
    if (suffix !== 'xlsx' && suffix !== 'xls') {
      toast.error(t('blacklistPage.import.errFileType'));
      e.target.value = '';
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      toast.error(t('blacklistPage.import.errFileSize'));
      e.target.value = '';
      return;
    }
    setFile(selected);
  };

  const handleSubmit = async () => {
    if (isPending || step === 'importing') {
      toast.info(t('blacklistPage.import.importing'));
      return;
    }
    if (!file) {
      toast.error(t('blacklistPage.import.errNoFile'));
      return;
    }
    setStep('importing');
    setResult(null);
    try {
      const res = await importBlacklist(file);
      if (res.code === 0) {
        setResult(res.data);
        setStep('done');
        onSuccess?.();
      } else {
        toast.error(res.msg || t('common.AnErrorOccurred'));
        setStep('select');
      }
    } catch {
      toast.error(t('blacklistPage.import.errReqFail'));
      setStep('select');
    }
  };

  const handleClose = () => {
    if (result?.errorDataId) {
      clearImportResult({ errorDataId: result.errorDataId }).catch(() => undefined);
    }
    onOpenChange(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      handleClose();
      return;
    }
    onOpenChange(next);
  };

  return (
    <RrhDialog
      title={t('blacklistPage.import.title')}
      open={open}
      onOpenChange={handleOpenChange}
      footerShow={false}
      variant="middle"
      formLoading={isPending}
    >
      <div className="flex flex-col gap-4 pb-2 text-sm" data-testid="blacklist-import-dialog">
        {step === 'select' && (
          <>
            <div className="font-semibold">{t('blacklistPage.import.step1')}</div>
            <div className="bg-muted/50 text-muted-foreground rounded-md p-3 text-xs leading-5">
              <p>{t('blacklistPage.import.warn1a')}</p>
              <p>{t('blacklistPage.import.warn1b')}</p>
            </div>
            <div className="text-muted-foreground text-xs">
              <span>{t('blacklistPage.import.tplLabel')}</span>
              <a
                href={templateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                {t('blacklistPage.import.tplDownload')}
              </a>
              <span>{t('blacklistPage.import.tplLangNote')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={file?.name || ''}
                placeholder={t('blacklistPage.import.phFile')}
                className="h-9 flex-1"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".xls,.xlsx"
                className="hidden"
                data-testid="blacklist-import-file-input"
                onChange={handleFileChange}
              />
              <RrhButton
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="size-4" />
                {t('blacklistPage.import.btnFile')}
              </RrhButton>
            </div>
            <div className="flex justify-end gap-4 pt-2">
              <RrhButton type="button" variant="outline" onClick={handleClose}>
                {t('common.Cancel')}
              </RrhButton>
              <RrhButton type="button" disabled={!file} onClick={handleSubmit}>
                {t('common.Confirm')}
              </RrhButton>
            </div>
          </>
        )}

        {step === 'importing' && (
          <>
            <div className="font-semibold">{t('blacklistPage.import.step2')}</div>
            <div className="bg-muted/50 text-muted-foreground rounded-md p-3 text-xs leading-5">
              {t('blacklistPage.import.warn2')}
            </div>
          </>
        )}

        {step === 'done' && result && (
          <>
            <div className="flex items-center gap-2 font-semibold">
              <FileSpreadsheet className="text-primary size-4" />
              {t('blacklistPage.import.finishTitle')}
            </div>
            <div className="bg-muted/50 text-muted-foreground rounded-md p-3 text-xs leading-5">
              {t('blacklistPage.import.finishWarn')}
            </div>
            <div>
              <span>{t('blacklistPage.import.successPrefix')}</span>
              <span className="text-primary font-semibold">{result.successCount ?? 0}</span>{' '}
              <span>{t('blacklistPage.import.suffixCount')}</span>
            </div>
            {(result.errorCount > 0 || result.errorDataId) && (
              <div className="flex flex-wrap items-center gap-1">
                <span>{t('blacklistPage.import.errorPrefix')}</span>
                <span className="text-destructive font-semibold">
                  {result.errorCount ?? 0}
                </span>{' '}
                <span>{t('blacklistPage.import.suffixCount')}</span>
                {result.errorDataId && (
                  <a
                    href={getBlacklistImportErrorDownloadUrl(result.errorDataId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary ml-2 underline"
                  >
                    {t('blacklistPage.import.downloadError')}
                  </a>
                )}
              </div>
            )}
            <div className="flex justify-end gap-4 pt-2">
              <RrhButton type="button" onClick={handleClose}>
                {t('blacklistPage.import.btnClose')}
              </RrhButton>
            </div>
          </>
        )}
      </div>
    </RrhDialog>
  );
}
