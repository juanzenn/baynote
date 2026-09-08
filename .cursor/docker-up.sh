#!/usr/bin/env bash
# Ensure the Docker daemon is running with working container networking in this
# nested/unprivileged Cloud Agent VM. Idempotent: safe to run repeatedly.
set -euo pipefail

# The default overlay2 storage driver fails to extract image layers here
# ("operation not permitted" converting whiteout files). fuse-overlayfs handles
# whiteouts in userspace and works in this environment.
sudo mkdir -p /etc/docker
if [ ! -f /etc/docker/daemon.json ] || ! grep -q fuse-overlayfs /etc/docker/daemon.json; then
  echo '{ "storage-driver": "fuse-overlayfs" }' | sudo tee /etc/docker/daemon.json >/dev/null
fi

# Start dockerd if it is not already accepting connections.
if ! sudo docker info >/dev/null 2>&1; then
  echo "Starting dockerd..."
  sudo rm -f /var/run/docker.pid
  sudo bash -c 'setsid dockerd >/tmp/dockerd.log 2>&1 < /dev/null &'
  for _ in $(seq 1 30); do
    if sudo docker info >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi

# The legacy iptables FORWARD chain defaults to DROP and only allows the default
# docker0 bridge, so traffic between containers on the custom bridge networks
# Supabase creates gets dropped. Allow forwarding so containers can talk.
if command -v iptables-legacy >/dev/null 2>&1; then
  sudo iptables-legacy -P FORWARD ACCEPT || true
fi

# Let the non-root user use the Docker CLI without sudo.
sudo chmod 666 /var/run/docker.sock 2>/dev/null || true

if sudo docker info >/dev/null 2>&1; then
  echo "Docker is up (storage driver: $(docker info --format '{{.Driver}}' 2>/dev/null || echo unknown))."
else
  echo "ERROR: Docker daemon failed to start; see /tmp/dockerd.log" >&2
  exit 1
fi
