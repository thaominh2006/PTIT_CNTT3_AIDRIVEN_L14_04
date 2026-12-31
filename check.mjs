// Kiểm bài lab Session 14 (dự án legacy laundry-api) theo bằng chứng trên repo: thứ tự commit, tệp đổi ở từng commit,
// test chạy thật trên từng commit, phiếu review, nhật ký. Không chấm câu chữ agent viết.
//
//   node check.mjs laundry-api                        kiểm repo lab (phần Bắt buộc)
//   node check.mjs advanced laundry-api               kiểm phần Nâng cao (so sánh với agent reviewer)
//   node check.mjs red <tệp test> [tệp test ...]       chạy test, in số test, test đỏ và lý do đỏ (đứng trong repo)
//   node check.mjs broken <tệp test> [tệp test ...]  chạy test trên mã đang có và trên các bản sai của starter/broken-versions (đứng trong repo)
//
// Đứng trong thư mục chứa check.mjs (thư mục starter nằm cạnh nó), trừ lệnh "red" và "broken". Không sửa tệp này.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PUBLIC_BROKEN_DIR = path.join(HERE, 'starter', 'broken-versions');
// Lịch sử do starter/setup-repo.js dựng (tác giả, ngày cố định nên mã commit giống nhau trên mọi máy).
export const BASE_TITLES = ['Mã cũ của tiệm giặt ủi (bàn giao 2025)', 'Nhóm nhận bảo trì: AGENTS.md và test hiện có'];
export const PR_BRANCHES = { 'pr-1-find-customer': '9d9d8c3', 'pr-2-notify-return': '69eb24d' };
export const MAIN_ANCHOR = '94f57b1';
export const EXISTING_TESTS = ['test/helpers.js', 'test/customers.test.js', 'test/orders.test.js', 'test/report.test.js', 'test/phone.test.js'];
const FORBIDDEN_CHANGE = t => /^(data|scripts)\//.test(t) || ['package.json', 'AGENTS.md', '.gitignore', '.env.example', ...EXISTING_TESTS].includes(t);
export const PRICING_FILE = 'src/pricing.js';
const LOG_FILE = 'LOG.md';
const REVIEW_SHEET = 'review/review-sheet.md';
const COMPARISON = 'review/reviewer-comparison.md';

// ---------- git ----------
export function git(repo, args, opt = {}) {
  return execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd: repo, encoding: opt.buffer ? 'buffer' : 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024,
  });
}
export function isRepo(repo) {
  try {
    return fs.existsSync(path.join(repo, '.git')) && git(repo, ['rev-parse', '--is-inside-work-tree']).trim() === 'true';
  } catch { return false; }
}
export function listCommits(repo, branch = 'HEAD') {
  let output = '';
  try { output = git(repo, ['log', '--first-parent', '--reverse', '--format=%H%x1f%P%x1f%s', branch]).trim(); } catch { return []; }
  if (!output) return [];
  return output.split('\n').map(d => {
    const [sha, parents, title] = d.split('\x1f');
    return { sha, parents: (parents || '').split(' ').filter(Boolean), title: (title || '').normalize('NFC') };
  });
}
export function readFileAt(repo, sha, file) {
  try { return git(repo, ['show', `${sha}:${file}`]).replace(/\r\n/g, '\n').normalize('NFC'); } catch { return null; }
}
const splitLines = s => s.split('\n').filter(Boolean).map(t => t.normalize('NFC'));
export const changedFiles = (repo, a, b) => splitLines(git(repo, ['diff', '--name-only', a, b]));
export const addedFiles = (repo, a, b) => splitLines(git(repo, ['diff', '--name-only', '--diff-filter=A', a, b]));
export function lineCounts(repo, a, b, ...paths) {
  return git(repo, ['diff', '--numstat', a, b, '--', ...paths]).split('\n').filter(Boolean).map(d => {
    const [added, removed, file] = d.split('\t');
    return { added: Number(added) || 0, removed: Number(removed) || 0, file: file.normalize('NFC') };
  });
}
function shaOf(repo, name) {
  try { return git(repo, ['rev-parse', '--verify', '-q', `${name}^{commit}`]).trim(); } catch { return null; }
}
function isAncestor(repo, a, b) {
  return spawnSync('git', ['merge-base', '--is-ancestor', a, b], { cwd: repo }).status === 0;
}

