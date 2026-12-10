#!/usr/bin/env node
// 幂等同步：docs/linear-issue-draft.json → Linear（官方 CLI @schpet/linear-cli）
//
// 用法：
//   node scripts/linear-sync.mjs --dry-run     # 只打印将执行的动作，不写 Linear、不写 sidecar
//   node scripts/linear-sync.mjs               # 实际执行（只做增量创建 + 补挂关系）
//   node scripts/linear-sync.mjs --relations-only   # 跳过创建，只补 blocks/blocked-by 关系
//   node scripts/linear-sync.mjs --only drift-01,drift-02  # 只处理指定编号
//
// 幂等保证：
//   1. docs/linear-issues.json 里已有记录的编号 → 跳过
//   2. sidecar 缺记录时，先 `issue query --search <编号>` 兜底查重（防 sidecar 丢失误建）
//   3. 每建一单立即原子写 sidecar，中断可续跑
//
// 事实源约定：docs/react-feature-drift-analysis.md（kb-sync 维护）> 本 draft > Linear。
// issue 描述头部自带「以 md 清单为准」，Linear 只作执行视图。
// 2026-12-10（CAP-32164 白做单复盘）：建新单时 ① 缺 attributionCheck 字段则打警告
// （人审 gate 约定见 draft meta.reviewNotes）；② description 末尾自动追加
// 「第 0 步：前提核验」boilerplate（draft 里不手写）。只影响新单创建，不碰已建单。
// 2026-12-10（BE 单不可知引用复盘）：③ 建单前对 description 跑「读者可达性」lint——
// 引用必须落在目标读者（BE=后端仓环境）可达的环境里；命中打警告不阻断，
// 白名单：旧版模板路径 / controller / 端点 / RuoYi 术语。存量 18 张已于当日清洗。
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DRAFT = process.env.LINEAR_DRAFT || path.join(ROOT, "docs", "linear-issue-draft.json");
const SIDECAR = process.env.LINEAR_SIDECAR || path.join(ROOT, "docs", "linear-issues.json");
// 默认 CLI：fnm default 别名下 @schpet/linear-cli 的 vendored 二进制；可用 LINEAR_CLI 覆盖
const CLI =
  process.env.LINEAR_CLI ||
  "D:/Android/fnm/aliases/default/node_modules/@schpet/linear-cli/node_modules/.bin_real/linear.exe";

// 第 0 步 boilerplate：建新单时追加到 description 末尾（2026-12-10，CAP-32164 复盘；
// 执行者须先核验前提、结论写单评，不成立/归属错停机回报，关单权在维护者）
const STEP_ZERO = [
  "",
  "## 第 0 步：前提核验（动代码前必做）",
  "1. **原型归属**：核对「旧版模板 header 标题 + Controller + React 消费端点」三件套与本单路由一致（模板名/主题词近似不算证据）；不一致 = 归属错。",
  "2. **需求成立性**：比对旧版页面实际行为，确认缺口真实存在且 React 未实现（防已补齐/伪需求）。",
  "",
  "结论（成立 / 不成立 / 归属错）写入本单评论后方可动代码；判「不成立」或「归属错」→ 停机回报维护者（关单/改派由维护者决定，执行者不自行关单）。",
].join("\n");

