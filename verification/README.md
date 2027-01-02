# AdSense ownership verification

The approved publisher's `public/ads.txt` is a public seller declaration, not an advertising loader. The dedicated `islami-adsense-verification` Worker serves the same string on exactly `https://islami.or.id/ads.txt` and `https://www.islami.or.id/ads.txt` via two exact Cloudflare zone routes (not custom domains, no wildcards). The existing donation and news Workers remain untouched. No secrets, storage, account access or advertising script are required. Do not enable Auto ads. Remove these exact route overlays only after confirming the main origin serves the identical file with HTTP 200. For future advertising use a separate reviewed, news-article-only change.

Test: `node --test verification/adsense-worker.test.mjs tests/staged-service-restoration.test.mjs`.
