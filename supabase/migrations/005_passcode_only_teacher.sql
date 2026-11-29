-- ============================================================================
-- 005_passcode_only_teacher.sql
-- Enables Single-Passcode Teacher Portal Access (NO inner email login needed!)
-- Syncs the internal teacher account with the Teacher Gate Passcode (123456789)
-- and provides an RPC so changing the Teacher Passcode in-app updates Supabase too.
-- ============================================================================

-- 1. Sync primary teacher account password to default Teacher Gate Passcode (123456789)
UPDATE auth.users
SET encrypted_password = extensions.crypt('123456789', extensions.gen_salt('bf')),
    email_confirmed_at = COALESCE(email_confirmed_at, now()),
    raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"teacher_vault_code":"123456789"}'::jsonb,
    updated_at = now()
WHERE email = 'kanokwanmail2547@gmail.com';

-- 2. Allow authenticated teacher session to update the Teacher Gate Passcode seamlessly
CREATE OR REPLACE FUNCTION public.sync_teacher_gate_password(
  p_new_code TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := trim(COALESCE(p_new_code, ''));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF char_length(v_clean) < 6 THEN
    RAISE EXCEPTION 'รหัสผ่านคุณครูต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
  END IF;

  UPDATE auth.users
  SET encrypted_password = extensions.crypt(v_clean, extensions.gen_salt('bf')),
      raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('teacher_vault_code', v_clean),
      updated_at = now()
  WHERE id = auth.uid();

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.sync_teacher_gate_password(TEXT) TO authenticated;
