locals {
  data_disk_dimensions = { InstanceId = aws_instance.api.id, path = "/data", fstype = "ext4" }

  cw_agent_config = {
    agent = { metrics_collection_interval = 60, omit_hostname = true }
    metrics = {
      append_dimensions = { InstanceId = "$${aws:InstanceId}" }
      metrics_collected = {
        mem  = { measurement = ["used_percent"] }
        disk = { measurement = ["used_percent"], resources = ["/", "/data"], drop_device = true }
      }
    }
  }

  instance_dims = ["InstanceId", aws_instance.api.id]
  volume_dims   = ["VolumeId", aws_ebs_volume.data.id]
  cdn_dims      = ["DistributionId", aws_cloudfront_distribution.main.id, "Region", "Global"]

  dashboard_widgets = [
    { title = "API server: CPU %", metrics = [concat(["AWS/EC2", "CPUUtilization"], local.instance_dims)] },
    { title = "API server: CPU credits", metrics = [concat(["AWS/EC2", "CPUCreditBalance"], local.instance_dims)] },
    { title = "API server: memory and disk %", metrics = [
      concat(["CWAgent", "mem_used_percent"], local.instance_dims),
      ["CWAgent", "disk_used_percent", "InstanceId", aws_instance.api.id, "path", "/", "fstype", "xfs"],
    ] },
    { title = "API server: network bytes", metrics = [
      concat(["AWS/EC2", "NetworkIn"], local.instance_dims),
      concat(["AWS/EC2", "NetworkOut"], local.instance_dims),
    ] },
    { title = "Database: /data disk %", metrics = [
      ["CWAgent", "disk_used_percent", "InstanceId", aws_instance.api.id, "path", "/data", "fstype", "ext4"],
    ] },
    { title = "Database: volume operations", metrics = [
      concat(["AWS/EBS", "VolumeReadOps"], local.volume_dims),
      concat(["AWS/EBS", "VolumeWriteOps"], local.volume_dims),
    ] },
    { title = "Database: volume queue length", metrics = [concat(["AWS/EBS", "VolumeQueueLength"], local.volume_dims)] },
    { title = "Traffic: requests", metrics = [concat(["AWS/CloudFront", "Requests"], local.cdn_dims)], stat = "Sum" },
    { title = "Traffic: error rate %", metrics = [
      concat(["AWS/CloudFront", "4xxErrorRate"], local.cdn_dims),
      concat(["AWS/CloudFront", "5xxErrorRate"], local.cdn_dims),
    ] },
  ]
}

resource "aws_cloudwatch_log_group" "api" {
  name              = local.log_group_name
  retention_in_days = 7
}

resource "aws_sns_topic" "alerts" {
  name = "${local.name}-alerts"
}

resource "aws_sns_topic_subscription" "alerts_email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_cloudwatch_metric_alarm" "status_check" {
  alarm_name          = "${local.name}-ec2-status-check"
  namespace           = "AWS/EC2"
  metric_name         = "StatusCheckFailed"
  dimensions          = { InstanceId = aws_instance.api.id }
  statistic           = "Maximum"
  period              = 300
  evaluation_periods  = 2
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = 1
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "cpu_credits" {
  alarm_name          = "${local.name}-ec2-cpu-credits-low"
  namespace           = "AWS/EC2"
  metric_name         = "CPUCreditBalance"
  dimensions          = { InstanceId = aws_instance.api.id }
  statistic           = "Minimum"
  period              = 300
  evaluation_periods  = 3
  comparison_operator = "LessThanThreshold"
  threshold           = 20
  alarm_actions       = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "data_disk" {
  alarm_name          = "${local.name}-data-disk-80pct"
  namespace           = "CWAgent"
  metric_name         = "disk_used_percent"
  dimensions          = local.data_disk_dimensions
  statistic           = "Maximum"
  period              = 300
  evaluation_periods  = 1
  comparison_operator = "GreaterThanThreshold"
  threshold           = 80
  alarm_actions       = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "cdn_5xx" {
  alarm_name          = "${local.name}-cloudfront-5xx"
  namespace           = "AWS/CloudFront"
  metric_name         = "5xxErrorRate"
  dimensions          = { DistributionId = aws_cloudfront_distribution.main.id, Region = "Global" }
  statistic           = "Average"
  period              = 300
  evaluation_periods  = 1
  comparison_operator = "GreaterThanThreshold"
  threshold           = 5
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = local.name
  dashboard_body = jsonencode({
    widgets = concat(
      [for index, widget in local.dashboard_widgets : {
        type   = "metric"
        width  = 8
        height = 6
        x      = (index % 3) * 8
        y      = floor(index / 3) * 6
        properties = {
          title   = widget.title
          metrics = widget.metrics
          region  = var.region
          stat    = lookup(widget, "stat", "Average")
          period  = 300
          view    = "timeSeries"
        }
      }],
      [{
        type   = "log"
        width  = 24
        height = 6
        x      = 0
        y      = ceil(length(local.dashboard_widgets) / 3) * 6
        properties = {
          title  = "Logs: latest API errors"
          region = var.region
          view   = "table"
          query  = "SOURCE '${local.log_group_name}' | fields @timestamp, @message | filter @message like /ERROR/ | sort @timestamp desc | limit 20"
        }
      }],
    )
  })
}

resource "aws_budgets_budget" "monthly" {
  name         = "${local.name}-monthly"
  budget_type  = "COST"
  limit_amount = tostring(var.monthly_budget_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  # The Free plan pays with credits, so the cost after credits stays near $0.
  # Exclude credits to see the real usage.
  cost_types {
    include_credit = false
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = [var.alert_email]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = [var.alert_email]
  }
}
