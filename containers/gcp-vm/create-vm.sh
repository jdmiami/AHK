#!/bin/bash
# Create the AHK API VM on Google Cloud. Run it in Cloud Shell (the >_ button at the top of
# console.cloud.google.com), with the project you made for AHK selected:
#
#   AHK_REF=<commit> bash <(curl -fsSL https://raw.githubusercontent.com/jdmiami/AHK/<commit>/containers/gcp-vm/create-vm.sh)
#
# It creates, once (running it again skips what already exists):
#   - a static external IP "ahk-api-ip"   so the API's address never changes
#   - a firewall rule "ahk-allow-web"     ports 80 and 443 open to VMs tagged ahk-web
#   - a VM "ahk-api"                      e2-micro, Debian 12, 30 GB standard disk, in us-east1
# The VM's startup script (startup.sh, next to this file) installs and starts everything.
#
# Free Tier covers one e2-micro in us-west1, us-central1 or us-east1 and 30 GB of standard disk.
# The external IP is billed separately by Google ($0.005 an hour, about $3.65 a month).
#
# Options (environment variables): AHK_REF (AHK commit or branch; default the AHK work branch),
# ZONE (default us-east1-b), VM_NAME (default ahk-api).
set -euo pipefail

AHK_REF="${AHK_REF:-claude/laughing-ramanujan-omxte9}"
ZONE="${ZONE:-us-east1-b}"
REGION="${ZONE%-*}"
VM_NAME="${VM_NAME:-ahk-api}"
IP_NAME="${VM_NAME}-ip"
RAW="https://raw.githubusercontent.com/jdmiami/AHK/${AHK_REF}/containers/gcp-vm"

case "$REGION" in
    us-west1 | us-central1 | us-east1) ;;
    *) echo "warning: $REGION is outside the Free Tier regions (us-west1, us-central1, us-east1)" >&2 ;;
esac

PROJECT="$(gcloud config get-value project 2>/dev/null)"
if [ -z "$PROJECT" ]; then
    echo "No project selected. Pick your AHK project at the top of the console, then run this again." >&2
    exit 1
fi
echo "Project: $PROJECT   Zone: $ZONE   VM: $VM_NAME   AHK: $AHK_REF"

echo "Turning on Compute Engine (first time takes a minute)…"
gcloud services enable compute.googleapis.com

if ! gcloud compute addresses describe "$IP_NAME" --region "$REGION" >/dev/null 2>&1; then
    gcloud compute addresses create "$IP_NAME" --region "$REGION"
fi
IP="$(gcloud compute addresses describe "$IP_NAME" --region "$REGION" --format='value(address)')"

if ! gcloud compute firewall-rules describe ahk-allow-web >/dev/null 2>&1; then
    gcloud compute firewall-rules create ahk-allow-web \
        --direction INGRESS --action ALLOW --rules tcp:80,tcp:443,udp:443 \
        --source-ranges 0.0.0.0/0 --target-tags ahk-web
fi

if ! gcloud compute instances describe "$VM_NAME" --zone "$ZONE" >/dev/null 2>&1; then
    startup="$(mktemp)"
    curl -fsSL "$RAW/startup.sh" -o "$startup"
    gcloud compute instances create "$VM_NAME" \
        --zone "$ZONE" \
        --machine-type e2-micro \
        --image-family debian-12 --image-project debian-cloud \
        --boot-disk-size 30GB --boot-disk-type pd-standard \
        --address "$IP" \
        --tags ahk-web \
        --metadata "ahk-source-ref=$AHK_REF" \
        --metadata-from-file "startup-script=$startup"
    rm -f "$startup"
fi

HOST="${IP//./-}.sslip.io"
cat <<DONE

Done. The VM is setting itself up; give it about 10 minutes, then open:

    https://$HOST/health

When that shows a JSON status, these are the values for Vercel:

    NEXT_PUBLIC_API_URL=https://$HOST
    NEXT_PUBLIC_WS_URL=wss://$HOST

Watch the setup:  gcloud compute ssh $VM_NAME --zone $ZONE -- sudo journalctl -u google-startup-scripts -f
DONE