// Lấy cây tệp của một commit ra thư mục tạm (git archive, tự giải tar), không đụng tới repo của sinh viên.
function untar(buf, dest) {
  let i = 0;
  let longName = null;
  while (i + 512 <= buf.length) {
    const h = buf.subarray(i, i + 512);
    if (h.every(b => b === 0)) break;
    const text = (a, n) => { const s = h.subarray(a, a + n).toString('utf8'); const k = s.indexOf('\0'); return k === -1 ? s : s.slice(0, k); };
    let name = text(0, 100);
    const prefix = text(345, 155);
    if (prefix) name = `${prefix}/${name}`;
    const size = parseInt(text(124, 12).trim() || '0', 8);
    const kind = h[156] === 0 ? '0' : String.fromCharCode(h[156]);
    const body = buf.subarray(i + 512, i + 512 + size);
    i += 512 + Math.ceil(size / 512) * 512;
    if (kind === 'g') continue;
    if (kind === 'x') { const m = /\d+ path=([^\n]*)\n/.exec(body.toString('utf8')); longName = m ? m[1] : null; continue; }
    if (longName) { name = longName; longName = null; }
    const p = path.join(dest, ...name.split('/').filter(Boolean));
    if (kind === '5') fs.mkdirSync(p, { recursive: true });
    else if (kind === '0') { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); }
  }
}
const TEMP_DIRS = [];
export function makeTempDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kiem-s14-'));
  TEMP_DIRS.push(d);
  return d;
}
export function extractCommit(repo, sha) {
  const dest = makeTempDir();
  untar(git(repo, ['archive', '--format=tar', sha], { buffer: true }), dest);
  return dest;
}
export function cleanTemp() {
  for (const d of TEMP_DIRS.splice(0)) { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* bỏ qua */ } }
}

