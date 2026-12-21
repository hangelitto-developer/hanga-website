# 한가트레이딩 홈페이지 (HANGA TRADING)

한국 식품공장을 대상으로 하는 B2B 카탈로그 겸 상담 사이트. 대표가 공장을 돌며 **휴대폰으로 보여주는 용도**가 크므로 모바일 가시성이 최우선.

## 회사 정보 (명함 기준, 사이트에 사용 중)
- 한국 본사: HANGA TRADING / 중국 법인: 青岛韩嘉行国际贸易有限公司 (Qingdao Hanjiaxing International Trading Co., Ltd.)
- 대표: 한승욱 (Han Seung Wook, 韩承郁)
- Korea +82 10-2330-6183 / China +86 183-7542-6702 / hangelita@hanmail.net / WeChat hangelita88
- 중국 주소: 山东省青岛市城阳区城阳街道长城路89号广告产业园36号楼510户
- 경력 표기: **30년** (1998년부터). 27년 표기는 쓰지 않음.
- 중국어 상호는 **韩嘉行** (다른 이름 쓰지 말 것)

## 기술 스택 (확정)
- GitHub(코드) → Cloudflare Workers + 정적 자산(호스팅, main 푸시 시 자동 배포. 대시보드가 Pages 대신 Workers로 만들어서 그에 맞춤) → Supabase(Seoul 리전, 문의 저장)
- 도메인 hangatrading.com: Google Workspace에서 구매, 회사 메일이 묶여 있음. **DNS를 Cloudflare로 옮길 때 MX·SPF·DKIM 기록을 반드시 옮길 것** (안 하면 메일 끊김). 도메인 연결은 맨 마지막.
- 비밀값(Supabase service_role 키, DB 비밀번호)은 절대 커밋하지 말 것. Cloudflare Worker 환경변수(Secret)에만 저장.

## 현재 상태
- 구조: `public/index.html`(사이트 전체), `src/worker.js`(진입점, `/api/inquiry`만 처리), `src/inquiry.js`(문의 접수), `wrangler.jsonc`(이름 `hanga-website`, `keep_vars: true`).
- 해시 라우팅: `#home`(기본) / `#about` / `#contact` / 사업 분야 `#automation` `#processing` `#materials` `#consumables` `#consulting` (`SL` 배열)
- 사업 분야 페이지: 내용은 `B` 객체(언어별 `B.biz[0..4]`: `l` 소개, `f` 주력 설비(선택), `it` 품목 `[이름, 설명, 문의유형 번호]`), 틀은 `bizPage()`. 06 추가 시 `SL`·`cats`·`B.biz`에 한 칸씩 추가.
- 품목의 견적문의 버튼 → `#contact?b=<slug>&i=<번호>` → `pre()`가 문의 유형·관심 사업분야(값은 slug)·문의 제품(`prd`) 자동 입력 후 주소를 `#contact`로 정리.
- 품목 설명 문구는 초안(대표 확인 전). 사양·수치 주장은 넣지 않았음.
- 언어 3개: ko / zh(简体, `zh-CN`) / en. 문구는 스크립트 안 `T`, `X`, `Y`, `Z`, `CC` 객체에 언어별로 있음. 선택 언어는 localStorage `hanga-lang`.
- 남아 있는 시안 시절 코드: 변형 `v`는 1(B 시안)로 고정. `hero()`의 다른 분기(v 0,2,3,4)와 관련 CSS는 정리해도 됨.
- `window.claude?.hot`는 claude.ai 미리보기용 흔적(무해, 정리해도 됨). `claude:search` 메타는 삭제함.
- 링크 미리보기: `<head>`의 og 태그 + `public/og.png`(1200×630), 탭 아이콘 `favicon.svg`·`apple-touch-icon.png`. **og:url·og:image가 workers.dev 주소라 도메인 연결 후 https://hangatrading.com 으로 바꿀 것.**
- 통계: Cloudflare Web Analytics(쿠키 없음), 본문 끝 beacon 스크립트. 사이트 host는 workers.dev로 등록됨, 도메인 연결 후 Web Analytics에서 도메인 추가 필요할 수 있음. 해시 라우팅이라 페이지별 구분은 안 됨. GA4는 대표가 측정 ID 주면 추가(개인정보 문구에 통계 수집 한 줄 필요).

