---
title: Experimental features
slug: /experimental
---

> These features have only been tried with stand-in resources, not with a real cloud, and they can still change. They do nothing unless you add them to `runiac.yml`.

## Plan rules

`plan_rules` in `runiac.yml` says what a deploy must not do. When the plan of a step breaks a rule, nothing in that step is applied, and the report names the rule and the resources:

```yaml
plan_rules:
  - name: keep-databases
    resources: azurerm_mssql_*
    deny: delete
    message: Ask the data team before you delete a database
  - name: no-public-storage
    resources: azurerm_storage_account
    deny_values:
      public_network_access_enabled: true
```

- Use a plan rule for resources that must never go, whatever the number. Use `max_deletes` to notice that a change deletes more than you expected. They work together, and a deploy has to keep to both.
- No flag turns a rule off. When a change is intended, add the resource to `except` in `runiac.yml`, so that it shows in the review.
- A dry run fails on a broken rule too. It lists every broken rule of a step. Later steps in the same track are not planned then.
- `deny_values` only looks at resources that the plan creates or updates. A value that is only known after the apply gives a warning in the log.
- Steps before the one that breaks a rule, and steps in other tracks, can already be applied.
- `runiac destroy` and the destroy at the end of `--self-destroy` have no rules. Use `protected: true` against those.
- The ARM runner refuses to deploy with plan rules, because it cannot check them.

[docs/settings.md](settings.md#plan-rules) lists every setting.

## Health checks

A health check waits after a step until an address gives the expected answer. It needs no code, only a few lines in `runiac.yml`:

```yaml
health_checks:
  - name: api-is-up
    step: app/api
    url: ${outputs.api_url}/health
    expect: 200
    wait_up_to: 5m
```

- It counts as a test of the step: the next steps wait for it and are not deployed when it fails, unless you set `wait_for_tests: false`. The Go tests of the step start after it passed.
- The log says what it waits for, and what the address answered.
- runiac waits when an address is not found, does not answer, or answers with 404, 408, 425, 429, a 5xx code or an unexpected success. It stops at once for an answer that waiting does not change: 401, 403, other 4xx codes, and a redirect to another site, which is often a login page.
- **Private addresses** only answer inside their own network. A check of one fails on your laptop and on a GitHub runner outside of that network. The error says so. Run runiac inside the network, or use `environments` to leave the check out where it cannot work.
- It runs from the container, so `localhost` is that container and not your machine.
- Health checks do not run in a dry run, a drift check, a destroy or `runiac test`, and the list of test results leaves them out.

[docs/settings.md](settings.md#health-checks) lists every setting.
