-- 한가트레이딩 상담 및 견적문의 저장 표
-- Supabase > SQL Editor 에서 실행

create table if not exists public.inquiries (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  inquiry_type  text,                       -- 문의 유형
  category      text,                       -- 관심 사업분야 (automation/processing/materials/consumables/consulting/etc/as/partner)
  product       text,                       -- 문의 제품 (사업 분야 페이지의 견적문의 버튼으로 자동 입력)
  company       text not null,              -- 회사명
  name          text not null,              -- 담당자명
  phone         text not null,              -- 연락처
  email         text,                       -- 이메일
  wechat        text,                       -- 위챗/카카오톡 ID
  message       text not null,              -- 문의 내용
  attachments   text[],                     -- 첨부파일 Storage 경로 목록
  lang          text default 'ko',          -- 문의 언어 (ko/zh/en)
  status        text not null default 'new' -- 처리 상태 (new/진행/완료)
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
