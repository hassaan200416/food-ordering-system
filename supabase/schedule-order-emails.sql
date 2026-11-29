-- Store canteen_project_url and canteen_email_worker_secret in Vault before running.
create extension if not exists pg_net;

select cron.schedule('canteen-send-order-emails', '* * * * *', $job$
  select net.http_post(
    url := rtrim(project.decrypted_secret, '/') || '/functions/v1/send-order-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || worker.decrypted_secret
    ),
    body := '{}'::jsonb
  )
  from vault.decrypted_secrets project
  cross join vault.decrypted_secrets worker
  where project.name = 'canteen_project_url'
    and worker.name = 'canteen_email_worker_secret';
$job$);