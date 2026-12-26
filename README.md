# Netmeli Iran

Static frontend for Cloudflare Pages, plus a restricted HLS proxy Worker.

## Deploy the website to Cloudflare Pages
1. Extract this ZIP or upload it to a Git repository.
2. Create a Cloudflare Pages project and connect the repository.
3. Framework preset: **None**.
4. Build command: leave empty.
5. Build output directory: `/` (project root).

## Configure the existing Cloudflare Worker
1. Deploy `worker/worker.js` to the existing Worker named `iranintl-proxy`.
2. In Worker Settings → Variables, set:
   - `STREAM_ORIGIN`: authorized upstream origin only, e.g. `https://stream-provider.example`
   - `STREAM_PATH`: path to the authorized HLS manifest, e.g. `/live/index.m3u8`
3. The website expects the manifest at:
   `https://iranintl-proxy.emadreza644.workers.dev/hls/index.m3u8`

The Worker is restricted to the single configured origin and path. It is not a general-purpose proxy. Only use a source you are authorized to stream and redistribute; it does not bypass authentication, DRM, geo-restrictions, or provider access controls.

## Notes
- No channel picker or custom stream URL input is included.
- The subscriptions page is a placeholder only.
- Cloudflare Pages and the Worker are separate deployments.
- The supplied ZIP does not deploy itself; the Pages site and Worker must each be deployed in Cloudflare.
