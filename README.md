# FoodOrder

FoodOrder serves one campus canteen through a React and Vite web app backed by Supabase Auth, PostgreSQL, and Realtime.

| Portal | Routes | Workflow |
| --- | --- | --- |
| Customer | `/`, `/menu`, `/dashboard`, `/cart`, `/my-orders`, `/profile` | Browse, order, track, review, and update contact details |
| Staff | `/staff`, `/staff/menu` | Accept or reject orders, record cash on delivery, and maintain the menu |
| Admin | `/admin`, `/admin/users`, `/admin/settings` | Generate reports, manage roles, and configure ordering hours and preparation time |

`/orders` and the SQA test plan's `/staff-dashboard` URLs also work.

## Run the frontend

Use Node.js 22.12 or later. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` using the project URL and public client key. Keep server credentials out of variables prefixed with `VITE_`.

```sh
npm ci
npm run dev
npm run lint
npm run build
npm run preview
```

Deploy `dist/` to an HTTPS web host with SPA fallback to `index.html`, including for direct visits to nested routes. [vercel.json](vercel.json) configures this for Vercel. Import the repository using the Vite preset, with `npm run build` and `dist` as the output directory. Add the two public `VITE_SUPABASE_*` variables in Vercel and add the HTTPS deployment URL to Supabase Auth URL Configuration. Apply the matching migrations before switching traffic to this build. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

## Configure the existing Supabase project

1. Apply the numbered SQL files in [supabase/migrations](supabase/migrations) in order on staging, then on the target project. They expect the five tables and profile-creation trigger from the supplied project schema. The migrations preserve existing orders, menu rows, and user roles. Check existing staff and admin assignments against authorized accounts before rollout, because the original schema accepted role metadata during registration.
2. Keep Supabase email/password auth enabled. Configure a project SMTP provider and allowed redirect URLs if email confirmations are used. Verify that a duplicate registration produces the expected inline error with the project's signup configuration.
3. Enable the PostgreSQL Password Verification Attempt Auth Hook and select `public.canteen_password_attempt`. Hosted Supabase lists this hook for Team and Enterprise plans. This configuration is needed for FR-02 enforcement on the Auth endpoint. [Supabase Auth Hooks](https://supabase.com/docs/guides/auth/auth-hooks)
4. Assign the first trusted administrator by user UUID using the SQL Editor. That administrator can assign staff and additional administrators through Users.
5. Confirm the canteen's ordering hours and preparation estimate under Admin Settings. The initial values are 08:00–18:00 Pakistan time and 20 minutes. Supabase Cron checks for expired orders every five seconds. The staff endpoint enforces the exact five-minute acceptance deadline. [Supabase Cron](https://supabase.com/docs/guides/cron)

### Signup and order status emails on a free budget

Create a Brevo Free account and verify a sender address you control. Brevo may rewrite the sender address if its domain has not been authenticated. The current free quota is 300 emails per day across both registration and order emails. [Brevo Free quota](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) · [Brevo sender rewriting](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders)

For account confirmation, enable custom SMTP in Supabase Auth. Use `smtp-relay.brevo.com`, port `587`, the SMTP login shown by Brevo, and a Brevo SMTP key as the password. Set the verified address as the sender. Keep email confirmation enabled for a deployment that accepts real accounts. [Brevo SMTP setup](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP) · [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

For order updates and automatic rejection notices, deploy the worker and set its Supabase Edge Function secrets from the dashboard or CLI environment.

```sh
supabase functions deploy send-order-emails --no-verify-jwt
```

Set `BREVO_API_KEY` to a Brevo API key, `ORDER_EMAIL_FROM` to the verified sender address, and `ORDER_EMAIL_WORKER_SECRET` to a randomly generated, high-entropy shared secret. Add `canteen_project_url` and `canteen_email_worker_secret` to Supabase Vault, using the same shared secret as the worker. Run [the email scheduler SQL](supabase/schedule-order-emails.sql). Use controlled recipient addresses before activating the worker on a database with queued test notifications. [Supabase scheduled functions](https://supabase.com/docs/guides/functions/schedule-functions) · [Brevo transactional API](https://developers.brevo.com/reference/send-transac-email)

### Login lockout without a paid Supabase plan

Run the isolated [FR-02 Docker demo](tests/fr02/README.md) to record a local result separately from the hosted result. It uses the existing lockout function and a new local test account.

For the full FR-02 behavior, run Supabase on an existing machine using the self-hosted Docker setup and set the following variables on the Auth service. Install the project schema and migrations in that instance before enabling the hook. Run the frontend against that instance's project URL and public key. A Vercel frontend needs a publicly reachable HTTPS Supabase endpoint, so use local frontend hosting for the local-only demo.

```dotenv
GOTRUE_HOOK_PASSWORD_VERIFICATION_ATTEMPT_ENABLED=true
GOTRUE_HOOK_PASSWORD_VERIFICATION_ATTEMPT_URI=pg-functions://postgres/public/canteen_password_attempt
```

[Self-hosted Supabase Auth Hooks](https://supabase.com/docs/guides/self-hosting/self-hosted-auth-hooks)

## Acceptance testing

| Requirement | Evidence to collect on staging |
| --- | --- |
| FR-01, FR-02, IR-01 | Registration success, duplicate and invalid fields, role redirects, three failed sign-ins, locked correct-password attempt, and recovery after 15 minutes |
| FR-03–FR-06 | Menu search/filter, cart arithmetic, empty-cart feedback, checkout confirmation and estimate, and status updates in a separate customer session |
| FR-07, IR-02 | Staff acceptance, staff rejection, automatic rejection after five minutes, customer status update, and delivered email containing order ID and status |
| FR-08, FR-09 | Add, edit, remove and availability updates; reviews only for a customer's delivered order and one review per order |
| FR-10 | Inclusive Pakistan-time date range, all-order count, delivered-order revenue, and top items by quantity across non-rejected orders |
| NFR-01 | The test plan uses 50 users at 3 seconds. The SRS also requires 100 users at 3 seconds and 300 users at 5 seconds. Record results for all three levels and measure authenticated browser and API behavior as well as the HTML response. |
| NFR-02, IR-03 | Supabase Auth password storage, deployed HTTPS, role and row restrictions, and parameterized requests |
| NFR-03, NFR-04 | Measure 99% uptime during confirmed operating hours, verify the maintenance window, and observe first-time users registering and placing an order within five minutes |
| CON-01–CON-04 | Web deployment on a standard host, cash on delivery, single canteen |

Run [the Selenium checks](tests/selenium.cjs) with `selenium-webdriver` installed for the test runner. Set `CANTEEN_URL` to the preview or staging URL, and `CANTEEN_TEST_EMAIL` and `CANTEEN_TEST_PASSWORD` to a verified staging customer account. Use `node tests/selenium.cjs` for registration validation and login or `node tests/selenium.cjs --invalid-only` for registration validation alone. Chrome is the default. Set `CANTEEN_BROWSER` to `firefox` or `MicrosoftEdge` to repeat on those browsers.

Use [the JMeter plan](tests/menu-load.jmx) against an authorized staging deployment. Run each tier separately and retain the results.

```sh
jmeter -n -t tests/menu-load.jmx -l menu-50.jtl -Jhost=staging.example.com -Jprotocol=https -Jport=443 -Jusers=50 -Jmax_ms=3000
jmeter -n -t tests/menu-load.jmx -l menu-100.jtl -Jhost=staging.example.com -Jprotocol=https -Jport=443 -Jusers=100 -Jmax_ms=3000
jmeter -n -t tests/menu-load.jmx -l menu-300.jtl -Jhost=staging.example.com -Jprotocol=https -Jport=443 -Jusers=300 -Jmax_ms=5000
```

The November test plan assigns TC-19 to both Selenium login and JMeter in its detailed cases. Record them as separate results. The test lead records manual results, closes and retests defects, and signs off after the exit criteria are met.
