# Demo pages

The texts the on-chain run of the current deploy froze (see `STUDIO_DEV_DEPLOY.md`). They were served by
`https://httpbin.org/base64/<text>`, a public echo service that returns exactly the text encoded in its URL. Decoding
a URL gives the file of the same name. These are demo texts about a made-up app ("Acme Notes"), not a real
team's changelog. The bond `sb-release-page` used `https://httpbin.org/status/404`, a page that returns nothing.

`undated.md` is the steward's case: a team ships late and posts an undated release with the bond code before the
first settle. `late.md` dates the release to the minute after the bond's deadline.

| File | Bond | What it shows | URL |
|---|---|---|---|
| [`shipped.md`](shipped.md) | `sb-dark-mode` | released, dated the day before the deadline (on time) | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTQgLSB2Mi40IHJlbGVhc2VkLiBEYXJrIG1vZGUgaXMgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyOiBvcGVuIFNldHRpbmdzID4gQXBwZWFyYW5jZSBhbmQgY2hvb3NlIERhcmsuIEl0IGlzIHBhcnQgb2YgdGhlIHN0YWJsZSByZWxlYXNlLCBub3QgYSBiZXRhLiBTaGlwQm9uZCBzaGlwYm9uZC03ZWYzZTQ4Zjk2NzE5MTNhLiBFYXJsaWVyOiAyMDI2LTExLTMwIC0gdjIuMyBmYXN0ZXIgc2VhcmNoLg== |
| [`notyet.md`](notyet.md) | `sb-csv-export` | "coming soon" | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTQgLSB2Mi40IHJlbGVhc2VkIHdpdGggZmFzdGVyIHN5bmMuIENvbWluZyBzb29uOiBDU1YgZXhwb3J0IG9mIGFsbCBub3RlcyBpcyBpbiBwcm9ncmVzcyBhbmQgcGxhbm5lZCBmb3IgYSBsYXRlciByZWxlYXNlLiBTaGlwQm9uZCBzaGlwYm9uZC02NmI4NGU5OTk0MDRhMDM4Lg== |
| [`nocode.md`](nocode.md) | `sb-no-code` | says released, no bond code | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTQgLSB2Mi40IHJlbGVhc2VkLiBPZmZsaW5lIG1vZGUgaXMgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyIGluIHRoZSBzdGFibGUgcmVsZWFzZS4= |
| [`undated.md`](undated.md) | `sb-undated` | **undated** release with the bond code: validators abstain, settle refused | https://httpbin.org/base64/QWNtZSBOb3RlcyByZWxlYXNlIG5vdGVzLiBOZXcgcmVsZWFzZTogVGFncyBhcmUgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyIGluIHRoZSBzdGFibGUgcmVsZWFzZS4gQWRkIGEgdGFnIGZyb20gdGhlIG5vdGUgbWVudS4gU2hpcEJvbmQgc2hpcGJvbmQtYzU5MzhmYWVhYmY1MWZkZC4= |
| [`late.md`](late.md) | `sb-late` | release dated to the minute **after** the deadline: not met | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTUgMTc6MzIgVVRDIC0gdjIuNSByZWxlYXNlZC4gTm90ZSB0ZW1wbGF0ZXMgYXJlIG5vdyBhdmFpbGFibGUgdG8gZXZlcnkgdXNlciBpbiB0aGUgc3RhYmxlIHJlbGVhc2UuIFNoaXBCb25kIHNoaXBib25kLWM3NmNiZmMyNDdiYTc1N2Mu |
