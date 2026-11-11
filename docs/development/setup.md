# Hướng dẫn phát triển và deploy

<a id="runtime-and-installation"></a>

## Cài Node và pnpm

Dự án dùng **Node 24.19.0** theo `.node-version` và **pnpm 11.22.0** theo
`package.json#packageManager`. Giữ một file phiên bản Node và một pnpm lockfile;
không tạo thêm `package-lock.json` hoặc `yarn.lock`.

Chấp nhận lời mời cộng tác GitHub của trưởng nhóm trước khi clone repo private.
Quyền GitHub và quyền Cloudflare là hai quyền riêng.

```bash
git clone https://github.com/nrin31266/edge-event-platform.git
cd edge-event-platform
```

**1. Chọn đúng Node bằng nvm.** Nếu chưa có nvm, cài theo
[hướng dẫn chính thức](https://github.com/nvm-sh/nvm#installing-and-updating),
mở lại terminal rồi chạy trong thư mục dự án:

```bash
nvm install "$(cat .node-version)"
nvm use "$(cat .node-version)"
node --version
```

Kết quả cần là `v24.19.0`. nvm không tự đọc `.node-version`, nên truyền phiên bản
từ file vào lệnh như trên; không cần tạo thêm `.nvmrc`.
Chạy lại `nvm use "$(cat .node-version)"` khi mở terminal mới để làm việc với repo.

**2. Bật pnpm.** Nếu Node trên máy có Corepack:

```bash
corepack enable pnpm
pnpm --version
```

Corepack đọc `packageManager` trong repo để chọn pnpm **11.22.0**.
Lần đầu có thể cần mạng để tải phiên bản đó. Nếu báo `corepack: command not found`,
cài đúng pnpm bằng npm rồi kiểm tra lại:

```bash
npm install --global pnpm@11.22.0
pnpm --version
```

Chỉ cần một trong hai cách trên. Nếu `pnpm --version` đã đúng thì bỏ qua bước này.
`corepack use pnpm@...` dùng để đổi phiên bản khai báo cho dự án; repo đã khai báo
sẵn nên không cần chạy lại. Nếu báo lỗi quyền khi cài global, dùng Node do trình
quản lý phiên bản của người dùng cài và kiểm tra `PATH` trước khi thử lại.

**3. Cài dependency và cấu hình local.**

```bash
pnpm install --frozen-lockfile
cp .dev.vars.example .dev.vars
```

Chỉ copy `.dev.vars` lần đầu; giữ file và giá trị hiện có nếu đã cấu hình.
Sửa giá trị theo [hướng dẫn biến môi trường](#environment-and-secrets), rồi chạy:

```bash
pnpm check
pnpm db:migrate:local
pnpm dev
```

Local không cần đăng nhập Cloudflare. Mở URL Vite in ra, thường là
[localhost:5173](http://localhost:5173). `/events` hiển thị sự kiện đã publish;
`/api/` là health endpoint và `/api/docs` là Swagger UI.
Database đã migrate nhưng chưa có sự kiện sẽ hiển thị danh sách trống.
Nếu chưa có bảng `events`, API sẽ báo lỗi. Muốn có dữ liệu mẫu và tài khoản demo,
xem [demo local](#local-demo-accounts).

**Nếu pnpm không cho chạy script cài dependency:** phân biệt với lỗi chưa cài pnpm.
`ERR_PNPM_IGNORED_BUILDS` là yêu cầu duyệt build script của dependency.
Repo đã có `allowBuilds` cho `esbuild` và `workerd` trong `pnpm-workspace.yaml`.
Nếu lỗi vẫn xuất hiện, kiểm tra đúng pnpm 11.22.0 và file cấu hình này trước.
Khi thêm dependency mới có build script cần thiết, duyệt đúng package bằng:

```bash
pnpm approve-builds
```

Lệnh mở danh sách để chọn và cập nhật chính sách trong `pnpm-workspace.yaml`.
Kiểm tra diff trước khi commit; không duyệt tất cả chỉ để bỏ qua lỗi.
Tham khảo [cài pnpm](https://pnpm.io/installation),
[Corepack](https://github.com/nodejs/corepack#readme) và
[duyệt build script](https://pnpm.io/cli/approve-builds).

Link vé do frontend copy/lưu/mở dùng origin đang mở trong trình duyệt, kể cả địa chỉ
LAN hoặc port 5174. Link trong email vẫn lấy từ `APP_URL`; link đã gửi không tự sửa.
Muốn dùng điện thoại, chọn địa chỉ LAN ổn định và cấu hình URL phù hợp.
`localhost` trên điện thoại trỏ về chính điện thoại.
Xem [đăng nhập qua Wi-Fi](#admin-login-over-local-wi-fi) và
[quy trình smoke test](../testing/strategy.md#local-browser-smoke-procedure).
Không đưa link vé thật vào issue, ảnh chụp hoặc log.

<a id="editor"></a>

## Cấu hình editor

Với VS Code hoặc editor tương thích, cài extension được workspace đề xuất:
`bradlc.vscode-tailwindcss`. Workspace dùng chế độ Tailwind CSS để hiểu cú pháp v4
như `source()`, `@theme` và `@custom-variant`. Nếu editor gạch lỗi các directive này,
cài extension rồi reload cửa sổ editor.

<a id="commands-and-quality-gate"></a>

## Các lệnh thường dùng và quality gate

| Lệnh                    | Chức năng                                     |
| ----------------------- | --------------------------------------------- |
| `pnpm format`           | Áp dụng định dạng Biome                       |
| `pnpm format:check`     | Kiểm tra định dạng, không sửa file            |
| `pnpm lint`             | Kiểm tra lint; warning cũng làm lệnh thất bại |
| `pnpm typecheck`        | Kiểm tra types của frontend, Vite và Worker   |
| `pnpm build`            | Build frontend và Worker; không typecheck     |
| `pnpm check`            | Format, lint, types, tests, build và dry run  |
| `pnpm cf-typegen`       | Tạo lại types cho Worker binding              |
| `pnpm db:prepare:local` | Xóa D1 local, migrate và seed lại             |
| `pnpm test:integration` | Chạy integration test với Worker/D1 local     |
| `pnpm test:tooling`     | Kiểm tra script reset D1 local                |
| `pnpm test:demo`        | Smoke test; cần dev server và dữ liệu demo    |
| `pnpm preview`          | Build và chạy production preview trên máy     |
| `pnpm deploy`           | Deploy bản build gần nhất                     |

TypeScript build mode có thể cập nhật cache trong `node_modules/.tmp`, không xuất
JavaScript của ứng dụng. Cả ba TypeScript project đều giữ strict checks.
Chạy `pnpm check` trước PR lớn; thay đổi nhỏ dùng các kiểm tra phù hợp theo
`AGENTS.md`. `pnpm build` riêng lẻ không thay thế typecheck hoặc quality gate.

Build nằm trong `dist/client/` và `dist/edge_event_platform/`.
Cloudflare Vite plugin tạo cấu hình Wrangler cho bản build.
Chỉ sửa `wrangler.json` nguồn, không sửa cấu hình trong `dist/`.
Giữ compatibility settings hiện có trừ khi có thay đổi riêng đã được kiểm chứng.

Sau khi thêm hoặc đổi tên binding, chạy `pnpm cf-typegen`, xem diff được sinh ra
và chạy `pnpm typecheck`. Không sửa tay types được sinh tự động để né lỗi tooling.
Worker dùng binding D1 tên `DB`; xem schema và migration tại
[tài liệu database](../architecture/database-schema.md).

<a id="biome-compatibility"></a>

## Quy ước Biome

Dự án cố định Biome 2.6.4 thay cho ESLint, dùng hai dấu cách và xuống dòng LF.
Biome hỗ trợ Tailwind v4, comment trong cấu hình JSON của Wrangler/TypeScript,
Markdown và YAML. Formatter bỏ qua dependency, build, trạng thái Wrangler local,
Worker declarations tự sinh, lockfile, skill được vendored và đường dẫn symlink
trùng lặp. Editor dùng `.editorconfig`; không cài formatter thứ hai.

Các ngoại lệ lint có phạm vi cụ thể để giữ contract của UI primitives:

- UI collection, `useSemanticElements`: giữ ARIA, element và ref của component
  đa hình.
- Breadcrumb, `useFocusableInteractive`: link của trang hiện tại bị vô hiệu hóa.
- Label, `noLabelWithoutControl`: nơi gọi truyền `htmlFor`.
- Input group, `useKeyWithClickEvents`: addon focus vào input truy cập được bằng Tab.
- Code block, `noNoninteractiveTabindex`: focus để cuộn nội dung.
- Calendar, `noComponentHookFactories`: giữ adapter DayPicker; xem lại việc remount
  component lồng bên trong khi sử dụng cho tính năng thực tế.
- Chart/slider/code block/highlighter, `noArrayIndexKey`: vị trí không lưu trạng
  thái riêng; xem lại nếu có sắp xếp lại hoặc tương tác.
- Sidebar, `noDocumentCookie`: cookie chỉ lưu tùy chọn không nhạy cảm.

Các rule được khuyến nghị khác vẫn bật, gồm hook dependencies và security.
Assertion của root element dựa trên `index.html`.
UI dùng tên field ổn định làm key cho lỗi và xuất chart CSS dưới dạng text.
Không truyền giá trị không đáng tin vào cấu hình style của chart.
Ngoại lệ lint không chứng minh toàn bộ primitive đã được audit về hành vi hoặc
accessibility; kiểm tra component thực sự được sửa hoặc dùng cho tính năng.

<a id="environment-and-secrets"></a>

## Biến môi trường và secrets

### Hiểu đúng trước khi deploy

Deploy là đưa bản build từ máy lên Cloudflare để ứng dụng chạy trên Internet.
`pnpm dev` chỉ chạy trên máy; sửa file hay push Git chưa làm bản Cloudflare đổi.
CI hiện tại chỉ kiểm tra code, không tự deploy.

<a id="release-flow"></a>

### Luồng CI và phát hành thực tế

```mermaid
flowchart TD
    Source["Git branch / pull request"] --> CI["GitHub Actions<br/>frozen install → pnpm check<br/>format / lint / types / tests / build / dry-run"]
    Source --> Local["Người triển khai: pnpm check local"]
    Local --> Migration["Kiểm tra migration staging<br/>áp dụng nếu có thay đổi cần thiết"]
    Migration --> Build["CLOUDFLARE_ENV=staging pnpm build"]
    Build --> Dry["Dry-run: kiểm tra Worker / DB / URL"]
    Dry --> Deploy["Người có quyền chạy Wrangler deploy staging"]
    Deploy --> Smoke["Hosted smoke / logs / đối chiếu D1"]
    CI --> Review["Review và merge bởi con người"]
    Smoke --> Review
    Review -.-> Approval["ĐỀ XUẤT: phê duyệt release production"]
    Approval -.-> Production["ĐỀ XUẤT: cấu hình và deploy production"]
```

CI chạy trên PR và push `main`; nó không có job deploy hoặc approval environment
của GitHub để phát hành. Deploy staging là thao tác Wrangler riêng, có thể diễn ra
trước merge khi task cho phép để kiểm chứng. Hai nút production và các đường nét
đứt chỉ là đề xuất; production chưa được cấu hình. Push/merge không tự đổi staging.

`wrangler.json`, lockfile, migration SQL và workflow được quản lý cùng source.
Đây là cấu hình dưới version control, chưa phải hệ thống IaC quản lý đầy đủ vòng
đời tài nguyên: D1 hiện có được tham chiếu bằng ID; việc tạo tài nguyên, cấp quyền
và cấp secret vẫn là thao tác riêng. Không có Terraform, pipeline CD, môi trường
test/production hay monitoring stack bổ sung chỉ để khớp sơ đồ tham khảo AWS.

Đổi Worker version không khôi phục dữ liệu D1 hoặc đảo migration. Nếu release có
migration, cần giữ tương thích code/schema và xác định cách phục hồi dữ liệu riêng
trước khi deploy; rollback code không phải rollback database.

Ứng dụng có ba phần cấu hình khác nhau:

| Thành phần     | Nguồn cấu hình  | Áp dụng ở đâu?      |
| -------------- | --------------- | ------------------- |
| URL, tên/ID D1 | `wrangler.json` | Bản build và deploy |
| Secret local   | `.dev.vars`     | Máy phát triển      |
| Secret staging | Cloudflare      | Worker staging      |

**Có đủ biến trong `.dev.vars` không có nghĩa Cloudflare đã có chúng.**
Deploy thông thường không upload file này. `secrets.required` trong Wrangler chỉ
khai báo **tên** cần có, không chứa hoặc tự tạo **giá trị** secret.

Cấu hình hiện tại của dự án:

- **Local:** cấu hình ở cấp ngoài cùng của `wrangler.json`, dùng localhost
  và D1 ID toàn số 0. ID này chỉ là placeholder, không deploy được lên Cloudflare.
- **Staging:** cấu hình trong `env.staging`, Worker `edge-event-platform-staging`,
  dùng D1 thật cùng tên. Đây là môi trường đã được triển khai của nhóm.
- **Production:** chưa được cấu hình.

Nếu cập nhật staging hiện có, dùng [quy trình cập nhật](#cập-nhật-staging-đã-có).
Chỉ đọc [khởi tạo lần đầu](#khởi-tạo-cloudflare-lần-đầu) khi chưa có tài nguyên
hoặc đang chuyển sang tài khoản Cloudflare mới.

### Chạy local

```bash
cp .dev.vars.example .dev.vars
```

Mở `.dev.vars`, đặt `BETTER_AUTH_SECRET` dài ít nhất 32 ký tự và
`INITIAL_ADMIN_BOOTSTRAP_TOKEN` ngẫu nhiên. Giữ đủ bốn tên secret:

- `BETTER_AUTH_SECRET`: khóa bảo vệ phiên đăng nhập.
- `BREVO_API_KEY`: khóa gửi email qua Brevo.
- `BREVO_FROM_EMAIL`: địa chỉ người gửi đã xác minh trong Brevo.
- `INITIAL_ADMIN_BOOTSTRAP_TOKEN`: token tạo tài khoản admin đầu tiên.

Local có thể để trống hai biến Brevo để mô phỏng email.
Muốn gửi thật, xem [thiết lập Brevo](#ticket-email-with-brevo).
Sau khi sửa biến local, khởi động lại `pnpm dev`.

Nếu có `.dev.vars.staging`, file đó thay thế **toàn bộ** `.dev.vars` khi dùng
staging; các khóa thiếu không được lấy bù. Không cần tạo file này để deploy.
`.dev.vars*` và `.env*` đã được Git bỏ qua, trừ các file ví dụ an toàn.
Không đưa secret vào `VITE_*`, code trình duyệt, log hoặc Git.

D1 local và D1 staging là hai kho dữ liệu riêng. Dùng `pnpm db:migrate:local`
để cập nhật schema local mà giữ dữ liệu. `pnpm db:prepare:local` xóa dữ liệu local,
chạy migration rồi thêm dữ liệu demo; không dùng dữ liệu demo đó cho staging.

### Cập nhật staging đã có

Dùng quy trình này khi Worker, D1 và bốn secret đã có trên Cloudflare.
Không cần `.env.staging.secrets.json` hay nhập lại secret mỗi lần deploy.

**1. Kiểm tra code trên máy.**

```bash
pnpm check
```

**2. Nếu có migration mới, kiểm tra rồi áp dụng lên D1 staging.**

```bash
pnpm exec wrangler d1 migrations list edge-event-platform-staging \
  --config wrangler.json --env staging --remote
pnpm exec wrangler d1 migrations apply edge-event-platform-staging \
  --config wrangler.json --env staging --remote
```

Có thể bỏ bước này nếu không thay đổi database. Migration xóa/đổi dữ liệu cần
kế hoạch chuyển đổi tương thích với code đang chạy. Không dùng
`pnpm db:migrate:remote` cho staging: script đó đang trỏ cấu hình D1 placeholder.

**3. Build đúng môi trường, xem thử gói deploy rồi deploy thật.**

```bash
CLOUDFLARE_ENV=staging pnpm build
pnpm run deploy --dry-run
pnpm run deploy
```

Chỉ chạy dòng tiếp theo khi dòng trước thành công. Trước lệnh deploy thật,
kiểm tra output dry run: D1 phải là `edge-event-platform-staging`, hai URL phải
là URL staging, không phải localhost. Dry run kiểm tra gói build; nó không xác
nhận database tồn tại hay secret trên Cloudflare đã đủ.

`CLOUDFLARE_ENV=staging` chọn môi trường **lúc build**. Vite tạo cấu hình trong
`dist/` và Wrangler dùng cấu hình đó khi deploy. Không sửa file trong `dist/`.
`pnpm check` cũng build lại, nên phải chạy **trước** bản build staging này.
Nếu sửa code hoặc `wrangler.json` sau bước build, phải build staging lại.
Đặt `CLOUDFLARE_ENV` chỉ ở lệnh deploy không đổi được môi trường của bản đã build.

**4. Kiểm tra bản vừa triển khai.**

Wrangler in URL và version khi deploy thành công. Mở
[staging](https://edge-event-platform-staging.nrin31266.workers.dev),
kiểm tra `/api/`, `/events` và đăng nhập admin. Nếu thay đổi gửi email,
kiểm tra thêm luồng đăng ký và email thật theo hướng dẫn Brevo.

Cloudflare nhận frontend, Worker và cấu hình binding qua API của Wrangler,
rồi kích hoạt phiên bản mới. Các secret đã lưu được giữ lại và cấp cho Worker.
Deploy code không tự chạy migration, không chép dữ liệu local lên D1,
và không push Git.

Bản cập nhật có xoá sự kiện cần migration `0004_event_soft_delete.sql`.
Chạy migration staging trước khi deploy code mới, theo lệnh migration ở trên.
Migration giữ nguyên các sự kiện và dữ liệu đăng ký hiện có.

<a id="hosted-inspection"></a>

### Xác minh staging và thu bằng chứng an toàn

Các lệnh sau đọc metadata, không deploy hay đọc giá trị secret. Luôn truyền
`--config wrangler.json --env staging` khi kiểm tra remote, kể cả sau khi build
local đã tạo cấu hình redirect trong `dist/`:

```bash
pnpm exec wrangler whoami
pnpm exec wrangler deployments list --config wrangler.json --env staging --json
pnpm exec wrangler versions view <version-id> --config wrangler.json --env staging --json
pnpm exec wrangler d1 migrations list edge-event-platform-staging --config wrangler.json --env staging --remote
pnpm exec wrangler d1 info edge-event-platform-staging --config wrangler.json --env staging --json
pnpm exec wrangler d1 execute edge-event-platform-staging --config wrangler.json --env staging --remote --command 'SELECT id,name FROM d1_migrations ORDER BY id' --json
pnpm exec wrangler secret list --config wrangler.json --env staging --format json
```

Đối chiếu version đang nhận traffic, release annotation/commit, `DB` ID, hai URL,
compatibility date/flags và migration đã áp dụng. `migrations list` chỉ báo phần
chưa áp dụng; truy vấn `d1_migrations` mới liệt kê lịch sử đã ghi. Không dùng
`SELECT *` trên bảng auth, session, registration hoặc đọc file secret để làm bằng chứng.
Metadata có thể chứa email thành viên/account ID; bỏ thông tin không cần thiết
trước khi đưa vào báo cáo. Không coi tên secret hiện diện là bằng chứng gửi email.

Để theo dõi riêng các request thử, gắn một header marker không nhạy cảm vào client,
rồi chạy trong terminal riêng và dừng bằng Ctrl+C khi xong:

```bash
pnpm exec wrangler tail --config wrangler.json --env staging --format json \
  --header 'X-Cloud-Verification: <run-id>'
```

**Raw tail có thể chứa Cookie/Authorization.** Cấu hình `redact_query_string`
không có nghĩa mọi header đã được che. Không đính kèm raw output vào PR/report;
nếu lưu tạm, dùng thư mục riêng có quyền hạn chế ngoài Git rồi xóa sau xử lý.
Chỉ giữ whitelist timestamp, method, path đã bỏ query/vé định danh, HTTP status,
invocation outcome, version và CPU/wall time; log ứng dụng chỉ giữ event/status
cần thiết. Không giữ body, header, raw token, ảnh QR dùng được hay URL claim.
`ok` ở invocation có thể đi cùng HTTP 4xx đúng nghiệp vụ. Tail là quan sát tức thời,
có thể lấy mẫu/bỏ bản ghi; nó không chứng minh trace đã được lưu hoặc alert hoạt động.

Quy trình tạo dữ liệu riêng, tải nhỏ, tranh suất/check-in và cleanup thuộc
[testing strategy](../testing/strategy.md#cloud-evaluation).
Kết quả hosted có ngày/version cụ thể thuộc
[cloud evaluation](../architecture/cloud-computing.md#hosted-verification-2026-11-11);
không áp chúng cho mọi lần deploy sau này.

### Khởi tạo Cloudflare lần đầu

**Bỏ qua phần này nếu đang cập nhật staging hiện có của nhóm.**
Tài khoản hoặc môi trường mới không tự có D1, dữ liệu hay secret của môi trường cũ.

**1. Đăng nhập tài khoản được phép triển khai.**

```bash
pnpm exec wrangler login
pnpm exec wrangler whoami
```

Kiểm tra đúng tài khoản Cloudflare. Quyền GitHub không thay thế quyền Cloudflare.
Với staging của nhóm, xin quyền truy cập tài khoản hiện có, không tạo D1 thay thế.

**2. Chuẩn bị D1 và URL trong `wrangler.json`.**

Chỉ khi tài khoản mới chưa có database, tạo một D1:

```bash
pnpm exec wrangler d1 create edge-event-platform-staging
```

Lấy `database_id` trả về, cập nhật trong `env.staging.d1_databases`;
giữ binding là `DB` và `migrations_dir` là `drizzle`.
Đặt `APP_URL` và `BETTER_AUTH_URL` trong `env.staging.vars` thành URL Worker
của tài khoản mới. Xem subdomain tại **Workers & Pages** trong Cloudflare Dashboard.
Tên Worker staging là `edge-event-platform-staging`.
Không dùng URL localhost hoặc ID D1 toàn số 0.

Sau khi cấu hình xong:

```bash
pnpm cf-typegen
pnpm check
pnpm exec wrangler d1 migrations apply edge-event-platform-staging \
  --config wrangler.json --env staging --remote
```

**3. Cấp bốn secret cho bản deploy đầu tiên.**

Cloudflare chưa có giá trị secret nên phải cung cấp chúng.
Một cách là upload cùng code bằng file tạm `.env.deploy.secrets.json`.
Tạo file bằng editor và thay **tất cả** giá trị ví dụ dưới đây bằng giá trị thật:

```json
{
  "BETTER_AUTH_SECRET": "replace-with-a-random-secret-at-least-32-characters",
  "BREVO_API_KEY": "replace-with-a-brevo-api-key",
  "BREVO_FROM_EMAIL": "verified-sender@example.com",
  "INITIAL_ADMIN_BOOTSTRAP_TOKEN": "replace-with-a-random-bootstrap-token"
}
```

Dùng khóa riêng cho staging và người gửi Brevo đã xác minh.
File tạm này đã khớp quy tắc Git ignore `.env*`; không commit hay in nội dung
vào log. Nó chỉ là đầu vào upload, không phải file bắt buộc của ứng dụng.
Không lấy nguyên cấu hình email mô phỏng local để dùng cho staging.

```bash
CLOUDFLARE_ENV=staging pnpm build
pnpm run deploy --dry-run --secrets-file .env.deploy.secrets.json
pnpm run deploy --secrets-file .env.deploy.secrets.json
```

Chỉ tiếp tục khi từng lệnh thành công. Sau deploy, xem tên secret đã lưu
(lệnh này không hiển thị giá trị):

```bash
pnpm exec wrangler secret list \
  --config wrangler.json --env staging --format json
```

Khi đã đủ bốn tên, lưu giá trị trong nơi quản lý thông tin đăng nhập an toàn
rồi xóa file tạm. Từ lần cập nhật sau, dùng quy trình staging thông thường,
không cần `--secrets-file`. Cloudflare vẫn giữ secret sau khi xóa file trên máy.

Kiểm tra URL vừa deploy, rồi [tạo admin đầu tiên](#api-documentation-and-staging-bootstrap).
Database mới không có sẵn tài khoản hay sự kiện của môi trường cũ.

### Thay đổi biến sau khi đã deploy

**Đổi cấu hình thường**, ví dụ URL ứng dụng:

1. Sửa `env.staging.vars` trong `wrangler.json`, giữ các biến vẫn đang dùng.
2. Nếu thêm/đổi tên biến, chạy `pnpm cf-typegen` và `pnpm typecheck`.
3. Build staging rồi dry run và deploy như quy trình cập nhật ở trên.

Staging không kế thừa `vars` ở cấp ngoài cùng. Thêm biến chỉ vào cấu hình local
không làm staging có biến đó. Muốn dùng local thì khai báo ở cấu hình local nữa.
Giữ cấu hình thường trong Wrangler: sửa riêng trên Dashboard có thể bị lần deploy
sau ghi đè. Không khai báo tên secret trong `vars`.

**Đổi giá trị một secret đã có**, ví dụ thay khóa Brevo:

```bash
pnpm exec wrangler secret put BREVO_API_KEY \
  --config wrangler.json --env staging
```

Nhập giá trị tại prompt, không viết giá trị vào dòng lệnh.
`secret put` tạo phiên bản và deploy **ngay** với code hiện đang có trên Cloudflare.
Nếu chỉ đổi giá trị và code hiện tại dùng được giá trị mới, không cần build lại.
Các secret khác vẫn được giữ. Sửa `.dev.vars` chỉ thay đổi local.

**Thêm một secret mới mà code cần dùng:**

1. Thêm tên vào cả `secrets.required` và `env.staging.secrets.required`;
   giữ các tên hiện có. Thêm giá trị local vào `.dev.vars`, thêm placeholder an toàn
   vào `.dev.vars.example` (và cập nhật `.dev.vars.staging` nếu đang dùng).
2. Chạy `pnpm cf-typegen` và `pnpm check`.
3. Tạo file tạm như phần khởi tạo, chỉ chứa secret mới hoặc giá trị cần đổi.
   Build staging rồi deploy với `--secrets-file` để code và secret đổi cùng lúc.
4. Kiểm tra tên bằng `secret list`, lưu giá trị an toàn rồi xóa file tạm.

Những secret không có trong file upload vẫn được giữ trên Cloudflare.
Cũng dùng cách upload cùng code này nếu đổi giá trị khiến code cũ không chạy được.

**Đổi tên hoặc bỏ secret:** sửa code để không còn dùng tên cũ, bỏ khai báo tên cũ
khỏi config và các file local/ví dụ, tạo lại types, kiểm tra rồi build và deploy.
Với đổi tên, cấp tên mới cùng bản code mới. Chỉ khi bản đó đã chạy ổn mới xóa
secret cũ trên Cloudflare (`OLD_SECRET` là tên cần xóa):

```bash
pnpm exec wrangler secret delete OLD_SECRET \
  --config wrangler.json --env staging
```

Lệnh xóa cũng deploy ngay; không xóa secret còn được bản đang chạy sử dụng.

### Khi deploy lỗi

- **D1 ID toàn số 0 hoặc URL localhost trong output:** đang dùng bản build local.
  Build lại bằng `CLOUDFLARE_ENV=staging pnpm build`, rồi deploy bản đó.
- **Database không tồn tại dù đã chọn staging:** kiểm tra tài khoản đang đăng nhập
  và `env.staging.d1_databases`; ID phải thuộc tài khoản đó.
- **Thiếu required secret:** `.dev.vars` chưa đủ để cấp secret cho Cloudflare.
  Dùng `secret list` kiểm tra tên; cấp giá trị bằng quy trình ở trên.
- **Cảnh báo tên vừa là var vừa là secret:** bỏ tên đó khỏi `vars`, giữ trong
  `secrets.required`, build lại rồi deploy. Không xóa remote secret đang được dùng.
- **Thêm biến nhưng staging không nhận:** kiểm tra đúng `env.staging`, đã upload
  giá trị secret nếu cần, và đã build lại sau khi sửa cấu hình.

Tham khảo chính thức: [secrets][cf-secrets], [chọn môi trường Vite][cf-vite-env],
[cấu hình là nguồn chuẩn][cf-config], [upload secret cùng code][cf-secret-upload].

[cf-secrets]: https://developers.cloudflare.com/workers/configuration/secrets/
[cf-vite-env]: https://developers.cloudflare.com/workers/vite-plugin/reference/cloudflare-environments/
[cf-config]: https://developers.cloudflare.com/workers/wrangler/configuration/#source-of-truth
[cf-secret-upload]: https://developers.cloudflare.com/workers/configuration/secrets/#upload-secrets-alongside-code

<a id="ticket-email-with-brevo"></a>

### Gửi email vé qua Brevo

Worker gọi HTTPS API của Brevo bằng `fetch`, không dùng SMTP client hoặc SDK.
Để gửi email thật:

1. Trong Brevo, vào **Settings → Senders, Domains, IPs → Senders**, thêm địa chỉ
   người gửi và xác minh bằng mã gửi đến inbox đó.
2. Vào **Settings → SMTP & API → API Keys & MCP**, tạo API key có quyền gửi email
   giao dịch. Lưu vào `BREVO_API_KEY` trong `.dev.vars` khi thử local.
   SMTP key không dùng được cho HTTP API này.
3. Đặt `BREVO_FROM_EMAIL` thành địa chỉ đã xác minh, ví dụ `tickets@example.com`.
   Không kèm tên hiển thị hoặc dấu ngoặc nhọn; ứng dụng đặt tên gửi là `Edge Event`.
4. Kiểm tra Brevo đã bật transactional sending. Nếu chưa, yêu cầu Brevo hỗ trợ
   kích hoạt. Khởi động lại dev server sau khi sửa cấu hình local.

Với staging, lưu hai biến Brevo thành secret trên Cloudflare theo quy trình deploy
ở trên. Những lần deploy code sau dùng lại secret đã lưu, không cần file secret.
Không đưa địa chỉ gửi cá nhân hoặc API key vào `wrangler.json` hay code frontend.
Giữ `BREVO_API_KEY=""` nếu muốn mô phỏng email local.

Gói Free hiện có hạn mức 300 email/ngày. Khi chưa dùng domain riêng, Brevo có thể
viết lại địa chỉ gửi miễn phí sang domain của họ. Cách này phù hợp demo môn học;
địa chỉ gửi đã xác minh chưa bảo đảm email vào inbox. Dùng domain riêng đã xác thực
nếu triển khai lâu dài.

API đăng ký lưu vé trước khi gửi email, vẫn trả `201` nếu gửi lỗi.
`messageId` chỉ có nghĩa Brevo đã nhận yêu cầu, chưa chứng minh người nhận có email.
Muốn kiểm tra giao nhận, đăng ký bằng email thật, xem transactional logs của Brevo,
kiểm tra Inbox/Spam và mở link vé. Trang vé lấy dữ liệu qua claim endpoint;
xem [backend design](../architecture/backend-design.md) để biết contract.
Log lỗi chỉ chứa sự kiện không nhạy cảm và HTTP status nếu có, không chứa API key,
địa chỉ người nhận hoặc token vé.

Tham khảo: [API gửi email](https://developers.brevo.com/reference/send-transac-email),
[xác minh người gửi](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email),
[API key](https://help.brevo.com/hc/en-us/articles/40159485019794-Create-and-manage-your-API-keys),
[kích hoạt gửi](https://help.brevo.com/hc/en-us/articles/115000188150-Troubleshooting-Issues-with-Brevo-SMTP),
[hạn mức gói Free](https://help.brevo.com/hc/en-us/articles/8292912279954-Add-or-remove-emails-from-your-plan),
[viết lại địa chỉ gửi](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders).

<a id="local-demo-accounts"></a>

## Dữ liệu và tài khoản demo local

Chuẩn bị dữ liệu mà không reset database hiện có:

```bash
pnpm install --frozen-lockfile
# Lần đầu: tạo .dev.vars từ file ví dụ và cấu hình secret local.
pnpm db:migrate:local
pnpm db:seed:local
pnpm dev
```

Người tham dự xem sự kiện và đăng ký tại `/events/:slug/register`, không cần tài
khoản. Sau đăng ký, mở vé QR hoặc lưu link riêng
`/ticket/:ticketCode?token=...`. Reload hoặc mở tab mới sẽ tải lại dữ liệu vé.

Staff/Admin đăng nhập tại `/staff`, chọn sự kiện đã publish được phân công rồi
mở bàn check-in. `/staff/check-in` vẫn dẫn đến bước chọn sự kiện.
Một sự kiện có nhiều Staff; một Staff cũng có thể được phân công nhiều sự kiện.
Tài khoản Staff cần Admin phân công trước khi quét. Áp dụng migration 0003 trước
khi dùng giao diện này. Seed local chỉ phân công các sự kiện fixture;
không reset database hiện có để nâng cấp.
Xem [demo QR check-in](qr-checkin-demo.md).

`/login` là form đăng nhập chung: Admin vào Dashboard, Staff vào sự kiện được
phân công. Đích nội bộ được phép truy cập vẫn được giữ sau đăng nhập.
Link `/admin/login` cũ chuyển sang `/login`; không có form riêng cho Staff.
`/admin` yêu cầu phiên Admin. Staff thấy màn hình từ chối truy cập và có thể đăng
xuất để đổi tài khoản.

Admin có Dashboard tổng hợp, quản lý sự kiện và phân công Staff, analytics,
link đến sự kiện công khai và đăng xuất trong menu tài khoản ở cuối sidebar.
Điều hướng nội bộ giữ nguyên shell. Skeleton hiển thị ở vùng đang tải;
khi refresh, dữ liệu hiện tại vẫn được giữ.
`/admin/analytics` cho chọn sự kiện; trang chi tiết cũng dẫn đến báo cáo riêng.
Xem [smoke test analytics](../testing/strategy.md#attendance-analytics-smoke-procedure)
để kiểm tra bằng dữ liệu hiện có mà không seed/reset D1.
`/api/docs` dùng để thử backend. Frontend đăng nhập bằng HttpOnly session cookie
do trình duyệt quản lý, không dùng bearer token của Swagger.

Để khớp `BETTER_AUTH_URL` local trong repo, chạy:

```bash
pnpm dev --host localhost --port 5173 --strictPort
```

Mở `http://localhost:5173/login`. Port khác, `127.0.0.1` và IP LAN là origin khác;
Better Auth có thể từ chối nếu chưa được cho phép như phần bên dưới.
Dùng tài khoản local hiện có. Nếu chưa có Admin, có thể dùng quy trình bootstrap
ở dưới trên local khi được phép. UI không tự seed hay tạo tài khoản.
Không reset/seed database chỉ để thử đăng nhập, không ghi đè secret local hiện có.

<a id="admin-login-over-local-wi-fi"></a>

### Đăng nhập Admin qua Wi-Fi local

Trong `src/worker/auth.ts`, Vite dev cho phép chính xác hai origin:
`http://localhost:5173` và `http://192.168.1.13:5173`.
Allowlist chỉ bật khi `import.meta.env.DEV === true`.
Production build và runtime ngoài Vite chỉ dùng base origin đã cấu hình cho
Better Auth. Không bật wildcard, bỏ qua CSRF, ghi đè cookie domain hay bỏ qua
phân quyền Admin.
Tham khảo [trustedOrigins](https://better-auth.com/docs/reference/options#trustedorigins)
và [cờ môi trường Vite](https://vite.dev/guide/env-and-mode#built-in-constants).

Với IP laptop đang được khai báo, khởi động hoặc chạy lại server:

```bash
pnpm dev --host 0.0.0.0 --port 5173 --strictPort
```

Trên iPhone cùng Wi-Fi tin cậy, mở `http://192.168.1.13:5173/login`.
Dùng Admin hiện có, kiểm tra `/admin`, reload, analytics, đăng xuất và nút Back.
Laptop vẫn đăng nhập tại `http://localhost:5173/login`.
Auth client gọi `/api/auth` cùng origin với `credentials: include`;
không trỏ điện thoại đến `localhost`.

Cookie là host-only, HttpOnly và SameSite=Lax. Base URL HTTP local tạo cookie
không có Secure; base URL HTTPS production giữ Secure.
Mỗi host có cookie riêng: đăng nhập trên laptop không tự đăng nhập điện thoại.
Không cần đổi `.dev.vars`, bootstrap tài khoản hay migrate/seed/reset D1.
Nếu DHCP đổi IP laptop, cập nhật đúng origin LAN trong auth và regression test,
không mở rộng allowlist tùy ý. Giữ port 5173.

Chẩn đoán theo thứ tự:

- `403 INVALID_ORIGIN`: origin bị từ chối trước bước kiểm tra thông tin đăng nhập.
- `401 INVALID_EMAIL_OR_PASSWORD`: thông tin đăng nhập bị từ chối.
- Đăng nhập trả `200` nhưng `get-session` là null: kiểm tra cookie được lưu và gửi
  đúng scheme/host. HttpOnly cookie không đọc được bằng `document.cookie`.

Không đưa session token hoặc thông tin đăng nhập vào log hay báo cáo.

Sau đăng nhập, vào `/admin/events`, chọn **Tạo sự kiện** để tạo draft.
Trang chi tiết cho sửa, publish và xem đăng ký. Bộ lọc và phân trang nằm trong URL.
Form sự kiện luôn dùng giờ Việt Nam (UTC+7), không phụ thuộc timezone của máy.
Dùng sự kiện thử nghiệm riêng: chuyển sang completed/cancelled không thể hoàn tác
qua API. Danh sách người đăng ký hiện chỉ cho đọc.
Xem [smoke test quản lý sự kiện](../testing/strategy.md#admin-event-management-smoke-procedure)
để thử các tình huống lỗi và kiểm tra trên trình duyệt; không seed/reset để thử.

### Tài khoản và dữ liệu fixture

| Email               | Mật khẩu         | Role  |
| ------------------- | ---------------- | ----- |
| `admin@example.com` | `LocalDemo!2026` | admin |
| `staff@example.com` | `LocalDemo!2026` | staff |

Các thông tin công khai này chỉ dành cho fixture local, không dùng trên
staging/production. Fixture lưu password hash của Better Auth,
không lưu mật khẩu dạng text hoặc bearer session cố định.

Trong Swagger, mở **Auth → POST /api/auth/sign-in/email → Try it out**,
gửi email/mật khẩu của tài khoản muốn dùng. Request HTTP tương đương:

```bash
curl -i http://localhost:5173/api/auth/sign-in/email \
  -H 'Content-Type: application/json' \
  -H 'Origin: http://localhost:5173' \
  --data '{"email":"admin@example.com","password":"LocalDemo!2026"}'
```

Response theo Better Auth, gồm `redirect`, `token`, `user` và header `Set-Cookie`.
Ví dụ rút gọn:

```json
{
  "redirect": false,
  "token": "example-session-token",
  "user": { "id": "usr_admin_01", "role": "admin" }
}
```

Copy `token` nhận được vào **Authorize → bearerAuth**, không thêm tiền tố `Bearer `.
Admin có thể gọi `GET /api/admin/events` và tạo Staff.
Staff gọi route Admin sẽ nhận `403` với `error.code = FORBIDDEN`.
Cả hai role có thể check-in khi được phân công sự kiện và có vé hợp lệ.
Lỗi đăng nhập giữ định dạng `{ code, message }` của Better Auth;
route nghiệp vụ dùng [API contract](../architecture/backend-design.md#contract-requestresponse-và-lỗi).

Seed mới có năm sự kiện, chưa có đăng ký hay check-in log:

| Event ID             | Trạng thái | Sức chứa / mục đích                        |
| -------------------- | ---------- | ------------------------------------------ |
| `evt_cloud_2026`     | published  | 200; đăng ký và demo thông thường          |
| `evt_capacity_demo`  | published  | 1; đăng ký lần hai để thử `409 EVENT_FULL` |
| `evt_draft_demo`     | draft      | 10; chỉ Admin xem được                     |
| `evt_cancelled_demo` | cancelled  | 10; kiểm tra trạng thái kết thúc           |
| `evt_completed_demo` | completed  | 10; kiểm tra trạng thái kết thúc           |

Sự kiện published/draft mới bắt đầu ngày mai, kéo dài hai giờ;
các ví dụ đã kết thúc bắt đầu từ hôm qua.
Tạo vé qua API đăng ký, dùng opaque token trả về để claim vé và check-in.
Khi mô phỏng email, response đăng ký trả token trực tiếp.
`pnpm test:demo` kiểm tra đăng ký/tra cứu vé trên server local đang chạy;
nó chiếm một chỗ của sự kiện còn ít nhất hai chỗ trống.
Giữ `BREVO_API_KEY` trống cho smoke test này trừ khi chủ động muốn gửi email thật.

Chạy lại `pnpm db:seed:local` khôi phục thông tin đăng nhập và role của hai tài
khoản fixture, đồng thời vô hiệu hóa session của chúng; cần đăng nhập lại.
Sự kiện hiện có, ngày giờ, bộ đếm, đăng ký và audit log được giữ nguyên.
Seed chỉ thêm sự kiện fixture còn thiếu và sửa timestamp auth cũ của hai tài khoản;
không tác động người dùng local khác.

`pnpm db:prepare:local` khác với seed: nó xóa **toàn bộ** D1 local trước khi migrate
và seed lại. Chỉ dùng khi chấp nhận bỏ dữ liệu local. Không áp dụng fixture lên
remote; staging dùng bootstrap riêng bên dưới.

<a id="api-documentation-and-staging-bootstrap"></a>

## Tài liệu API và tạo Admin đầu tiên trên staging

Chạy `pnpm dev`, mở `/api/docs` để dùng Swagger UI.
OpenAPI 3.0.3 dạng JSON nằm ở `/api/openapi.json`.
Tài liệu mô tả API công khai, Staff, Admin và Better Auth, gồm cơ chế cookie,
bearer token và bootstrap token.

Các nhóm giữ đúng tên trong giao diện: Health, Auth, Events, Registrations,
Tickets, Check-in, Admin Events, Admin Staff và Bootstrap.
Nhóm được mở sẵn, chi tiết operation thu gọn; ô filter tìm theo tên nhóm hoặc path.
Trong **Authorize**, chọn `bootstrapToken` để gửi `X-Bootstrap-Token` khi bootstrap.
Bootstrap token tách biệt với bearer token và session đăng nhập.

Tab **Schema** mô tả field bắt buộc/tùy chọn, kiểu dữ liệu, độ dài, pattern,
enum và mô tả. Schema của ứng dụng được sinh từ Zod validator của route.
Điều kiện giữa các field, ví dụ `endTime > startTime`, được giải thích trong mô tả.
Phần **Responses** liệt kê DTO thành công, field nullable, mảng, phân trang,
đơn vị timestamp và các lỗi liên quan. Chọn ví dụ lỗi để xem code và cấu trúc JSON.
Hủy đăng ký thành công trả `204` không có JSON.
Schema thành công/lỗi của auth tách khỏi contract nghiệp vụ.

Khi thử Swagger, dùng **bearerAuth**. Đăng nhập cùng origin cũng có thể đặt cookie
HttpOnly qua trình duyệt, nhưng Swagger không tự đặt header `Cookie` từ ô Authorize.
Tên cookie dựa trên auth URL: `better-auth.session_token` với HTTP,
có tiền tố `__Secure-` với HTTPS.
`get-session` cho phép truy cập chưa đăng nhập và trả `200 null` nếu session không
hợp lệ. Khi đổi tài khoản, đăng xuất và chọn **Logout** trong bearerAuth trước khi
nhập token mới; bearer cũ có thể được ưu tiên hơn cookie mới.
Mỗi operation nêu rõ cần Admin, Staff, quyền công khai hay bootstrap token.
DTO đăng ký và claim vé nằm ở [shared API types](../../src/shared/types/api.ts);
xem thêm [backend design](../architecture/backend-design.md#45-danh-sách-endpoints-nghiệp-vụ-sự-kiện--đăng-ký).

Để tạo Admin đầu tiên trên staging:

1. Lưu `INITIAL_ADMIN_BOOTSTRAP_TOKEN` riêng cho staging thành secret Cloudflare.
2. Mở `/api/docs` trên staging, nhập token vào **Authorize → bootstrapToken**.
3. Gọi `POST /api/internal/bootstrap-admin` với `name`, `email` và `password`.
4. Đăng nhập Admin vừa tạo; sau đó đổi bootstrap secret sang giá trị ngẫu nhiên
   mới. Giữ tên secret trong cấu hình vì deploy yêu cầu tên này.

Endpoint dùng password hashing của Better Auth và trả `409` nếu đã có Admin.
Thay đổi secret là thao tác release remote, cần quyền và phạm vi công việc phù hợp.
Không lưu token hoặc mật khẩu vào Git, ví dụ Swagger hay shell history.
Nếu bước cấp quyền Admin thất bại, endpoint xóa tài khoản Staff vừa tạo và các
credential/session liên quan. Nếu cleanup lỗi, log có
`bootstrap_admin_cleanup_failed` để người vận hành kiểm tra.

<a id="cloudflare-work"></a>

## Làm việc với Cloudflare

Local và `pnpm check` dùng Workers runtime local và deployment dry run,
không cần tài khoản Cloudflare hay tài nguyên production.
Chỉ cần đăng nhập và quyền Cloudflare khi công việc yêu cầu dùng remote,
staging hoặc deploy. Trưởng nhóm phối hợp cấp quyền;
không tự tạo tài nguyên cá nhân chỉ để bắt đầu phát triển.
`pnpm deploy` thay đổi bản chạy trên Cloudflare, không phải bước cài môi trường local.

Khi debug, dùng URL Local Explorer do dev server in ra để xem binding, storage,
trace và log local. API prefix là `/cdn-cgi/local/explorer/api/`:

| Endpoint tương đối                       | Chức năng                                            |
| ---------------------------------------- | ---------------------------------------------------- |
| `GET local/workers`                      | Worker và binding                                    |
| `GET storage/kv/namespaces`              | KV namespace                                         |
| `GET d1/database`                        | Database D1                                          |
| `GET r2/buckets`                         | R2 bucket                                            |
| `GET workers/durable_objects/namespaces` | Durable Object namespace                             |
| `GET workflows`                          | Workflow                                             |
| `POST local/observability/query`         | Truy vấn SELECT/WITH, chỉ đọc bảng `spans` và `logs` |

Ví dụ body gửi đến endpoint query:

```json
{
  "sql": "SELECT service, name, outcome, duration_ms FROM spans WHERE parent_id IS NULL LIMIT 20"
}
```

Đọc thuộc tính log bằng `json(attributes)`. `POST local/observability/clear` xóa
bằng chứng local đã thu thập; chỉ dùng khi chủ động muốn xóa.
Nếu các route trên chưa đủ, lấy schema đầy đủ tại API prefix.

Không mặc định mọi Node API đều chạy được trong Workers; kiểm tra compatibility.
Tra hạn mức hiện tại ở trang `/platform/limits/` của đúng sản phẩm.

- [Workers](https://developers.cloudflare.com/workers/) và
  [docs MCP](https://docs.mcp.cloudflare.com/mcp).
- [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/).
- [Cấu hình Wrangler](https://developers.cloudflare.com/workers/wrangler/configuration/).
- [Sinh types](https://developers.cloudflare.com/workers/wrangler/commands/#types).
- [Node.js compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/).
- [Worker errors](https://developers.cloudflare.com/workers/observability/errors/):
  gặp lỗi 1102 thì kiểm tra thêm hạn mức Workers hiện tại.
- Các sản phẩm khác trên developers.cloudflare.com: `/kv/`, `/r2/`, `/d1/`,
  `/durable-objects/`, `/queues/`, `/vectorize/`, `/workers-ai/`, `/agents/`.
- Nếu dùng Durable Objects, đọc
  [best practices](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/).
  Nếu dùng Workflows, đọc
  [quy tắc Workflows](https://developers.cloudflare.com/workflows/build/rules-of-workflows/).
- [Cấu hình Biome](https://biomejs.dev/reference/configuration/).

<a id="team-workflow"></a>

## Quy trình làm việc nhóm

1. Bắt đầu khi working tree sạch. Chạy `git switch main`, rồi
   `git pull --ff-only origin main`. Nếu còn thay đổi, lưu công việc trước;
   không reset hoặc ghi đè để làm sạch.
2. Tạo branch cho việc đang làm, ví dụ `git switch -c docs/contributor-notes`.
   Agent tạo branch theo quy định trong `AGENTS.md` và cấu hình của phiên làm việc.
3. Sửa trong phạm vi cần thiết, stage đúng file và commit.
   Trao đổi với trưởng nhóm khi nhiều người cùng sửa một file.
4. Chạy kiểm tra phù hợp lúc phát triển và `pnpm check` trước khi mở PR.
5. Push bằng `git push -u origin HEAD`.
6. Mở PR vào `main` theo [PR template](../../.github/pull_request_template.md),
   nêu mục đích, kết quả kiểm tra thực tế và tài liệu liên quan.
7. Nhờ trưởng nhóm hoặc thành viên khác review; xử lý phản hồi.
8. Chỉ merge sau khi CI thành công và review được duyệt.
   Mọi thay đổi vào `main` đi qua PR đã review.

Mỗi thành viên chịu trách nhiệm hiểu module của mình.
AI agent hỗ trợ triển khai và phải theo [AGENTS.md](../../AGENTS.md);
code do AI viết vẫn cần người review và kiểm chứng.
Xem [hướng dẫn agent tooling](agents.md) để chọn skill phù hợp.
Không coi công việc hoàn tất chỉ vì agent nói đã xong.

CI dùng `.node-version`, pnpm đã cố định, frozen lockfile và `pnpm check`.
CI không deploy và không cần credential Cloudflare.
Quality gate gồm tooling test và integration test Worker/D1.
Muốn xác nhận CI trên GitHub, xem run thực tế; kết quả local không chứng minh CI
đã chạy thành công. Push, deploy và thay đổi tài nguyên remote cần được cho phép
trong phạm vi công việc.
