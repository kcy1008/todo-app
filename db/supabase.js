const { createClient } = require('@supabase/supabase-js');

const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error('.env에 SUPABASE_URL과 SUPABASE_ANON_KEY를 설정해 주세요.');
}

// 회원가입·로그인·토큰 검증·갱신용 기본 클라이언트 (anon key만 사용)
const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// 사용자 JWT를 Authorization 헤더에 실어 보내는 클라이언트
// → Supabase가 auth.uid()를 이 토큰에서 읽어 RLS 정책을 적용함
// → service_role 키는 사용하지 않음
function createUserClient(accessToken) {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

module.exports = { anonClient, createUserClient };
