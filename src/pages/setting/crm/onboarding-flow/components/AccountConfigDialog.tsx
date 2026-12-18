import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RrhDialog } from '@/components/common/RrhDialog';
import { RrhMultiSelect } from '@/components/common/RrhMultiSelect';
import { RrhTag } from '@/components/common/RrhTag';
import { useMtServiceServers, useServerTypeMap } from '@/api/hooks/setting/onboardingFlow/api';
import type {
  AccountConfigServer,
  AccountConfigTypeSelection,
} from '@/api/hooks/setting/onboardingFlow/types';
import { SERVER_TYPE_LABELS } from '../constants';
import { splitCsv } from '../helpers';

/**
 * 账户配置内容配置弹窗（旧页 add/edit 的 accountConfigModal）。
 * 嵌套结构：服务器 -> 账号类型 -> 杠杆；提交前拍平为后端行列表。
 * 服务器候选来自 POST /system/mtService/servers，类型与杠杆来自
 * POST /system/mtServerTypeAssociation/allListByServerIds。
 */
export function AccountConfigDialog({
  open,
  onOpenChange,
  value,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: AccountConfigServer[];
  onApply: (servers: AccountConfigServer[]) => void;
}) {
  const { t } = useTranslation();
  const [selectedServerIds, setSelectedServerIds] = useState<string[]>([]);
  const [typeSelection, setTypeSelection] = useState<Record<string, string[]>>({});
  const [leverSelection, setLeverSelection] = useState<Record<string, string[]>>({});
  const initializedRef = useRef(false);

  const { data: servers = [] } = useMtServiceServers({ enabled: open });
  const { data: serverTypeMap } = useServerTypeMap(selectedServerIds, {
    enabled: open && selectedServerIds.length > 0,
  });

  const serverMetaMap = useMemo(() => {
    const map: Record<
      string,
      { aliasName?: string | null; serverName?: string | null; serviceType?: number | null }
    > = {};
    servers.forEach(server => {
      map[String(server.id)] = server;
    });
    return map;
  }, [servers]);

  const serverOptions = useMemo(
    () =>
      servers.map(server => ({
        label: server.aliasName || server.serverName || String(server.id),
        value: String(server.id),
      })),
    [servers],
  );

  useEffect(() => {
    if (!open) {
      initializedRef.current = false;
      return;
    }
    if (initializedRef.current) return;
    initializedRef.current = true;
    const nextSelected = value.map(server => String(server.serverId));
    const nextTypes: Record<string, string[]> = {};
    const nextLevers: Record<string, string[]> = {};
    value.forEach(server => {
      const serverId = String(server.serverId);
      nextTypes[serverId] = server.accountTypes.map(type => String(type.typeId));
      server.accountTypes.forEach(type => {
        nextLevers[`${serverId}_${type.typeId}`] = [...type.leverages];
      });
    });
    setSelectedServerIds(nextSelected);
    setTypeSelection(nextTypes);
    setLeverSelection(nextLevers);
  }, [open, value]);

  const handleServerChange = (nextServerIds: string[]) => {
    const removed = selectedServerIds.filter(id => !nextServerIds.includes(id));
    if (removed.length > 0) {
      setTypeSelection(prev => {
        const next = { ...prev };
        removed.forEach(id => delete next[id]);
        return next;
      });
      setLeverSelection(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(key => {
          if (removed.some(id => key.startsWith(`${id}_`))) delete next[key];
        });
        return next;
      });
    }
    setSelectedServerIds(nextServerIds);
  };

  const handleTypeChange = (serverId: string, nextTypeIds: string[]) => {
    const previous = typeSelection[serverId] ?? [];
    const removed = previous.filter(id => !nextTypeIds.includes(id));
    setTypeSelection(prev => ({ ...prev, [serverId]: nextTypeIds }));
    if (removed.length > 0) {
      setLeverSelection(prev => {
        const next = { ...prev };
        removed.forEach(typeId => delete next[`${serverId}_${typeId}`]);
        return next;
      });
    }
  };

  const handleLeverChange = (serverId: string, typeId: string, leverages: string[]) => {
    setLeverSelection(prev => ({ ...prev, [`${serverId}_${typeId}`]: leverages }));
  };

  const handleApply = () => {
    if (selectedServerIds.length === 0) {
      toast.warning(t('onboardingFlowPage.accountConfig.pleaseSelectServer'));
      return;
    }
    const result: AccountConfigServer[] = [];
    for (const serverId of selectedServerIds) {
      const typeIds = typeSelection[serverId] ?? [];
      if (typeIds.length === 0) {
        toast.warning(t('onboardingFlowPage.accountConfig.pleaseSelectType'));
        return;
      }
      const info = serverTypeMap?.[serverId];
      const meta = serverMetaMap[serverId];
      const typeList = info?.typeList ?? [];
      const accountTypes: AccountConfigTypeSelection[] = [];
      for (const typeId of typeIds) {
        const leverages = leverSelection[`${serverId}_${typeId}`] ?? [];
        if (leverages.length === 0) {
          toast.warning(t('onboardingFlowPage.accountConfig.pleaseSelectLeverage'));
          return;
        }
        const typeInfo = typeList.find(item => String(item.typeId) === String(typeId));
        accountTypes.push({
          typeId: String(typeId),
          typeName: typeInfo?.typeName || String(typeId),
          leverages,
        });
      }
      result.push({
        serverId,
        serverName: meta?.aliasName || meta?.serverName || info?.serverName || serverId,
        serverType: meta?.serviceType ?? info?.serverType ?? undefined,
        accountTypes,
      });
    }
    onApply(result);
    onOpenChange(false);
  };

  return (
    <RrhDialog
      title={t('onboardingFlowPage.accountConfig.title')}
      open={open}
      onOpenChange={onOpenChange}
      onCancel={() => onOpenChange(false)}
      onConfirm={handleApply}
      type="submit"
      confirmText={t('onboardingFlowPage.applyConfig')}
      cancelText={t('onboardingFlowPage.cancel')}
      variant="large"
      leftDom={
        <RrhTag type="info">
          {t('onboardingFlowPage.accountConfig.selectedCount', {
            count: selectedServerIds.length,
          })}
        </RrhTag>
      }
    >
      <div className="space-y-4 py-2">
        <div>
          <p className="text-sm font-medium">{t('onboardingFlowPage.accountConfig.desc')}</p>
          <hr className="my-3" />
          <p className="mb-1 text-sm font-medium">{t('onboardingFlowPage.accountConfig.step1')}</p>
          <p className="text-muted-foreground mb-2 text-xs">
            {t('onboardingFlowPage.accountConfig.step1Desc')}
          </p>
          <RrhMultiSelect
            options={serverOptions}
            value={selectedServerIds}
            onValueChange={handleServerChange}
            placeholder={t('onboardingFlowPage.accountConfig.serverPlaceholder')}
            searchSupport
            className="w-full"
          />
        </div>

        <hr />

        <div>
          <p className="mb-1 text-sm font-medium">{t('onboardingFlowPage.accountConfig.step2')}</p>
          <p className="text-muted-foreground mb-2 text-xs">
            {t('onboardingFlowPage.accountConfig.step2Desc')}
          </p>

          <div className="space-y-3">
            {selectedServerIds.map((serverId, index) => {
              const info = serverTypeMap?.[serverId];
              const meta = serverMetaMap[serverId];
              const typeList = info?.typeList ?? [];
              const serverName =
                info?.serverName || meta?.aliasName || meta?.serverName || serverId;
              const serverType = info?.serverType ?? meta?.serviceType;
              const typeOptions = typeList.map(type => ({
                label: type.typeName || String(type.typeId),
                value: String(type.typeId),
              }));
              const selectedTypeIds = typeSelection[serverId] ?? [];
              return (
                <div key={serverId} className="bg-muted/30 rounded-md border p-3">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    <span>{serverName}</span>
                    {serverType !== undefined && serverType !== null && (
                      <RrhTag type="default">{SERVER_TYPE_LABELS[serverType] || ''}</RrhTag>
                    )}
                  </div>
                  <div className="text-muted-foreground mb-1 text-xs">
                    {t('onboardingFlowPage.accountConfig.accountType')}
                  </div>
                  <RrhMultiSelect
                    options={typeOptions}
                    value={selectedTypeIds}
                    onValueChange={next => handleTypeChange(serverId, next)}
                    placeholder={t('onboardingFlowPage.accountConfig.accountTypePlaceholder')}
                    className="w-full"
                  />
                  {selectedTypeIds.map(typeId => {
                    const typeInfo = typeList.find(item => String(item.typeId) === String(typeId));
                    const leverOptions = splitCsv(typeInfo?.lever).map(lever => ({
                      label: `1:${lever}`,
                      value: lever,
                    }));
                    const selectedLevers = leverSelection[`${serverId}_${typeId}`] ?? [];
                    return (
                      <div key={typeId} className="mt-3 border-t border-dashed pt-3">
                        <div className="mb-1 text-xs font-medium">
                          {t('onboardingFlowPage.accountConfig.selectedType', {
                            name: typeInfo?.typeName || typeId,
                          })}
                        </div>
                        <p className="text-muted-foreground mb-2 text-xs">
                          {t('onboardingFlowPage.accountConfig.leverageHint')}
                        </p>
                        <RrhMultiSelect
                          options={leverOptions}
                          value={selectedLevers}
                          onValueChange={next => handleLeverChange(serverId, typeId, next)}
                          placeholder={t('onboardingFlowPage.accountConfig.leveragePlaceholder')}
                          className="w-full"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </RrhDialog>
  );
}
