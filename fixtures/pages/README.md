# Demo pages

The texts the on-chain run of the current deploy froze (see `STUDIO_DEV_DEPLOY.md`). Five were served by
`https://httpbin.org/base64/<text>`, a public echo service that returns exactly the text encoded in its URL; decoding
a URL gives the file of the same name. These are demo texts about made-up apps ("Acme Notes", "Pinboard"), not a real
team's changelog. The bond `sb-release-page` used `https://httpbin.org/status/404`, a page that returns nothing.

**The steward's scenario needs one URL whose content changes**, so `sb-edited` reads a public GitHub gist created by
the demo script: https://gist.github.com/valentinzubok/57a82668287c30201457531d5a336c77 (raw URL below). [`edited_v1.md`](edited_v1.md) is what the gist served when the
first settle froze it (an undated release with the bond code, sha-256 `6eb91f581f150169201d3ee10d6453641f45c4a9e46cec0f8fd8bf5ecc63c19a`).
After the freeze the script edited the same gist file to [`edited_v2.md`](edited_v2.md) (the same release, dated the
day before the deadline) and checked the raw URL served it (sha-256 `d02fd6fb21e16c8a00280e98af34d5a0b8e3637515ec283f66e6ec1a75953d99`) before the
retries. The gist's revision history shows both versions.

| File | Bond | What it shows | URL |
|---|---|---|---|
| [`shipped.md`](shipped.md) | `sb-dark-mode` | released, dated the day before the deadline (on time) | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTggLSB2Mi40IHJlbGVhc2VkLiBEYXJrIG1vZGUgaXMgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyOiBvcGVuIFNldHRpbmdzID4gQXBwZWFyYW5jZSBhbmQgY2hvb3NlIERhcmsuIEl0IGlzIHBhcnQgb2YgdGhlIHN0YWJsZSByZWxlYXNlLCBub3QgYSBiZXRhLiBTaGlwQm9uZCBzaGlwYm9uZC1jODk4OGQyZTA3NDY5MGJhLiBFYXJsaWVyOiAyMDI2LTExLTMwIC0gdjIuMyBmYXN0ZXIgc2VhcmNoLg== |
| [`notyet.md`](notyet.md) | `sb-csv-export` | "coming soon" | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTggLSB2Mi40IHJlbGVhc2VkIHdpdGggZmFzdGVyIHN5bmMuIENvbWluZyBzb29uOiBDU1YgZXhwb3J0IG9mIGFsbCBub3RlcyBpcyBpbiBwcm9ncmVzcyBhbmQgcGxhbm5lZCBmb3IgYSBsYXRlciByZWxlYXNlLiBTaGlwQm9uZCBzaGlwYm9uZC03Y2ZmNGM1MGZlZmNmMmY2Lg== |
| [`nocode.md`](nocode.md) | `sb-no-code` | says released, no bond code | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTggLSB2Mi40IHJlbGVhc2VkLiBPZmZsaW5lIG1vZGUgaXMgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyIGluIHRoZSBzdGFibGUgcmVsZWFzZS4= |
| [`undated.md`](undated.md) | `sb-undated` | **undated** release with the bond code: recorded as `timing_unknown`, no vote | https://httpbin.org/base64/QWNtZSBOb3RlcyByZWxlYXNlIG5vdGVzLiBOZXcgcmVsZWFzZTogVGFncyBhcmUgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyIGluIHRoZSBzdGFibGUgcmVsZWFzZS4gQWRkIGEgdGFnIGZyb20gdGhlIG5vdGUgbWVudS4gU2hpcEJvbmQgc2hpcGJvbmQtYmJiZDgyMTRiZDEzYjhiNC4= |
| [`late.md`](late.md) | `sb-late` | release dated to the minute **after** the deadline: not met | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTkgMjE6MTIgVVRDIC0gdjIuNSByZWxlYXNlZC4gTm90ZSB0ZW1wbGF0ZXMgYXJlIG5vdyBhdmFpbGFibGUgdG8gZXZlcnkgdXNlciBpbiB0aGUgc3RhYmxlIHJlbGVhc2UuIFNoaXBCb25kIHNoaXBib25kLWU4NmUyM2FjYTJmNDllMGUu |
| [`edited_v1.md`](edited_v1.md) | `sb-edited` | gist version 1, frozen: **undated** release with the bond code | https://gist.githubusercontent.com/valentinzubok/57a82668287c30201457531d5a336c77/raw/shipbond-edited.md |
| [`edited_v2.md`](edited_v2.md) | `sb-edited` | gist version 2, pushed AFTER the freeze: same release dated on time; never judged | same URL |
