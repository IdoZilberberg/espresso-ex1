variable "region" {
  type    = string
  default = "us-east-1"
}

variable "availability_zone" {
  type    = string
  default = "us-east-1a"
}

variable "alert_email" {
  description = "Receives alarm and budget emails. Set it in terraform.tfvars, which git ignores."
  type        = string
}

variable "monthly_budget_usd" {
  type    = number
  default = 5
}

locals {
  name           = "trial-issue-log"
  api_port       = 80
  container_port = 3000
  data_device    = "/dev/sdf"
  log_group_name = "/${local.name}/api"
  backup_tag     = "${local.name}-daily"
}
