# Demo pages

The texts the on-chain run froze. They were served by `https://httpbin.org/base64/<text>`, a public echo
service that returns exactly the text encoded in its URL (the repository was not public during the run). Decoding
a URL gives the file of the same name. These are demo texts about a made-up app ("Acme Notes"), not a real
team's changelog. The bond `sb-release-page` used `https://httpbin.org/status/404`, a page that returns nothing.

| File | Bond | URL |
|---|---|---|
| [`shipped.md`](shipped.md) | `sb-dark-mode` | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTMgLSB2Mi40IHJlbGVhc2VkLiBEYXJrIG1vZGUgaXMgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyOiBvcGVuIFNldHRpbmdzID4gQXBwZWFyYW5jZSBhbmQgY2hvb3NlIERhcmsuIEl0IGlzIHBhcnQgb2YgdGhlIHN0YWJsZSByZWxlYXNlLCBub3QgYSBiZXRhLiBTaGlwQm9uZCBzaGlwYm9uZC03ZmZkNDQ4ZTk3YmExNmIxLiBFYXJsaWVyOiAyMDI2LTExLTMwIC0gdjIuMyBmYXN0ZXIgc2VhcmNoLg== |
| [`notyet.md`](notyet.md) | `sb-csv-export` | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTMgLSB2Mi40IHJlbGVhc2VkIHdpdGggZmFzdGVyIHN5bmMuIENvbWluZyBzb29uOiBDU1YgZXhwb3J0IG9mIGFsbCBub3RlcyBpcyBpbiBwcm9ncmVzcyBhbmQgcGxhbm5lZCBmb3IgYSBsYXRlciByZWxlYXNlLiBTaGlwQm9uZCBzaGlwYm9uZC0zZjJkZjI2OTJhNGFkNTc5Lg== |
| [`nocode.md`](nocode.md) | `sb-no-code` | https://httpbin.org/base64/QWNtZSBOb3RlcyBjaGFuZ2Vsb2cuIDIwMjYtMTItMTMgLSB2Mi40IHJlbGVhc2VkLiBPZmZsaW5lIG1vZGUgaXMgbm93IGF2YWlsYWJsZSB0byBldmVyeSB1c2VyIGluIHRoZSBzdGFibGUgcmVsZWFzZS4= |
