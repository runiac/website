---
title: Runners
slug: /runners
---

## ARM Templates (Azure Resource Manager)

Support for ARM template deployments is currently in preview. See the [ARM starter](https://github.com/runiac/runiac-starter-arm-azure-hello-world) for a quick start project you can refer to.

### Configuration

Pass `--runner arm` to deploy ARM templates:

```bash
runiac deploy --runner arm
```

The `runner` key in `runiac.yml` has no effect, because the CLI always passes this flag.

You must create a `main.json` file in each step that contains ARM templates. Your `main.json` can contain any valid ARM
template deployment, including any template control ARM features, such as remote linked templates.

## Terraform

### Configuration

Terraform is the default runner, so there is nothing to set.

### Using Previous Step Output Variables

By default, runiac will pass in the output variables from previous steps into the current step.

For example, if `step1_s3_bucket` has a defined `outputs.tf`:

```hcl-terraform
output "producer_assume_role_arn" {
  description = "The name of the S3 Bucket (Purple Bucket) that will be the destination of all logs on the AWS account."
  value       = aws_iam_role.producer_lambda_role.arn
}
```

Then `step2_logging` can use it by declaring a variable as `{step_name}-{output_variable_name}`, for example:

```hcl-terraform
variable "s3_bucket-producer_assume_role_arn" {
  type        = string
  description = "Variable from step1_s3_bucket"
}
```

If a pre-track exists, all the step output variables from the pre-track will be available as input variables to other steps. These pre-track output variables can be used in other steps by declaring a variable as `pretrack-{pretrack_step_name}-{output_variable_name}`. For example:

```hcl-terraform
variable pretrack-project_creation-project_name {
  type        = string
  description = "Variable from the project_creation step in the pre-track"
}
```

### Regional Variables

When working in a regional context, additional passed variables are available from prior step's regional deployments.

> NOTE: Only output variables from primary and _same region_ regional deployments are available to regional deployments

To access previous step's regional output variables one can do so by adding `-regional-` after the step name of the variable, like the following:

```hcl-terraform
variable "s3_bucket-regional-producer_assume_role_arn" {
  type        = string
  description = "Variable from step1_s3_bucket"
}
```

If a pre-track exists, you can also access the regional output variables from the pre-track steps by declaring a variable as `pretrack-{pretrack_step_name}-regional-{output_variable_name}`. For example:

```hcl-terraform
variable pretrack-resource_groups-regional-resource_group_name {
  type        = string
  description = "Variable from the resource_groups regional step in the pre-track"
}
```

### Input Variables

```terraform
variable "runiac_region" {
  type        = string
  description = "The region for this Terraform run"
}

variable "runiac_namespace" {
  type        = string
  description = "The namespace for this Terraform run" # With --pull-request, this is the given ID. With --local, it is your user name
}

variable "runiac_environment" {
  type        = string
  description = "The environment given with -e"
}

variable "runiac_app_version" {
  type        = string
  description = "Designates the specific version of the application deployment"
}

variable "runiac_account_id" {
  type        = string
  description = "ID of the Account being deployed to"
}

variable "runiac_target_account_id" {
  type        = string
  description = "ID of the target account"
}

variable "runiac_deployment_ring" {
  type = string
  description = "The deployment ring currently being executed in"
}

variable "runiac_project" {
  type        = string
  description = "The name of the project"
}

variable "runiac_primary_region" {
  type        = string
  description = "The primary region of this run"
}

variable "runiac_track" {
  type = string
  description = "The track currently being executed in"
}

variable "runiac_step" {
  type = string
  description = "The step currently being executed in"
}

variable "runiac_region_deploy_type" {
  type = string
  description = "The step deployment type, either primary or regional"
}
```

### Tests

Tests within a step will automatically be executed after a successful deployment.

#### Test Convention Requirements

- Need to be defined in a `tests` directory within the _step_'s directory.
- Need to be an executable named `tests.test`. To use Go tests, such as Terratest, compile them for Linux first: `GOOS=linux go test -c -o tests.test`
- The tests directory will receive the terraform outputs of the step as `TF_VAR` environment variables

For example in the following source code directory:

```bash
step1_aws/
├── tests
│   ├── step_test.go
│   └── tests.test
├── backend.tf
├── outputs.tf
├── providers.tf
├── read_only_role.tf
├── shared.tf
├── variables.tf
└── versions.tf
```

runiac will then execute `tests.test` after a successful step deployment.

### Conventions and Supported Configurations

#### Backend

##### [Type](https://www.terraform.io/docs/backends/types/index.html)

Supported Types:

- S3
- AzureRM
- GCS
- Local

Terraform does not allow variables in a backend configuration. runiac fills these in before it runs Terraform, in `key`, `bucket`, `role_arn`, `prefix`, `resource_group_name`, `storage_account_name` and `path`:

- `${var.runiac_environment}`
- `${var.runiac_region}`
- `${var.runiac_region_deploy_type}`: `primary` or `regional`
- `${var.runiac_step}`
- `${var.runiac_deployment_ring}`
- `${var.runiac_target_account_id}`
- `${var.core_account_ids_map.<name>}`: the ID of an account under `core_accounts`

Use `${var.runiac_step}`, `${var.runiac_region}` and `${var.runiac_region_deploy_type}` in the name of the state, so that steps and regions do not share one. Use `${var.runiac_environment}` to keep environments apart. Copies made with `--local` or `--pull-request` get their own Terraform workspace.

#### AzureRM

```hcl-terraform
terraform {
  backend "azurerm" {
    resource_group_name  = "my-state"
    storage_account_name = "mystate"
    container_name       = "tfstate"
    key                  = "${var.runiac_environment}/${var.runiac_step}/${var.runiac_region_deploy_type}-${var.runiac_region}.tfstate"
  }
}
```

#### S3

```hcl-terraform
terraform {
  backend "s3" {
    key      = "${var.runiac_target_account_id}/${var.runiac_environment}/${var.runiac_step}/${var.runiac_region_deploy_type}-${var.runiac_region}.tfstate"
    bucket   = "product-tfstate-${var.core_account_ids_map.runiac_deploy}"
    role_arn = "arn:aws:iam::${var.core_account_ids_map.runiac_deploy}:role/StateRole"
    region   = "us-east-1"
    encrypt  = true
  }
}
```

#### GCS

```hcl-terraform
terraform {
  backend "gcs" {
    bucket = "df-${var.runiac_environment}-tfstate"
    prefix = "infra/${var.runiac_step}/${var.runiac_region_deploy_type}/${var.runiac_region}"
  }
}
```

#### Local

Keep the state under `/runiac/tfstate`. That folder is saved in `.runiac/tfstate` on your machine. State in any other folder is gone when the container stops.

```hcl-terraform
terraform {
  backend "local" {
    path = "/runiac/tfstate/step1.tfstate"
  }
}
```

### Deployment Ring Specific Configurations

#### Count

The most common and terraform friendly to implement deployment specific configuration is via `count` and simple `if` statements in the terraform code based on the passed in `var.runiac_deployment_ring` value.

#### Override Files

The alternative option is using terraform's [override feature](https://www.terraform.io/docs/configuration/override.html). runiac handles this based on the `override` directory within a step.

The supported override files are below:

- `override.tf` - file will be added for all deployment rings and deployments, including Self-Destroy.
- `ring_*ring-name*_override.tf` - file will be added for the specified deployment ring and deployments, including Self-Destroy.
- `destroy_override.tf` - file will be added for all deployment rings and Self-Destroy deployments.
- `destroy_ring_*ring-name*_override.tf` - file will be added for the specified deployment ring and Self-Destroy deployments.

---

For example, in the following step when deploying to:

- `local` deployment ring: the `ring_local_override.tf` file will be added to the executed terraform
- `prod` deployment ring: the `ring_prod_override.tf` file will be added to the executed terraform

```bash
tracks/iamsso/step1_aws/
├── override
│   └── ring_local_override.tf
│   └── ring_prod_override.tf
├── backend.tf
├── outputs.tf
├── providers.tf
├── read_only_role.tf
├── shared.tf
├── variables.tf
└── versions.tf
```

For example, in `main.tf`:

```hcl-terraform
# super important resource that cannot be deleted
resource "aws_s3_bucket" "centralized_logging_master_bucket" {
  bucket        = "log-compliance-data"

  lifecycle {
    prevent_destroy = true
  }
}
```

And then for ephemeral environments (e.g. local development), `ring_local_override.tf`:

```hcl-terraform
# super important resource that can be deleted in local deployment ring
resource "aws_s3_bucket" "centralized_logging_master_bucket" {
  lifecycle {
    prevent_destroy = false
  }
}
```

This has the benefit of not introducing the subtle complexities of "toggling" between two different resources with `count`

**NOTE**: Terraform recommends using this feature sparingly as it is not noticeable the value is overridden in the main terraform files.
A common use case for this feature is controlling terraform `lifecycle` parameters for ephemeral environments while keeping the main terraform files defined for production.
