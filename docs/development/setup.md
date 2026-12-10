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

### Môi trường local → production

Local dùng Vite/workerd và D1 local, URL localhost, ID D1 placeholder toàn số 0.
`env.production` là môi trường demo chính thức, Worker
`edge-event-platform-production` tại
<https://edge-event-platform-production.nrin31266.workers.dev>.
Worker đã được đổi tên trực tiếp qua Dashboard, giữ secrets và binding.
D1 production tên `edge-event-platform-production`, binding `DB`; ID trong config
là nguồn chuẩn. D1 không hỗ trợ đổi tên trực tiếp: lần chuyển này tạo DB mới trong
cùng account, chép schema/dữ liệu dưới maintenance và đối chiếu trước khi bỏ DB cũ.
Không có môi trường staging riêng. Không reset/seed production bằng fixture local.
Link vé cũ cần thay hostname sang URL production; path/token giữ nguyên trên
dữ liệu đã chuyển, còn cookie phiên gắn hostname cần đăng nhập lại. Không có redirect URL cũ.
Kết quả kiểm chứng ở hostname cũ được giữ đúng nhãn lịch sử.

| Thành phần                 | Nguồn cấu hình                  | Phạm vi             |
| -------------------------- | ------------------------------- | ------------------- |
| Worker, DB binding/ID, URL | `wrangler.json`                 | Build và deploy     |
| Secret local               | `.dev.vars` (ignored)           | Máy phát triển      |
| Secret ứng dụng hosted     | Cloudflare                      | Worker hiện có      |
| Credential deploy CI       | GitHub environment `production` | Chỉ job deploy main |

`secrets.required` chỉ khai báo tên; `.dev.vars` không tự upload lên Cloudflare.
Không đưa secret vào `vars`, `VITE_*`, Git, tham số dòng lệnh hoặc log.
File `.dev.vars.production`, nếu dùng, thay toàn bộ `.dev.vars`, không lấy bù khóa.
Không cần file này cho CI hay deploy thông thường; secrets hosted được giữ lại.

<a id="release-flow"></a>

### CI/CD và phát hành

```mermaid
flowchart TD
    PR["Pull request"] --> GatePR["Frozen install → pnpm check<br/>production build / target check / dry-run"]
    GatePR --> Review["Con người review và merge"]
    Review --> Main["Push main: quality gate cùng SHA"]
    Main --> Build["Job production tuần tự<br/>build production / dry-run"]
    Build --> Migration["Đọc ledger D1<br/>pending hoặc schema lạ → dừng"]
    Migration --> Fresh["So SHA với main<br/>commit cũ → bỏ qua"]
    Fresh --> Deploy["Wrangler deploy bằng CI API token"]
    Deploy --> Smoke["Retry giới hạn: API / D1 / frontend"]
    Smoke --> Summary["Summary: SHA / version / URL / outcome"]
```

Workflow nằm ở `.github/workflows/ci.yml`. PR không nhận credential deploy.
Job deploy chỉ chạy cho push `main`, `needs: verify` trong cùng run/SHA.
`production-release` serialize deploy, không cancel job đang upload. SHA không còn
là HEAD main bị bỏ qua ngay trước deploy. Nếu main thay đổi khi release đang chạy,
release mới chờ job cũ kết thúc; bản cũ không thể ghi đè bản đã được job mới deploy.
Deploy thủ công phải được phối hợp riêng, không chạy song song với Actions.
Không force-push main. Environment GitHub chỉ cho nhánh `main`; không có approval stage hay staging stage.

