// Tự kiểm Bài 4 (test bao quanh src/pricing.js) trên repo laundry-api và tệp characterize-notes.md.
// Dùng (đứng trong thư mục ex4):  node check-exercise.mjs laundry-api
// Công cụ lấy commit "Bao quanh" ra thư mục tạm, chạy test của bạn trên mã cũ và trên ba bản sai trong starter/broken-versions.
// Giảng viên còn chạy test của bạn trên các bản sai khác không phát ra.
import fs from 'node:fs';
import path from 'node:path';
import {
  Report, isRepo, readHistory, BASE_TITLES, MAIN_ANCHOR, PUBLIC_BROKEN_DIR, readFileAt, isTestFile, testsIn, extractCommit,
  runTests, runBroken, summary, isGreen, changedFiles, git, cleanTemp, readTable, rowFilled, hasCommand, bulletValue, isFilled, normalize,
} from './check.mjs';

const repo = path.resolve(process.argv[2] || 'laundry-api');
const notesFile = path.join(path.dirname(repo), 'characterize-notes.md');
const short = s => s.slice(0, 7);
const rep = new Report(`Tự kiểm Bài 4 (test bao quanh src/pricing.js): ${repo}`);

function run() {
  if (!rep.check(isRepo(repo), 'Thư mục là một repo git', `Không thấy repo ở ${repo}. Dựng bằng: node starter/setup-repo.js`)) return;
  const { commit, anchor, after } = readHistory(repo);
  rep.check(anchor && commit[0].title === BASE_TITLES[0] && short(anchor.sha) === MAIN_ANCHOR,
    `Hai commit đầu của main còn nguyên (mốc ${MAIN_ANCHOR})`, 'Không sửa lịch sử cũ; dựng lại bằng node starter/setup-repo.js --name <tên khác>.');
  if (!anchor) return;
  const head = commit.at(-1).sha;
  const odd = after.filter(c => c.kind !== 'characterize');
  rep.check(odd.length === 0, 'Sau mốc chỉ có commit "Bao quanh: ..."', `Commit lạ: ${odd.map(c => `${short(c.sha)} "${c.title}"`).join('; ')}`);
  const touched = changedFiles(repo, anchor.sha, head).filter(t => !isTestFile(t));
  rep.check(touched.length === 0, 'Không đổi tệp nào ngoài tệp test mới (src/pricing.js, README, test có sẵn giữ nguyên)', `Đã đổi: ${touched.join(', ')}. Thấy chỗ lạ thì ghi lại, không sửa mã.`);
  const st = git(repo, ['status', '--porcelain']).trim();
  rep.check(st === '', '`git status` sạch, mọi thay đổi đã commit', `Còn: ${st.split('\n').slice(0, 4).join('; ')}`);

  const cChar = after.find(c => c.kind === 'characterize');
  const files = cChar ? cChar.added.filter(isTestFile) : [];
  const tests = files.flatMap(t => testsIn(readFileAt(repo, cChar.sha, t) || ''));
  rep.check(cChar && files.length > 0 && cChar.changed.every(t => cChar.added.includes(t)) && tests.length >= 4 && tests.every(x => x.hasAssert && !x.skipped && !x.onlyRun),
    `Commit "Bao quanh ..." chỉ thêm tệp test mới, ít nhất 4 test, test nào cũng có assert, không skip (đang có ${tests.length})`,
    !cChar ? 'Chưa có commit "Bao quanh: ...".' : '');
  rep.check(tests.some(x => /chỗ lạ/i.test(x.name)), 'Có test ghi "chỗ lạ" trong tên (hành vi khác README, ghi lại, chưa sửa)');
  if (cChar && files.length) {
    const dir = extractCommit(repo, cChar.sha);
    const base = runTests(dir, files);
    const all = runTests(dir);
    rep.check(isGreen(base) && isGreen(all), `Test bao quanh xanh ngay trên mã cũ (${summary(base)}; npm test ${summary(all)})`,
      base.failed ? `Đỏ: ${base.results.filter(x => !x.ok && x.after === 0).map(x => x.name).join('; ')}. Chép kết quả từ đầu ra thật của mã, không theo README.` : '');
    const broken = fs.readdirSync(PUBLIC_BROKEN_DIR).filter(x => x.endsWith('.js')).sort().map(f => ({ f, r: runBroken(dir, path.join(PUBLIC_BROKEN_DIR, f), files) }));
    const caught = broken.filter(b => b.r.failed > 0);
    rep.check(caught.length >= 1, `Test bao quanh đỏ trên ít nhất một bản sai của starter/broken-versions (đỏ ${caught.length}/${broken.length})`, 'Thêm test canh điều mà bản sai đổi, rồi chạy lại.');
    rep.check(caught.length === broken.length, `Bắt được cả ${broken.length} bản sai công khai (đang bắt ${caught.length})`, `Còn xanh: ${broken.filter(b => !b.r.failed).map(b => b.f).join(', ')}`);
    for (const b of broken) rep.write(`${b.f}: ${b.r.failed > 0 ? `đỏ (${summary(b.r)})` : 'xanh, test chưa bắt'}`);
  } else {
    rep.check(false, 'Test bao quanh xanh ngay trên mã cũ', 'Chưa có commit Bao quanh.');
    rep.check(false, 'Test bao quanh đỏ trên ít nhất một bản sai', 'Chưa có commit Bao quanh.');
    rep.check(false, 'Bắt được cả 3 bản sai công khai', 'Chưa có commit Bao quanh.');
  }

  const md = fs.existsSync(notesFile) ? normalize(fs.readFileSync(notesFile, 'utf8')) : null;
  const table = md ? readTable(md, 'Điều trong README') : null;
  const rows = table ? table.rows.filter(h => rowFilled(h, 4)) : [];
  rep.check(rows.length >= 3 && rows.every(h => hasCommand(h[1]) && /^(khớp|chỗ lạ)/i.test(h[3].replace(/[*`]/g, ''))) && rows.some(h => /^chỗ lạ/i.test(h[3].replace(/[*`]/g, ''))),
    `characterize-notes.md: ít nhất 3 điều của README đã thử bằng lệnh, cột cuối Khớp hoặc Chỗ lạ, có ít nhất một Chỗ lạ (đang có ${rows.length})`,
    md === null ? `Không thấy ${notesFile}.` : '');
  rep.check(md && ['Tệp test bao quanh', 'Chỗ lạ đã ghi lại', 'Kết quả lệnh broken'].every(n => isFilled(bulletValue(md, n))), 'characterize-notes.md: ba dòng mục Kết quả đã điền');
}

try { run(); } finally { cleanTemp(); }
process.exit(rep.print());
