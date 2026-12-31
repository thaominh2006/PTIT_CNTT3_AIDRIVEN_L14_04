// Dựng repo laundry-api cho Bài 4 BTVN Session 14. Đứng ở thư mục của bài (thư mục chứa starter) rồi gõ:
//
//   node starter/setup-repo.js                         dựng laundry-api
//   node starter/setup-repo.js --name laundry-api-2     dựng thêm một repo khác tên (làm lại khi lỡ hỏng)
//
// Repo có nhánh main hai commit: mã cũ của tiệm năm 2025; nhóm nhận bảo trì, thêm AGENTS.md và test hiện có.
// Tác giả và ngày cố định nên mã commit giống nhau trên mọi máy. Không sửa tệp này.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const MODE = 'main'; // main: hai commit của main; full: thêm hai nhánh PR; characterized: thêm commit test bao quanh
const STARTER = __dirname;
const BASE_DIR = path.join(STARTER, 'laundry-api-base');
const PR = path.join(STARTER, 'pr');
const CHARACTERIZATION = path.join(STARTER, 'characterization', 'pricing-characterization.test.js');
const cliArgs = process.argv.slice(2);
const name = cliArgs[0] === '--name' && cliArgs[1] ? cliArgs[1] : 'laundry-api';
const dest = path.resolve(path.dirname(STARTER), name);

const PEOPLE = { 'Tùng': 'tung@example.com', Linh: 'linh@example.com', 'Bình': 'binh@example.com', 'Hà': 'ha@example.com' };
function git(args, person, date) {
  const env = { ...process.env };
  if (person) {
    Object.assign(env, {
      GIT_AUTHOR_NAME: person, GIT_AUTHOR_EMAIL: PEOPLE[person], GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_NAME: person, GIT_COMMITTER_EMAIL: PEOPLE[person], GIT_COMMITTER_DATE: date,
    });
  }
  return execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.quotepath=false', ...args], {
    cwd: dest, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
}
// Chép cây thư mục; skipped(đường dẫn tương đối) trả true thì không chép.
function copyTree(source, target, skipped = () => false, relPath = '') {
  for (const item of fs.readdirSync(source, { withFileTypes: true })) {
    const rel = relPath ? `${relPath}/${item.name}` : item.name;
    if (skipped(rel)) continue;
    const a = path.join(source, item.name);
    const b = path.join(target, item.name);
    if (item.isDirectory()) {
      fs.mkdirSync(b, { recursive: true });
      copyTree(a, b, skipped, rel);
    } else fs.copyFileSync(a, b);
  }
}
function commit(title, person, date) {
  git(['add', '-A']);
  git(['commit', '-q', '-m', title], person, date);
}

if (fs.existsSync(dest)) {
  console.log(`Đã có ${dest}. Muốn dựng lại từ đầu thì đổi tên thư mục đó, hoặc dùng --name <tên khác>.`);
  process.exit(1);
}
fs.mkdirSync(dest, { recursive: true });
git(['init', '-q', '-b', 'main']);
git(['config', 'core.autocrlf', 'false']);
git(['config', 'core.quotepath', 'false']);

// main: mã cũ (chưa có AGENTS.md, chưa có test), rồi nhóm nhận bảo trì.
copyTree(BASE_DIR, dest, rel => rel === 'AGENTS.md' || rel === 'test');
commit('Mã cũ của tiệm giặt ủi (bàn giao 2025)', 'Tùng', '2025-06-10T17:00:00+07:00');
copyTree(BASE_DIR, dest);
commit('Nhóm nhận bảo trì: AGENTS.md và test hiện có', 'Linh', '2026-12-14T09:00:00+07:00');

if (MODE === 'full') {
  // Hai nhánh PR, mỗi nhánh một commit tách từ main.
  for (const [branch, title, date] of [
    ['pr-1-find-customer', 'PR 1: tìm khách theo tên hoặc số điện thoại (agent viết)', '2026-12-18T10:00:00+07:00'],
    ['pr-2-notify-return', 'PR 2: nhắn tin báo khách khi trả đồ (agent viết)', '2026-12-18T15:00:00+07:00'],
  ]) {
    git(['switch', '-q', '-c', branch, 'main']);
    copyTree(path.join(PR, branch), dest);
    commit(title, 'Bình', date);
  }
  git(['switch', '-q', 'main']);
}
if (MODE === 'characterized') {
  // Hà đã viết test bao quanh src/pricing.js và commit lên main.
  fs.copyFileSync(CHARACTERIZATION, path.join(dest, 'test', 'pricing-characterization.test.js'));
  commit('Bao quanh: test bao quanh pricing.js (Hà viết sẵn)', 'Hà', '2026-12-21T08:30:00+07:00');
}

console.log(`Đã dựng repo ${dest}`);
console.log(git(['log', '--oneline', '--all']).trim());
console.log(git(['branch']).trimEnd());

// Chạy thử bộ test của nhóm để biết repo chạy được trên máy này.
const t = spawnSync(process.execPath, ['--test', '--test-reporter=tap'], { cwd: dest, encoding: 'utf8' });
const m = /# tests (\d+)[\s\S]*?# pass (\d+)/.exec(t.stdout || '');
console.log(`Test trên main: ${m ? `${m[2]}/${m[1]} qua` : 'không chạy được'}.`);
