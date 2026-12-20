# hanga-website

한가트레이딩(HANGA TRADING) 홈페이지.

- `public/index.html`: 홈페이지 전체 (한 파일)
- `src/worker.js`: Cloudflare Worker 진입점. `/api/inquiry`는 `src/inquiry.js`, 나머지는 `public/` 파일
- `wrangler.jsonc`: Cloudflare 설정

구조: GitHub → Cloudflare Workers(호스팅, main에 올리면 자동 배포) → Supabase(문의 저장) + Resend(메일 알림)

## 1. Supabase 준비

1. https://supabase.com 에서 새 프로젝트 만들기. Region은 **Northeast Asia (Seoul)**.
2. 왼쪽 **SQL Editor** → `supabase/schema.sql` 내용을 붙여 넣고 **Run**.
   - `inquiries` 표와 첨부파일용 비공개 버킷 `inquiry-files`가 만들어집니다.
3. 두 값을 확인해 둡니다.
   - Project URL: **Project Settings → Data API** (예: `https://abcd.supabase.co`)
   - 서버용 비밀 키: **Project Settings → API Keys** 의 **Secret key** (`sb_secret_...`). 예전 방식 `service_role` 키도 됩니다. **절대 코드나 채팅에 붙여 넣지 말 것.** Cloudflare에만 넣습니다.

문의 확인: Supabase **Table Editor → inquiries**. 첨부는 **Storage → inquiry-files**.

## 2. 메일 알림 (Resend)

1. https://resend.com 가입 → **API Keys** 에서 키 만들기.
2. 보내는 주소:
   - 도메인 인증 전: `onboarding@resend.dev` 로만 보낼 수 있고, **Resend 가입 메일 주소로만** 받을 수 있습니다. 알림 받을 주소로 가입하면 바로 쓸 수 있습니다.
   - 도메인 인증 후(`hangatrading.com`): `noreply@hangatrading.com` 같은 주소로 고객 접수 메일까지 보낼 수 있습니다. Resend가 알려주는 DNS 기록을 추가해야 하며, 나중에 DNS를 Cloudflare로 옮길 때 이 기록도 함께 옮겨야 합니다.

## 3. Cloudflare Workers 연결

1. Cloudflare 대시보드 → **Compute → Workers & Pages → Create** → **Import a repository** → 이 저장소 선택. 프로젝트 이름은 `hanga-website` (`wrangler.jsonc`의 `name`과 같아야 함).
2. 빌드 설정은 기본값 그대로 (Deploy command `npx wrangler deploy`). 이후 main에 올릴 때마다 자동 배포.
3. 프로젝트 → **Settings → Variables and Secrets** 에 추가. 키는 종류를 **Secret** 으로.

| 이름 | 값 | 종류 |
|---|---|---|
| `SUPABASE_URL` | Project URL | Text |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key (`sb_secret_...`) 또는 service_role 키 | Secret |
| `RESEND_API_KEY` | Resend 키 | Secret |
| `NOTIFY_TO` | 알림 받을 주소 (쉼표로 여러 개) | Text |
| `MAIL_FROM` | `한가트레이딩 <onboarding@resend.dev>` (도메인 인증 후 바꾸기) | Text |
| `AUTO_REPLY` | `1` (도메인 인증 후에만) | Text |

4. 변수를 저장하면 바로 적용됩니다. 주소는 프로젝트 화면의 `*.workers.dev`.
5. 그 주소 뒤에 `/#contact` 를 붙여 시험 문의를 보내고 Supabase 표와 메일을 확인합니다.

## 동작 요약

- 양식 → `POST /api/inquiry` → 첨부를 Storage에 올림 → `inquiries`에 저장 → 대표 메일 알림(첨부 링크 7일 유효) → (선택) 고객 접수 메일.
- Supabase 저장이 실패해도 메일 알림은 보냅니다(무료 플랜 일시정지 대비). 둘 다 실패하면 화면에 실패 안내와 전화·이메일이 보입니다.
- 첨부: JPG, PNG, PDF, XLS, XLSX, CSV / 5개까지 / 파일당 10MB.
- 스팸 방지: 숨은 입력칸(봇이 채우면 저장 안 함). 스팸이 많아지면 Cloudflare Turnstile 추가.
- 로컬에서 `public/index.html`을 파일로 열면 `/api/inquiry`가 없어서 전송 실패 안내가 뜹니다. 정상입니다.
