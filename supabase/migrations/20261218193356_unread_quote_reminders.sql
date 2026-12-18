-- Track the first administrator who views each quote request.
create extension if not exists pg_cron;
create extension if not exists pg_net;

alter table public.demandes
  add column if not exists lu_le timestamptz,
  add column if not exists lu_par uuid references auth.users(id) on delete set null,
  add column if not exists prochaine_notification_le timestamptz;

-- Give existing requests a 12-hour grace period after rollout. New requests
-- receive their first reminder deadline from the column default below.
update public.demandes
set prochaine_notification_le = now() + interval '12 hours'
where prochaine_notification_le is null
  and lu_le is null;

alter table public.demandes
  alter column prochaine_notification_le
  set default (now() + interval '12 hours');

create index if not exists demandes_unread_reminder_due_idx
  on public.demandes (prochaine_notification_le)
  where lu_le is null;

comment on column public.demandes.lu_le is
  'Date à laquelle un administrateur a vu la demande pour la première fois.';
comment on column public.demandes.lu_par is
  'Premier administrateur ayant vu la demande.';
comment on column public.demandes.prochaine_notification_le is
  'Prochaine échéance d’un rappel, repoussée de 12 h après un envoi réussi.';

-- The shared cron token is generated in Vault so it never appears in GitHub.
do $$
begin
  if not exists (
    select 1
    from vault.secrets
    where name = 'quote_reminder_cron_secret'
  ) then
    perform vault.create_secret(
      encode(gen_random_bytes(32), 'hex'),
      'quote_reminder_cron_secret',
      'Authorization for the scheduled unread quote reminder function'
    );
  end if;
end
$$;

-- Only the service role used by the Edge Function may validate the Vault token.
create or replace function public.is_quote_reminder_cron_secret(candidate_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select candidate_secret is not null and exists (
    select 1
    from vault.decrypted_secrets
    where name = 'quote_reminder_cron_secret'
      and decrypted_secret = candidate_secret
  );
$function$;

revoke all on function public.is_quote_reminder_cron_secret(text)
  from public, anon, authenticated;
grant execute on function public.is_quote_reminder_cron_secret(text)
  to service_role;

-- Check every 15 minutes; the Edge Function sends only reminders whose
-- per-request deadline has passed, then advances each deadline by 12 hours.
select cron.schedule(
  'quote-reminders-every-15-min',
  '*/15 * * * *',
  $job$
    select case
      when exists (
        select 1
        from public.demandes
        where lu_le is null
          and prochaine_notification_le <= now()
      )
      and exists (
        select 1
        from public.appareils_notifications
      )
      then net.http_post(
        url := 'https://kbibazroiefrrprsxjra.supabase.co/functions/v1/rappels-demandes-non-lues',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'apikey', 'sb_publishable_DXxIjZ_ndI9jJzhLGI42Yg_KKCkDUWX',
          'Authorization', 'Bearer sb_publishable_DXxIjZ_ndI9jJzhLGI42Yg_KKCkDUWX',
          'x-quote-reminder-secret',
            (select decrypted_secret
             from vault.decrypted_secrets
             where name = 'quote_reminder_cron_secret')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 10000
      )
      else null
    end;
  $job$
);

