---
title: Upgrade to 0.1.0
slug: /upgrade-0.1
---

## What changed for existing projects

| What | Before | Now | To get the old behavior |
| --- | --- | --- | --- |
| A step test fails | The run was still green | The run fails | `fail_on_test_failure: false` or `--fail-on-test-failure=false` |
| A step has tests | The next steps started while they ran, and were deployed even when they failed | The next steps wait, and are not deployed when a test fails | `wait_for_tests: false` or `--wait-for-tests=false` |
| A step has Go tests that are not compiled | They did not run | runiac compiles and runs them. When they do not compile, nothing is deployed | `fail_on_test_failure: false` still deploys, and reports them as not run |
| Terraform gives an error | Every error was retried | Only errors that are known to be temporary are retried | `retry_all_errors: true` or `--retry-all-errors` |
| `--steps` names a step that does not exist | The run went on without that step, or did nothing | The run fails | None, correct the name |
| Providers and modules | Every step downloaded its own | They are downloaded once, before the first step, and kept in `.runiac/mirror` | `fetch: false` or `--fetch=false` |
| `--self-destroy` | Always allowed | Refused for a protected environment, and every environment that `runiac.yml` does not list is protected | Add the environment with `protected: false` |
| `--self-destroy`, and `_pretrack` fails | Nothing was destroyed | Everything is destroyed, also what earlier runs deployed | None |
| A pull request or `--local` copy is deployed again | Every step was planned | Steps that did not change are skipped for up to 24 hours | `skip_unchanged: false` or `--full` |
| Ctrl-C | Terraform could be stopped halfway | The step that is being applied finishes first, step tests stop, and nothing new starts, also not `--self-destroy`. See [stopping a run](runs.md#stop-a-run) | Press Ctrl-C twice |
| A `step0_` folder | Skipped without a message | Deployed, before `step1_` | Rename the folder |
| `access_key`, `secret_key` or a commented `key` above `key` in `backend.tf` | The state was stored under that value | The state is stored under `key` | None. Move the state before you deploy, see [before you upgrade](#before-you-upgrade) |

Nothing else has to change in `runiac.yml`. A project without an `environments` block deploys as before, but cannot be destroyed until you add one, except for `--pull-request` and `--local` copies.

## Before you upgrade

- A failed step test now fails the run. Pipelines that were green despite failing tests will turn red. Set `fail_on_test_failure: false` in `runiac.yml`, or use `--fail-on-test-failure=false`, to keep the old behavior. This setting is planned to be removed in the next release.
- The next steps wait for the tests of a step, and do not deploy when they fail. Runs with slow tests take longer. Set `wait_for_tests: false`, or use `--wait-for-tests=false`, to run tests next to the following steps as before.
- A `tests` folder with only Go source was ignored. Its tests now run, and nothing is deployed when they do not compile. A container that is started without the CLI refuses to deploy when these tests are not compiled. With `fail_on_test_failure: false` both only give a warning.
- Terraform errors are only retried when they are known to be temporary. Use `retry_all_errors: true` or `--retry-all-errors` to retry every error as before.
- Ctrl-C during a deploy lets the steps that are being applied finish, because a provider that is interrupted can forget what it was creating. A second Ctrl-C, or the SIGTERM of a cancelled CI job, only waits for Terraform to save its state. Neither runs `--self-destroy`. A custom Dockerfile should start runiac with `exec runiac` in `entrypoint.sh` so that the stop signal reaches it.
- `--self-destroy` is refused unless the environment has `protected: false`, or kind `pull-request` or `time-limited`, under `environments` in `runiac.yml`, or the run uses `--pull-request` or `--local`. This also applies to projects without an `environments` block. The error shows the lines to add. A dry run is still allowed.
- `runiac deploy` keeps a record of each environment next to the Terraform state, in a workspace of its own under `runiac-environments`. A record that cannot be written gives a warning and does not fail the run.
- `runiac destroy` needs a container image that includes it. Older images refuse to run instead of deploying.
- `--pull-request` and `--local` do not lift the protection of an environment that `runiac.yml` lists as protected.
- If a `backend.tf` has `access_key`, `secret_key` or a commented `key` above `key`, earlier versions stored the state under that value. All such steps shared one state. Move the state to the name in `key` before you deploy, otherwise the resources are created again. The run gives a warning for these files.
- A `step0_` folder that was skipped until now is deployed by the next run.
- `--steps` with a step that does not exist fails the run. The help text of older versions recommended this to run no steps.
- `--self-destroy` destroys everything when `_pretrack` fails, also what earlier runs deployed. Older versions destroyed nothing then.
- Interrupting a run also stops step tests.
- The container has Terraform 1.15.3 instead of 1.14.6, and is built on `alpine` instead of `hashicorp/terraform`.
- A `runiac.yml` that is not valid YAML now stops the CLI before it builds the container.