## 디자인 결정
- 참고 사이트: RoboCook(robocookeng.imweb.me) 느낌을 대표가 가장 선호. 구성: 상단 색 띠 → 흰 헤더(로고·검색·아이콘) → 메뉴 줄 → 전체 화면 어두운 사진 히어로 + 큰 중앙 제목 + 테두리 버튼 → 짙은 바탕 사업 카드 → 가운데 정렬 소개 + 사진 배너 → 좌우 분할 CTA → 하단.
- **B 시안(네이비 골드)** 확정. 색: 레드 `#c63a2f`, 골드 `#b5944d`(버튼은 `#a8873f`), 네이비 `#1b1e27`.
- 글꼴: Pretendard(한/영), Noto Sans SC(중), Inter(영문 로고·숫자).
- 로고: 명함 원본을 보고 SVG로 다시 그림(`LOGO()` 함수, viewBox 0 0 142 202). 원본 파일 받으면 교체.
- 대표가 싫어하는 것: **"AI 티"** (박스형 배지, 큰 숫자+회색 설명 나열, 모서리 장식 같은 템플릿 느낌), **같은 문구 반복**. 각 문구는 페이지당 한 번만.

## 메뉴 (확정)
회사 소개 · 자동화 설비 · 식품가공·포장설비 · 공장 기자재 · 식품공장 소모품 · 식품공장 컨설팅 + 오른쪽 강조 버튼 **상담 및 견적문의**

## 5대 사업 품목 (대표 지시: 일단 그대로. AGV·AMR은 삭제됨)
1. 자동화 설비: 협동로봇·팔레타이저, 전동 핸드카, 자동 이송·적재설비, 로봇 기반 공정 자동화
2. 식품가공·포장설비: 세척기·절단기·탈피기, 가열·살균·혼합설비, 충전기·포장기, 규조토 여과설비, 식품 생산라인 (주력: 감자 스팀필러, 규조토 여과설비, 김치 생산라인, 스틱 포장설비)
3. 공장 기자재 (**스테인리스 복합판넬 최우선**: 대표 지시 2026-12-20. 올해 협력사와 세 차례 업체에 설치 중인 분야. 페이지에서 단독 '주력 품목'으로 크게 표시. 설치 실적 숫자는 대표 확인 전이라 사이트에 안 씀): 스테인리스 복합판넬, 스테인리스 위생문, 세척용 릴호스, 유량계·스팀필터, 배관·밸브·LED 조명
4. 식품공장 소모품: 니트릴·PU 장갑, 팔레트랩·기계식 테이프, 카트리지 필터, 위생복·마스크·위생모, 색상별 위생 청소도구
5. 식품공장 컨설팅: 공장 신설·증설 기획, 공정 설계·레이아웃, 생산성 향상·원가절감, 작업인원 효율화, 맞춤형 설비 발굴·소싱
- 06 식품·원재료(수출입)는 나중에 추가할 자리만 고려.

## 연락처 노출 위치
- 중국 번호: 대표가 "한국에선 못 받는다"며 상단 띠·하단에서 뺐고, 이후 "그대로 둬"라고 해서 **상담 페이지 연락처 칸에만** 있음. 상단 띠·하단에 다시 넣을지는 미확인.

## 임시 자리 (실제 자료 받으면 교체)
- 모든 사진(히어로 1920×1080, 사업 카드, 대표 현장 사진). 제조사 사진은 허락 없이 쓰지 말 것.
- **사진 규칙 (대표 지시 2026-12-20):** 중국 기계 위주로 넣는다. **브랜드(로고·상호·모델명 글자)는 가린다.** 품목마다 대표적인 사진 한 장. 사진을 받으면 로고·글자 위치를 확인해 흐림 처리하고, 대표에게 다시 확인받을 것.
- 사진 진행(2026-12-20): 23칸 후보는 비공개 Claude 시트(제조사 이름 포함, 저장소에 적지 말 것)에 정리. 8칸을 넣은 미리보기만 만들어 보여줌(제조사 사진 7장은 로고 흐림, 판넬은 대표가 보낸 포장 판넬 사진). 이후 대표가 판넬 사진(공장 전경, 대표가 보낸 사진)만 실제 사이트에 올리라고 함 → 이후 대표가 보낸 구성안대로 사진 묶음으로 교체: `public/img/panel-main.jpg`(대표가 보낸 정리된 공장 전경) + `panel-1~3.jpg`(복도·노란 배관 벽·문 옆 벽), 문구는 `IMGCAP`(3개 언어). `IMG` 값이 배열이면 큰 사진 1장 + 작은 사진 3장 묶음으로 나옴. 제조사 사진은 허락 전이라 계속 미리보기만. 소모품: 대표가 보낸 실제 사진으로 `gloves.jpg`(니트릴+PU 장갑), `tape.jpg`(자동용 랩 롤 + 기계식 테이프) 넣음. 장갑·테이프·랩은 배경을 지우고(rembg) 밝은 회색 배경에 나란히 놓음. 큰 랩 1개 박스=자동 포장기용, 4개 박스=수동용(대표 설명). 장갑 상자·테이프 상자 사진은 상표가 커서 안 씀. 제품 그림(SVG)은 대표가 '실제처럼 안 느껴진다'며 거절. 대표가 보낸 판넬 사진 2장·영상 3개는 세로·저화질이라 가로 고화질 현장 사진 요청 중.
- 개인정보 보유 기간 문구, 카카오톡 채널(없음).
- WeChat·카카오톡 QR: 대표가 준 사진에서 주소를 읽어 선명하게 다시 만듦(`public/qr-wechat.png`, `public/qr-kakao.png`). 상담 페이지 '바로 연락하기' 칸에 있음. 주소가 바뀌면 다시 생성.