**Trạng thái kiểm chứng:** run push main sau merge #7 đã deploy và smoke thành công;
xem [bằng chứng CD có ngày/SHA/version](../architecture/cloud-computing.md#production-delivery-2026-11-11).
Mỗi release tiếp theo vẫn cần đối chiếu run/summary và URL thật. CI PR và deploy thủ công không chứng minh CD.
Smoke thất bại sau upload không hoàn tác release: xem deployments/version trước khi
retry hoặc rollback. Summary chạy cả khi job thất bại và ghi outcome từng bước.

Wrangler, migration SQL, lockfile và workflow được version control; D1 hiện có
được tham chiếu bằng ID. Đây chưa phải IaC quản lý toàn bộ vòng đời tài nguyên.
Không bổ sung Terraform hay môi trường phụ chỉ để giống ví dụ AWS.

### Cấp credential CI một lần

Chủ tài khoản tạo hai **API token chuyên dụng**, hết hạn 90 ngày và luân chuyển
trước khi hết hạn. Không sao chép OAuth token cá nhân của Wrangler vào Actions.

- `CLOUDFLARE_API_TOKEN`: Individual Workers Editor, chỉ Worker
  `edge-event-platform-production`; tạo ở Worker Settings → Builds → Create token.
- `CLOUDFLARE_D1_READ_TOKEN`: D1 Read trong account đích, dùng riêng bước đọc ledger.
  Cloudflare hiện cung cấp quyền này ở cấp account, chưa giới hạn riêng database.
  Không cấp D1 Edit, DNS/zone hoặc quyền account khác.

Lưu cả hai vào GitHub **Settings → Environments → production → Secrets**.
Repository variable `CLOUDFLARE_ACCOUNT_ID` trỏ đúng account; không phải secret.
Có thể dùng `gh secret set <NAME> --env production` và nhập qua prompt/stdin riêng,
không đưa giá trị vào command/history/chat. Chỉ bước cần remote mới nhận token.
Xem [CI auth chính thức](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
và [D1 query permissions](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/).
Không cần cấp bốn secret ứng dụng cho GitHub: chúng đã ở Worker.
Thiếu credential phải dừng rõ ở bước đầu job deploy; không fallback OAuth.
Sau merge, kiểm tra run Actions `main`, summary và URL thật; không chỉ nhìn badge PR.

### Migration có kiểm soát và deploy thủ công

Chạy từ checkout đã review, Node theo `.node-version`, pnpm theo `package.json`:

```bash
pnpm check
pnpm exec wrangler d1 migrations list DB --config wrangler.json --env production --remote
```

Nếu pending: review SQL, tác động dữ liệu, tương thích code cũ/mới và kế hoạch phục
hồi trước khi người có quyền chạy `pnpm db:migrate:remote`. Script đó trỏ đúng DB
production, không còn placeholder local. **CD chỉ kiểm tra, không apply migration**.
Không reset/seed production bằng fixture local. Không có migration schema mới trong lần chuyển này. Việc chuyển DB dùng export/import
đã kiểm chứng riêng; CD không thực hiện copy hay xóa database.

```bash
pnpm build:production
node scripts/release.mjs migrations
pnpm exec wrangler deploy --tag git-<short-sha> --message 'Manual production release <full-sha>'
node scripts/release.mjs smoke
```

`build:production` chọn `CLOUDFLARE_ENV=production` ngay lúc Vite build, kiểm tra
cấu hình sinh ra khớp tên Worker, DB ID và hai HTTPS URL, rồi dry-run. Chọn env chỉ
ở bước deploy không sửa được bản build local. `pnpm check` build local lại, nên
phải chạy **trước** build production; sửa code/config thì phải build lại.
`pnpm deploy` chỉ upload bản build cuối; luôn dùng chuỗi kiểm tra trên.
Smoke GET ba endpoint, timeout 10 giây/request, tối đa ba lần mỗi endpoint,
backoff 2/4 giây; yêu cầu status 200 và body đúng (API, `SELECT 1`, HTML SPA).
Đây là kiểm tra khả dụng, không chứng minh toàn bộ schema hay workflow nghiệp vụ.

### Rollback

Không rollback trực tiếp về version trước cutover D1: DB cũ đã bị xóa theo yêu cầu
chủ dự án. Các version đó mang binding cũ. Nếu cần code cũ, rebuild với cấu hình
production hiện tại, kiểm tra target/dry-run và deploy version mới.

Xem deployment và version trước, xác nhận schema/secrets còn tương thích với code
cũ rồi dùng `wrangler rollback <version-id> --config wrangler.json --env production`.
Chạy lại smoke và kiểm tra luồng bị ảnh hưởng. Xem
[giới hạn rollback chính thức](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).
Rollback Worker không đảo migration, dữ liệu, secret hoặc dịch vụ ngoài như email.
D1 Time Travel/phục hồi phải được đánh giá và thao tác riêng theo quyền, cửa sổ lưu
giữ và tác động ghi mới; chưa diễn tập restore trên dữ liệu dùng chung.

<a id="hosted-inspection"></a>

### Xác minh hosted và thu bằng chứng an toàn

Dùng config nguồn và env rõ ràng khi đọc metadata, tránh redirect từ build local:

```bash
pnpm exec wrangler deployments list --config wrangler.json --env production --json
pnpm exec wrangler versions view <version-id> --config wrangler.json --env production --json
pnpm exec wrangler d1 info DB --config wrangler.json --env production --json
pnpm exec wrangler d1 migrations list DB --config wrangler.json --env production --remote
pnpm exec wrangler secret list --config wrangler.json --env production --format json
pnpm exec wrangler tail --config wrangler.json --env production --format json --header 'X-Cloud-Verification:<run-id>'
```

Chỉ lưu metadata cần thiết: SHA annotation, version/deployment, binding, compatibility,
secret **names/types**. Không lưu giá trị secret, cookies, Authorization, token vé,
URL claim hoặc QR chưa che. Tail có thể chứa headers và query string nhạy cảm:
lọc và sanitize trước khi giữ bằng chứng ngoài repo. Tail có thể lấy mẫu/bỏ record;
không đồng nghĩa trace lưu bền hay alert hoạt động. Thủ tục workload/cleanup thuộc
[testing strategy](../testing/strategy.md#cloud-evaluation); kết quả có ngày/version
thuộc [cloud evaluation](../architecture/cloud-computing.md).

### Thay đổi cấu hình và secrets

URL/binding sửa trong `env.production` của Wrangler, không chỉ Dashboard.
Khi đổi binding/tên biến, chạy `pnpm cf-typegen`, typecheck và quality gate rồi build
production. Env không kế thừa `vars`/D1 từ local. Không hand-edit generated types.

Đổi secret hiện có qua prompt riêng:

```bash
pnpm exec wrangler secret put BREVO_API_KEY --config wrangler.json --env production
```

`secret put` tạo version/deploy ngay với code hiện có; phối hợp để tránh chồng CD.
Nếu code mới cần secret mới, thêm **tên** vào required config/local example, tạo types,
kiểm tra rồi upload cùng code bằng `--secrets-file` JSON tạm (ignored), giữ file private
và xóa sau khi lưu vào nơi quản lý credential. Không in file. Chỉ xóa secret cũ sau
khi xác nhận code không còn dùng. Không cấp lại secrets nếu chỉ đổi env logic.

Với tài khoản hoàn toàn mới, cần tạo D1, cập nhật ID/Worker/URL và cấp bốn secret
ứng dụng riêng trước release đầu tiên; không thực hiện quy trình này cho tài nguyên
nhóm đang có. Tạo Admin đầu tiên bằng [bootstrap](#api-documentation-and-production-bootstrap)
chỉ khi database chưa có Admin.

### Khi release lỗi

- Sai DB/URL/Worker: build lại production; không deploy bản local.
- Migration pending: review và apply thủ công, không bỏ guard.
- Thiếu CI credential: chủ account cấp token riêng và cấu hình GitHub environment.
- Smoke fail: xem deployment/version, logs và body lỗi trước khi retry/rollback.
- Thiếu required secret: kiểm tra **tên** bằng `secret list`, cấp qua prompt riêng.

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

Với production, lưu hai biến Brevo thành secret trên Cloudflare theo quy trình deploy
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
production. Fixture lưu password hash của Better Auth,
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
remote; production dùng bootstrap riêng bên dưới.

### Dữ liệu trình diễn VKU và Đà Nẵng

Bộ demo bổ sung 22 sự kiện có nguồn và ảnh công bố, cùng 6 tình huống thực hành.
[Danh mục sự kiện](../../scripts/fixtures/demo-event-archive.json) ghi ngày, địa
điểm, ảnh và nguồn. Lịch tháng 12 tham chiếu dùng vé trình diễn trong app.
Nếu nguồn chỉ công bố ngày, thẻ sự kiện chỉ hiển thị ngày. Ảnh dùng URL HTTPS
của nguồn. Giao diện chọn kích thước phù hợp, thử ảnh gốc nếu bản nhỏ lỗi,
rồi hiện ngày nếu ảnh gốc cũng không tải được.

| Ngày (giờ Việt Nam)       | Kịch bản                                                     |
| ------------------------- | ------------------------------------------------------------ |
| 14/12 08:00 – 16/12 19:00 | Ngày hội trải nghiệm VKU, đăng ký và quét vé thử             |
| 15/12                     | Âm vang Mỹ Sơn, lịch tham khảo                               |
| 16/12 14:00 – 16:00       | Workshop vi mạch đã hết chỗ                                  |
| 18/12 10:00 – 11:00       | Hướng dẫn làm đồ án, một suất                                |
| 18–20/12                  | Han River Christmas Market và Viettel Y-Fest, lịch tham khảo |

Chuẩn bị dữ liệu trình diễn trên DB local. Chuỗi lệnh này giữ DB hiện tại.

```bash
pnpm db:migrate:local
pnpm db:seed:local
node scripts/seed-demo.mjs --local-grants > /tmp/edge-event-demo-local.sql
pnpm db:query --file=/tmp/edge-event-demo-local.sql
pnpm db:seed:demo-accounts local
```

`--local-grants` gán hai sự kiện thực hành cho Staff fixture local. Để diễn tập,
dùng `/events/demo-vku-open-day` để nhận vé mới, rồi mở sự kiện đó trong Staff
để check-in. Dùng `/admin/events/demo-vku-completed/analytics` để xem dữ liệu
check-in giả lập đã chuẩn bị. Các đăng ký dựng sẵn có mã thống kê, còn vé QR
thực hành được tạo qua luồng đăng ký của ứng dụng.

Ở môi trường demo production, kiểm tra đúng DB, danh sách migration và lưu mốc
Time Travel trước khi nhập. Nếu danh sách có migration đang chờ, áp dụng theo
quy trình release ở trên trước khi seed dữ liệu.

```bash
pnpm exec wrangler d1 migrations list DB --config wrangler.json --env production --remote
pnpm exec wrangler d1 time-travel info DB --config wrangler.json --env production
node scripts/seed-demo.mjs > /tmp/edge-event-demo-production.sql
pnpm exec wrangler d1 execute DB --config wrangler.json --env production --remote --file=/tmp/edge-event-demo-production.sql
pnpm db:seed:demo-accounts production
```

Lệnh seed tài khoản tạo `admin` và `staff1` đến `staff3` cho môi trường được
chọn. Ba Staff được phân công Ngày hội trải nghiệm VKU và sự kiện một suất.
Cả bốn đăng nhập tại `/login` bằng tên ngắn hoặc email tương ứng từ tệp
`~/.local/share/edge-event-platform/ACCCOUNT.md`. Script tạo tệp với quyền đọc
và ghi dành cho chủ tệp. Giữ tệp để chạy lại seed với cùng mật khẩu production.
Lệnh chạy lại giữ mật khẩu và các phiên đã có. Khi chuyển máy, chuyển tệp qua
kênh riêng trước khi chạy lại seed trên cùng DB production.

Lần nâng cấp từ seed trước cập nhật ảnh và lịch các bản ghi demo còn nguyên,
và gỡ khỏi danh sách các bản ghi mô phỏng dư. Các sự kiện đã chỉnh sửa, có vé
tạo từ app hoặc có nhật ký quét thật được giữ lại. Gỡ chỉ đánh dấu bản ghi,
giữ đăng ký và nhật ký hiện có. Seed bổ sung đăng ký mô phỏng cho sự kiện
đã công bố hoặc đã hoàn tất trong danh mục, gồm các sự kiện demo cũ đã chỉ
định. Lượt đăng ký thêm tuân theo sức chứa và chừa vé để diễn tập, trừ ca
hết vé. Chạy lại đối chiếu bộ đếm mà không nhân bản dữ liệu. Staff fixture
local có thể thực hành bằng vé mới phát hành qua app.

Seed là thao tác dữ liệu riêng với deploy và migration. CI trên `main` chỉ
kiểm tra migration production trước khi deploy. PR này không có migration
schema mới.

<a id="api-documentation-and-production-bootstrap"></a>

## Tài liệu API và tạo Admin đầu tiên trên production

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

Để tạo Admin đầu tiên trên production:

1. Lưu `INITIAL_ADMIN_BOOTSTRAP_TOKEN` riêng cho production thành secret Cloudflare.
2. Mở `/api/docs` trên production, nhập token vào **Authorize → bootstrapToken**.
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
production hoặc deploy. Trưởng nhóm phối hợp cấp quyền;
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
PR chỉ kiểm tra; push main qua gate mới deploy bằng credential riêng.
Xem [CI/CD](#release-flow) và bước cấp credential trước khi merge.
Quality gate gồm tooling test và integration test Worker/D1.
Muốn xác nhận CI trên GitHub, xem run thực tế; kết quả local không chứng minh CI
đã chạy thành công. Push, deploy và thay đổi tài nguyên remote cần được cho phép
trong phạm vi công việc.
