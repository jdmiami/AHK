# AHK API on Google Cloud (one e2-micro VM)

Runs the AHK API and Redis on one always-on Google Cloud VM, instead of the RunPod pod.
The website stays on Vercel. Only three Vercel settings change.

It uses the same image and settings as the RunPod pod (`lehuygiang28/vkara-api-redis` plus
[`run-from-source.sh`](../api-redis/run-from-source.sh), which downloads AHK's own server code at
start). Caddy sits in front and gets a free HTTPS certificate, because the website runs on HTTPS
and so must the API.

| File           | Role                                                                    |
| -------------- | ----------------------------------------------------------------------- |
| `create-vm.sh` | Run once in Cloud Shell: static IP, firewall rule and the VM            |
| `startup.sh`   | The VM's startup script: swap, Docker, the API and Caddy; also `ahk-up` |

## Cost

- **Free Tier**, which Google says has no end date: one `e2-micro` VM in `us-west1`, `us-central1` or
  `us-east1`, 30 GB of standard disk, and 1 GB of outbound data a month from North America.
  `create-vm.sh` stays inside this: e2-micro, `us-east1`, 30 GB standard disk.
- **Not free: the public IP address.** Google's network price list charges $0.005 an hour, about
  $3.65 a month, for an IP in use on a VM, with one free hour a month. New accounts get trial
  credit that covers this at first.
- Outbound data above 1 GB a month is billed. Karaoke messages are small and videos stream from
  YouTube straight to the TV, not through this server.

## Measured

Measured in a local Docker test, not yet on a real VM:

- **Memory:** AHK commit `ef99ddf` running in the API image used about 89 MB at idle and 108 MB
  after five YouTube searches, with a 700 MB cap. Caddy used about 13 MB.
- **Full startup script, run end to end:**
    - `/health` answered through Caddy over HTTPS.
    - A WebSocket upgrade on `/ws` returned `101`.

## Set it up (about 15 minutes)

1. **Google Cloud account.** Go to <https://console.cloud.google.com>, sign in, and accept the free
   offer. Google asks for a card on its own page, to verify you.
2. **Project.** Use the project picker at the top: _New project_, named e.g. `ahk`. Select it.
3. **Cloud Shell.** Click the `>_` icon at the top right. Paste the command you were given, which
   names one exact AHK commit:

    ```bash
    AHK_REF=<commit> bash <(curl -fsSL https://raw.githubusercontent.com/jdmiami/AHK/<commit>/containers/gcp-vm/create-vm.sh)
    ```

    If it asks to authorize Cloud Shell, click _Authorize_. At the end it prints your API address,
    like `https://34-123-45-67.sslip.io`.

4. **Wait about 10 minutes**, then open `https://<that address>/health`. A JSON page with
   `"status":"ok"` means the server is ready.

Watch the setup from Cloud Shell:

```bash
gcloud compute ssh ahk-api --zone us-east1-b -- sudo journalctl -u google-startup-scripts -f
```

## Switch the website over

Do this when no karaoke night is running, then redeploy. In Vercel, Project → Settings →
Environment Variables (Production):

| Variable                  | New value                                                      |
| ------------------------- | -------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`     | `https://<ip>.sslip.io`                                        |
| `NEXT_PUBLIC_WS_URL`      | `wss://<ip>.sslip.io`                                          |
| `NEXT_PUBLIC_HOST_SWITCH` | `off`, which hides the RunPod power panel; the VM is always on |

`NEXT_PUBLIC_*` values are built into the site, so the change only takes effect after a new
deployment. To go back, restore the old values and redeploy. The RunPod pod is untouched.

## Day to day

Over SSH (`gcloud compute ssh ahk-api --zone us-east1-b`):

```bash
sudo ahk-up --ref <commit>     # run a newer AHK server commit (remembered across reboots)
sudo ahk-up                    # re-apply settings / restart everything
sudo docker logs -f ahk-api    # API logs
sudo docker logs -f ahk-caddy  # HTTPS / certificate logs
```

The containers restart by themselves after a crash or a reboot.

Settings live in the VM's custom metadata, in Compute Engine → VM → Edit → Metadata:

- `ahk-source-ref`
- `ahk-domain`, to use your own domain instead of sslip.io: point its DNS at the IP first
- `ahk-cors-origins`
- `ahk-public-app-url`
- `ahk-image`

`/etc/ahk/settings.env` overrides the metadata; `ahk-up --ref` writes there. Run `sudo ahk-up`
after changing anything.

## Notes

- **sslip.io** is a free public DNS service that maps `34-123-45-67.sslip.io` to `34.123.45.67`, so
  Let's Encrypt can issue a certificate without you buying a domain. If it is ever down, set
  `ahk-domain` to a domain you own.
- **Static IP.** `create-vm.sh` reserves the IP as static, so the address, and with it the Vercel
  settings, survive a VM stop or start. Delete it (VPC network → IP addresses) if you delete the
  VM: an unattached static IP is billed at a higher rate.
- **Port 8000** is not opened to the internet; only Caddy on 80/443 is.