## 다음 할 일 (대표와 한 단계씩 컨펌하며 진행)
1. ~~사업 분야 페이지 5개~~ (완료, 문구 대표 확인 필요)
2. 상담 양식 연결: 코드 완료(`src/inquiry.js`, Supabase 저장 + Resend 메일 알림 + `AUTO_REPLY=1`이면 고객 접수 메일, 첨부는 Storage 비공개 버킷 `inquiry-files`). Supabase: 서울(ap-northeast-2) 프로젝트 `hanga-website`에 표·RLS·버킷 적용 완료(2026-12-20). 처음 만든 아일랜드 프로젝트는 쓰지 않음(대표가 대시보드에서 삭제). Cloudflare Worker에 `SUPABASE_URL`·`SUPABASE_SERVICE_ROLE_KEY`(둘 다 Secret) 들어감. 2026-12-20 workers.dev에서 실제 문의 저장 성공 확인(시험 행은 삭제). Resend 연결 완료: 계정 메일 hangelitto@hangatrading.com(GitHub 로그인), `NOTIFY_TO`=그 주소, `MAIL_FROM`=`HANGA TRADING <onboarding@resend.dev>`, `RESEND_API_KEY`(Secret). 알림 메일 받은편지함 도착 확인. 도메인 인증 전이라 알림은 그 한 주소로만 가능, `AUTO_REPLY`는 아직 넣지 않음. 남은 것: 첨부파일 실환경 시험, 도메인 인증 후 MAIL_FROM을 noreply@hangatrading.com으로 바꾸고 AUTO_REPLY=1. 설정 순서는 README.md.
3. ~~GitHub 저장소~~ 완료: `hangelitto-developer/hanga-website` (**public**, 기본 브랜치 main) → Cloudflare Workers 프로젝트 `hanga-website` 대표가 생성·GitHub 연결함(첫 빌드는 Pages용 구조라 실패, Workers 구조로 바꿔 다시 올림) → 주소 https://hanga-website.hangelitto.workers.dev (`workers_dev: true`) → 도메인 연결.
- Cloudflare·Supabase 커넥터 연결돼 있으면 설정 이름 확인·로그 확인은 Claude가 직접. 비밀 키 값은 대표가 대시보드에서 직접 입력(대표가 Variables and Secrets 화면에서 새 줄 추가를 헷갈려함: 기존 줄 수정 아님, Build 변수 칸 아님).
- 도메인: hangatrading.com을 Cloudflare에 추가하는 중(네임서버는 아직 안 바꿈). Cloudflare 목록에 메일 기록 3개(MX smtp.google.com, SPF, DKIM google._domainkey) 있음 확인. Squarespace 원본과 Cloudflare의 MX·SPF·DKIM 값 전체 대조 완료(일치, DMARC는 양쪽 다 없음). 2026-12-20 Squarespace DNSSEC이 켜져 있어 대표가 **끔**(2026-12-20). 2026-12-21 이후 Squarespace '도메인 네임서버'에서 ajay.ns.cloudflare.com / keyla.ns.cloudflare.com 으로 변경. Cloudflare 영역 상태는 pending. Squarespace A 4개·www CNAME은 사이트 연결 때 교체. 대표가 DNS 용어에 익숙하지 않으니 한 번에 한 단계만 안내할 것.
- 참고: Supabase 무료 플랜은 활동이 적으면 일주일 뒤 일시정지될 수 있음. 메일 알림을 함께 보내 문의 유실을 막을 것.

