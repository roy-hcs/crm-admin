/**
 * P3c 批 2 一次性脚本：把 RuoYi messages_*.properties 的推广域 i18n key
 * 机械映射进 React zh.json / en.json 的 spreadLinkPage / crmUserSpreadTab 命名空间。
 *
 * 映射规则（保持与 RuoYi key 可追溯）：
 *   spread.link.{rest}             -> spreadLinkPage.{rest}
 *   front.promote.link.{rest}      -> spreadLinkPage.promoteLink.{rest}
 *   spread.perm.package.{rest}     -> spreadLinkPage.permPackage.{rest}
 *   spread.link.promotion.{rest}   -> crmUserSpreadTab.promotion.{rest}
 *   front.crm.user.info.{rest}     -> crmUserSpreadTab.userInfo.{rest}
 *   其余                            -> spreadLinkPage.other.{原 key 以点分层}
 *
 * 运行：node scripts/p3c-i18n-extract.mjs（幂等：重复运行仅覆盖同键值）
 */
import fs from 'node:fs';
import path from 'node:path';

const RUOYI = 'D:/projects/CRM/crm-admin/src/main/resources';
const TEMPLATES = [
  'templates/system/spreadLink/spreadLink.html',
  'templates/system/spreadLink/addDirect.html',
  'templates/system/spreadLink/addAgent.html',
  'templates/system/spreadLink/addPersonalLink.html',
  'templates/system/spreadLink/editDirect.html',
  'templates/system/spreadLink/editAgent.html',
  'templates/system/spreadLink/editPersonalLink.html',
  'templates/system/spreadLink/removePersonalLink.html',
  'templates/system/spreadLink/setDefault.html',
  'templates/system/spreadLink/setOpenAccount.html',
  'templates/system/crmUserSpread/manage_spread.html',
  'templates/system/crmUserSpread/preference.html',
];

// 从模板直接提取 i18n key（th:text #{...} 与 JS i18n("...") 两种形态），
// 含少量仅被死模板（add/edit.html）引用的 key，无害。
const keys = new Set();
for (const rel of TEMPLATES) {
  const text = fs.readFileSync(path.join(RUOYI, rel), 'utf8');
  // 注：不要求尾随 }，以兼容带参数的 #{key(${...})} 形态（如 remove.code）
  for (const m of text.matchAll(/#\{([a-zA-Z0-9._]+)|i18n\("([^"]+)"/g)) {
    keys.add(m[1] ?? m[2]);
  }
}
const keyList = [...keys].filter(k => !k.startsWith('background.conditional.') && !k.startsWith('include.'));

function readProperties(file) {
  const map = new Map();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const idx = line.indexOf('=');
    if (idx <= 0) continue;
    map.set(line.slice(0, idx).trim(), line.slice(idx + 1).trim());
  }
  return map;
}

function setDeep(obj, path, value) {
  const parts = path.split('.');
  let node = obj;
  while (parts.length > 1) {
    const k = parts.shift();
    const cur = node[k];
    if (cur !== null && typeof cur === 'object') {
      node = cur;
    } else {
      // 标量让位给子树：保留为 label（RuoYi key a.b 与 a.b.c 在 properties 中共存）
      node[k] = typeof cur === 'string' ? { label: cur } : {};
      node = node[k];
    }
  }
  const leaf = parts[0];
  const cur = node[leaf];
  if (cur !== null && typeof cur === 'object') {
    // 子树先到、标量后到：标量放 label
    cur.label = value;
  } else {
    node[leaf] = value;
  }
}

function mapKey(key) {
  if (key.startsWith('spread.link.promotion.')) return ['crmUserSpreadTab', key.slice('spread.link.promotion.'.length)];
  if (key.startsWith('front.crm.user.info.')) return ['crmUserSpreadTab', `userInfo.${key.slice('front.crm.user.info.'.length)}`];
  if (key.startsWith('front.promote.link.group.')) return ['spreadLinkPage', `promoteLinkGroup.${key.slice('front.promote.link.group.'.length)}`];
  if (key.startsWith('front.promote.link.')) return ['spreadLinkPage', `promoteLink.${key.slice('front.promote.link.'.length)}`];
  if (key.startsWith('spread.perm.package.')) return ['spreadLinkPage', `permPackage.${key.slice('spread.perm.package.'.length)}`];
  if (key.startsWith('spread.link.')) return ['spreadLinkPage', key.slice('spread.link.'.length)];
  return ['spreadLinkPage', `other.${key.split('.').join('.')}`];
}

function mergeNamespace(target, ns, patch) {
  if (!target[ns]) target[ns] = {};
  deepMerge(target[ns], patch);
}

function deepMerge(dst, src) {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object') {
      // 冲突：dst[k] 已有标量且 v 是子树 → 标量挪到 .label（RuoYi key 形如 a.b 与 a.b.c 共存）
      if (typeof dst[k] === 'string') {
        dst[k] = { label: dst[k] };
      }
      if (!dst[k] || typeof dst[k] !== 'object') dst[k] = {};
      deepMerge(dst[k], v);
    } else if (typeof dst[k] === 'object' && dst[k] !== null) {
      // 冲突：dst[k] 已是子树且 v 是标量 → 标量放 .label
      dst[k].label = v;
    } else {
      dst[k] = v;
    }
  }
}

const zhProps = readProperties(`${RUOYI}/static/i18n/messages_zh_CN.properties`);
const enProps = readProperties(`${RUOYI}/static/i18n/messages_en_US.properties`);

const zhPatch = { spreadLinkPage: {}, crmUserSpreadTab: {} };
const enPatch = { spreadLinkPage: {}, crmUserSpreadTab: {} };
const missing = [];

for (const key of keyList) {
  const [ns, sub] = mapKey(key);
  const zhVal = zhProps.get(key);
  const enVal = enProps.get(key);
  if (zhVal === undefined || enVal === undefined) missing.push(key);
  setDeep(zhPatch[ns], sub, zhVal ?? key);
  setDeep(enPatch[ns], sub, enVal ?? zhVal ?? key);
}

for (const [file, patch] of [
  ['src/locales/zh.json', zhPatch],
  ['src/locales/en.json', enPatch],
]) {
  const target = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const ns of Object.keys(patch)) mergeNamespace(target, ns, patch[ns]);
  fs.writeFileSync(file, JSON.stringify(target, null, 2) + '\n', 'utf8');
  console.log(`${file}: merged ${Object.keys(patch).join(', ')}`);
}

console.log(`keys total=${keys.length} missing=${missing.length}`);
if (missing.length) console.log('missing keys:\n' + missing.join('\n'));
