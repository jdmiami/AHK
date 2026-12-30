# Artist House Karaoke on OVH

On OVH, open /server and use the private operator code once to save a six-digit startup PIN and turn karaoke on. Later starts require only that PIN. The separate house PIN still protects shutdown in /api/host. Vercel forwards enrollment and startup requests to the controller with its own server credential. A disconnected computer shows as unavailable. The site never starts a RunPod server in local mode.

Set AHK_POWER_DIR on the controller to a private persistent directory with operator.sha256. Enrollment writes startup.argon2 there once, with permissions 0600. Keep both files outside the checkout. If you need to reset the PIN, move startup.argon2 to a private backup and enroll again with the operator code. Without AHK_POWER_DIR, installations retain the original house PIN switch.

## Networking

Use a named Cloudflare Tunnel with these ordered routes on ahk-api.sourcecoco.com. Keep the ports private. Do not cache the routes.

| Path | Origin |
| --- | --- |
| `^/_ahk/host$` | `http://127.0.0.1:18010` |
| All other paths, including /ws | `http://127.0.0.1:18000` |
| Other hostnames | HTTP 404 |

Set NEXT_PUBLIC_API_URL to https://ahk-api.sourcecoco.com, NEXT_PUBLIC_WS_URL to wss://ahk-api.sourcecoco.com/ws and NEXT_PUBLIC_HOST_SWITCH to 1 in Vercel. Keep AHK_HOST_PIN and AHK_LOCAL_HOST_KEY server-only. Use 32 random bytes encoded as 64 lowercase hexadecimal characters for the latter. Redeploy after changing public values.

## Running the host

Run one connector and controller per host. The OVH installation uses Supervisor with a private socket, logs and credentials outside the checkout. Use `~/.local/share/ahk/manage status` to inspect the services and `~/.local/share/ahk/manage start-supervisor` to recover after a reboot if the system unit has not been enabled. The controller starts Bun and Redis only when requested. Stopping karaoke clears temporary rooms. Saved singer profiles remain in Supabase.

For a separate Docker installation, copy the repository and create a private .env in this directory with TUNNEL_TOKEN and AHK_LOCAL_HOST_KEY. Run `docker compose up -d --build` here. Never run this alongside the native install on the same tunnel. To remove the Docker instance, run `docker compose down`. No Docker socket or host ports are exposed.

## Checks

The public /api/host response should have local true and readOnly false. When off, the API port is closed. After Turn on, /health should report status ok and Redis up. Create a room on the TV and join with a phone. Confirm that the device count increases. Turn off after use. Automatic shutdown defaults to 20 minutes without connections or six hours from startup.
