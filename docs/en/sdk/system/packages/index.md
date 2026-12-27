# Package updates and rollback

An editor has version 1.0 installed and a 1.1 package ready. It should reject a damaged download, restore the previous build after a failed start and retain the backup until the new build has been tested.

This chapter covers replacing a desktop application package. For code running in an embedded interpreter, see [mobile app updates](/en/sdk/system/updates/).

## Test policy without installing

[StagedUpdate](/en/sdk/api/std/system/install/#item-StagedUpdate.make) models installation stages. `make` checks application identity, distribution mode, versions and manifest fields. On `main`, `1.0` and `1.0.0` compare equal. An update must advance the version.

<<< @/../examples/main/package-rollback-test.te{te}

Here `true` and `false` simulate host replies. A rejected signature leaves the package in `Staged`. A failed rollback from `Verified` restores `Verified`. The test leaves files untouched.

## Prepare the download

This `main` example connects native operations to create a [SystemUpdatePipeline](/en/sdk/api/std/system/install/platform/#item-systemUpdatePipeline). The host supplies trust policy, paths and release details. Use CMS or OpenPGP for a detached signature. Use [verifyNativeSignedPackage](/en/sdk/api/std/system/install/native/#item-verifyNativeSignedPackage) for packages with embedded signatures.

<<< @/../examples/main/install-package.te{te}

Reserve a dedicated download path in `options.artifactPath` before calling this function. The file sink opens it for writing and truncates it. Point `options.target` at the installation. Choose a staging directory `options.root` on the same volume so the installer can rename staged files.

## Apply and confirm

Call `run()` once off the UI thread. On `main` the installer gets the path from `finish`. The download URL remains in `artifact.url`. The Preview form `run(bool)` also uses the actual `installer.activate` result. The supplied flag has no effect.

| Stage | SDK behavior | Application action |
| --- | --- | --- |
| `Downloading` | Writes chunks of up to 1 MiB and checks size and SHA-256. | On interruption, retry with a fresh sink. |
| `Verifying` | Checks the signature. Calls `discard` on failure before acquiring an installation token. | Read `snapshot().failure` and check the package source and trust settings. |
| `Activating` | Passes the staged package to the installer. | Wait for a result before cleanup. |
| `Committed` | Retains a token for the installed version. | Test startup. If a rollback slot exists, call `rollback()` on failure. |
| `RolledBack` | The installer confirmed restoration of the previous version. | Check the restored build. |

Keep the object until you have made a decision. [removeArtifact](/en/sdk/api/std/system/install/platform/#item-SystemUpdatePipeline.removeArtifact) removes staged data, including the native installer’s backup. After successful removal, a repeat call returns `false`. This object can no longer roll back the update. The application manages the original download at `artifactPath`.

The pipeline holds process-local state. If the installer restarts the application itself, persist the trial launch and recovery decision separately.
