---
title: Environments
slug: /environments
---

An environment is one deployed copy of your project, such as `dev` or `prod`. You choose it with `-e`:

```bash
runiac deploy -e dev
```

In `runiac.yml` you say which environments may be destroyed and how long each one is meant to live. A project without this list still deploys, but `runiac destroy` and `--self-destroy` then refuse every environment, except for [temporary copies](ephemeral-environments.md).

## List your environments

```yaml
min_runiac_version: 0.1.0 # optional, older versions of runiac refuse to run

environments:
  dev:
    protected: false
  test:
    protected: false
  demo:
    protected: true
  prod:
    protected: true
  "pr-*":
    kind: pull-request
    expires_after: 3d
  "weekly-*":
    kind: time-limited
    expires_after: 7d
```

- runiac looks up the name given with `-e`, without regard to case. `*` matches any text. An exact name wins, then the longest matching pattern.
- runiac refuses to destroy a protected environment. Set `protected` to `true` or `false` for each environment. No flag or environment variable turns protection off.
- Environments that are not listed are protected, so a mistyped name is never destroyed.
- The environment name only separates the Terraform state when `backend.tf` uses `${var.runiac_environment}` in its `key` or `prefix`. Without it, environments in the same account and region can share one state. runiac refuses to destroy an environment when it knows from its records that a protected one shares its state. It cannot know this for environments that were last deployed by an older version.
- `kind` says how long an environment is meant to live. Without `protected`, a `long-running` environment is protected, and a `pull-request` or `time-limited` one is not. An entry that only has `protected` is `long-running`.
- With `--pull-request <id>` or `--local`, the run is a temporary copy and can be destroyed, unless the name given with `-e` is protected by an entry in `runiac.yml`. The name `pr-<id>` is looked up as well.
- `expires_after` takes days, hours and minutes, such as `3d`, `12h` or `1d12h`. runiac checks the value, but does not remove expired environments yet.
- `approval`, `max_parallel` and `monthly_budget` are accepted, but have no effect yet.
- A dry run of `--self-destroy` or `runiac destroy` is always allowed, because it destroys nothing.

## Limit how much a deploy can delete

`max_deletes` for an environment, or `--max-deletes`, stops a deploy that would delete more resources than you expect. A replaced resource counts as a delete. Steps are planned one after another, so runiac adds up what they delete and stops before the step that goes over the limit. What earlier attempts of a step deleted counts too. Steps before it, and steps in other tracks, can already be applied. A dry run fails on the limit too. `runiac destroy` has no limit, and neither has the destroy at the end of `--self-destroy`.

See [settings](settings.md#for-each-environment) for everything you can set for an environment.
