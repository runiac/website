---
title: Settings
slug: /settings
custom_edit_url: https://github.com/Optum/runiac/edit/main/docs/settings.md
---

Every flag, `runiac.yml` setting and environment variable, and which one wins.


## Where to set something

The same setting can come from several places. The first one in this list wins:

1. an environment variable on your machine, such as `RUNIAC_MAX_RETRIES=5`
2. a flag, such as `--max-retries 5`
3. `runiac.yml`, such as `max_retries: 5`
4. the default

There are a few exceptions:

- `--dry-run` cannot be turned off by `RUNIAC_DRY_RUN=false`.
- Nothing overrides `protected`. It can only be set in `runiac.yml`.
- `runner`, `dry_run` and `self_destroy` in `runiac.yml` have no effect on `runiac deploy`, because the CLI always passes the flags. Use `--runner arm`, `--dry-run` and `--self-destroy`.
- An empty variable, such as `RUNIAC_ACCOUNT_ID=`, counts as not set.

## runiac.yml

A complete example. Only `project` and `primary_region` are needed in most projects.

```yaml
project: my-project
primary_region: centralus
regional_regions: eastus2,westus2

min_runiac_version: 0.1.0
image_repository: ghcr.io/my-org/my-project

max_retries: 3
max_test_retries: 2
retry_all_errors: false
fail_on_test_failure: true
wait_for_tests: true
repeat_check: false
fetch: true
fetch_strict: false

environments:
  dev:
    protected: false
    skip_unchanged: true
  prod:
    protected: true
    max_deletes: 0
  "pr-*":
    kind: pull-request
    expires_after: 3d
    max_deletes: 20

plan_rules:
  - name: keep-databases
    resources: azurerm_mssql_*
    deny: delete
  - name: no-public-storage
    resources: azurerm_storage_account
    deny_values:
      public_network_access_enabled: true

health_checks:
  - name: api-is-up
    step: app/api
    url: ${outputs.api_url}/health
```

### For the whole project