// ---------- chạy test ----------
export const normalize = s => (s || '').replace(/\r\n/g, '\n').normalize('NFC');
// Chạy node --test (TAP) trên các tệp; tep rỗng là chạy cả bộ như npm test.
export function runTests(dir, file = []) {
  const env = { ...process.env, NODE_OPTIONS: '', FORCE_COLOR: '0', NO_COLOR: '1' };
  delete env.LAUNDRY_API_NOW;
  delete env.LAUNDRY_API_DB;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...file], { cwd: dir, encoding: 'utf8', timeout: 180000, env });
  const output = normalize(`${r.stdout || ''}\n${r.stderr || ''}`);
  const countOf = name => { const m = new RegExp(`^# ${name} (\\d+)$`, 'm').exec(output); return m ? Number(m[1]) : 0; };
  const results = [];
  for (const m of output.matchAll(/^(\s*)(not ok|ok) \d+ - (.*?)(?: # (SKIP|TODO)\b.*)?$/gm)) {
    results.push({ after: m[1].length, ok: m[2] === 'ok', name: m[3].replace(/\\\\/g, '\\').replace(/\\#/g, '#'), kind: m[4] || '' });
  }
  return { code: r.status, output, total: countOf('tests'), passed: countOf('pass'), failed: countOf('fail'), skipped: countOf('skipped'), todo: countOf('todo'), results };
}
export const isGreen = t => t.code === 0 && t.failed === 0 && t.total > 0;
export const summary = t => `tests ${t.total}, pass ${t.passed}, fail ${t.failed}`;

// Lý do đỏ của test tái hiện: mã của repo đã có sẵn, nên đỏ đúng lý do là kết quả khác kết quả mong đợi (lỗi hiện ra);
// lỗi trong chính tệp test (gõ sai, require sai, gọi hàm không có) là đỏ sai lý do.
export function redReason(output) {
  const t = normalize(output);
  const syntaxErr = /SyntaxError[^\n]*/.exec(t);
  const refErr = /ReferenceError[^\n]*/.exec(t);
  const missingFile = /Cannot find module '([^']+)'/.exec(t);
  const notAFunction = /TypeError[^\n]*is not a function[^\n]*/.exec(t) || /\n\s*error: '?([^\n']*is not a function[^\n']*)/.exec(t);
  const compare = /AssertionError|ERR_ASSERTION/.test(t);
  if (syntaxErr) return { right: false, line: syntaxErr[0].trim(), explain: 'lỗi cú pháp trong tệp test' };
  if (refErr) return { right: false, line: refErr[0].trim(), explain: 'tên chưa khai báo trong tệp test (thiếu require hoặc gõ sai)' };
  if (missingFile) return { right: false, line: missingFile[0], explain: 'tệp test require sai đường dẫn (mã của repo đã có sẵn)' };
  if (notAFunction) return { right: false, line: (notAFunction[1] || notAFunction[0]).trim(), explain: 'test gọi hàm không có trong mã (gõ sai tên hoặc require sai)' };
  if (compare) return { right: true, line: 'AssertionError', explain: 'kết quả khác kết quả mong đợi: lỗi hiện ra' };
  const otherErr = /\n\s*error: ([^\n]+)/.exec(t) || /\n\s*(TypeError[^\n]*)/.exec(t);
  return { right: false, line: otherErr ? otherErr[1].trim() : 'không đọc được dòng lỗi', explain: 'test ném lỗi trước khi so kết quả, đọc kỹ đầu ra' };
}

// ---------- đọc tệp test (không chạy) ----------
const RE_TEST = /(^|[^.\w$])(test|it)(\.(skip|todo|only))?\s*\(\s*(['"`])((?:\\.|(?!\5)[^\\])*)\5/gm;
export function testsIn(src) {
  const s = normalize(src);
  const list = [...s.matchAll(RE_TEST)].map(m => ({ name: m[6], pos: m.index, mark: m[4] || '' }));
  return list.map((t, i) => {
    const bodyText = s.slice(t.pos, i + 1 < list.length ? list[i + 1].pos : s.length);
    const first = bodyText.slice(0, 400);
    return {
      name: t.name,
      hasAssert: /\bassert(\.\w+)?\s*\(/.test(bodyText),
      skipped: t.mark === 'skip' || t.mark === 'todo' || /\{\s*(skip|todo)\s*:\s*(true|['"`])/.test(first) || /\bt\.(skip|todo)\s*\(/.test(bodyText),
      onlyRun: t.mark === 'only' || /\{\s*only\s*:\s*true/.test(first),
    };
  });
}
export const isTestFile = t => /^test\/.+\.(c|m)?js$/.test(t) && !EXISTING_TESTS.includes(t);

// ---------- Markdown ----------
export const isFilled = o => o !== undefined && o !== null && o.replace(/\.\.\./g, '').replace(/[|\s-]/g, '') !== '';
function splitCells(line) {
  const o = [];
  let cur = '';
  let inCode = false;
  for (const c of line.trim().replace(/^\|/, '').replace(/\|$/, '')) {
    if (c === '`') inCode = !inCode;
    if (c === '|' && !inCode) { o.push(cur.trim()); cur = ''; } else cur += c;
  }
  o.push(cur.trim());
  return o;
}
// Bảng Markdown có ô đầu tiên của dòng tiêu đề là cotDau (và ô thứ hai là cotHai nếu có).
export function readTable(md, firstCol, secondCol) {
  const line = normalize(md).split('\n');
  for (let i = 0; i < line.length - 1; i++) {
    if (!line[i].trim().startsWith('|')) continue;
    const first = splitCells(line[i]);
    if (!first[0].startsWith(firstCol) || (secondCol && !first[1].startsWith(secondCol)) || !/^\|?\s*:?-{3,}/.test(line[i + 1].trim())) continue;
    const rows = [];
    for (let j = i + 2; j < line.length && line[j].trim().startsWith('|'); j++) rows.push(splitCells(line[j]));
    return { first, rows };
  }
  return null;
}
export const rowFilled = (h, colCount) => h.length >= colCount && h.slice(0, colCount).every(isFilled);
export const bulletValue = (md, name) => ((new RegExp(`^- ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^:\\n]*:(.*)$`, 'm').exec(normalize(md)) || [])[1] || '').trim();
export const hasCommand = o => /`[^`]+`/.test(o || '');

// ---------- báo cáo ----------
export class Report {
  constructor(title) { this.title = title; this.items = []; this.notes = []; }
  check(ok, name, hint = '') { this.items.push({ ok: !!ok, name, hint }); return !!ok; }
  write(line) { this.notes.push(line); }
  print() {
    console.log(this.title);
    for (const m of this.items) {
      console.log(`  ${m.ok ? 'Đạt     ' : 'Chưa đạt'}  ${m.name}`);
      if (!m.ok && m.hint) console.log(`            ${m.hint}`);
    }
    const ok = this.items.filter(m => m.ok).length;
    console.log(`Kết quả: ${ok}/${this.items.length} mục đạt.`);
    if (this.notes.length) {
      console.log('Thông tin thêm (không tính vào số mục):');
      for (const d of this.notes) console.log(`  ${d}`);
    }
    return ok === this.items.length ? 0 : 1;
  }
}
function checkStatusClean(repo, rep) {
  const st = git(repo, ['status', '--porcelain']).trim();
  return rep.check(st === '', '`git status` sạch, mọi thay đổi đã commit', `Còn: ${st.split('\n').slice(0, 5).join('; ')}`);
}
const short = sha => sha.slice(0, 7);

// ---------- phân loại commit ----------
export const COMMIT_KINDS = [
  ['review', /^review\b/i], ['reproduce', /^tái hiện\b/i], ['fix', /^sửa lỗi\b/i], ['characterize', /^bao quanh\b/i],
  ['cleanup', /^dọn\b.*\bbước\s*\d+/i], ['advanced', /^nâng cao\b/i], ['log', /^nhật ký\b/i],
];
export const kindOf = c => (COMMIT_KINDS.find(([, re]) => re.test(c.title)) || ['other'])[0];
// Tệp được đổi ở mỗi loại commit (LOG.md đổi được ở mọi commit).
const ALLOWED_FILES = {
  review: t => t.startsWith('review/'),
  'reproduce': t => isTestFile(t),
  'fix': t => t.startsWith('src/'),
  'characterize': t => isTestFile(t),
  cleanup: t => t.startsWith('src/'),
  advanced: t => t.startsWith('review/'),
  'log': () => false,
};
const KIND_LABEL = { review: 'Review', 'reproduce': 'Tái hiện', 'fix': 'Sửa lỗi', 'characterize': 'Bao quanh', cleanup: 'Dọn', advanced: 'Nâng cao', 'log': 'Nhật ký' };

// Mốc: commit "Nhóm nhận bảo trì" trên main; các commit của sinh viên nằm sau mốc.
export function readHistory(repo) {
  const commit = listCommits(repo);
  const iAnchor = commit.findIndex(c => c.title === BASE_TITLES[1]);
  const after = iAnchor === -1 ? [] : commit.slice(iAnchor + 1).map(c => ({ ...c, kind: kindOf(c) }));
  for (const c of after) {
    c.changed = changedFiles(repo, c.parents[0] || c.sha, c.sha);
    c.added = addedFiles(repo, c.parents[0] || c.sha, c.sha);
  }
  return { commit, iAnchor, anchor: iAnchor === -1 ? null : commit[iAnchor], after };
}

// ---------- kiểm repo lab ----------
const CHECKLIST_ITEMS = ['phạm vi', 'xử lý lỗi', 'bảo mật', 'trùng lặp', 'quy ước'];
export function readReviewSheet(md) {
  const table = readTable(md || '', 'PR', 'Mục');
  const rows = table ? table.rows.filter(h => rowFilled(h, 8)) : [];
  return rows.map(h => ({
    pr: (/^(?:pr\s*)?([12])\b/i.exec(h[0]) || [])[1] || '', item: h[1], itemLower: h[1].toLowerCase().normalize('NFC'), severity: h[2], fileLine: h[3],
    wrong: h[4], why: h[5], fixHint: h[6], evidence: h[7], text: `${h[3]} ${h[4]} ${h[5]} ${h[6]} ${h[7]}`,
  }));
}

export function checkLab(repo, rep) {
  if (!rep.check(isRepo(repo), 'Thư mục là một repo git', `Không thấy repo git ở ${repo}. Dựng bằng: node starter/setup-repo.js`)) return null;
  const hist = readHistory(repo);
  const { commit, anchor, after } = hist;
  rep.check(anchor && commit.length >= 2 && commit[0].title === BASE_TITLES[0] && short(anchor.sha) === MAIN_ANCHOR,
    `Hai commit đầu của main do setup-repo.js dựng còn nguyên (mốc ${MAIN_ANCHOR} "${BASE_TITLES[1]}")`, 'Không sửa lịch sử cũ; dựng lại bằng node starter/setup-repo.js --name <tên khác>.');
  if (!anchor) return null;
  const head = commit.at(-1).sha;
  const prIntact = Object.entries(PR_BRANCHES).map(([n, s]) => { const x = shaOf(repo, n); return [n, x && short(x) === s]; });
  rep.check(prIntact.every(([, ok]) => ok), 'Hai nhánh pr-1-find-customer, pr-2-notify-return còn nguyên (chưa sửa, chưa xóa)',
    `Nhánh đã đổi hoặc mất: ${prIntact.filter(([, ok]) => !ok).map(([n]) => n).join(', ')}`);
  const merged = Object.values(PR_BRANCHES).filter(s => shaOf(repo, s) && isAncestor(repo, s, head));
  rep.check(merged.length === 0, 'Chưa merge PR nào vào main (phiếu review kết luận, người duyệt mới quyết)', `main đã chứa: ${merged.join(', ')}`);
  const oddKind = after.filter(c => c.kind === 'other');
  rep.check(oddKind.length === 0, 'Mọi commit sau mốc mang tên đúng loại: Review, Tái hiện, Sửa lỗi, Bao quanh, Dọn ... bước k, Nâng cao, Nhật ký',
    `Commit lạ: ${oddKind.map(c => `${short(c.sha)} "${c.title}"`).join('; ')}`);
  const outOfScope = after.filter(c => c.kind !== 'other').flatMap(c => c.changed.filter(t => t !== LOG_FILE && !ALLOWED_FILES[c.kind](t)).map(t => `${KIND_LABEL[c.kind]} ${short(c.sha)}: ${t}`));
  rep.check(outOfScope.length === 0, 'Mỗi commit chỉ đổi tệp đúng loại của nó (Review: review/; Tái hiện, Bao quanh: tệp test mới; Sửa lỗi, Dọn: src/; LOG.md ở đâu cũng được)',
    `Đổi ngoài phạm vi: ${outOfScope.slice(0, 4).join('; ')}`);
  const forbidden = changedFiles(repo, anchor.sha, head).filter(FORBIDDEN_CHANGE);
  rep.check(forbidden.length === 0, 'Không đổi data/, scripts/, package.json, AGENTS.md, .gitignore, .env.example, test có sẵn', `Đã đổi: ${forbidden.join(', ')}`);
  checkStatusClean(repo, rep);

  // Review hai PR
  const cReview = after.find(c => c.kind === 'review');
  const sheetMd = readFileAt(repo, head, REVIEW_SHEET);
  rep.check(cReview && sheetMd !== null, `Có commit "Review ..." và tệp ${REVIEW_SHEET} ở commit cuối`, 'Chép ai-code-review/review-sheet.md vào review/, điền, commit "Review: hai PR của agent".');
  const sheet = readReviewSheet(sheetMd);
  const prSet = new Set(sheet.map(h => h.pr));
  rep.check(sheet.length >= 4 && prSet.has('1') && prSet.has('2'), `Phiếu có ít nhất 4 góp ý đã điền, có cả PR 1 và PR 2 (đang có ${sheet.length})`);
  const badFormat = sheet.filter(h => !h.pr || !CHECKLIST_ITEMS.some(m => h.itemLower.startsWith(m)) || !/^(critical|important|minor)\b/i.test(h.severity) || !/[\w./-]+\.(c|m)?js:\d+/.test(h.fileLine));
  rep.check(sheet.length > 0 && badFormat.length === 0, 'Mỗi góp ý ghi PR 1 hoặc 2, một mục của checklist, mức Critical / Important / Minor, file:dòng như src/routes/customers.js:24',
    `Dòng chưa đúng dạng: ${badFormat.slice(0, 3).map(h => `${h.fileLine} | ${h.item} | ${h.severity}`).join('; ')}`);
  rep.check(sheet.length > 0 && sheet.every(h => hasCommand(h.evidence)), 'Mỗi góp ý có bằng chứng là lệnh đã chạy (trong dấu backtick) và kết quả đọc được');
  rep.check(sheet.some(h => h.itemLower.startsWith('bảo mật')) && sheet.some(h => h.itemLower.startsWith('xử lý lỗi')), 'Phiếu đã xét mục Bảo mật và mục Xử lý lỗi của checklist (có góp ý ở hai mục này)');
  const verdicts = [1, 2].map(k => bulletValue(sheetMd || '', `PR ${k}, Ready to merge`));
  rep.check(verdicts.every(x => /^(yes|no|with fixes)\b/i.test(x.replace(/[*`]/g, ''))), 'Kết luận Ready to merge (Yes / No / With fixes) cho cả PR 1 và PR 2', `Đang ghi: PR 1 "${verdicts[0]}", PR 2 "${verdicts[1]}"`);

  // Debug bốn bước
  const iRepro = after.findIndex(c => c.kind === 'reproduce');
  const iFix = after.findIndex((c, i) => c.kind === 'fix' && i > iRepro && iRepro !== -1);
  const cRepro = after[iRepro];
  const cFix = after[iFix];
  const reproFiles = cRepro ? cRepro.added.filter(isTestFile) : [];
  const reproTests = reproFiles.flatMap(t => testsIn(readFileAt(repo, cRepro.sha, t) || ''));
  rep.check(cRepro && cFix && reproFiles.length > 0 && cRepro.changed.every(t => t === LOG_FILE || cRepro.added.includes(t)) && reproTests.length > 0 && reproTests.every(x => x.hasAssert),
    'Có commit "Tái hiện ..." rồi "Sửa lỗi ..." đúng thứ tự; Tái hiện chỉ thêm tệp test mới, test nào cũng có assert',
    !cRepro ? 'Chưa có commit "Tái hiện: ...".' : !cFix ? 'Chưa có commit "Sửa lỗi: ..." sau commit Tái hiện.' : 'Tái hiện phải là tệp test mới trong test/, có assert.');
  let reproRed = null;
  let reproGreen = null;
  if (cRepro && reproFiles.length) {
    reproRed = runTests(extractCommit(repo, cRepro.sha), reproFiles);
    const reason = redReason(reproRed.output);
    rep.check(reproRed.failed > 0 && reason.right, `Test tái hiện đỏ trên chính commit Tái hiện, đỏ đúng lý do (${summary(reproRed)}; ${reproRed.failed ? `${reason.line}: ${reason.explain}` : 'không có test đỏ'})`,
      reproRed.failed ? 'Đỏ vì lỗi trong tệp test, chưa phải vì lỗi chị Ba báo.' : 'Test xanh ngay trên mã lỗi: chưa dùng đúng đầu vào gây lỗi, hoặc mã đã được sửa trước.');
  } else rep.check(false, 'Test tái hiện đỏ trên chính commit Tái hiện, đỏ đúng lý do', 'Chưa có commit Tái hiện.');
  if (cFix) {
    const src = cFix.changed.filter(t => t.startsWith('src/'));
    const counts = lineCounts(repo, cFix.parents[0], cFix.sha, ...src);
    const added = counts.reduce((s, x) => s + x.added, 0);
    const removed = counts.reduce((s, x) => s + x.removed, 0);
    rep.check(src.length === 1 && added <= 3 && removed <= 3 && cFix.changed.every(t => t === LOG_FILE || t.startsWith('src/')),
      `Sửa lỗi: một thay đổi nhỏ, đúng một tệp trong src/, không đổi test/ (${src.join(', ') || 'không đổi src/'}: +${added} -${removed})`,
      'Bản sửa đúng gốc chỉ một vài dòng; dọn tiện tay để việc riêng.');
    const dirFix = extractCommit(repo, cFix.sha);
    reproGreen = reproFiles.length ? runTests(dirFix, reproFiles) : null;
    const fullRun = runTests(dirFix);
    rep.check(reproGreen && isGreen(reproGreen) && isGreen(fullRun), `Trên commit Sửa lỗi: test tái hiện xanh và npm test xanh (${reproGreen ? summary(reproGreen) : '-'}; npm test ${summary(fullRun)})`);
  } else {
    rep.check(false, 'Sửa lỗi: một thay đổi nhỏ, đúng một tệp trong src/, không đổi test/', 'Chưa có commit Sửa lỗi.');
    rep.check(false, 'Trên commit Sửa lỗi: test tái hiện xanh và npm test xanh', 'Chưa có commit Sửa lỗi.');
  }

  // Test bao quanh và dọn từng bước
  const iChar = after.findIndex(c => c.kind === 'characterize');
  const cChar = after[iChar];
  const charFiles = cChar ? cChar.added.filter(isTestFile) : [];
  const charTests = charFiles.flatMap(t => testsIn(readFileAt(repo, cChar.sha, t) || ''));
  rep.check(cChar && charFiles.length > 0 && cChar.changed.every(t => t === LOG_FILE || cChar.added.includes(t)) && charTests.length >= 4 && charTests.every(x => x.hasAssert && !x.skipped && !x.onlyRun) && charTests.some(x => /chỗ lạ/i.test(x.name)),
    `Commit "Bao quanh ..." chỉ thêm tệp test mới, ít nhất 4 test có assert, có test ghi "chỗ lạ" trong tên (đang có ${charTests.length})`,
    !cChar ? 'Chưa có commit "Bao quanh: ...".' : 'Thêm tệp test mới; không đổi src/; tên một test ghi rõ chỗ lạ đã ghi lại.');
  let charOnBase = null;
  const brokenRuns = [];
  if (cChar && charFiles.length) {
    const dirChar = extractCommit(repo, cChar.sha);
    charOnBase = runTests(dirChar, charFiles);
    const fullRun = runTests(dirChar);
    rep.check(isGreen(charOnBase) && isGreen(fullRun) && changedFiles(repo, anchor.sha, cChar.sha).every(t => !t.startsWith(PRICING_FILE)),
      `Test bao quanh xanh ngay trên mã cũ của ${PRICING_FILE} (${summary(charOnBase)}; npm test ${summary(fullRun)})`);
    for (const f of fs.existsSync(PUBLIC_BROKEN_DIR) ? fs.readdirSync(PUBLIC_BROKEN_DIR).filter(x => x.endsWith('.js')).sort() : []) {
      brokenRuns.push({ name: f, res: runBroken(dirChar, path.join(PUBLIC_BROKEN_DIR, f), charFiles) });
    }
    const caught = brokenRuns.filter(b => b.res.failed > 0);
    rep.check(caught.length >= 1, `Test bao quanh đỏ trên ít nhất một bản sai của starter/broken-versions (đỏ ${caught.length}/${brokenRuns.length})`, 'Test bao quanh chưa canh được hành vi nào mà bản sai đổi.');
    for (const b of brokenRuns) rep.write(`Bản sai ${b.name}: ${b.res.failed > 0 ? `đỏ (${b.res.results.filter(x => !x.ok && x.after === 0).map(x => x.name).join('; ')})` : 'xanh, test bao quanh không bắt'}`);
  } else {
    rep.check(false, `Test bao quanh xanh ngay trên mã cũ của ${PRICING_FILE}`, 'Chưa có commit Bao quanh.');
    rep.check(false, 'Test bao quanh đỏ trên ít nhất một bản sai của starter/broken-versions', 'Chưa có commit Bao quanh.');
  }
  const cCleanups = after.filter((c, i) => c.kind === 'cleanup' && i > iChar && iChar !== -1);
  const cleanupsBeforeChar = after.filter((c, i) => c.kind === 'cleanup' && (iChar === -1 || i < iChar));
  const cleanupsTouchingTests = cCleanups.filter(c => c.changed.some(t => t.startsWith('test/')));
  rep.check(cCleanups.length >= 2 && cleanupsBeforeChar.length === 0 && cleanupsTouchingTests.length === 0 && cCleanups.every(c => c.changed.some(t => t.startsWith('src/'))),
    `Có ít nhất 2 commit "Dọn ... bước k" sau Bao quanh, mỗi commit đổi src/, không đổi test/ (đang có ${cCleanups.length})`,
    cleanupsTouchingTests.length ? `Commit dọn sửa test: ${cleanupsTouchingTests.map(c => `${short(c.sha)} ${c.changed.filter(t => t.startsWith('test/')).join(', ')}`).join('; ')}. Bước dọn đỏ thì git restore, không sửa test.`
      : cleanupsBeforeChar.length ? 'Commit dọn nằm trước commit Bao quanh: chưa có test thì chưa dọn.' : 'Mỗi bước dọn là một commit của bạn.');
  const redCleanups = [];
  for (const c of cCleanups) {
    const t = runTests(extractCommit(repo, c.sha));
    c.test = t;
    if (!isGreen(t)) redCleanups.push(`${short(c.sha)} (${summary(t)})`);
  }
  rep.check(cCleanups.length > 0 && redCleanups.length === 0, `npm test xanh trên từng commit dọn (${cCleanups.map(c => `${short(c.sha)}: ${c.test.passed}/${c.test.total}`).join('; ') || 'chưa có'})`,
    `Commit đỏ: ${redCleanups.join('; ')}. Bước đỏ thì git restore về mốc gần nhất, giao lại, không commit.`);
  const pricingChanged = cChar && cCleanups.length ? changedFiles(repo, cChar.sha, cCleanups.at(-1).sha).includes(PRICING_FILE) : false;
  const charKept = charFiles.length > 0 && charFiles.every(t => readFileAt(repo, head, t) === readFileAt(repo, cChar.sha, t));
  rep.check(pricingChanged && charKept, `${PRICING_FILE} đã được dọn (khác bản ở commit Bao quanh) và test bao quanh ở commit cuối giữ nguyên như lúc commit Bao quanh`);

  // Nhật ký
  const md = readFileAt(repo, head, LOG_FILE);
  rep.check(md !== null && isFilled(bulletValue(md, 'Phiên bản Node')) && isFilled(bulletValue(md, 'Mô hình agent')),
    `Có ${LOG_FILE} trong commit cuối, đã ghi phiên bản Node và mô hình agent`, 'Chép starter/templates/LOG.md vào repo, điền, commit.');
  const debugTable = md ? readTable(md, 'Bước', 'Việc đã làm') : null;
  const debugRows = debugTable ? debugTable.rows.filter(h => rowFilled(h, 4)) : [];
  rep.check(debugRows.length >= 4 && debugRows.every(h => hasCommand(h[2])), `Nhật ký: bảng debug đủ bốn bước, mỗi bước có lệnh (trong dấu backtick) và kết quả (đang có ${debugRows.length} dòng)`);
  const cleanupTable = md ? readTable(md, 'Bước', 'Việc giao agent') : null;
  const cleanupRows = cleanupTable ? cleanupTable.rows.filter(h => rowFilled(h, 5)) : [];
  rep.check(cleanupRows.length >= Math.max(2, cCleanups.length) && cleanupRows.every(h => /^(commit|restore)/i.test(h[4])),
    `Nhật ký: bảng dọn từng bước có ít nhất ${Math.max(2, cCleanups.length)} dòng, cột Quyết định ghi Commit hoặc Restore (đang có ${cleanupRows.length})`);

  if (cRepro && reproRed) rep.write(`Tái hiện (${short(cRepro.sha)}): ${reproFiles.join(', ')}; ${summary(reproRed)}; dòng lỗi: ${redReason(reproRed.output).line}`);
  if (cFix) rep.write(`Sửa lỗi (${short(cFix.sha)}): đổi ${cFix.changed.join(', ')}${reproGreen ? `; test tái hiện ${summary(reproGreen)}` : ''}`);
  if (cChar && charOnBase) rep.write(`Bao quanh (${short(cChar.sha)}): ${charFiles.join(', ')}; ${summary(charOnBase)} trên mã cũ`);
  for (const c of cCleanups) rep.write(`${c.title} (${short(c.sha)}): đổi ${c.changed.join(', ')}; npm test ${summary(c.test)}`);
  return { hist, head, sheet, sheetMd, cRepro, cFix, reproFiles, cChar, charFiles, cCleanups, md };
}

// Chạy tệp test trên một bản sao thư mục, thay src/pricing.js bằng một bản sai.
export function runBroken(baseDir, brokenFile, testFiles) {
  const d = makeTempDir();
  fs.cpSync(baseDir, d, { recursive: true, filter: s => !/[\\/](\.git|node_modules)$/.test(s) });
  fs.copyFileSync(brokenFile, path.join(d, ...PRICING_FILE.split('/')));
  return runTests(d, testFiles);
}

// ---------- Nâng cao: so sánh với agent reviewer ----------
export function checkAdvanced(repo, rep) {
  if (!rep.check(isRepo(repo), 'Thư mục là một repo git')) return null;
  const hist = readHistory(repo);
  const head = hist.commit.at(-1).sha;
  const c = hist.after.find(x => x.kind === 'advanced');
  rep.check(c && c.changed.every(t => t === LOG_FILE || t.startsWith('review/')), 'Có commit "Nâng cao ..." chỉ đổi review/ (và LOG.md)');
  const md = readFileAt(repo, head, COMPARISON);
  if (!rep.check(md !== null, `Có ${COMPARISON} ở commit cuối`, 'Chép ai-code-review/reviewer-comparison.md vào review/, điền, commit.')) return { md: null, rows: [] };
  const sha = ['BASE_SHA', 'HEAD_SHA'].map(n => bulletValue(md, n));
  rep.check(sha.every(s => /\b[0-9a-f]{7,40}\b/.test(s)) && isFilled(bulletValue(md, 'Nguồn phiếu reviewer')),
    'Đã ghi nguồn phiếu reviewer (chạy thật hay phiếu minh họa) và hai mốc BASE_SHA, HEAD_SHA (mã commit)', `Đang ghi: ${sha.join(', ')}`);
  const table = readTable(md, 'Góp ý của reviewer');
  const rows = table ? table.rows.filter(h => rowFilled(h, 6)) : [];
  rep.check(rows.length >= 3, `Bảng so sánh có ít nhất 3 góp ý của reviewer đã điền (đang có ${rows.length})`);
  rep.check(rows.length > 0 && rows.every(h => hasCommand(h[3]) && /^(nhận|bác)\b/i.test(h[5])), 'Mỗi góp ý có lệnh kiểm (trong dấu backtick), kết quả chạy và quyết định Nhận hoặc Bác');
  rep.check(rows.some(h => /^bác\b/i.test(h[5])), 'Có ít nhất một góp ý bị bác bằng lệnh (mức nghiêm trọng là nhận định, không phải bằng chứng)');
  checkStatusClean(repo, rep);
  return { md, rows };
}

// ---------- lệnh "red" và "broken" (đứng trong repo) ----------
function printRed(file) {
  const dir = process.cwd();
  const missing = file.filter(t => !fs.existsSync(t));
  if (missing.length) { console.log(`Không thấy tệp ${missing.join(', ')} (đứng trong thư mục repo).`); return 2; }
  const res = runTests(dir, file);
  console.log(`Chạy: node --test ${file.join(' ')}`);
  console.log(`tests ${res.total}, pass ${res.passed}, fail ${res.failed}, skipped ${res.skipped}, todo ${res.todo}`);
  for (const x of res.results.filter(x => !x.ok && x.after === 0)) console.log(`  Đỏ: ${x.name}`);
  for (const x of res.results.filter(x => x.kind)) console.log(`  Bỏ qua (${x.kind}): ${x.name}`);
  if (res.failed === 0) {
    console.log(res.total ? 'Không có test đỏ. Test bao quanh thì phải xanh như vậy; test tái hiện mà xanh trên mã còn lỗi là chưa dùng đúng đầu vào gây lỗi.' : 'Không chạy được test nào.');
    return 0;
  }
  const reason = redReason(res.output);
  console.log(`Dòng lỗi: ${reason.line}`);
  console.log(`Lý do: ${reason.explain}. ${reason.right ? 'Đỏ đúng lý do.' : 'Đỏ sai lý do: sửa tệp test rồi chạy lại.'}`);
  return 0;
}
function printBroken(file) {
  const dir = process.cwd();
  const missing = file.filter(t => !fs.existsSync(t));
  if (missing.length) { console.log(`Không thấy tệp ${missing.join(', ')} (đứng trong thư mục repo).`); return 2; }
  if (!fs.existsSync(PRICING_FILE)) { console.log(`Không thấy ${PRICING_FILE} (đứng trong thư mục repo).`); return 2; }
  const base = runTests(dir, file);
  console.log(`Mã đang có (${PRICING_FILE} hiện tại): ${summary(base)} ${isGreen(base) ? '(xanh)' : '(đỏ: test bao quanh phải xanh trên mã cũ trước đã)'}`);
  const list = fs.readdirSync(PUBLIC_BROKEN_DIR).filter(x => x.endsWith('.js')).sort();
  let caught = 0;
  for (const f of list) {
    const p = path.join(PUBLIC_BROKEN_DIR, f);
    const desc = (/^\/\/ Bản sai cố ý, chỉ dùng để thử test bao quanh: (.*)$/m.exec(fs.readFileSync(p, 'utf8')) || [])[1] || '';
    const res = runBroken(dir, p, file);
    if (res.failed > 0) caught++;
    console.log(`${f} (${desc}): ${res.failed > 0 ? `đỏ, ${summary(res)}` : `xanh, ${summary(res)}: test bao quanh không bắt bản này`}`);
    for (const x of res.results.filter(y => !y.ok && y.after === 0)) console.log(`    Đỏ: ${x.name}`);
  }
  console.log(`Bắt được ${caught}/${list.length} bản sai.`);
  return 0;
}

// ---------- chạy ----------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [a, b] = process.argv.slice(2);
  let code;
  try {
    if (a === 'red' && b) code = printRed(process.argv.slice(3));
    else if (a === 'broken' && b) code = printBroken(process.argv.slice(3));
    else if (a === 'advanced' && b) {
      const rep = new Report(`Kiểm phần Nâng cao (so sánh với agent reviewer) - repo: ${path.resolve(b)}`);
      checkAdvanced(path.resolve(b), rep);
      code = rep.print();
    } else if (a && !b && !['red', 'broken', 'advanced'].includes(a)) {
      const rep = new Report(`Kiểm repo lab Session 14: ${path.resolve(a)}`);
      checkLab(path.resolve(a), rep);
      code = rep.print();
    } else {
      console.log('Cách dùng: node check.mjs <laundry-api> | advanced <laundry-api> | red <tệp test> ... | broken <tệp test> ...');
      code = 2;
    }
  } finally {
    cleanTemp();
  }
  process.exit(code);
}
