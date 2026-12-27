---
title: Faster deploys
slug: /faster-deploys
---

runiac saves time in two ways: it downloads everything once before the first step, and it skips steps that have nothing to do.

## Providers and modules are downloaded once

Before the first step, runiac reads every step and downloads the Terraform providers and Git modules that they need. Each one is downloaded once, and kept in `.runiac/mirror` for the next run.

- Delete `.runiac/mirror` to get newer versions within the same version constraints.
- What cannot be downloaded then, such as a module in a zip file or in a registry that needs a login, is left to Terraform. The log names it.
- Use `fetch_strict: true` or `--fetch-strict` to stop the run instead, and `fetch: false` or `--fetch=false` to let every step download its own.

To download providers through your own mirror, see [where fetch gets providers](settings.md#where-fetch-gets-providers).

## Steps that did not change

Planning takes most of the time of a run in which little changes. runiac skips the plan and apply of a step when it can prove that there is nothing to do:

- an earlier deploy planned the step in the last 24 hours and found nothing to change,
- its code, modules, provider versions, variables and values from other steps are still the same. The files in its `tests` folder only count when the plan can use them,
- its state is still the same, and
- no step that comes before it changed since that check.

A step is always planned when it reads other data sources than the login, or files outside of its folder, or when its plan never comes out empty. Step tests always run. A login with temporary AWS or Google Cloud credentials for another account is not noticed, so use `--full` after switching accounts that way.

A step that did not change is also skipped before `terraform init` when it is certain what that would use. Its folder then has no `.terraform`. runiac checks the step after its init instead when:

- a provider or module of any step could not be fetched, or a module has Git submodules,
- the step or one of its modules has an `ephemeral`, `action` or `check` block,
- the files in its `tests` folder mention Terraform, or
- the backend is not `azurerm`, `s3` or `gcs`.

Skipping can hide changes that were made outside of runiac, for up to 24 hours. It is therefore only on for `--pull-request`, `--local` and environments of kind `pull-request` or `time-limited`. Set `skip_unchanged` to `true` or `false` for an environment to choose yourself. Use `--full` to plan every step.

A step that is planned is only applied when Terraform has something to change or save. The report then has no `apply` for it. Steps that were deployed before run `terraform init` while the steps before them still run, and their log says how long that took.