// 读者可达性 lint（2026-12-10 BE 单复盘）：以下引用对 BE 协作者不可解析，命中即警告。
// 正确写法：前端仓 docs/ 内容内联进单子；§ 号抄内容不留号；管线编号带 CAP 号
// 「编号（CAP-xxxxx，页面名）」；删 git SHA / KB caseId 留语义。
const READABILITY_PATTERNS = [
  ["前端仓 docs/ 路径（内容应内联）", /docs\/[A-Za-z0-9._-]+/g],
  ["悬空章节号（应抄内容不留 §）", /§\s?\d/g],
  ["REQ-x 台账编号（后端不可达）", /REQ-\d+/g],
  ["管线编号未带 CAP 号（应为 编号（CAP-xxxxx，页面名））", /\b(?:fe-[ab]-\d+|drift-\d+|bdep-\d+|contract-\d+|be-sys-\d+)(?!\s*[（(]CAP-)/g],
  ["git 短 SHA（后端仓不可查证）", /\b[0-9a-f]{7,8}\b/g],
  ["KB caseId（crm-knowledge 内部编号）", /C-M\d+-\d+/g],
];

function warnUnknowableRefs(id, desc) {
  for (const [name, re] of READABILITY_PATTERNS) {
    const m = desc.match(re);
    if (m) log(`⚠️ ${id} 读者可达性：${name} → ${JSON.stringify([...new Set(m)].slice(0, 5))}（BE 协作者不可解析，建议扩写/内联后再建；白名单=旧版模板/controller/端点/RuoYi 术语）`);
  }
}

const DRY = process.argv.includes("--dry-run");
const RELATIONS_ONLY = process.argv.includes("--relations-only");
const onlyIdx = process.argv.indexOf("--only");
const ONLY = onlyIdx !== -1 ? String(process.argv[onlyIdx + 1] || "").split(",").map((s) => s.trim()).filter(Boolean) : null;

const draft = JSON.parse(readFileSync(DRAFT, "utf8"));
let sidecar;
try {
  sidecar = JSON.parse(readFileSync(SIDECAR, "utf8"));
} catch {
  sidecar = { schema: 1, team: draft.meta?.team || "CAP", umbrella: null, issues: {}, relations: {}, lastSync: null };
}
sidecar.issues ||= {};
sidecar.relations ||= {};

const log = (...a) => console.log(...a);
const created = [], skipped = [], recovered = [], relAdded = [], relSkipped = [], failures = [];

function lin(args) {
  const r = spawnSync(CLI, args, { encoding: "utf8", windowsHide: true });
  if (r.status !== 0) {
    throw new Error(`linear ${args.join(" ")} 失败 (exit ${r.status})\nstdout: ${r.stdout}\nstderr: ${r.stderr}`);
  }
  return (r.stdout || "") + (r.stderr || "");
}

function parseCreated(out) {
  const id = out.match(/\b([A-Z]{2,10}-\d+[A-Za-z0-9]*)\b/)?.[1] || null;
  const url = out.match(/https:\/\/linear\.app\/\S+/)?.[0] || null;
  return { identifier: id, url };
}

// 兜底查重：按编号搜索，title 以「编号+空格」开头才算命中
function findByPrefix(id) {
  const out = lin(["issue", "query", "--team", draft.meta.team, "--search", id, "--limit", "20", "-j", "--no-pager"]);
  let rows = [];
  try {
    const j = JSON.parse(out);
    rows = Array.isArray(j) ? j : j?.issues || [];
  } catch {
    /* 非 JSON 输出时退化为文本匹配 */
  }
  for (const r of rows) {
    if (typeof r?.title === "string" && r.title.startsWith(id + " ")) {
      return { identifier: r.identifier, url: r.url };
    }
  }
  // 文本兜底：输出里出现「<id> 」且带 identifier 形态
  const m = out.match(new RegExp(`([A-Z]{2,10}-\\d+)\\s+${id}\\s`));
  return m ? { identifier: m[1], url: null } : null;
}

function saveSidecar() {
  if (DRY) return;
  sidecar.lastSync = new Date().toISOString();
  const tmp = SIDECAR + ".tmp";
  writeFileSync(tmp, JSON.stringify(sidecar, null, 2) + "\n", "utf8");
  writeFileSync(SIDECAR, readFileSync(tmp, "utf8"), "utf8");
  rmSync(tmp, { force: true });
}

function record(id, meta, extra = {}) {
  sidecar.issues[id] = { identifier: meta.identifier, url: meta.url, ...extra };
  saveSidecar();
}

// ---------- 1. 父任务 ----------
const umbrellaSpec = draft.meta.umbrella;
if (!sidecar.umbrella?.identifier) {
  const hit = findByPrefix(umbrellaSpec.idPrefix); // 标题以该前缀开头视为已存在
  if (hit) {
    sidecar.umbrella = { ...hit, recovered: true };
    saveSidecar();
    log(`父任务已存在：${hit.identifier}`);
  } else if (DRY) {
    log(`[dry] 将创建父任务：${umbrellaSpec.title}`);
  } else {
    const descFile = writeTemp(umbrellaSpec.description);
    const out = lin([
      "issue", "create", "--no-input", "-t", umbrellaSpec.title,
      "--description-file", descFile, "--team", draft.meta.team,
      "-s", "backlog",
      ...(umbrellaSpec.assignee ? ["-a", "@me"] : []),
    ]);
    rmSync(descFile, { force: true });
    const meta = parseCreated(out);
    if (!meta.identifier) throw new Error("创建父任务成功但无法解析编号，输出：\n" + out);
    sidecar.umbrella = { ...meta, recovered: false };
    saveSidecar();
    log(`父任务已创建：${meta.identifier} ${meta.url || ""}`);
    created.push({ id: umbrellaSpec.idPrefix, title: umbrellaSpec.title });
  }
}
const parentId = sidecar.umbrella?.identifier;

// ---------- 2. 标签（FE 复用已有；BE 缺则建） ----------
function ensureLabels() {
  const want = new Set(draft.issues.flatMap((i) => i.labels || []));
  const out = lin(["label", "list"]);
  for (const name of want) {
    if (new RegExp(`^\\S+\\s+${name}\\s`, "m").test(out)) continue;
    if (DRY) { log(`[dry] 将创建标签：${name}（team ${draft.meta.team}）`); continue; }
    lin(["label", "create", "--no-input", "-y", "-n", name, "-t", draft.meta.team, "-c", name === "BE" ? "#f7c8c1" : "#4cb782"]);
    log(`标签已创建：${name}（team ${draft.meta.team}）`);
  }
}
ensureLabels();

// ---------- 3. 逐单创建 ----------
function writeTemp(text) {
  const dir = mkdtempSync(path.join(tmpdir(), "linear-desc-"));
  const f = path.join(dir, "desc.md");
  writeFileSync(f, text, "utf8");
  return f;
}

for (const it of draft.issues) {
  if (ONLY && !ONLY.includes(it.id)) continue;
  if (sidecar.issues[it.id]) { skipped.push(it.id); continue; }

  const hit = findByPrefix(it.id);
  if (hit) {
    record(it.id, hit, { recovered: true });
    recovered.push(it.id);
    log(`已存在（sidecar 补记）：${it.id} → ${hit.identifier}`);
    continue;
  }
  if (DRY || RELATIONS_ONLY) {
    warnUnknowableRefs(it.id, it.description);
    log(`[${DRY ? "dry" : "skip-create"}] ${it.id} ${it.title}`);
    continue;
  }

  if (!it.attributionCheck) {
    log(`⚠️ ${it.id} 缺 attributionCheck 字段（原型归属三件套证据，见 draft meta.reviewNotes 2026-12-10 约定）——建议停跑补齐人审后再建`);
  }
  warnUnknowableRefs(it.id, it.description);
  const desc = it.description.includes("## 第 0 步") ? it.description : it.description + "\n" + STEP_ZERO;
  const descFile = writeTemp(desc);
  const args = [
    "issue", "create", "--no-input",
    "-t", `${it.id} ${it.title}`,
    "--description-file", descFile,
    "--team", draft.meta.team,
    "-s", "backlog",
  ];
  if (parentId) args.push("--parent", parentId);
  for (const l of it.labels || []) args.push("-l", l);
  if (it.assignee === "roy") args.push("-a", "@me");

  try {
    const out = lin(args);
    rmSync(descFile, { force: true });
    const meta = parseCreated(out);
    if (!meta.identifier) {
      failures.push({ id: it.id, reason: "已创建但未解析到编号（下次运行会自动补记）", out: out.slice(0, 200) });
      continue;
    }
    record(it.id, meta);
    created.push({ id: it.id, identifier: meta.identifier });
    log(`已创建：${it.id} → ${meta.identifier} ${meta.url || ""}`);
  } catch (e) {
    rmSync(descFile, { force: true });
    failures.push({ id: it.id, reason: String(e).slice(0, 300) });
  }
}

// ---------- 4. blocks 关系（前端单 blocked-by 后端单） ----------
for (const it of draft.issues) {
  if (ONLY && !ONLY.includes(it.id)) continue;
  for (const dep of it.blocks || []) {
    const key = `${it.id}<-${dep}`;
    const feId = it.id === draft.meta.umbrella.idPrefix ? null : sidecar.issues[it.id]?.identifier;
    const beId = sidecar.issues[dep]?.identifier;
    if (sidecar.relations[key]) { relSkipped.push(key); continue; }
    if (!feId || !beId) {
      if (!sidecar.issues[dep] && !(ONLY && ONLY.includes(dep))) {
        failures.push({ id: key, reason: `依赖 ${dep} 尚无编号（未建或解析失败），跳过关系` });
      }
      continue;
    }
    if (DRY) { log(`[dry] 关系：${feId} blocked-by ${beId}`); continue; }
    try {
      lin(["issue", "relation", "add", "--no-input", feId, "blocked-by", beId]);
      sidecar.relations[key] = true;
      saveSidecar();
      relAdded.push(key);
      log(`关系已挂：${feId} blocked-by ${beId}`);
    } catch (e) {
      failures.push({ id: key, reason: String(e).slice(0, 300) });
    }
  }
}

// ---------- 5. 汇总 ----------
log("\n===== 同步汇总 =====");
log(`创建 ${created.length} / 补记 ${recovered.length} / 跳过 ${skipped.length}`);
log(`关系新增 ${relAdded.length} / 跳过 ${relSkipped.length}`);
if (failures.length) {
  log(`失败 ${failures.length}：`);
  for (const f of failures) log(`  - ${f.id}: ${f.reason}`);
}
if (DRY) log("（dry-run：未写 Linear、未写 sidecar）");
