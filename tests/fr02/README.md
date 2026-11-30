# FR-02 local lockout verification

This uses Docker Desktop with WSL 2, the Supabase CLI, and Node.js 22. It runs a separate local Supabase project and loads the lockout function from the FoodOrder migration. The API runs on port 55421 and the test creates a fresh local account on each run.

## Demonstrate in the browser

With Docker Desktop running, open PowerShell in the FoodOrder repository:

```powershell
$env:Path = 'D:\DockerDesktop\resources\bin;' + $env:Path
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\fr02\demo.ps1 -Action Frontend
```

Open [the local FoodOrder login](http://127.0.0.1:55425/login). This preview uses the actual FoodOrder frontend with a local profile and sample menu so successful sign-in leads to the customer dashboard. The demo covers registration, sign-in, and the dashboard. Use the hosted site for ordering, staff and admin workflows.

1. Open **Create one** and register a fresh address such as `fr02-demo@example.test`. Choose a password for the demo. Local registration skips email confirmation.
2. Sign in with the correct password to show the customer dashboard. Sign out.
3. Submit three wrong passwords in a row. On the third attempt, point out **Account locked. Try again in 15 minutes.**
4. Enter the correct password immediately. The same lockout notice should appear.
5. Show the recorded expiry result or keep the local stack running for 15 minutes and sign in again to show recovery.

Use a fresh local address for each demonstration so previous attempts do not affect it. Press Ctrl+C in the preview terminal when finished.

## Record the Auth API test

From the FoodOrder repository, with Docker Desktop running:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\fr02\demo.ps1 -Action Start
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\fr02\demo.ps1 -Action Verify 2>&1 |
    Tee-Object -FilePath .\tests\fr02\.local\result.txt
```

The initial startup downloads container images. If Windows requests a restart while enabling WSL 2, restart and open Docker Desktop before starting the demo. [Docker Desktop installation](https://docs.docker.com/desktop/setup/install/windows-install/)

Check `wsl --status` and `docker version` before running the demo. If Windows still reports that the WSL optional component is required, open PowerShell as administrator and run `wsl --install --no-distribution`, then restart if Windows requests it.

The full verification takes slightly over 15 minutes. It checks that two bad passwords followed by a correct one reset the counter, that three subsequent failures lock the account, that the correct password fails during the lock, and that it works again after expiry. Keep Docker running and the computer awake during the test. Add `-Quick` to skip the expiry check for a preliminary result.

Record the local result as passed only after all four checks pass. Keep the hosted result separate and mark it blocked while the managed Auth hook is unavailable. The output with UTC timestamps is kept under `tests/fr02/.local`.

To stop the local demo when finished:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\fr02\demo.ps1 -Action Stop
```
