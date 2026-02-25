# Database Patterns — {{CLINIC_NAME}}

## RLS Policy Patterns

### Own Data Access
```sql
CREATE POLICY "users_own_data" ON patient_profiles
  FOR ALL USING (auth.uid() = user_id);
```

### Doctor Access to Patients
```sql
CREATE POLICY "doctor_sees_patients" ON patient_profiles
  FOR SELECT USING (
    (auth.jwt()->'app_metadata'->>'role')::text = 'doctor'
    AND (auth.jwt()->'app_metadata'->>'status')::text = 'approved'
  );
```

### Admin Full Access
```sql
CREATE POLICY "admin_full_access" ON patient_profiles
  FOR ALL USING (
    (auth.jwt()->'app_metadata'->>'role')::text = 'admin'
  );
```

**CRITICAL**: Always use `app_metadata` (not `user_metadata`). Users can modify
their own `user_metadata` via Supabase client — privilege escalation risk.

## Helper Functions

All use `SECURITY DEFINER + SET search_path = ''`:

```sql
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
  SELECT (auth.jwt()->'app_metadata'->>'role')::text = 'admin';
$$ LANGUAGE sql SECURITY DEFINER SET search_path = '';
```

## Registration Trigger

`handle_new_user()` — explicit enum casts required:

```sql
-- CORRECT: explicit cast
v_role::user_role

-- WRONG: implicit cast fails
v_role  -- ERROR: column "role" is of type user_role but expression is of type text
```

Always include EXCEPTION handler for debugging.

## Audit Trigger (Noise Suppression)

Suppress `updated_at` / `last_login_at` timestamp-only changes:

```sql
IF TG_OP = 'UPDATE' THEN
  IF to_jsonb(OLD) - 'updated_at' - 'last_login_at' =
     to_jsonb(NEW) - 'updated_at' - 'last_login_at' THEN
    RETURN NEW; -- Skip audit for timestamp-only changes
  END IF;
END IF;
```

## Views with RLS

Use `security_invoker = true` for RLS passthrough:

```sql
CREATE VIEW patient_profiles_summary
WITH (security_invoker = true) AS
SELECT id, masked_email, masked_phone, ...
FROM patient_profiles;
```

## Migration Naming

```
001_base_schema.sql
002_rls_policies.sql
003_helper_functions.sql
...
```

Sequential numbering, descriptive names. One concern per migration.
