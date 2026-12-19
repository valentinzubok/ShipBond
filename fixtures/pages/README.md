# Demo pages

The texts the on-chain run of the current deploy read (see `STUDIO_DEV_DEPLOY.md`). Five were served by
`https://httpbin.org/base64/<text>`, a public echo service that returns exactly the text encoded in its URL; decoding
a URL gives the file of the same name. These are demo texts about made-up apps ("Acme Notes", "Pinboard", "Inkwell"),
not a real team's changelog. The bond `sb-release-page` used `https://httpbin.org/status/404`, a page that returns
nothing.

**Two cases need one URL whose content changes**, so they read files of a public GitHub gist the demo script
controls: https://gist.github.com/valentinzubok/57a82668287c30201457531d5a336c77. Its revision history shows every version.

* `sb-edited` (the steward's case): [`edited_v1.md`](edited_v1.md) is what the gist served when the first settle froze
  it (an undated release, sha-256 `6eb91f581f150169201d3ee10d6453641f45c4a9e46cec0f8fd8bf5ecc63c19a`). After the freeze the script edited the same file to
  [`edited_v2.md`](edited_v2.md) (dated the day before the deadline) and checked it was served (sha-256
  `d02fd6fb21e16c8a00280e98af34d5a0b8e3637515ec283f66e6ec1a75953d99`) before the retries.
* `sb-down` (unreachable, then restored): [`down_v1.md`](down_v1.md) was served before the deadline. Right after the
  bond opened the script removed the file, so the raw URL returned 404 at the first settle. After that settle it added
  the file back as [`down_v2.md`](down_v2.md) (the feature "released" on the day before the deadline) and checked it
  was served (HTTP 200, sha-256 `3c489e1a5d2537b214feeacf2c264a1fdb1ee112660563019fd7835fd07a0f5c`).

| File | Bond | What it shows | URL |
|---|---|---|---|
| [`shipped.md`](shipped.md) | `sb-dark-mode` | released, dated the day before the deadline (on time) | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTggLSB2Mi40IHJlbGVhc2VkLiBEYXJrIG1vZGUgaXMgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyOiBvcGVuIFNldHRpbmdzID4gQXBwZWFyYW5jZSBhbmQgY2hvb3NlIERhcmsuIEl0IGlzIHBhcnQgb2YgdGhlIHN0YWJsZSByZWxlYXNlLCBub3QgYSBiZXRhLiBTaGlwQm9uZCBzaGlwYm9uZC1jODk4OGQyZTA3NDY5MGJhLiBFYXJsaWVyOiAyMDI2LTExLTMwIC0gdjIuMyBmYXN0ZXIgc2VhcmNoLg== |
| [`notyet.md`](notyet.md) | `sb-csv-export` | "coming soon" | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTggLSB2Mi40IHJlbGVhc2VkIHdpdGggZmFzdGVyIHN5bmMuIENvbWluZyBzb29uOiBDU1YgZXhwb3J0IG9mIGFsbCBub3RlcyBpcyBpbiBwcm9ncmVzcyBhbmQgcGxhbm5lZCBmb3IgYSBsYXRlciByZWxlYXNlLiBTaGlwQm9uZCBzaGlwYm9uZC03Y2ZmNGM1MGZlZmNmMmY2Lg== |
| [`nocode.md`](nocode.md) | `sb-no-code` | says released, no bond code | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTggLSB2Mi40IHJlbGVhc2VkLiBPZmZsaW5lIG1vZGUgaXMgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyIGluIHRoZSBzdGFibGUgcmVsZWFzZS4= |
| [`undated.md`](undated.md) | `sb-undated` | **undated** release with the bond code: recorded as `timing_unknown`, no vote | https://httpbin.org/base64/QWNtZSBOb3RlcyByZWxlYXNlIG5vdGVzLiBOZXcgcmVsZWFzZTogVGFncyBhcmUgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyIGluIHRoZSBzdGFibGUgcmVsZWFzZS4gQWRkIGEgdGFnIGZyb20gdGhlIG5vdGUgbWVudS4gU2hpcEJvbmQgc2hpcGJvbmQtYmJiZDgyMTRiZDEzYjhiNC4= |
| [`late.md`](late.md) | `sb-late` | release dated to the minute **after** the deadline: not met | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTkgMjI6MDEgVVRDIC0gdjIuNSByZWxlYXNlZC4gTm90ZSB0ZW1wbGF0ZXMgYXJlIG5vdyBhdmFpbGFibGUgdG8gZXZlcnkgdXNlciBpbiB0aGUgc3RhYmxlIHJlbGVhc2UuIFNoaXBCb25kIHNoaXBib25kLWU4NmUyM2FjYTJmNDllMGUu |
| [`edited_v1.md`](edited_v1.md) | `sb-edited` | gist version 1, frozen: **undated** release with the bond code | https://gist.githubusercontent.com/valentinzubok/57a82668287c30201457531d5a336c77/raw/shipbond-edited.md |
| [`edited_v2.md`](edited_v2.md) | `sb-edited` | gist version 2, pushed AFTER the freeze: same release dated on time; never judged | same URL |
| [`down_v1.md`](down_v1.md) | `sb-down` | served before the deadline ("planned"); removed before the deadline, so the URL 404s at the first settle | https://gist.githubusercontent.com/valentinzubok/57a82668287c30201457531d5a336c77/raw/shipbond-down.md |
| [`down_v2.md`](down_v2.md) | `sb-down` | restored AFTER the first settle, dated on time; never fetched, frozen or judged | same URL |