| Setting | Default | What it does |
| --- | --- | --- |
| `project` | `runiac` | Name of the project. The records of its environments are kept under this name, so do not change it while something is deployed |
| `primary_region` | | Region of the primary steps. Required for a deploy |
| `regional_regions` | | Regions that get the `regional` folders, separated by commas |
| `environment` | | Environment to use when `-e` is not given |
| `namespace` | | Goes in front of the Terraform workspace names. `--pull-request` and `--local` set it themselves |
| `account_id` | | Cloud account, subscription or project |
| `deployment_ring` | | Deployment ring. `--pull-request` uses `pr` and `--local` uses `local` |
| `min_runiac_version` | | An older runiac refuses to run |
| `image_repository` | | Where every deploy pushes its image, so that another machine can destroy with it. Needs a registry and no tag |
| `max_retries` | `3` | How often a step is tried again after a temporary error |
| `max_test_retries` | `2` | How often a failed step test is tried again in a deploy. `runiac test` only does so with `--max-test-retries` |
| `retry_all_errors` | `false` | Retry every Terraform error |
| `fail_on_test_failure` | `true` | A failed step test fails the run |
| `wait_for_tests` | `true` | The next steps wait for the tests of a step, and are not deployed when they fail |
| `repeat_check` | `false` | Plan each step that changed again right after its apply, and fail the run when that plan still has changes |
| `go_image` | `docker.io/library/golang:1.25-alpine` | Image that compiles the Go tests of steps |
| `fetch` | `true` | Download providers and modules once, before the first step |
| `fetch_strict` | `false` | Fail when something cannot be downloaded then, instead of leaving it to Terraform |
| `refresh` | `true` | Let Terraform read the real resources before it plans. Without it, no step is skipped as unchanged |
| `core_accounts` | | Other accounts, each with a name and an `id`. A step uses one with `${var.core_account_ids_map.<name>}` |
| `log_level` | `info` | `debug`, `info`, `warning` or `error` |
| `container` | `docker.io/runiac/deploy:latest-alpine-full` | Image that the project image is built on |
| `container_engine` | `docker` | `docker` or `podman` |
| `dockerfile` | `.runiac/Dockerfile` | Dockerfile of the project image |
| `plan_rules` | | Experimental. What a deploy must not do to certain resources, see [plan rules](#plan-rules) |
| `health_checks` | | Experimental. Addresses that have to answer after a step, see [health checks](#health-checks) |

### Where fetch gets providers

`fetch` lets Terraform download each provider once, with the Terraform CLI config **in the container**, and then serves it to the steps from `.runiac/mirror`. That config is `/root/.terraformrc`, the files in `/root/.terraform.d`, or the file in `TF_CLI_CONFIG_FILE`. Its `credentials` blocks are kept.

runiac does not pass the `~/.terraformrc` of your machine on to the container, and neither `TF_CLI_CONFIG_FILE` nor `TF_TOKEN_*` variables. To use a network mirror, copy a config file without a token to `/root/.terraformrc` in the Dockerfile of the project (`dockerfile` in `runiac.yml`). Do not copy a token: everyone who can pull the image can read it, and `image_repository` pushes that image.

| `provider_installation` in that CLI config | What fetch does |
| --- | --- |
| None | Downloads from the registries, as Terraform does |
| Only `direct` and `network_mirror` blocks, such as a JFrog Artifactory mirror | Downloads through them, with their `include` and `exclude`. A provider that is not fetched still comes from them, and not from the registry |
| `filesystem_mirror` or `dev_overrides` | Fetches no providers and warns. The steps install them as configured. Modules are still fetched |

When there is no `provider_installation`, fetch also leaves providers alone while one is in a local plugin folder, such as `~/.terraform.d/plugins`, because Terraform takes them from there. With `fetch_strict`, the run fails instead whenever fetch leaves providers alone.

A network mirror only gives Terraform the checksum of the platform it downloads for. When a step's `.terraform.lock.hcl` was made on another platform and has no checksum for this one, fetch downloads that version once more with the lock file, so that Terraform checks it against the lock file's checksums, and then adds the missing checksum to the lock file. This costs one more download per provider version, only on the first run.

A step that calls a local module folder that does not exist gets a warning, because its `terraform init` will fail unless an earlier step creates that folder. That step downloads its own modules and providers. It does not stop fetch from serving the other steps. With `fetch_strict`, the run fails before the first step instead.

### How fetch gets modules

`fetch` reads the modules of every step before the first step, also the modules that those call, and saves each Git repository once in `.runiac/mirror`. `terraform init` then copies them from there.

Every step gets a module as it was before the first step. A module that an earlier step of the same run publishes to a Git repository is used from the next run on.

Some modules cannot be saved for every step: repositories with Git submodules, and sources with a variable. Then runiac runs `terraform get` in the folder of each step that uses them, before the first step. Such a step does so in every run. Registries that need a login are read with Terraform too, with the credentials in the CLI config of the container.

These are still downloaded when the step runs:

- An archive, such as a `.zip`, because an earlier step can publish a new one at the same address. The Git modules that it calls are saved. An archive from a registry, or with a `checksum` in its address, is downloaded before the first step. With `fetch_strict`, the run fails for any other archive.
- Modules with Git submodules in a step that has an `override` folder, because those files can change what it calls.

What the steps still had to download after that is listed in the run report.

### For each environment

These go under `environments`, below the name of an environment. `*` in a name matches any text. An exact name wins, then the longest pattern.

| Setting | Default | What it does |
| --- | --- | --- |
| `protected` | `true`, or `false` for kind `pull-request` and `time-limited` | `true` refuses every destroy |
| `kind` | `long-running` when `protected` is set, otherwise required | `long-running`, `pull-request` or `time-limited` |
| `skip_unchanged` | `true` for kind `pull-request` and `time-limited`, and for `--pull-request` and `--local` copies, unless protected | Skip steps that did not change since a check in the last 24 hours |
| `max_deletes` | no limit | Stop a deploy before the step that would delete more than this. A replaced resource counts too |
| `expires_after` | | How long it is meant to live, such as `3d` or `12h`. Only checked for mistakes, nothing is removed yet |
| `approval`, `max_parallel`, `monthly_budget` | | Accepted, but without effect. The run gives a warning |

An unknown setting inside an environment is an error, so that a typing mistake in `protected` cannot go unnoticed.

### Plan rules

> **Experimental:** plan rules have only been tried with stand-in resources, not with a real cloud, and can still change. They do nothing unless you add them to `runiac.yml`.

A list under `plan_rules`. When the plan of a step breaks a rule, nothing in that step is applied and the run fails. The report names the rule and each resource.

| Setting | Default | What it does |
| --- | --- | --- |
| `name` | required | What the report calls the rule |
| `resources` | required | The resources it is about: a Terraform type such as `azurerm_mssql_database`, or an address such as `module.db.*`. For the `azapi` provider, the Azure type also works, such as `Microsoft.Web/sites`. `*` matches any text |
| `deny` | | `delete`, `create` or `update`. A replaced resource counts as deleted and as created |
| `deny_values` | | Attributes, each with a value that it must not get when the resource is created or updated |
| `except` | | Resources that the rule leaves alone, written like `resources` |
| `environments` | all | Only for these environments. `*` matches any text |
| `message` | | Text to show when the rule is broken, such as who to ask |

Each rule needs `deny`, `deny_values` or both. `resources`, `except`, `deny`, `environments` and each value in `deny_values` can be one value or a list. Use dots for an attribute inside a block or an object, such as `body.properties.publicNetworkAccess`.

### Health checks

> **Experimental:** health checks have only been tried with stand-in resources, not with a real cloud, and can still change. They do nothing unless you add them to `runiac.yml`.

A list under `health_checks`. After its step is deployed, runiac calls the address every 5 seconds until it gives the expected answer.

| Setting | Default | What it does |
| --- | --- | --- |
| `name` | required | What the report calls the check |
| `step` | required | The step it belongs to, such as `app/api` |
| `url` | required | The address to call. `${outputs.<name>}` is an output of that step, which cannot be a sensitive one |
| `expect` | `200` | The status code that counts as healthy, or a list of them |
| `contains` | | Text that the answer also has to contain |
| `wait_up_to` | `2m` | How long to wait, such as `30s` or `5m`. At most `1h` |
| `regional` | `false` | `true` runs it after the `regional` folder of the step, in each region |
| `environments` | all | Only for these environments. `*` matches any text |

An older runiac image ignores both lists without a message. Set `min_runiac_version` to rule that out.

More about [environments](environments.md), [destroying](destroy.md), [unchanged steps](faster-deploys.md#steps-that-did-not-change), [plan rules](experimental.md#plan-rules) and [health checks](experimental.md#health-checks).

## Flags

### For both `runiac deploy` and `runiac destroy`

| Flag | What it does |
| --- | --- |
| `-e`, `--environment` | Name of the environment |
| `--pull-request <id>` | Work on a copy for this pull request, with its own Terraform workspaces |
| `--local` | Work on a copy for this machine |
| `--dry-run` | Only show what would change |
| `-a`, `--account` | Cloud account, subscription or project |
| `-p`, `--primary-regions` | Primary region. Only the first one is used |
| `-r`, `--regional-regions` | Regions for the `regional` folders |
| `-d`, `--deployment-ring` | Deployment ring |
| `--max-retries` | See `max_retries` |
| `--retry-all-errors` | See `retry_all_errors` |
| `--fetch`, `--fetch-strict` | See `fetch` and `fetch_strict` |
| `-c`, `--container` | Image that the project image is built on |
| `--container-engine` | `docker` or `podman` |
| `-f`, `--dockerfile` | Dockerfile of the project image |
| `--interactive` | Run the container in interactive mode |
| `--log-level` | See `log_level` |
| `-v`, `--version` | Version of your code, for the steps to use |

### Only for `runiac deploy`

| Flag | What it does |
| --- | --- |
| `-s`, `--steps` | Only run these steps, such as `app/network,app/api` |
| `--self-destroy` | Destroy everything after the deploy. Its deploy keeps to `max_deletes`, the destroy after it does not |
| `--full` | Plan every step, also those that did not change |
| `--max-deletes <n>` | See `max_deletes`. `0` allows no deletes at all |
| `--max-test-retries` | See `max_test_retries` |
| `--fail-on-test-failure` | See `fail_on_test_failure` |
| `--wait-for-tests` | See `wait_for_tests` |
| `--repeat-check` | See `repeat_check` |
| `--refresh` | See `refresh` |
| `--runner` | `terraform` (default) or `arm` |

### Only for `runiac destroy`

| Flag | What it does |
| --- | --- |
| `--current-code` | Destroy with the code in this folder, instead of with the image of the last deploy |

A destroy finds the regions, the account and the deployment ring itself. Give `-p` and `-r` only for an environment that has no record, because an older version deployed it.

### For `runiac drift`

It takes the flags of the first table, except `--dry-run`, because it never changes anything. The regions, the account and the deployment ring come from the last deploy, unless you give them. `skip_unchanged` has to be on for the environment. See [what it checks and its exit codes](drift.md).

### For `runiac test`

It runs the step tests against what is deployed, without changing anything. It takes the flags of the first table, except `--dry-run`, `--max-retries` and `--retry-all-errors`, and these two:

| Flag | What it does |
| --- | --- |
| `-s`, `--steps` | Only test these steps, such as `app/network,app/api` |
| `--max-test-retries` | How often a failed test is tried again. `0` unless you set it |

The regions, the account and the deployment ring come from the last deploy, unless you give them. `fail_on_test_failure` and `wait_for_tests` have no effect here: a failed test always fails the run, and never holds up other tests. See [how to use it and how to read the results](step-tests.md#test-without-a-deploy).

## Environment variables

Settings for the whole project have a variable: `RUNIAC_` and the name in capitals, such as `RUNIAC_PRIMARY_REGION`. `min_runiac_version`, `image_repository`, `core_accounts`, `container`, `container_engine`, `dockerfile`, `go_image`, `plan_rules` and `health_checks` do not have one.

| Variable | What it does |
| --- | --- |
| `RUNIAC_MAX_TEST_RETRIES` | The same as `max_test_retries`, and also applies to `runiac test` |
| `RUNIAC_STEP_WHITELIST` | The same as `--steps` |
| `RUNIAC_FULL` | The same as `--full` |
| `RUNIAC_MAX_DELETES` | The same as `--max-deletes` |
| `RUNIAC_OUTPUT_DIR` | Folder in the container for the run report. By default, it ends up in `.runiac/report` |
| `GOPROXY`, `GOPRIVATE`, `GONOSUMDB`, `GOSUMDB` | Where Go finds the modules that step tests use |
| `ARM_USE_OIDC` | `true` logs in to Azure from GitHub Actions without a secret. See [GitHub Actions](github-actions.md) |

runiac also passes every `ARM_*`, `AWS_*` and `TF_VAR_*` variable on to the container. If your shell has live credentials in them, a run on your machine uses those.