- 2026-12-20 추가: 공장 기자재에 `버터플라이 밸브·밸브류`, `UV 살균기·자외선 살균 램프`(램프는 일본 브랜드 → 글자 가림) 품목, 그리고 `실험·품질관리 장비` 섹션(`biz[n].s={h,it}`, 미세저울)을 넣음. 위생문 사진 door.jpg, 릴호스 reel.jpg, 소모품 위생복 hygiene.jpg, 위생 배관·LED piping.jpg(모두 AI 생성 이미지, 상표 없음). 가공·포장 주력 `스틱형 자동포장기`(이름 변경) 사진 stick.jpg(대표가 보낸 현장 사진, 제조사 명판·라벨 가림). `유량계·스팀필터`를 `유량계`와 `스팀 여과 하우징 필터`(steamfilter.jpg, 대표의 제안 자료 속 제품 사진)로 나눔 → IMG 번호가 한 칸씩 밀림. 가공·포장: 규조토 여과설비 사진 defilter.jpg(수입 예정 중국 제품, 제조사 명판·상자 글씨 가림), 새 품목 `맞춤 제작 식품용 보관탱크`(tank.jpg = AI 생성 사진. 랩에 싸인 납품 사진은 볼품없다고 해서 뺌). 사진: flowmeter.jpg(상표·자산 스티커 가림), valve.jpg(JMV 각인·로고·상자 글씨 가림), uv.jpg, balance.jpg(상표 가림, 배경 제거), filter.jpg(스트링 와운드+복합 부직포, 대표가 보낸 카탈로그·제조사 사진은 안 씀).
- 2026-12-20 가공·포장 주력 정리(대표 요청): 감자 스팀필러 삭제, 순서 = 김치 생산라인 → 자동포장기("스틱형" 빼고 이름 변경, 사진 autopack.jpg = 조합저울+로터리 파우치 포장기와 스틱 포장기 현장 사진 두 장을 나란히, 작업자 얼굴·명판 가림, stick.jpg 삭제) → 규조토 여과설비. 검색 태그·문의 예시도 김치 생산라인으로 바꿈.
- 메인 사진 자리: `public/index.html`의 `HERO`(첫 화면 배경, 16:9)와 `BIMG`(5대 사업 카드, 4:3, SL 순서)에 파일 이름을 넣으면 됨. 비어 있으면 회색 빈칸. 대표가 AI로 만들 예정(2026-12-20).

## AI 상담(예정)
- 2026-12-20 대표 결정: AI 상담은 Claude Sonnet 5.5로 만든다(예상 월 300건 약 5만 원). 사진·도메인 다음 순서.
- 방식: 공개용 회사·제품 자료와 FAQ를 프롬프트에 넣고(캐시), 기존 Cloudflare Worker에 붙인다. 학습(파인튜닝) 안 함.
- 보안: API 키는 Worker Secret에만. Turnstile, IP별 횟수·글자 수 제한, Anthropic 콘솔 월 사용 한도. 내부 소싱 정보(제조사·매입가·연락처)는 자료에 넣지 않음. DB 접근 도구 없음.
- 가격·납기·계약은 답하지 않고 문의 접수(Supabase+Resend)로 넘김. 상담 기록 저장 시 보관 기간과 개인정보 문구 수정.
- 준비물: 대표가 정리할 회사 소개·제품 설명·FAQ 10~20개, Anthropic 콘솔 계정(선불 충전).
- 2026-12-20 담당자 의견(현장 배경 지저분한 사진 싫음) → valve.jpg(정면 사진), defilter.jpg를 배경 제거·밝은 회색 배경으로 교체(이후 defilter.jpg는 대표가 AI로 배경만 바꾼 사진으로 다시 교체, 제어함 명판 흐림). 상표(주물 마크, 명판, 용기 글자)는 계속 흐림. 유량계·자동포장기·판넬은 현장 사진 유지(배경 제거 결과가 나빴음).
- 2026-12-20 flowmeter.jpg를 AI로 다시 만든 사진(원본1 참고, 상표·글자 없음)으로 교체. 첫 AI 사진은 정면 대칭이라 AI 티가 강해서, 천장 배관에 비스듬히 달린 자연스러운 구도로 다시 교체.
- 2026-12-21 tape.jpg(랩·테이프), balance.jpg(미세저울), filter.jpg(필터 2종)를 대표가 보낸 AI 정사각형 사진으로 교체(양옆은 배경색으로 늘려 16:10). 상표 없음.
