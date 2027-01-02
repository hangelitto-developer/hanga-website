-- 한가트레이딩 상담 및 견적문의 저장 표
-- Supabase > SQL Editor 에서 실행

create table if not exists public.inquiries (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  inquiry_type  text,                       -- 문의 유형
  category      text,                       -- 관심 사업분야 (automation/processing/materials/consumables/consulting/etc/as)
  product       text,                       -- 문의 제품 (사업 분야 페이지의 견적문의 버튼으로 자동 입력)
  company       text not null,              -- 회사명
  name          text not null,              -- 담당자명
  phone         text not null,              -- 연락처
  email         text,                       -- 이메일
  wechat        text,                       -- 위챗/카카오톡 ID
  message       text not null,              -- 문의 내용
  attachments   text[],                     -- 첨부파일 Storage 경로 목록
  lang          text default 'ko',          -- 문의 언어 (ko/zh/en)
  status        text not null default 'new' -- 처리 상태 (new/reviewing/approved/rejected)
);

-- 외부 접근 잠금: 저장은 서버(Cloudflare Function, service_role 키)만
alter table public.inquiries enable row level security;

-- 이미 예전 정의로 표를 만든 경우에만 실행
-- alter table public.inquiries add column if not exists inquiry_type text;
-- alter table public.inquiries add column if not exists attachments text[];
-- alter table public.inquiries add column if not exists product text;

-- 첨부파일 보관용 비공개 버킷 (외부 공개 안 함, 서버 키로만 올리고 내려받음)
insert into storage.buckets (id, name, public, file_size_limit)
values ('inquiry-files', 'inquiry-files', false, 10485760)
on conflict (id) do nothing;


-- 직원용 관리자 페이지 (2027-01-02, migration admin_page)
alter table public.inquiries add column if not exists memo text;
alter table public.inquiries add column if not exists updated_at timestamptz;
alter table public.inquiries add column if not exists updated_by text;
-- 직원 명단. 실제 메일 주소는 여기 적지 말고(공개 저장소) Supabase에서 직접 추가. role: editor(보기·메모·검토 중) / admin(승인·반려까지)
create table if not exists public.staff (
  email text primary key check (email = lower(email)), name text not null,
  role text not null default 'editor' check (role in ('editor','admin')),
  active boolean not null default true, created_at timestamptz not null default now()
);
-- 로그인 번호, 로그인 상태 (해시만 저장)
create table if not exists public.staff_codes (
  id bigint generated always as identity primary key, email text not null references public.staff(email) on delete cascade,
  code_hash text not null, attempts int not null default 0, created_at timestamptz not null default now(), expires_at timestamptz not null
);
create index if not exists staff_codes_email on public.staff_codes (email, created_at desc);
create table if not exists public.staff_sessions (
  token_hash text primary key, email text not null references public.staff(email) on delete cascade,
  created_at timestamptz not null default now(), expires_at timestamptz not null
);
create index if not exists staff_sessions_email on public.staff_sessions (email);
-- 처리 기록
create table if not exists public.inquiry_log (
  id bigint generated always as identity primary key, inquiry_id bigint not null references public.inquiries(id) on delete cascade,
  at timestamptz not null default now(), by text not null, action text not null
);
create index if not exists inquiry_log_inquiry on public.inquiry_log (inquiry_id, at desc);
alter table public.staff enable row level security;
alter table public.staff_codes enable row level security;
alter table public.staff_sessions enable row level security;
alter table public.inquiry_log enable row level security;
revoke all on public.staff, public.staff_codes, public.staff_sessions, public.inquiry_log from anon, authenticated;
grant all on public.staff, public.staff_codes, public.staff_sessions, public.inquiry_log to service_role;
