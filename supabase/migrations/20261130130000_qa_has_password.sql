-- QA H44 (testeo del 2026-11-20): cambiar la contraseña en Perfil no pedía la actual, así que
-- quien cogiera el móvil desbloqueado podía cambiarla y dejar fuera al dueño. La app pide ahora la
-- actual, pero quien siempre entró con un código o con Google no tiene: para no pedirle algo que
-- no existe, la app pregunta aquí si la hay. Solo dice sí o no, y solo de tu propia cuenta.

create or replace function public.has_password()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select u.encrypted_password is not null and u.encrypted_password <> ''
     from auth.users u
     where u.id = (select auth.uid())),
    false)
$$;

revoke execute on function public.has_password() from public, anon;
grant execute on function public.has_password() to authenticated;

-- QA H16 (captcha) y H44: la contraseña actual se comprueba aquí, con la sesión que ya hay, en vez
-- de entrando otra vez con ella. Con Turnstile activado, entrar pide un comprobante de Cloudflare y
-- la comprobación fallaría; además, así no se abre una sesión nueva. Solo de tu propia cuenta. Una
-- pausa corta en cada intento frena a quien quiera adivinarla con tu sesión.
create or replace function public.verify_current_password(p_password text)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  ok boolean;
begin
  perform pg_sleep(0.3);
  select u.encrypted_password is not null and u.encrypted_password <> ''
         and u.encrypted_password = extensions.crypt(p_password, u.encrypted_password)
    into ok
  from auth.users u
  where u.id = (select auth.uid());
  return coalesce(ok, false);
end
$$;

revoke execute on function public.verify_current_password(text) from public, anon;
grant execute on function public.verify_current_password(text) to authenticated;
