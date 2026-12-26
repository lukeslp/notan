# Native dependency maintenance — December 26, 2026

The native shell now pins Capacitor Android, iOS, core and CLI to 8.7.2.
The generated Swift package pin and Android package paths agree with that
version. This includes the upstream native bridge/proxy security fixes:
[HTTP proxy advisory](https://github.com/ionic-team/capacitor/security/advisories/GHSA-rvm3-566m-v7fv)
and [embedded-frame advisory](https://github.com/ionic-team/capacitor/security/advisories/GHSA-7h4g-wwcm-g79w).

The CLI supports tar 8 directly. The lockfile selects tar 8.2.1 and the
compatible cross-spawn 7.1.2 line; overrides are scoped by existing major
version. Node 22 or later remains required. Other transitive fixes resolve
within their supported parent ranges. Keep the lockfile frozen on install.

`pnpm audit --json` reports no advisories for this resolved graph. Native smoke
checks pass for the sealed offline payload and both Capacitor sync targets.
The game payload and its source record are unchanged. Android stays offline,
without added permissions or a remote-server/navigation configuration.

These source checks do not update installed apps. Distributing the native fixes
requires a new reviewed native build; existing released APKs/IPAs retain their
original dependencies. Store publication and physical-device acceptance are
separate release steps. Keep the existing payload/source and signing boundaries.
